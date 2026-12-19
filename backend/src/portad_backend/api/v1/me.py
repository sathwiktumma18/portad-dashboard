from typing import Annotated

from fastapi import APIRouter, Depends
from pydantic import BaseModel

from portad_backend.security.dependencies import get_current_user

router = APIRouter()


class CurrentUserResponse(BaseModel):
    uid: str
    email: str | None = None
    email_verified: bool = False
    name: str | None = None
    picture: str | None = None


@router.get("/me", response_model=CurrentUserResponse)
async def read_current_user(
    current_user: Annotated[dict, Depends(get_current_user)],
) -> CurrentUserResponse:
    """Return the identity established by Firebase token verification."""

    return CurrentUserResponse(
        uid=current_user["uid"],
        email=current_user.get("email"),
        email_verified=current_user.get("email_verified", False),
        name=current_user.get("name"),
        picture=current_user.get("picture"),
    )
