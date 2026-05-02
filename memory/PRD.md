# HealthLens — Product Requirements Document

## Problem Statement
Multi-page healthcare web app that lets users upload medical PDFs / images, extracts key health metrics via OCR + AI, and presents them in plain language (English / Hindi). Must include JWT auth, dashboard with trends, severity indicators, personalized recommendations, Gemini-powered chatbot, and MongoDB-backed history.

## Architecture
- **Backend**: FastAPI (`/app/backend/server.py`) + MongoDB (Motor) + bcrypt/JWT + pytesseract + PyMuPDF + `emergentintegrations.llm.chat` (Gemini 3 Flash).
- **Frontend**: React 19 + React Router 7 + Tailwind + Shadcn/Radix + Recharts + Framer Motion + Phosphor Icons.
- **Auth**: JWT in httpOnly cookie + `Authorization: Bearer` fallback (stored in localStorage `hl_token`).
- **AI**: Gemini 3 Flash via Emergent LLM universal key (`EMERGENT_LLM_KEY`).
- **Languages**: English + Hindi (client-side dictionary in `lib/i18n.js`, also passed to backend for analysis language).

## User Personas
1. **Health-conscious adults** without a medical background who need to understand their lab reports.
2. **Family caregivers** translating reports for elderly relatives (often in Hindi).
3. **Chronic condition patients** tracking sugar / BP / cholesterol trends over time.

## Core Requirements (Static)
- Upload PDFs / images (≤15 MB).
- OCR + AI extraction of structured metrics with severity (normal/warning/critical).
- Trend charts per metric across reports.
- Personalized diet / lifestyle / preventive recommendations.
- Bilingual UI and insights.
- JWT auth with per-user data isolation.
- Contextual chatbot grounded in latest report.

## What's Been Implemented (2026-05-02)
- ✅ JWT signup / login / me / logout / language-update endpoints.
- ✅ `/api/reports/upload` — PyMuPDF text + pytesseract OCR fallback, Gemini structured analysis.
- ✅ `/api/reports` list / get / delete.
- ✅ `/api/dashboard/summary` — severity counts, latest metrics, trend arrays.
- ✅ `/api/chat` + `/api/chat/history` — Gemini chatbot with latest-report context.
- ✅ Pages: Landing (bento hero), Login, Signup, Dashboard (stats + line chart trends), Upload (drag-drop), Reports list, Report detail (metrics + recommendations), Chatbot.
- ✅ Sage-green / bone-white / terracotta theme; Outfit + Work Sans typography.
- ✅ Language toggle (EN ⇄ HI) everywhere.
- ✅ `data-testid` on every interactive + critical element.
- ✅ Testing agent: 16/16 backend pytest pass + end-to-end UI flow verified.

## Backlog (Prioritized)
### P0
- None.

### P1
- Forgot-password flow (`/auth/forgot-password` + `/auth/reset-password`).
- Rate limiting / brute-force lockout on login.
- Shareable read-only report link.

### P2
- Export report analysis as PDF.
- Multi-report compare view.
- Email reminders for re-testing cadence (abnormal metrics).
- Split `server.py` into routers (auth / reports / chat) + services/ module.
- PWA + mobile offline cache.

## Next Tasks
- Collect user feedback on analysis quality in Hindi specifically.
- Add forgot-password flow when requested.
- Add simple landing CTA A/B to measure sign-up conversion.

## Test Credentials
See `/app/memory/test_credentials.md`.
