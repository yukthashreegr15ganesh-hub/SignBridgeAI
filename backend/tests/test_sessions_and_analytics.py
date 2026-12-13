def sample_session(**overrides):
    base = {
        "source": "webcam",
        "duration_seconds": 35.0,
        "total_attempts": 14,
        "confirmed_predictions": 11,
        "uncertain_predictions": 3,
        "letter_counts": {"H": 2, "E": 3, "L": 4, "O": 2},
        "built_text": "HELLO",
        "avg_model_confidence": 0.91,
        "avg_stability_score": 0.85,
        "notes": "ISL spelling practice",
    }
    base.update(overrides)
    return base


def test_session_crud_and_history(client):
    create_resp = client.post("/api/v1/sessions", json=sample_session())
    assert create_resp.status_code == 201
    created = create_resp.json()
    assert created["built_text"] == "HELLO"
    assert created["confirmed_predictions"] == 11
    sid = created["id"]

    get_resp = client.get(f"/api/v1/sessions/{sid}")
    assert get_resp.status_code == 200
    assert get_resp.json()["id"] == sid

    hist_resp = client.get("/api/v1/history", params={"search": "HELLO"})
    assert hist_resp.status_code == 200
    assert hist_resp.json()["total"] == 1

    del_resp = client.delete(f"/api/v1/sessions/{sid}")
    assert del_resp.status_code == 204
    assert client.get(f"/api/v1/sessions/{sid}").status_code == 404


def test_analytics_and_invalid_session(client):
    client.post("/api/v1/sessions", json=sample_session())
    analytics = client.get("/api/v1/analytics")
    assert analytics.status_code == 200
    data = analytics.json()
    assert data["total_sessions"] == 1
    assert data["total_attempts"] == 14
    assert data["confirmed_predictions"] == 11
    assert data["most_frequent_letters"][0]["letter"] == "L"

    bad = client.post("/api/v1/sessions", json=sample_session(letter_counts={"INVALID": 1}))
    assert bad.status_code == 422
