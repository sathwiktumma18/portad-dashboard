from fastapi.testclient import TestClient

from portad_backend.main import app

client = TestClient(app)


def test_health_endpoint():
    response = client.get("/healthz")

    assert response.status_code == 200
    assert response.json() == {
        "status": "healthy",
        "service": "portad-backend",
    }


def test_readiness_endpoint():
    response = client.get("/readyz")

    assert response.status_code == 200
    assert response.json() == {
        "status": "ready",
        "service": "portad-backend",
    }
