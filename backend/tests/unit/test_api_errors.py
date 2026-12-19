from fastapi import FastAPI
from fastapi.testclient import TestClient

from portad_backend.errors.handlers import register_exception_handlers
from portad_backend.main import app as main_app
from portad_backend.middleware.request_id import RequestIDMiddleware


def create_test_app() -> FastAPI:
    app = FastAPI()
    app.add_middleware(RequestIDMiddleware)
    register_exception_handlers(app)

    @app.get("/items/{item_id}")
    async def read_item(item_id: int):
        return {"item_id": item_id}

    @app.get("/boom")
    async def raise_error():
        raise RuntimeError("Test-only unexpected error")

    return app


def test_404_error_includes_request_id():
    client = TestClient(main_app)

    response = client.get(
        "/missing",
        headers={"X-Request-ID": "porta-404-test"},
    )

    assert response.status_code == 404
    assert response.json()["error"]["code"] == "NOT_FOUND"
    assert response.json()["error"]["request_id"] == "porta-404-test"
    assert response.headers["X-Request-ID"] == "porta-404-test"


def test_validation_error_uses_standard_envelope():
    client = TestClient(create_test_app())

    response = client.get(
        "/items/not-an-integer",
        headers={"X-Request-ID": "porta-422-test"},
    )

    assert response.status_code == 422
    assert response.json()["error"]["code"] == "VALIDATION_ERROR"
    assert response.json()["error"]["request_id"] == "porta-422-test"
    assert response.headers["X-Request-ID"] == "porta-422-test"


def test_unexpected_error_uses_standard_envelope():
    client = TestClient(
        create_test_app(),
        raise_server_exceptions=False,
    )

    response = client.get(
        "/boom",
        headers={"X-Request-ID": "porta-500-test"},
    )

    assert response.status_code == 500
    assert response.json()["error"]["code"] == "INTERNAL_SERVER_ERROR"
    assert response.json()["error"]["request_id"] == "porta-500-test"
    assert response.headers["X-Request-ID"] == "porta-500-test"
