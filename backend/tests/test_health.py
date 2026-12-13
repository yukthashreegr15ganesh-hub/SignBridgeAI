def test_health_endpoint(client):
    resp = client.get("/health")
    assert resp.status_code == 200
    data = resp.json()
    assert data["status"] == "healthy"
    assert data["database"] == "connected"
    assert data["model_loaded"] is True
    assert data["memory_rss_mb"] > 0


def test_docs_and_signs_catalog(client):
    assert client.get("/docs").status_code == 200
    signs_resp = client.get("/api/v1/signs")
    assert signs_resp.status_code == 200
    payload = signs_resp.json()
    assert payload["total"] == 26
    assert payload["license"] == "Apache-2.0"
    letters = [item["letter"] for item in payload["items"]]
    assert letters == [chr(c) for c in range(ord("A"), ord("Z") + 1)]
