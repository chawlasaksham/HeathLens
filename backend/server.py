from dotenv import load_dotenv
from pathlib import Path

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

import os
import io
import uuid
import json
import logging
import bcrypt
import jwt
import pytesseract
import fitz  # PyMuPDF
import numpy as np
from PIL import Image
from datetime import datetime, timezone, timedelta
from typing import List, Optional, Dict, Any
from google import genai
from fastapi import FastAPI, APIRouter, HTTPException, Depends, UploadFile, File, Form, Request, Response, status
from fastapi.responses import JSONResponse
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, EmailStr, Field

from emergentintegrations.llm.chat import LlmChat, UserMessage


gemini_client = genai.Client(api_key=os.environ["GEMINI_API_KEY"])
print(gemini_client.models.list())
# --- Config ---
JWT_SECRET = os.environ["JWT_SECRET"]
JWT_ALG = "HS256"
MONGO_URL = os.environ["MONGO_URL"]
DB_NAME = os.environ["DB_NAME"]
EMERGENT_LLM_KEY = os.environ["EMERGENT_LLM_KEY"]

logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(name)s - %(levelname)s - %(message)s")
logger = logging.getLogger("healthlens")

# --- DB ---
client = AsyncIOMotorClient(MONGO_URL)
db = client[DB_NAME]

# --- App ---
app = FastAPI(title="HealthLens API")
api = APIRouter(prefix="/api")

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get("CORS_ORIGINS", "*").split(","),
    allow_methods=["*"],
    allow_headers=["*"],
)

# genai.configure(api_key=os.environ["GEMINI_API_KEY"])
# -----------------------------
# Auth utilities
# -----------------------------
def hash_password(pw: str) -> str:
    return bcrypt.hashpw(pw.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def verify_password(pw: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(pw.encode("utf-8"), hashed.encode("utf-8"))
    except Exception:
        return False


def create_access_token(user_id: str, email: str) -> str:
    payload = {
        "sub": user_id,
        "email": email,
        "type": "access",
        "exp": datetime.now(timezone.utc) + timedelta(days=7),
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALG)


async def get_current_user(request: Request) -> dict:
    token = request.cookies.get("access_token")
    if not token:
        auth = request.headers.get("Authorization", "")
        if auth.startswith("Bearer "):
            token = auth[7:]
    if not token:
        raise HTTPException(status_code=401, detail="Not authenticated")
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALG])
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")

    user = await db.users.find_one({"id": payload["sub"]}, {"_id": 0, "password_hash": 0})
    if not user:
        raise HTTPException(status_code=401, detail="User not found")
    return user


# -----------------------------
# Schemas
# -----------------------------
class RegisterIn(BaseModel):
    name: str = Field(min_length=1, max_length=80)
    email: EmailStr
    password: str = Field(min_length=6, max_length=200)
    language: str = Field(default="en")


class LoginIn(BaseModel):
    email: EmailStr
    password: str


class UpdateLanguageIn(BaseModel):
    language: str


class ChatIn(BaseModel):
    message: str
    report_id: Optional[str] = None
    session_id: Optional[str] = None


