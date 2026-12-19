from fastapi import APIRouter

from portad.adapters import all_adapters

router = APIRouter()


@router.get("/capabilities")
def get_capabilities() -> dict[str, list[dict]]:
    """Return provider metadata from the authoritative Core registry."""

    providers = sorted(
        all_adapters().values(),
        key=lambda adapter: adapter.name,
    )

    return {"providers": [provider.model_dump(mode="json") for provider in providers]}
