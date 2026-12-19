import uvicorn


def main() -> None:
    """Start the PortaD backend API server."""
    uvicorn.run(
        "portad_backend.main:app",
        host="127.0.0.1",
        port=8000,
    )
