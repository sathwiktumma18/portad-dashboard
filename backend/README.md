# PortaD Backend

FastAPI backend service for the PortaD Dashboard.

## Architecture

- Firebase ID token verification.
- Authenticated user identity endpoint.
- Provider metadata integration with PortaD Core.
- Health and readiness endpoints.
- Request ID middleware.
- Standardized API error responses.

Provider metadata is sourced from the authoritative PortaD Core adapter registry.

## Prerequisites

- Python 3.14 or later.
- uv 0.12.24 or compatible.
- Git.
- Authorized access to the private PortaD Core repository.

## Installation

Install dependencies using:

    uv sync

The portad dependency is sourced from the official private repository:
https://github.com/IndianjobsTech/PortaD.git

Git authentication with access to the private repository is required.

## Configuration

Settings use the PORTAD_ environment variable prefix.

| Variable | Purpose |
|---|---|
| PORTAD_APP_NAME | Application name |
| PORTAD_ENVIRONMENT | Environment name |
| PORTAD_API_V1_PREFIX | API version prefix |
| PORTAD_LOG_LEVEL | Logging level |
| PORTAD_FIREBASE_PROJECT_ID | Firebase project ID |
| PORTAD_FIREBASE_CREDENTIALS_PATH | Firebase credentials file path |

Firebase authentication uses Application Default Credentials when an explicit credentials path is not configured.
Never commit service account keys, tokens, or other secrets.

## Run the Backend

Start the development server:

    uv run portad-backend

The server runs at http://127.0.0.1:8000.
Interactive API documentation is available at http://127.0.0.1:8000/docs.

## API Endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| GET | /healthz | Health check |
| GET | /readyz | Readiness check |
| GET | /api/v1/me | Verified Firebase user identity |
| GET | /api/v1/capabilities | Provider metadata from Core |

The /api/v1/me endpoint requires a valid Firebase ID token.

## Testing

Run unit tests:

    uv run pytest

Run lint checks:

    uv run ruff check .

Verify formatting:

    uv run ruff format --check .

## Current Implementation Status

Implemented locally:

- Backend foundation and FastAPI application.
- Firebase ID token verification.
- Authenticated user identity endpoint.
- Health and readiness endpoints.
- Standardized API error handling.
- Request ID middleware.
- Provider metadata integration with PortaD Core.

## Limitations

- Firebase authentication tests use mocked token verification.
- Live Firebase integration has not yet been verified.
- Production deployment has not yet been completed.
- Workspace management, authorization, package management, provider connections, and hosted migration jobs are future implementation work.
