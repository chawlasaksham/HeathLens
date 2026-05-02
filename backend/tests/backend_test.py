"""HealthLens backend regression tests (pytest).

Covers: auth (register/login/me/language/logout), reports (upload/list/get/delete),
dashboard summary, chat + history.
"""
import os
import time
import uuid
import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL", "https://report-insights-14.preview.emergentagent.com").rstrip("/")
API = f"{BASE_URL}/api"
SAMPLE_PDF = "/tmp/sample_report.pdf"


# ---------------- fixtures ----------------
@pytest.fixture(scope="session")
def session():
    s = requests.Session()
    s.headers.update({"Accept": "application/json"})
    return s


@pytest.fixture(scope="session")
def test_user():
    uid = uuid.uuid4().hex[:8]
    return {
        "name": f"TEST User {uid}",
        "email": f"test_{uid}@healthlens.app",
        "password": "Test1234!",
        "language": "en",
    }


@pytest.fixture(scope="session")
def auth(session, test_user):
    r = session.post(f"{API}/auth/register", json=test_user, timeout=30)
    assert r.status_code == 200, f"register failed: {r.status_code} {r.text}"
    data = r.json()
    assert "token" in data and data["email"] == test_user["email"]
    return {"token": data["token"], "user": data, "headers": {"Authorization": f"Bearer {data['token']}"}}


@pytest.fixture(scope="session")
def demo_auth(session):
    # Demo already existed per task context; fall back to register if missing
    r = session.post(f"{API}/auth/login", json={"email": "demo@healthlens.app", "password": "Demo1234!"}, timeout=30)
    if r.status_code != 200:
        pytest.skip("demo user not available")
    return {"token": r.json()["token"], "headers": {"Authorization": f"Bearer {r.json()['token']}"}}


# ---------------- Auth ----------------
class TestAuth:
    def test_health_root(self, session):
        r = session.get(f"{API}/", timeout=15)
        assert r.status_code == 200
        assert r.json().get("status") == "ok"

    def test_register_duplicate_fails(self, session, test_user, auth):
        r = session.post(f"{API}/auth/register", json=test_user, timeout=15)
        assert r.status_code == 400

    def test_login_success(self, session, test_user):
        r = session.post(f"{API}/auth/login", json={"email": test_user["email"], "password": test_user["password"]}, timeout=15)
        assert r.status_code == 200
        assert r.json()["email"] == test_user["email"]
        assert "access_token" in r.cookies.get_dict() or "token" in r.json()

    def test_login_wrong_password(self, session, test_user):
        r = session.post(f"{API}/auth/login", json={"email": test_user["email"], "password": "wrong"}, timeout=15)
        assert r.status_code == 401

    def test_me_with_bearer(self, session, auth, test_user):
        r = session.get(f"{API}/auth/me", headers=auth["headers"], timeout=15)
        assert r.status_code == 200
        assert r.json()["email"] == test_user["email"]
        # No password hash leaks
        assert "password_hash" not in r.json()

    def test_me_unauth(self, session):
        r = requests.get(f"{API}/auth/me", timeout=15)
        assert r.status_code == 401

    def test_update_language(self, session, auth):
        r = session.patch(f"{API}/auth/language", json={"language": "hi"}, headers=auth["headers"], timeout=15)
        assert r.status_code == 200
        assert r.json()["language"] == "hi"
        # verify persistence
        me = session.get(f"{API}/auth/me", headers=auth["headers"], timeout=15)
        assert me.json()["language"] == "hi"
        # reset to en
        session.patch(f"{API}/auth/language", json={"language": "en"}, headers=auth["headers"], timeout=15)

    def test_logout(self, session, auth):
        r = session.post(f"{API}/auth/logout", headers=auth["headers"], timeout=15)
        assert r.status_code == 200
        assert r.json().get("ok") is True


