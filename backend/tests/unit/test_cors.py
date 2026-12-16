from fastapi.testclient import TestClient

from portad_backend.main import app

client = TestClient(app)


def test_cors_allows_local_dashboard_origin():
    response = client.options(
        "/api/v1/capabilities",
        headers={
            "Origin": "http://localhost:3000",
            "Access-Control-Request-Method": "GET",
            "Access-Control-Request-Headers": "authorization",
        },
    )

    assert response.status_code == 200
    assert response.headers["access-control-allow-origin"] == ("http://localhost:3000")
    assert "authorization" in response.headers["access-control-allow-headers"].lower()


def test_cors_allows_production_dashboard_origin():
    response = client.options(
        "/api/v1/capabilities",
        headers={
            "Origin": "https://portad.vishmuka.in",
            "Access-Control-Request-Method": "GET",
            "Access-Control-Request-Headers": "authorization",
        },
    )

    assert response.status_code == 200
    assert response.headers["access-control-allow-origin"] == (
        "https://portad.vishmuka.in"
    )


def test_cors_rejects_unapproved_origin():
    response = client.options(
        "/api/v1/capabilities",
        headers={
            "Origin": "https://untrusted.example",
            "Access-Control-Request-Method": "GET",
            "Access-Control-Request-Headers": "authorization",
        },
    )

    assert "access-control-allow-origin" not in response.headers
