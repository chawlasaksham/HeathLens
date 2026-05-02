# 🩺 HealthLens

> **Understand your health reports in plain language.**
> Upload any blood report or diagnostic PDF. HealthLens extracts the metrics, flags what matters with severity indicators, forecasts the next 3 months with a built-in ML model, and explains everything in English or Hindi — plus a Gemini-powered chatbot that answers questions about your reports.

---

## ✨ Features

| | |
|---|---|
| 📄 **Smart report analysis** | OCR (Tesseract + PyMuPDF) extracts text from PDFs / images; Gemini 3 Flash returns structured metrics |
| 🚨 **Severity indicators** | Color-coded `Normal` / `Warning` / `Critical` based on standard medical thresholds |
| 📊 **Trends dashboard** | All metric trends shown at once with history + forecast on every chart |
| 🤖 **3-month ML forecast** | Linear-regression model projects RBC, BP, sugar, cholesterol, etc. 1/2/3 months ahead |
| 💡 **Personalized recommendations** | AI-generated diet, lifestyle, and preventive suggestions per report |
| 💬 **Contextual chatbot** | Gemini chat grounded in the user's latest report |
| 🌐 **Bilingual** | English ⇄ हिन्दी toggle across the whole app *and* the analysis output |
| 🔐 **JWT authentication** | Email/password signup-login, bcrypt-hashed, httpOnly cookie + Bearer fallback |
| 🗂️ **Per-user history** | Reports stored in MongoDB, isolated by user |

---

## 🧰 Tech stack

**Backend** — FastAPI · MongoDB (Motor) · PyJWT · bcrypt · Pytesseract · PyMuPDF · NumPy · `emergentintegrations` (Gemini 3 Flash)

**Frontend** — React 19 · React Router 7 · TailwindCSS · Shadcn/Radix UI · Recharts · Framer Motion · Phosphor Icons

---

## 📁 Project structure

```
HealthLens/
├── backend/
│   ├── server.py               # FastAPI app (auth, reports, predictions, chat)
│   ├── requirements.txt
│   └── .env                    # local secrets (NOT committed)
├── frontend/
│   ├── src/
│   │   ├── App.js              # routes
│   │   ├── pages/              # Landing, Login, Signup, Dashboard, Upload, Reports, ReportDetail, Trends, Chatbot
│   │   ├── components/         # Layout, ProtectedRoute, SeverityBadge, ui/ (shadcn)
│   │   ├── contexts/           # AuthContext, LanguageContext
│   │   └── lib/                # api.js, i18n.js
│   ├── package.json
│   └── .env                    # REACT_APP_BACKEND_URL etc.
├── .vscode/                    # recommended editor settings
└── README.md
```

---

## ✅ Prerequisites

Install these on your machine **once**:

| Tool | Version | Notes |
|---|---|---|
| **Python** | 3.11+ | `python3 --version` |
| **Node.js** | 18+ | `node --version` |
| **Yarn** | 1.22+ | `npm i -g yarn` (do **not** use `npm install` here — use yarn) |
| **MongoDB Community** | 6.0+ | Local Mongo on `mongodb://localhost:27017`, or MongoDB Atlas connection string |
| **Tesseract OCR** | 5+ | Required for image OCR |
| **Poppler** | latest | Required by `pdf2image` (already used internally; safe to install) |

### Installing system dependencies

**macOS (Homebrew)**
```bash
brew install tesseract poppler mongodb-community
brew services start mongodb-community
```

**Ubuntu / Debian / WSL**
```bash
sudo apt-get update
sudo apt-get install -y tesseract-ocr poppler-utils
# MongoDB: follow https://www.mongodb.com/docs/manual/administration/install-on-linux/
sudo systemctl start mongod
```

**Windows**
1. Tesseract: download installer from https://github.com/UB-Mannheim/tesseract/wiki and add the install path (e.g. `C:\Program Files\Tesseract-OCR`) to your `PATH`.
2. Poppler: https://github.com/oschwartz10612/poppler-windows/releases — extract and add `bin/` to `PATH`.
3. MongoDB: https://www.mongodb.com/try/download/community — install as a Windows service.