# ---------------- Reports ----------------
class TestReports:
    report_id = None

    def test_upload_report_pdf(self, session, auth):
        assert os.path.exists(SAMPLE_PDF), "sample pdf missing"
        with open(SAMPLE_PDF, "rb") as f:
            files = {"file": ("sample_report.pdf", f, "application/pdf")}
            data = {"language": "en"}
            r = session.post(f"{API}/reports/upload", files=files, data=data, headers=auth["headers"], timeout=120)
        assert r.status_code == 200, f"upload failed {r.status_code}: {r.text[:500]}"
        body = r.json()
        assert "id" in body
        assert "analysis" in body
        assert "summary" in body["analysis"]
        assert isinstance(body["analysis"].get("metrics"), list)
        assert isinstance(body["analysis"].get("recommendations"), dict)
        TestReports.report_id = body["id"]

    def test_list_reports(self, session, auth):
        r = session.get(f"{API}/reports", headers=auth["headers"], timeout=30)
        assert r.status_code == 200
        items = r.json()
        assert isinstance(items, list)
        assert any(it["id"] == TestReports.report_id for it in items)
        # raw_text should not be in list view
        assert all("raw_text" not in it for it in items)

    def test_get_report(self, session, auth):
        assert TestReports.report_id, "no report id from upload"
        r = session.get(f"{API}/reports/{TestReports.report_id}", headers=auth["headers"], timeout=30)
        assert r.status_code == 200
        data = r.json()
        assert data["id"] == TestReports.report_id
        assert "analysis" in data

    def test_get_report_unauth_scope(self):
        # use a separate session/user so cookies don't pollute main session
        other = requests.Session()
        uid = uuid.uuid4().hex[:8]
        reg = other.post(f"{API}/auth/register", json={
            "name": "OtherUser", "email": f"other_{uid}@x.com", "password": "Test1234!", "language": "en"
        }, timeout=30)
        assert reg.status_code == 200
        hdrs = {"Authorization": f"Bearer {reg.json()['token']}"}
        if TestReports.report_id:
            # use plain requests (no cookies from main session)
            r = requests.get(f"{API}/reports/{TestReports.report_id}", headers=hdrs, timeout=15)
            assert r.status_code == 404

    def test_upload_unsupported(self, session, auth):
        files = {"file": ("note.txt", b"hello world body content", "text/plain")}
        r = session.post(f"{API}/reports/upload", files=files, data={"language": "en"}, headers=auth["headers"], timeout=30)
        assert r.status_code in (400, 415)


# ---------------- Dashboard ----------------
class TestDashboard:
    def test_summary_structure(self, session, auth):
        r = session.get(f"{API}/dashboard/summary", headers=auth["headers"], timeout=30)
        assert r.status_code == 200
        d = r.json()
        for k in ("reports_count", "severity_counts", "latest_metrics", "trends"):
            assert k in d
        assert d["reports_count"] >= 1
        assert set(d["severity_counts"].keys()) == {"normal", "warning", "critical"}
        assert isinstance(d["latest_metrics"], list)
        assert isinstance(d["trends"], list)


# ---------------- Chat ----------------
class TestChat:
    def test_chat_send_and_persist(self, session, auth):
        payload = {"message": "Summarize my latest blood sugar briefly."}
        r = session.post(f"{API}/chat", json=payload, headers=auth["headers"], timeout=60)
        assert r.status_code == 200, f"chat failed: {r.text[:400]}"
        data = r.json()
        assert data.get("reply")
        assert data.get("session_id")
        time.sleep(1)
        h = session.get(f"{API}/chat/history", headers=auth["headers"], timeout=30)
        assert h.status_code == 200
        hist = h.json()
        assert isinstance(hist, list)
        assert any(m.get("user_message") == payload["message"] for m in hist)


# ---------------- Cleanup (runs last) ----------------
class TestZCleanup:
    def test_delete_report(self, session, auth):
        if not TestReports.report_id:
            pytest.skip("no report to delete")
        r = session.delete(f"{API}/reports/{TestReports.report_id}", headers=auth["headers"], timeout=30)
        assert r.status_code == 200
        g = session.get(f"{API}/reports/{TestReports.report_id}", headers=auth["headers"], timeout=15)
        assert g.status_code == 404