# -----------------------------
# Auth endpoints
# -----------------------------
@api.post("/auth/register")
async def register(body: RegisterIn, response: Response):
    email = body.email.lower().strip()
    existing = await db.users.find_one({"email": email})
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    user = {
        "id": str(uuid.uuid4()),
        "name": body.name.strip(),
        "email": email,
        "password_hash": hash_password(body.password),
        "language": body.language if body.language in ("en", "hi") else "en",
        "role": "user",
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    await db.users.insert_one(user)
    token = create_access_token(user["id"], user["email"])
    response.set_cookie("access_token", token, httponly=True, secure=False, samesite="lax", max_age=7 * 24 * 3600, path="/")
    return {
        "id": user["id"],
        "name": user["name"],
        "email": user["email"],
        "language": user["language"],
        "role": user["role"],
        "token": token,
    }


@api.post("/auth/login")
async def login(body: LoginIn, response: Response):
    email = body.email.lower().strip()
    user = await db.users.find_one({"email": email})
    if not user or not verify_password(body.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    token = create_access_token(user["id"], user["email"])
    response.set_cookie("access_token", token, httponly=True, secure=False, samesite="lax", max_age=7 * 24 * 3600, path="/")
    return {
        "id": user["id"],
        "name": user["name"],
        "email": user["email"],
        "language": user.get("language", "en"),
        "role": user.get("role", "user"),
        "token": token,
    }


@api.post("/auth/logout")
async def logout(response: Response):
    response.delete_cookie("access_token", path="/")
    return {"ok": True}


@api.get("/auth/me")
async def me(user: dict = Depends(get_current_user)):
    return user


@api.patch("/auth/language")
async def update_language(body: UpdateLanguageIn, user: dict = Depends(get_current_user)):
    lang = body.language if body.language in ("en", "hi") else "en"
    await db.users.update_one({"id": user["id"]}, {"$set": {"language": lang}})
    return {"language": lang}


# -----------------------------
# OCR utilities
# -----------------------------
def extract_text_from_pdf(data: bytes) -> str:
    text_parts: List[str] = []
    try:
        with fitz.open(stream=data, filetype="pdf") as doc:
            for page in doc:
                page_text = page.get_text().strip()
                if page_text and len(page_text) > 20:
                    text_parts.append(page_text)
                else:
                    # fall back to OCR using the rendered page
                    pix = page.get_pixmap(dpi=220)
                    img = Image.open(io.BytesIO(pix.tobytes("png")))
                    ocr_text = pytesseract.image_to_string(img)
                    if ocr_text.strip():
                        text_parts.append(ocr_text)
    except Exception as e:
        logger.exception("PDF extraction failed: %s", e)
    return "\n".join(text_parts).strip()


def extract_text_from_image(data: bytes) -> str:
    try:
        img = Image.open(io.BytesIO(data))
        return pytesseract.image_to_string(img).strip()
    except Exception as e:
        logger.exception("Image OCR failed: %s", e)
        return ""


# -----------------------------
# Gemini analysis
# -----------------------------
ANALYSIS_SYSTEM_PROMPT = """You are HealthLens, an expert medical report analyzer. Given raw text extracted from a user's medical report (blood test, diagnostic, lipid panel, etc.), extract the key health metrics and return STRICT JSON only (no markdown, no commentary).

Respond ONLY in the requested language ({language_name}).

Output JSON schema:
{{
  "report_type": "string (e.g., Complete Blood Count, Lipid Panel, Blood Sugar, Blood Pressure, Thyroid Panel, General)",
  "report_date": "YYYY-MM-DD or null",
  "patient_name": "string or null",
  "summary": "2-4 sentence plain-language summary in {language_name}",
  "metrics": [
    {{
      "name": "metric name in {language_name} (e.g. 'Fasting Blood Sugar')",
      "key": "stable English snake_case key (e.g. 'fasting_blood_sugar')",
      "value": 123.4,
      "unit": "e.g. mg/dL",
      "reference_range": "e.g. 70-100 mg/dL",
      "severity": "normal | warning | critical",
      "explanation": "1-sentence plain-language meaning in {language_name}"
    }}
  ],
  "recommendations": {{
    "diet": ["bullet points in {language_name}"],
    "lifestyle": ["bullet points in {language_name}"],
    "preventive": ["bullet points in {language_name}"]
  }},
  "disclaimer": "short disclaimer in {language_name} reminding user this is not medical advice"
}}

Rules:
- If a metric is missing, omit it. Do not invent values.
- Severity must use standard medical thresholds (e.g. fasting glucose normal 70-100 mg/dL, warning 100-125, critical >=126; LDL normal <100, warning 100-159, critical >=160; Systolic BP normal <120, warning 120-139, critical >=140; HbA1c normal <5.7, warning 5.7-6.4, critical >=6.5; Hemoglobin normal 12-17, warning below-or-above edges by ~10%, critical large deviations).
- Return numbers as JSON numbers, not strings. If value unclear, use null.
- Output ONLY the JSON object. No prose. No code fences."""


CHAT_SYSTEM_PROMPT = """You are HealthLens, a warm and careful AI medical assistant. You answer questions about the user's uploaded medical reports, explain medical terms in simple language, and provide contextual insights.

Always respond in {language_name}.
Keep responses concise, structured with short paragraphs or bullet points.
Never diagnose or prescribe. Always recommend consulting a licensed doctor for medical decisions.
When the user references their report, use the provided report context to give grounded answers."""


def _language_name(code: str) -> str:
    return {"en": "English", "hi": "Hindi (हिन्दी)"}.get(code, "English")


def _safe_json_parse(text: str) -> Optional[dict]:
    if not text:
        return None
    t = text.strip()
    if t.startswith("```"):
        # strip leading/trailing code fences
        t = t.strip("`")
        if t.lower().startswith("json"):
            t = t[4:]
        t = t.strip()
    # Find first { and last }
    start = t.find("{")
    end = t.rfind("}")
    if start == -1 or end == -1:
        return None
    try:
        return json.loads(t[start : end + 1])
    except Exception as e:
        logger.warning("JSON parse failed: %s | raw=%s", e, t[:300])
        return None


async def analyze_report_text(text: str, language: str) -> dict:
    lang_name = _language_name(language)
    system = ANALYSIS_SYSTEM_PROMPT.format(language_name=lang_name)
    chat = LlmChat(
        api_key=EMERGENT_LLM_KEY,
        session_id=f"analysis-{uuid.uuid4()}",
        system_message=system,
    ).with_model("gemini", "gemini-3-flash-preview")

    prompt = f"Analyze the following medical report text and return JSON as specified.\n\n===REPORT TEXT===\n{text[:15000]}\n===END==="
    response_text = await chat.send_message(UserMessage(text=prompt))
    parsed = _safe_json_parse(response_text)
    if parsed is None:
        # graceful fallback
        parsed = {
            "report_type": "General",
            "report_date": None,
            "patient_name": None,
            "summary": response_text[:500] if response_text else "Unable to parse the report. Please try another file.",
            "metrics": [],
            "recommendations": {"diet": [], "lifestyle": [], "preventive": []},
            "disclaimer": "This analysis is for informational purposes only and is not a substitute for professional medical advice.",
        }
    # Normalize
    parsed.setdefault("metrics", [])
    parsed.setdefault("recommendations", {"diet": [], "lifestyle": [], "preventive": []})
    parsed.setdefault("summary", "")
    parsed.setdefault("report_type", "General")
    parsed.setdefault("disclaimer", "")
    for m in parsed["metrics"]:
        if m.get("severity") not in ("normal", "warning", "critical"):
            m["severity"] = "normal"
    return parsed


# -----------------------------
# Reports
# -----------------------------
@api.post("/reports/upload")
async def upload_report(
    file: UploadFile = File(...),
    language: str = Form("en"),
    user: dict = Depends(get_current_user),
):
    if language not in ("en", "hi"):
        language = "en"

    content = await file.read()
    if not content:
        raise HTTPException(status_code=400, detail="Empty file")
    if len(content) > 15 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="File too large (max 15MB)")

    filename = file.filename or "report"
    ftype = (file.content_type or "").lower()
    lower = filename.lower()

    if "pdf" in ftype or lower.endswith(".pdf"):
        raw_text = extract_text_from_pdf(content)
        kind = "pdf"
    elif any(lower.endswith(ext) for ext in (".png", ".jpg", ".jpeg", ".webp", ".bmp", ".tiff")) or ftype.startswith("image/"):
        raw_text = extract_text_from_image(content)
        kind = "image"
    else:
        raise HTTPException(status_code=400, detail="Unsupported file type. Upload PDF or image.")

    if not raw_text or len(raw_text) < 20:
        raise HTTPException(status_code=400, detail="Could not extract readable text from the file. Try a clearer scan.")

    try:
        analysis = await analyze_report_text(raw_text, language)
    except Exception as e:
        logger.exception("Analysis failed")
        raise HTTPException(status_code=500, detail=f"AI analysis failed: {e}")

    report = {
        "id": str(uuid.uuid4()),
        "user_id": user["id"],
        "filename": filename,
        "file_kind": kind,
        "language": language,
        "raw_text": raw_text[:20000],
        "analysis": analysis,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    await db.reports.insert_one(report)
    return {k: v for k, v in report.items() if k != "_id"}


@api.get("/reports")
async def list_reports(user: dict = Depends(get_current_user)):
    cursor = db.reports.find({"user_id": user["id"]}, {"_id": 0, "raw_text": 0}).sort("created_at", -1)
    items = await cursor.to_list(500)
    return items


@api.get("/reports/{report_id}")
async def get_report(report_id: str, user: dict = Depends(get_current_user)):
    rep = await db.reports.find_one({"id": report_id, "user_id": user["id"]}, {"_id": 0})
    if not rep:
        raise HTTPException(status_code=404, detail="Report not found")
    return rep


@api.delete("/reports/{report_id}")
async def delete_report(report_id: str, user: dict = Depends(get_current_user)):
    res = await db.reports.delete_one({"id": report_id, "user_id": user["id"]})
    if res.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Report not found")
    return {"ok": True}


# -----------------------------
# Dashboard trends
# -----------------------------
@api.get("/dashboard/summary")
async def dashboard_summary(user: dict = Depends(get_current_user)):
    cursor = db.reports.find({"user_id": user["id"]}, {"_id": 0, "raw_text": 0}).sort("created_at", 1)
    reports = await cursor.to_list(500)

    metrics_by_key: Dict[str, Dict[str, Any]] = {}
    severity_counts = {"normal": 0, "warning": 0, "critical": 0}
    latest_by_key: Dict[str, Dict[str, Any]] = {}

    for r in reports:
        created = r.get("created_at")
        analysis = r.get("analysis", {}) or {}
        for m in analysis.get("metrics", []) or []:
            key = m.get("key")
            if not key:
                continue
            val = m.get("value")
            if val is None:
                continue
            try:
                val = float(val)
            except Exception:
                continue
            sev = m.get("severity", "normal")
            if sev in severity_counts:
                severity_counts[sev] += 1
            entry = metrics_by_key.setdefault(
                key,
                {"key": key, "name": m.get("name", key), "unit": m.get("unit", ""), "points": []},
            )
            entry["points"].append({"date": created, "value": val, "severity": sev, "report_id": r["id"]})
            latest_by_key[key] = {
                "key": key,
                "name": m.get("name", key),
                "value": val,
                "unit": m.get("unit", ""),
                "severity": sev,
                "reference_range": m.get("reference_range", ""),
                "explanation": m.get("explanation", ""),
                "date": created,
            }

    return {
        "reports_count": len(reports),
        "severity_counts": severity_counts,
        "latest_metrics": list(latest_by_key.values()),
        "trends": list(metrics_by_key.values()),
    }


# -----------------------------
# ML Predictions — forecast next 3 months per metric
# -----------------------------
def _classify_severity(key: str, value: float) -> str:
    """Rule-based severity using common medical thresholds. Fallback: normal."""
    k = (key or "").lower()
    v = float(value)
    rules = {
        "fasting_blood_sugar": [(126, "critical"), (100, "warning")],
        "blood_sugar": [(126, "critical"), (100, "warning")],
        "glucose": [(126, "critical"), (100, "warning")],
        "hba1c": [(6.5, "critical"), (5.7, "warning")],
        "total_cholesterol": [(240, "critical"), (200, "warning")],
        "ldl_cholesterol": [(160, "critical"), (100, "warning")],
        "ldl": [(160, "critical"), (100, "warning")],
        "triglycerides": [(200, "critical"), (150, "warning")],
        "systolic_bp": [(140, "critical"), (120, "warning")],
        "diastolic_bp": [(90, "critical"), (80, "warning")],
        "blood_pressure": [(140, "critical"), (120, "warning")],
    }
    # range rules (too-low OR too-high)
    range_rules = {
        "hdl_cholesterol": {"low_critical": 30, "low_warning": 40},
        "hdl": {"low_critical": 30, "low_warning": 40},
        "hemoglobin": {"low_critical": 10, "low_warning": 12, "high_warning": 17, "high_critical": 18.5},
        "hgb": {"low_critical": 10, "low_warning": 12, "high_warning": 17, "high_critical": 18.5},
        "rbc": {"low_critical": 3.8, "low_warning": 4.2, "high_warning": 5.9, "high_critical": 6.5},
        "wbc": {"low_critical": 3.0, "low_warning": 4.0, "high_warning": 11.0, "high_critical": 15.0},
        "platelets": {"low_critical": 100, "low_warning": 150, "high_warning": 450, "high_critical": 600},
    }
    for rule_key, thresholds in rules.items():
        if rule_key in k:
            for threshold, sev in thresholds:
                if v >= threshold:
                    return sev
            return "normal"
    for rule_key, r in range_rules.items():
        if rule_key in k:
            if "low_critical" in r and v <= r["low_critical"]:
                return "critical"
            if "high_critical" in r and v >= r["high_critical"]:
                return "critical"
            if "low_warning" in r and v <= r["low_warning"]:
                return "warning"
            if "high_warning" in r and v >= r["high_warning"]:
                return "warning"
            return "normal"
    return "normal"


def _forecast_metric(points: List[Dict[str, Any]], horizon_days: List[int]) -> Dict[str, Any]:
    """Linear regression forecast over time. Returns historical + forecast arrays."""
    # Parse & sort by time
    parsed = []
    for p in points:
        try:
            d = datetime.fromisoformat(p["date"].replace("Z", "+00:00")) if isinstance(p["date"], str) else p["date"]
            parsed.append((d, float(p["value"])))
        except Exception:
            continue
    parsed.sort(key=lambda x: x[0])

    if not parsed:
        return {"history": [], "forecast": [], "trend": "stable", "confidence": 0.0, "model": "none"}

    t0 = parsed[0][0]
    xs = np.array([(d - t0).total_seconds() / 86400.0 for d, _ in parsed], dtype=float)
    ys = np.array([v for _, v in parsed], dtype=float)

    history = [
        {"date": d.isoformat(), "value": round(float(v), 3), "type": "history"}
        for d, v in parsed
    ]

    if len(parsed) == 1:
        # Not enough to fit — flat projection
        last_val = float(ys[0])
        forecast = []
        for h in horizon_days:
            fd = parsed[0][0] + timedelta(days=h)
            forecast.append({"date": fd.isoformat(), "value": round(last_val, 3), "type": "forecast"})
        return {
            "history": history,
            "forecast": forecast,
            "trend": "stable",
            "confidence": 0.0,
            "model": "flat (insufficient data)",
        }

    # Span between first & last observation — too tight a span can't extrapolate 90 days
    span_days = float(xs[-1] - xs[0])
    if span_days < 7.0:
        last_val = float(ys[-1])
        last_date = parsed[-1][0]
        forecast = []
        for h in horizon_days:
            fd = last_date + timedelta(days=h)
            forecast.append({"date": fd.isoformat(), "value": round(last_val, 3), "type": "forecast"})
        return {
            "history": history,
            "forecast": forecast,
            "trend": "stable",
            "confidence": 0.0,
            "model": "flat (insufficient data)",
        }

    # Linear fit: y = slope*x + intercept
    slope, intercept = np.polyfit(xs, ys, 1)
    y_pred = slope * xs + intercept
    ss_res = float(np.sum((ys - y_pred) ** 2))
    ss_tot = float(np.sum((ys - ys.mean()) ** 2))
    r2 = 1.0 - (ss_res / ss_tot) if ss_tot > 1e-9 else 1.0
    r2 = max(0.0, min(1.0, r2))

    last_date = parsed[-1][0]
    last_x = xs[-1]
    last_val = float(ys[-1])
    lower_bound = max(0.0, last_val * 0.3)
    upper_bound = last_val * 3.0 if last_val > 0 else 1.0
    forecast = []
    for h in horizon_days:
        fx = last_x + h
        fy = float(slope * fx + intercept)
        # Clamp to physiologically reasonable range (0.3x – 3x of latest)
        fy = max(lower_bound, min(upper_bound, fy))
        fd = last_date + timedelta(days=h)
        forecast.append({"date": fd.isoformat(), "value": round(fy, 3), "type": "forecast"})

    # Trend label — relative slope over history span
    mean_y = float(ys.mean()) if abs(float(ys.mean())) > 1e-9 else 1.0
    rel_change = (slope * span_days) / mean_y
    if rel_change > 0.05:
        trend = "rising"
    elif rel_change < -0.05:
        trend = "falling"
    else:
        trend = "stable"

    return {
        "history": history,
        "forecast": forecast,
        "trend": trend,
        "confidence": round(r2, 3),
        "model": "linear_regression",
    }


@api.get("/predictions")
async def predictions(user: dict = Depends(get_current_user)):
    """Forecast each tracked metric 1/2/3 months ahead using linear regression."""
    cursor = db.reports.find({"user_id": user["id"]}, {"_id": 0, "raw_text": 0}).sort("created_at", 1)
    reports = await cursor.to_list(500)

    metrics_by_key: Dict[str, Dict[str, Any]] = {}
    for r in reports:
        created = r.get("created_at")
        for m in (r.get("analysis", {}) or {}).get("metrics", []) or []:
            key = m.get("key")
            if not key:
                continue
            val = m.get("value")
            if val is None:
                continue
            try:
                val = float(val)
            except Exception:
                continue
            entry = metrics_by_key.setdefault(
                key,
                {
                    "key": key,
                    "name": m.get("name", key),
                    "unit": m.get("unit", ""),
                    "reference_range": m.get("reference_range", ""),
                    "points": [],
                },
            )
            entry["points"].append({"date": created, "value": val})
            # Keep most recent metadata
            entry["name"] = m.get("name", entry["name"])
            entry["unit"] = m.get("unit", entry["unit"]) or entry["unit"]
            entry["reference_range"] = m.get("reference_range", entry["reference_range"]) or entry["reference_range"]

    horizon = [30, 60, 90]  # 1, 2, 3 months
    results = []
    for key, entry in metrics_by_key.items():
        fc = _forecast_metric(entry["points"], horizon)
        # Severity on the latest forecast value
        future_val = fc["forecast"][-1]["value"] if fc["forecast"] else None
        latest_val = entry["points"][-1]["value"] if entry["points"] else None
        results.append({
            "key": key,
            "name": entry["name"],
            "unit": entry["unit"],
            "reference_range": entry["reference_range"],
            "data_points": len(entry["points"]),
            "history": fc["history"],
            "forecast": fc["forecast"],
            "trend": fc["trend"],
            "confidence": fc["confidence"],
            "model": fc["model"],
            "latest_value": round(float(latest_val), 3) if latest_val is not None else None,
            "latest_severity": _classify_severity(key, latest_val) if latest_val is not None else "normal",
            "predicted_value": future_val,
            "predicted_severity": _classify_severity(key, future_val) if future_val is not None else "normal",
        })

    # Sort by data_points desc then name
    results.sort(key=lambda x: (-x["data_points"], x["name"].lower()))
    return {
        "reports_count": len(reports),
        "horizon_days": horizon,
        "metrics": results,
    }


# -----------------------------
# Chatbot
# -----------------------------
@api.post("/chat")
async def chat(body: ChatIn, user: dict = Depends(get_current_user)):
    language = user.get("language", "en")
    lang_name = _language_name(language)

    context_text = ""
    if body.report_id:
        rep = await db.reports.find_one({"id": body.report_id, "user_id": user["id"]}, {"_id": 0})
        if rep:
            analysis = rep.get("analysis", {})
            context_text = f"\n\n[Report Context]\nType: {analysis.get('report_type', 'N/A')}\nSummary: {analysis.get('summary', '')}\nMetrics: {json.dumps(analysis.get('metrics', []), ensure_ascii=False)[:3000]}\n"
    else:
        # Latest report context
        latest = await db.reports.find_one({"user_id": user["id"]}, {"_id": 0}, sort=[("created_at", -1)])
        if latest:
            a = latest.get("analysis", {})
            context_text = f"\n\n[Latest Report Context]\nType: {a.get('report_type', 'N/A')}\nSummary: {a.get('summary', '')}\nMetrics: {json.dumps(a.get('metrics', []), ensure_ascii=False)[:2000]}\n"

    session_id = body.session_id or f"chat-{user['id']}"
    system = CHAT_SYSTEM_PROMPT.format(language_name=lang_name) + context_text

    
    prompt = f"""
    {system}

    User: {body.message}
    """
    try:
        models = gemini_client.models.list()

        model_name = None
        for m in models:
            if "gemini" in m.name:
                model_name = m.name
                break

        response = gemini_client.models.generate_content(
            model=model_name,
            contents=prompt
        )

        reply = response.text

        
    except Exception as e:
        logger.exception("Chat failed")
        raise HTTPException(status_code=500, detail=f"Chat failed: {e}")

    # Persist
    msg_doc = {
        "id": str(uuid.uuid4()),
        "user_id": user["id"],
        "session_id": session_id,
        "user_message": body.message,
        "assistant_message": reply,
        "report_id": body.report_id,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    await db.chat_messages.insert_one(msg_doc)
    return {"reply": reply, "session_id": session_id, "message_id": msg_doc["id"]}


@api.get("/chat/history")
async def chat_history(session_id: Optional[str] = None, user: dict = Depends(get_current_user)):
    q = {"user_id": user["id"]}
    if session_id:
        q["session_id"] = session_id
    cursor = db.chat_messages.find(q, {"_id": 0}).sort("created_at", 1).limit(200)
    return await cursor.to_list(200)


# -----------------------------
# Health
# -----------------------------
@api.get("/")
async def root():
    return {"service": "HealthLens API", "status": "ok"}


app.include_router(api)


# -----------------------------
# Startup
# -----------------------------
@app.on_event("startup")
async def on_startup():
    await db.users.create_index("email", unique=True)
    await db.users.create_index("id", unique=True)
    await db.reports.create_index([("user_id", 1), ("created_at", -1)])
    await db.reports.create_index("id", unique=True)
    await db.chat_messages.create_index([("user_id", 1), ("created_at", 1)])

    admin_email = os.environ.get("ADMIN_EMAIL", "admin@healthlens.app").lower()
    admin_password = os.environ.get("ADMIN_PASSWORD", "admin123")
    existing = await db.users.find_one({"email": admin_email})
    if not existing:
        await db.users.insert_one({
            "id": str(uuid.uuid4()),
            "name": "Admin",
            "email": admin_email,
            "password_hash": hash_password(admin_password),
            "role": "admin",
            "language": "en",
            "created_at": datetime.now(timezone.utc).isoformat(),
        })
    elif not verify_password(admin_password, existing["password_hash"]):
        await db.users.update_one({"email": admin_email}, {"$set": {"password_hash": hash_password(admin_password)}})

    logger.info("HealthLens startup complete")


@app.on_event("shutdown")
async def on_shutdown():
    client.close()
