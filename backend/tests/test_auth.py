import re

from app.routers import auth as auth_router

PASSWORD = "Test@12345"


def register(client, email="a@test.com"):
    r = client.post("/auth/register", json={"email": email, "password": PASSWORD,
                                            "role": "customer", "accept_terms": True})
    assert r.status_code == 201


def login(client, email="a@test.com", password=PASSWORD):
    return client.post("/auth/login", data={"username": email, "password": password})


def test_login_is_locked_after_five_wrong_passwords(client):
    register(client)
    for _ in range(5):
        assert login(client, password="wrong-password").status_code == 401
    assert login(client, password="wrong-password").status_code == 429
    assert login(client).status_code == 429  # even the right password waits


def test_refresh_token_can_be_used_only_once(client):
    register(client)
    first = login(client).json()
    second = client.post("/auth/refresh", json={"refresh_token": first["refresh_token"]})
    assert second.status_code == 200
    assert second.json()["refresh_token"] != first["refresh_token"]
    again = client.post("/auth/refresh", json={"refresh_token": first["refresh_token"]})
    assert again.status_code == 401


def test_logout_ends_the_session(client):
    register(client)
    tokens = login(client).json()
    out = client.post("/auth/logout", json={"refresh_token": tokens["refresh_token"]})
    assert out.status_code == 200
    again = client.post("/auth/refresh", json={"refresh_token": tokens["refresh_token"]})
    assert again.status_code == 401


def test_password_reset_flow(client, monkeypatch):
    sent = {}
    monkeypatch.setattr(auth_router, "send_email",
                        lambda to, subject, text: sent.update(to=to, text=text))
    register(client)

    r = client.post("/auth/forgot-password", json={"email": "a@test.com"})
    assert r.status_code == 200
    token = re.search(r"token=([\w\-]+)", sent["text"]).group(1)

    ok = client.post("/auth/reset-password", json={"token": token, "password": "NewPass@2026"})
    assert ok.status_code == 200
    assert login(client, password=PASSWORD).status_code == 401
    assert login(client, password="NewPass@2026").status_code == 200

    reuse = client.post("/auth/reset-password", json={"token": token, "password": "Other@2026x"})
    assert reuse.status_code == 400


def test_reset_request_does_not_reveal_unknown_emails(client, monkeypatch):
    sent = []
    monkeypatch.setattr(auth_router, "send_email", lambda *a, **k: sent.append(a))
    r = client.post("/auth/forgot-password", json={"email": "nobody@test.com"})
    assert r.status_code == 200
    assert sent == []

def test_registration_needs_consent(client):
    r = client.post("/auth/register", json={"email": "b@test.com", "password": PASSWORD,
                                            "role": "customer"})
    assert r.status_code == 400