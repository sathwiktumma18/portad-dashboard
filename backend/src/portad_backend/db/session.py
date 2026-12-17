from collections.abc import Iterator
from threading import Lock

from sqlalchemy import Engine, create_engine, text
from sqlalchemy.engine import make_url
from sqlalchemy.exc import ArgumentError, SQLAlchemyError
from sqlalchemy.orm import Session, sessionmaker

from portad_backend.config.settings import settings

_SUPPORTED_DRIVERS = frozenset({"postgres", "postgresql", "postgresql+psycopg"})

_state_lock = Lock()
_configured_url: str | None = None
_engine: Engine | None = None
_session_factory: sessionmaker[Session] | None = None


class DatabaseConfigurationError(RuntimeError):
    """Raised when database configuration is missing or invalid."""


class DatabaseConnectionError(RuntimeError):
    """Raised when the backend cannot reach the configured database."""


def normalize_database_url(raw_url: str | None) -> str:
    """Validate a PostgreSQL URL and normalize it for Psycopg 3."""
    if raw_url is None or not raw_url.strip():
        raise DatabaseConfigurationError("PORTAD_DATABASE_URL is not configured.")

    try:
        parsed = make_url(raw_url.strip())
    except ArgumentError, ValueError:
        raise DatabaseConfigurationError(
            "PORTAD_DATABASE_URL has an invalid format."
        ) from None

    if parsed.drivername not in _SUPPORTED_DRIVERS:
        raise DatabaseConfigurationError(
            "Unsupported database scheme; expected PostgreSQL."
        )

    if not parsed.host or not parsed.database:
        raise DatabaseConfigurationError(
            "PORTAD_DATABASE_URL must include a database host and name."
        )

    if parsed.drivername != "postgresql+psycopg":
        parsed = parsed.set(drivername="postgresql+psycopg")

    return parsed.render_as_string(hide_password=False)


def _build_engine(normalized_url: str) -> Engine:
    """Create a configured SQLAlchemy engine for a normalized URL."""
    try:
        return create_engine(
            normalized_url,
            pool_pre_ping=True,
            hide_parameters=True,
        )
    except SQLAlchemyError:
        raise DatabaseConfigurationError(
            "Database engine configuration is invalid."
        ) from None


def create_db_engine(database_url: str | None = None) -> Engine:
    """Build a synchronous SQLAlchemy engine from explicit or settings config."""
    raw = settings.database_url if database_url is None else database_url
    return _build_engine(normalize_database_url(raw))


def get_engine() -> Engine:
    """Return the shared SQLAlchemy engine, creating it lazily if needed."""
    global _configured_url, _engine, _session_factory

    normalized = normalize_database_url(settings.database_url)

    with _state_lock:
        if _engine is None or _configured_url != normalized:
            if _engine is not None:
                _engine.dispose()
            _engine = _build_engine(normalized)
            _session_factory = sessionmaker(
                bind=_engine,
                autoflush=False,
                autocommit=False,
                expire_on_commit=False,
            )
            _configured_url = normalized
        return _engine


def get_session_factory() -> sessionmaker[Session]:
    """Return the shared session factory bound to the singleton engine."""
    get_engine()
    with _state_lock:
        assert _session_factory is not None
        return _session_factory


def reset_database_state() -> None:
    """Dispose the cached engine and clear session factory state (for tests)."""
    global _configured_url, _engine, _session_factory

    with _state_lock:
        if _engine is not None:
            _engine.dispose()
        _engine = None
        _session_factory = None
        _configured_url = None


def get_db() -> Iterator[Session]:
    """Yield a request-scoped SQLAlchemy session with safe rollback and close."""
    session = get_session_factory()()
    try:
        yield session
    except Exception:
        session.rollback()
        raise
    finally:
        session.close()


def check_database_readiness() -> None:
    """Verify PostgreSQL connectivity using SELECT 1 without leaking credentials."""
    session = get_session_factory()()
    try:
        session.execute(text("SELECT 1"))
    except SQLAlchemyError, OSError:
        raise DatabaseConnectionError("Database readiness check failed.") from None
    finally:
        session.close()
