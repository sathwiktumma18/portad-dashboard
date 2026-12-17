from fastapi.testclient import TestClient
from sqlalchemy import text
from sqlalchemy.orm import Session

from portad_backend.config.settings import settings
from portad_backend.main import app


def test_postgres_session_select_1(postgres_session: Session):
    result = postgres_session.execute(text("SELECT 1")).scalar_one()
    assert result == 1


def test_readyz_succeeds_against_postgres(postgres_test_url: str, monkeypatch):
    monkeypatch.setattr(settings, "database_url", postgres_test_url)

    response = TestClient(app).get("/readyz")

    assert response.status_code == 200
    assert response.json() == {
        "status": "ready",
        "service": "portad-backend",
    }
