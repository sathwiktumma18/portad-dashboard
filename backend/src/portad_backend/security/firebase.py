import firebase_admin
from firebase_admin import auth, credentials

from portad_backend.config.settings import settings


def get_firebase_app():
    """Return the existing Firebase app or initialize it once."""
    try:
        return firebase_admin.get_app()
    except ValueError:
        pass

    if settings.firebase_project_id:
        options = {"projectId": settings.firebase_project_id}
    else:
        options = None

    if settings.firebase_credentials_path:
        credential = credentials.Certificate(settings.firebase_credentials_path)
    else:
        credential = credentials.ApplicationDefault()

    return firebase_admin.initialize_app(
        credential,
        options=options,
    )


def verify_firebase_id_token(id_token: str) -> dict:
    """Verify a Firebase ID token and return its decoded claims."""
    app = get_firebase_app()

    return auth.verify_id_token(
        id_token,
        app=app,
        check_revoked=True,
    )
