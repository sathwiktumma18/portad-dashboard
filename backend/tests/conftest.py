import os
from collections.abc import Iterator

import pytest
from sqlalchemy import Engine
from sqlalchemy.orm import Session, sessionmaker

from portad_backend.config.settings import settings
from portad_backend.db.session import create_db_engine, reset_database_state


@pytest.fixture(autouse=True)
def reset_db_engine_state() -> Iterator[None]:
    """Ensure cached SQLAlchemy engine/session state does not leak across tests."""
    reset_database_state()
    yield
    reset_database_state()


@pytest.fixture(scope="session")
def postgres_test_url() -> str:
    """Return the configured PostgreSQL test URL or skip integration tests."""
    url = os.getenv("PORTAD_TEST_DATABASE_URL") or settings.test_database_url
    if not url:
        pytest.skip("Set PORTAD_TEST_DATABASE_URL to run PostgreSQL integration tests.")
    return url


@pytest.fixture(scope="session")
def postgres_engine(postgres_test_url: str) -> Iterator[Engine]:
    """Create a dedicated SQLAlchemy engine for PostgreSQL integration tests."""
    engine = create_db_engine(postgres_test_url)
    try:
        yield engine
    finally:
        engine.dispose()


@pytest.fixture
def postgres_session(postgres_engine: Engine) -> Iterator[Session]:
    """Provide a PostgreSQL session that closes cleanly after each test."""
    factory = sessionmaker(
        bind=postgres_engine,
        autoflush=False,
        autocommit=False,
        expire_on_commit=False,
    )
    session = factory()
    try:
        yield session
    finally:
        session.rollback()
        session.close()
