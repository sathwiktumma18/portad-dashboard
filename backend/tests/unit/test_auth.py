import pytest
from fastapi.testclient import TestClient
from firebase_admin import auth
from google.auth.exceptions import DefaultCredentialsError

from portad_backend.main import app
from portad_backend.security import dependencies

client = TestClient(app)


def test_me_rejects_missing_token():
    response = client.get("/api/v1/me")

    assert response.status_code == 401
    assert response.json()["error"]["code"] == "UNAUTHORIZED"
    assert response.headers["www-authenticate"] == "Bearer"


def test_me_returns_verified_user_claims(monkeypatch):
    claims = {
        "uid": "firebase-test-user-123",
        "email": "test@example.com",
        "email_verified": True,
        "name": "Test User",
        "picture": "https://example.com/avatar.png",
    }

    def fake_verify(token: str) -> dict:
        assert token == "test-firebase-token"
        return claims

    monkeypatch.setattr(
        dependencies,
        "verify_firebase_id_token",
        fake_verify,
    )

    response = client.get(
        "/api/v1/me",
        headers={"Authorization": "Bearer test-firebase-token"},
    )

    assert response.status_code == 200
    assert response.json() == claims


def test_me_rejects_invalid_token(monkeypatch):
    def fake_verify(token: str) -> dict:
        raise auth.InvalidIdTokenError("Invalid token")

    monkeypatch.setattr(
        dependencies,
        "verify_firebase_id_token",
        fake_verify,
    )

    response = client.get(
        "/api/v1/me",
        headers={"Authorization": "Bearer invalid-token"},
    )

    assert response.status_code == 401
    assert response.json()["error"]["code"] == "UNAUTHORIZED"


def test_me_returns_503_when_firebase_is_unavailable(monkeypatch):
    def fake_verify(token: str) -> dict:
        raise DefaultCredentialsError("Test credentials unavailable")

    monkeypatch.setattr(
        dependencies,
        "verify_firebase_id_token",
        fake_verify,
    )

    response = client.get(
        "/api/v1/me",
        headers={"Authorization": "Bearer test-token"},
    )

    assert response.status_code == 503
    assert response.json()["error"]["code"] == "SERVICE_UNAVAILABLE"


@pytest.mark.parametrize(
    "firebase_error",
    [
        auth.ExpiredIdTokenError(
            "Token expired",
            Exception("Expired token"),
        ),
        auth.RevokedIdTokenError("Token revoked"),
        auth.UserDisabledError("User disabled"),
    ],
    ids=[
        "expired-token",
        "revoked-token",
        "disabled-user",
    ],
)
def test_me_rejects_expired_revoked_or_disabled_user(
    monkeypatch,
    firebase_error,
):
    def fake_verify(token: str) -> dict:
        raise firebase_error

    monkeypatch.setattr(
        dependencies,
        "verify_firebase_id_token",
        fake_verify,
    )

    response = client.get(
        "/api/v1/me",
        headers={"Authorization": "Bearer test-firebase-token"},
    )

    assert response.status_code == 401
    assert response.json()["error"]["code"] == "UNAUTHORIZED"
    assert response.headers["www-authenticate"] == "Bearer"


def test_me_returns_503_when_firebase_initialization_fails(monkeypatch):
    def fake_verify(token: str) -> dict:
        raise ValueError("Firebase initialization failed")

    monkeypatch.setattr(
        dependencies,
        "verify_firebase_id_token",
        fake_verify,
    )

    response = client.get(
        "/api/v1/me",
        headers={"Authorization": "Bearer test-token"},
    )

    assert response.status_code == 503
    assert response.json()["error"]["code"] == "SERVICE_UNAVAILABLE"
