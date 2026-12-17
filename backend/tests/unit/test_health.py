from fastapi.testclient import TestClient

from portad_backend import main as backend_main
from portad_backend.config.settings import settings
from portad_backend.db.session import DatabaseConnectionError
from portad_backend.main import app

client = TestClient(app)


def test_health_endpoint(monkeypatch):
    monkeypatch.setattr(settings, "database_url", None)
    response = client.get("/healthz")

    assert response.status_code == 200
    assert response.json() == {
        "status": "ok",
        "service": "portad-backend",
    }


def test_readiness_endpoint(monkeypatch):
    monkeypatch.setattr(backend_main, "check_database_readiness", lambda: None)

    response = client.get("/readyz")

    assert response.status_code == 200
    assert response.json() == {
        "status": "ready",
        "service": "portad-backend",
    }


def test_readiness_fails_safely_when_unconfigured(monkeypatch):
    monkeypatch.setattr(settings, "database_url", None)

    response = client.get("/readyz")

    assert response.status_code == 503
    assert response.json()["error"]["code"] == "SERVICE_UNAVAILABLE"


def test_readiness_hides_credentials_when_database_unavailable(monkeypatch):
    secret = "super-secret-db-password"
    monkeypatch.setattr(
        settings,
        "database_url",
        f"postgresql://portad_user:{secret}@127.0.0.1:59999/portad_db",
    )

    def fail_check() -> None:
        raise DatabaseConnectionError("Database readiness check failed.")

    monkeypatch.setattr(backend_main, "check_database_readiness", fail_check)

    response = client.get("/readyz")

    assert response.status_code == 503
    assert response.json()["error"]["code"] == "SERVICE_UNAVAILABLE"
    assert secret not in response.text
    assert "portad_user" not in response.text
