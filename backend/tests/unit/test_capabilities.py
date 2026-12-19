from fastapi.testclient import TestClient
from portad_backend.main import app

from portad.adapters import all_adapters

client = TestClient(app)


def test_capabilities_returns_core_registry():
    response = client.get("/api/v1/capabilities")

    assert response.status_code == 200

    expected_providers = [
        provider.model_dump(mode="json")
        for provider in sorted(
            all_adapters().values(),
            key=lambda adapter: adapter.name,
        )
    ]

    assert response.json() == {"providers": expected_providers}


def test_capabilities_includes_builtin_providers():
    response = client.get("/api/v1/capabilities")

    assert response.status_code == 200

    providers = {
        provider["name"]: provider for provider in response.json()["providers"]
    }

    assert providers["notion"]["direction"] == "source"
    assert providers["huly"]["direction"] == "target"


def test_capabilities_includes_planned_providers():
    response = client.get("/api/v1/capabilities")

    assert response.status_code == 200

    providers = {
        provider["name"]: provider for provider in response.json()["providers"]
    }

    assert providers["trello"]["status"] == "planned"
    assert providers["clickup"]["status"] == "planned"
    assert providers["asana"]["status"] == "planned"


def test_capabilities_providers_are_sorted():
    response = client.get("/api/v1/capabilities")

    assert response.status_code == 200

    names = [provider["name"] for provider in response.json()["providers"]]

    assert names == sorted(names)