Verify everything:
```bash
tesseract --version
node --version
python3 --version
mongosh --eval "db.runCommand({ping:1})"
```

---

## 🚀 Quick start (5 minutes)

### 1. Clone & open in VS Code
```bash
git clone <your-repo-url> healthlens
cd healthlens
code .
```

### 2. Backend setup
```bash
cd backend
python3 -m venv .venv
# macOS/Linux:
source .venv/bin/activate
# Windows (PowerShell):
.venv\Scripts\Activate.ps1

pip install -r requirements.txt
```

Create `backend/.env` (copy from `.env.example`):
```env
MONGO_URL="mongodb://localhost:27017"
DB_NAME="healthlens_db"
CORS_ORIGINS="http://localhost:3000"

# Generate with: python3 -c "import secrets;print(secrets.token_hex(32))"
JWT_SECRET="<paste-64-char-hex-here>"

ADMIN_EMAIL="admin@healthlens.app"
ADMIN_PASSWORD="admin123"

# Universal LLM key — works with OpenAI / Anthropic / Gemini via emergentintegrations
EMERGENT_LLM_KEY="<your-emergent-llm-key>"
```

> **EMERGENT_LLM_KEY**: ask your Emergent admin or grab it from the Emergent dashboard → Profile → Universal Key. If you'd rather use your own Google Gemini API key directly, install `google-generativeai` and swap the `LlmChat` calls in `server.py`.

Run the backend:
```bash
# from /backend with venv active
uvicorn server:app --reload --host 0.0.0.0 --port 8001
```

You should see `Uvicorn running on http://0.0.0.0:8001` and `HealthLens startup complete`.

Smoke test it:
```bash
curl http://localhost:8001/api/
# {"service":"HealthLens API","status":"ok"}
```

### 3. Frontend setup
Open a **new terminal** in VS Code:
```bash
cd frontend
yarn install
```

Create `frontend/.env`:
```env
REACT_APP_BACKEND_URL=http://localhost:8001
WDS_SOCKET_PORT=0
```

> The frontend always calls `${REACT_APP_BACKEND_URL}/api/...`. In production this is your public URL; locally it's `http://localhost:8001`.

Run the frontend:
```bash
yarn start
```

The dev server opens **http://localhost:3000** automatically.

### 4. Sign up & try it
1. Click **Get started**, create an account.
2. Go to **Upload report** and drop any lab-report PDF or photo.
3. Open **Trends & forecast** to see all your metric forecasts at once.
4. Open **Assistant** to chat with the AI about your report.

Default admin credentials (from `.env`): `admin@healthlens.app` / `admin123`.

---

## 🆚 Recommended VS Code setup

