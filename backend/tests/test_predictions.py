"""Tests for /api/predictions ML forecast endpoint (HealthLens iteration 2)."""
import os
import requests
import pytest

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL", "https://report-insights-14.preview.emergentagent.com").rstrip("/")
API = f"{BASE_URL}/api"


@pytest.fixture(scope="module")
def demo_headers():
    s = requests.Session()
    r = s.post(f"{API}/auth/login", json={"email": "demo@healthlens.app", "password": "Demo1234!"}, timeout=30)
    if r.status_code != 200:
        pytest.skip(f"demo user login failed: {r.status_code} {r.text[:200]}")
    return {"Authorization": f"Bearer {r.json()['token']}"}


def test_predictions_unauth():
    r = requests.get(f"{API}/predictions", timeout=15)
    assert r.status_code == 401


def test_predictions_demo_shape(demo_headers):
    r = requests.get(f"{API}/predictions", headers=demo_headers, timeout=30)
    assert r.status_code == 200, r.text[:400]
    body = r.json()
    assert "reports_count" in body
    assert body["horizon_days"] == [30, 60, 90]
    assert isinstance(body["metrics"], list)
    assert body["reports_count"] >= 1


def test_predictions_metric_fields(demo_headers):
    r = requests.get(f"{API}/predictions", headers=demo_headers, timeout=30)
    assert r.status_code == 200
    metrics = r.json()["metrics"]
    if not metrics:
        pytest.skip("demo user has no metrics with numeric values")
    required = {
        "key", "name", "unit", "reference_range", "data_points",
        "history", "forecast", "trend", "confidence", "model",
        "latest_value", "latest_severity", "predicted_value", "predicted_severity",
    }
    for m in metrics:
        missing = required - set(m.keys())
        assert not missing, f"metric {m.get('key')} missing fields {missing}"
        assert m["trend"] in ("rising", "falling", "stable")
        assert 0.0 <= m["confidence"] <= 1.0
        assert m["latest_severity"] in ("normal", "warning", "critical")
        assert m["predicted_severity"] in ("normal", "warning", "critical")
        assert isinstance(m["history"], list)
        assert isinstance(m["forecast"], list)
        # forecast must have 3 entries (1/2/3 months) when there is data
        if m["data_points"] >= 1:
            assert len(m["forecast"]) == 3
        # model is one of the two known values
        assert m["model"] in ("linear_regression", "flat (insufficient data)", "none")


def test_predictions_linear_regression_runs_for_demo(demo_headers):
    """Demo user has 2 reports ~60 days apart -> at least one metric should use linear_regression."""
    r = requests.get(f"{API}/predictions", headers=demo_headers, timeout=30)
    assert r.status_code == 200
    metrics = r.json()["metrics"]
    if len(metrics) == 0:
        pytest.skip("no metrics for demo user")
    models = {m["model"] for m in metrics}
    # At minimum the data_points should be >= 2 for some metrics
    has_multi = any(m["data_points"] >= 2 for m in metrics)
    if has_multi:
        assert "linear_regression" in models, f"expected linear_regression model in {models}"


def test_predictions_clamping(demo_headers):
    """Forecast values must be clamped between 0.3x and 3x of latest_value (when latest>0)."""
    r = requests.get(f"{API}/predictions", headers=demo_headers, timeout=30)
    assert r.status_code == 200
    for m in r.json()["metrics"]:
        if m["model"] != "linear_regression":
            continue
        lv = m.get("latest_value")
        if lv is None or lv <= 0:
            continue
        for fp in m["forecast"]:
            v = fp["value"]
            assert v >= max(0.0, lv * 0.3) - 1e-6, f"{m['key']} forecast {v} below clamp lower"
            assert v <= lv * 3.0 + 1e-6, f"{m['key']} forecast {v} above clamp upper"


def test_predictions_flat_for_single_point():
    """Fresh user with 1 report -> all metrics use flat model."""
    import uuid as _uuid
    s = requests.Session()
    uid = _uuid.uuid4().hex[:8]
    reg = s.post(f"{API}/auth/register", json={
        "name": "FreshPred", "email": f"freshpred_{uid}@hl.com",
        "password": "Test1234!", "language": "en"
    }, timeout=30)
    assert reg.status_code == 200
    hdrs = {"Authorization": f"Bearer {reg.json()['token']}"}
    sample = "/tmp/sample_report.pdf"
    if not os.path.exists(sample):
        pytest.skip("sample pdf not present")
    with open(sample, "rb") as f:
        up = requests.post(f"{API}/reports/upload",
                           files={"file": ("sample_report.pdf", f, "application/pdf")},
                           data={"language": "en"}, headers=hdrs, timeout=120)
    assert up.status_code == 200, up.text[:300]
    r = requests.get(f"{API}/predictions", headers=hdrs, timeout=30)
    assert r.status_code == 200
    metrics = r.json()["metrics"]
    assert len(metrics) >= 1
    for m in metrics:
        assert m["data_points"] == 1
        assert m["model"] == "flat (insufficient data)"
        # forecast value equals latest_value (flat)
        assert m["forecast"][-1]["value"] == m["latest_value"]
        assert m["trend"] == "stable"
