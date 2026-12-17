from typing import Annotated

import pytest
from fastapi import Depends, FastAPI
from fastapi.testclient import TestClient
from sqlalchemy.exc import OperationalError
from sqlalchemy.orm import Session

from portad_backend.config.settings import Settings, settings
from portad_backend.db import base as db_base
from portad_backend.db import session as db_session
from portad_backend.db.session import (
    DatabaseConfigurationError,
    DatabaseConnectionError,
    check_database_readiness,
    get_db,
    get_engine,
    get_session_factory,
    normalize_database_url,
)


def test_settings_loads_database_urls_with_portad_prefix(monkeypatch):
    monkeypatch.setenv(
        "PORTAD_DATABASE_URL",
        "postgresql://user:pass@localhost:5432/portad",
    )
    monkeypatch.setenv(
        "PORTAD_TEST_DATABASE_URL",
        "postgresql://user:pass@localhost:5432/portad_test",
    )

    loaded = Settings()

    assert loaded.database_url == "postgresql://user:pass@localhost:5432/portad"
    assert (
        loaded.test_database_url == "postgresql://user:pass@localhost:5432/portad_test"
    )


def test_base_metadata_uses_deterministic_naming_convention():
    assert "fk" in db_base.Base.metadata.naming_convention
    assert "uq" in db_base.Base.metadata.naming_convention


@pytest.mark.parametrize("raw_url", [None, "", "   "])
def test_normalize_database_url_rejects_missing_values(raw_url):
    with pytest.raises(DatabaseConfigurationError, match="not configured"):
        normalize_database_url(raw_url)


def test_normalize_database_url_rejects_invalid_url_without_leaking_secret():
    secret = "leak-guard-secret-99"
    with pytest.raises(DatabaseConfigurationError) as exc_info:
        normalize_database_url(f"not-a-valid-url://{secret}")

    assert secret not in str(exc_info.value)


def test_normalize_database_url_rejects_non_postgres_scheme():
    secret = "sqlite-or-mysql-secret"
    with pytest.raises(DatabaseConfigurationError, match="Unsupported") as exc:
        normalize_database_url(f"mysql://user:{secret}@localhost:3306/app")

    assert secret not in str(exc.value)


@pytest.mark.parametrize(
    ("raw_url", "expected"),
    [
        (
            "postgres://u:p@localhost:5432/portad",
            "postgresql+psycopg://u:p@localhost:5432/portad",
        ),
        (
            "postgresql://u:p@localhost:5432/portad",
            "postgresql+psycopg://u:p@localhost:5432/portad",
        ),
        (
            "postgresql+psycopg://u:p@localhost:5432/portad",
            "postgresql+psycopg://u:p@localhost:5432/portad",
        ),
    ],
)
def test_normalize_database_url_targets_psycopg(raw_url, expected):
    assert normalize_database_url(raw_url) == expected


def test_engine_and_session_factory_are_reused(monkeypatch):
    monkeypatch.setattr(
        settings,
        "database_url",
        "postgresql://user:pass@localhost:5432/portad",
    )

    first_engine = get_engine()
    second_engine = get_engine()
    first_factory = get_session_factory()
    second_factory = get_session_factory()

    assert first_engine is second_engine
    assert first_factory is second_factory


def test_get_db_closes_session_on_success(monkeypatch):
    events: list[str] = []

    class FakeSession:
        def rollback(self) -> None:
            events.append("rollback")

        def close(self) -> None:
            events.append("close")

    monkeypatch.setattr(
        db_session,
        "get_session_factory",
        lambda: lambda: FakeSession(),
    )

    app = FastAPI()

    @app.get("/probe")
    def probe(db: Annotated[Session, Depends(get_db)]):
        assert isinstance(db, FakeSession)
        return {"ok": True}

    response = TestClient(app).get("/probe")

    assert response.status_code == 200
    assert events == ["close"]


def test_get_db_rolls_back_and_closes_on_exception(monkeypatch):
    events: list[str] = []

    class FakeSession:
        def rollback(self) -> None:
            events.append("rollback")

        def close(self) -> None:
            events.append("close")

    monkeypatch.setattr(
        db_session,
        "get_session_factory",
        lambda: lambda: FakeSession(),
    )

    app = FastAPI()

    @app.get("/fail")
    def fail(db: Annotated[Session, Depends(get_db)]):
        raise RuntimeError("route failure")

    with pytest.raises(RuntimeError, match="route failure"):
        TestClient(app).get("/fail")

    assert events == ["rollback", "close"]


def test_check_database_readiness_executes_select_1(monkeypatch):
    recorded: dict[str, object] = {"closed": False}

    class FakeSession:
        def execute(self, statement) -> int:
            recorded["sql"] = str(statement)
            return 1

        def close(self) -> None:
            recorded["closed"] = True

    monkeypatch.setattr(
        db_session,
        "get_session_factory",
        lambda: lambda: FakeSession(),
    )

    check_database_readiness()

    assert recorded["sql"] == "SELECT 1"
    assert recorded["closed"] is True


def test_check_database_readiness_masks_connection_errors(monkeypatch):
    secret = "hidden-password-xyz"
    recorded: dict[str, object] = {"closed": False}

    class FailingSession:
        def execute(self, statement) -> None:
            raise OperationalError(
                "SELECT 1",
                {},
                Exception(f"password authentication failed for {secret}"),
            )

        def close(self) -> None:
            recorded["closed"] = True

    monkeypatch.setattr(
        db_session,
        "get_session_factory",
        lambda: lambda: FailingSession(),
    )

    with pytest.raises(DatabaseConnectionError) as exc_info:
        check_database_readiness()

    assert recorded["closed"] is True
    assert secret not in str(exc_info.value)