Install these extensions (you'll be prompted automatically thanks to `.vscode/extensions.json`):

- **Python** (`ms-python.python`)
- **Pylance** (`ms-python.vscode-pylance`)
- **Ruff** (`charliermarsh.ruff`)
- **ESLint** (`dbaeumer.vscode-eslint`)
- **Tailwind CSS IntelliSense** (`bradlc.vscode-tailwindcss`)
- **Prettier** (`esbenp.prettier-vscode`)
- **MongoDB for VS Code** (`mongodb.mongodb-vscode`) — optional
- **REST Client** (`humao.rest-client`) — optional, for quick API tests

### Run both servers from VS Code
Open the **Run and Debug** panel (⇧⌘D / Ctrl+Shift+D) → there are two ready-made configurations:

- **🐍 Backend (FastAPI)** — runs `uvicorn server:app --reload` on port 8001
- **⚛️ Frontend (React)** — runs `yarn start` on port 3000

Or use the integrated terminals: `Terminal → Split Terminal`, run backend in one, frontend in the other.

---

## 🔌 API quick reference

All endpoints prefixed with `/api`. Auth via httpOnly cookie OR `Authorization: Bearer <token>` header.

| Method | Path | Description |
|---|---|---|
| `POST` | `/auth/register` | `{name, email, password, language}` → user + token |
| `POST` | `/auth/login` | `{email, password}` → user + token |
| `POST` | `/auth/logout` | clears cookie |
| `GET` | `/auth/me` | current user |
| `PATCH` | `/auth/language` | `{language: "en" | "hi"}` |
| `POST` | `/reports/upload` | multipart: `file`, `language` → analyzed report |
| `GET` | `/reports` | list user's reports |
| `GET` | `/reports/:id` | full report |
| `DELETE` | `/reports/:id` | remove report |
| `GET` | `/dashboard/summary` | counts + latest metrics |
| `GET` | `/predictions` | history + 1/2/3-month forecast per metric |
| `POST` | `/chat` | `{message, report_id?, session_id?}` → reply |
| `GET` | `/chat/history?session_id=` | past messages |

Try it:
```bash
# Login
curl -X POST http://localhost:8001/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@healthlens.app","password":"admin123"}'

# Upload a report (replace TOKEN)
curl -X POST http://localhost:8001/api/reports/upload \
  -H "Authorization: Bearer TOKEN" \
  -F "file=@/path/to/report.pdf" \
  -F "language=en"
```

---

## 🧪 Tests

```bash
# Backend
cd backend
pytest

# Frontend lint
cd frontend
yarn eslint src --ext .js,.jsx
```

---

## 🛠️ Troubleshooting

| Symptom | Fix |
|---|---|
| `ModuleNotFoundError: No module named 'emergentintegrations'` | `pip install emergentintegrations --extra-index-url https://d33sy5i8bnduwe.cloudfront.net/simple/` |
| `pytesseract.TesseractNotFoundError` | Install Tesseract (see Prerequisites). On Windows also set `pytesseract.pytesseract.tesseract_cmd = r"C:\Program Files\Tesseract-OCR\tesseract.exe"` near the top of `server.py`. |
| `pymongo.errors.ServerSelectionTimeoutError` | MongoDB isn't running. Start it (`brew services start mongodb-community`, `sudo systemctl start mongod`, or the Windows service). |
| Frontend shows network errors | Check `REACT_APP_BACKEND_URL` matches the running backend, restart `yarn start` after editing `.env`. |
| `CORS` errors in browser console | Make sure `CORS_ORIGINS` in `backend/.env` includes `http://localhost:3000` (or use `*`). |
| Port already in use | `lsof -i :8001` / `:3000` and kill the offender, or change the port. |
| Gemini calls return 401 | `EMERGENT_LLM_KEY` missing or invalid in `backend/.env`. |
| Hindi characters look broken | Ensure your editor + terminal are UTF-8. Browser is fine — fonts are loaded via Google Fonts. |

---

## 📦 Production build

**Backend** — any ASGI host (uvicorn / gunicorn / fly.io / Railway / Render). Set the same env vars; flip `secure=False` to `secure=True` on the cookie when serving over HTTPS (in `server.py` `set_cookie` calls).

**Frontend**
```bash
cd frontend
yarn build
# Outputs static files to frontend/build/
```

Serve `frontend/build/` from any static host and point it at your deployed backend via `REACT_APP_BACKEND_URL`.

---

## 🤝 Contributing / extending

- Backend is one file (`server.py`) for simplicity — split into routers if you grow past ~1000 lines.
- All shadcn/ui primitives live under `frontend/src/components/ui/` — extend, don't reinvent.
- Every interactive element has a `data-testid` for end-to-end testing.
- Add new languages in `frontend/src/lib/i18n.js` and the `_language_name` helper in `server.py`.

---

## ⚠️ Disclaimer

HealthLens is **not** a medical device and does **not** provide medical advice, diagnosis, or treatment. The AI analysis and forecasts are informational only — always consult a licensed clinician for medical decisions.

---

## 📄 License

MIT — do whatever you want, just don't blame us.
