from datetime import date

import pytest

from app.tests.conftest import register_user


@pytest.mark.asyncio
async def test_registration_login_refresh_and_profile(client):
    registered = await register_user(client)
    assert registered.json()["user"]["preferred_currency"] == "NPR"
    logged_in = await client.post(
        "/api/v1/auth/login", json={"email": "user@example.com", "password": "StrongPass123"}
    )
    assert logged_in.status_code == 200
    token = logged_in.json()["access_token"]
    profile = await client.get("/api/v1/users/me", headers={"Authorization": f"Bearer {token}"})
    assert profile.status_code == 200
    refreshed = await client.post("/api/v1/auth/refresh")
    assert refreshed.status_code == 200
    assert refreshed.json()["access_token"] != token


@pytest.mark.asyncio
async def test_transaction_crud_dashboard_budget_and_csv(client):
    registered = await register_user(client)
    headers = {"Authorization": f"Bearer {registered.json()['access_token']}"}
    categories = (await client.get("/api/v1/categories", headers=headers)).json()
    food = next(item for item in categories if item["name"] == "Food")
    created = await client.post(
        "/api/v1/transactions",
        headers=headers,
        json={
            "type": "EXPENSE",
            "amount": "1500.25",
            "transaction_date": date.today().isoformat(),
            "category_id": food["id"],
            "merchant": "Cafe",
            "description": "Lunch",
        },
    )
    assert created.status_code == 201, created.text
    transaction_id = created.json()["id"]
    listing = await client.get("/api/v1/transactions", headers=headers)
    assert listing.json()["pagination"]["total_items"] == 1
    budget = await client.put(
        f"/api/v1/budgets/{date.today().replace(day=1)}",
        headers=headers,
        json={
            "budgets": [
                {"category_id": None, "limit_amount": "1000", "alert_threshold_percentage": 80}
            ]
        },
    )
    assert budget.status_code == 200, budget.text
    assert budget.json()[0]["status"] == "EXCEEDED"
    dashboard = await client.get("/api/v1/dashboard/summary", headers=headers)
    assert dashboard.status_code == 200, dashboard.text
    assert dashboard.json()["expenses"] == 1500.25
    exported = await client.get(
        "/api/v1/reports/export.csv",
        headers=headers,
        params={"date_from": date.today(), "date_to": date.today()},
    )
    assert exported.status_code == 200
    assert "Cafe" in exported.text
    deleted = await client.delete(f"/api/v1/transactions/{transaction_id}", headers=headers)
    assert deleted.status_code == 204
    listing = await client.get("/api/v1/transactions", headers=headers)
    assert listing.json()["pagination"]["total_items"] == 0


@pytest.mark.asyncio
async def test_cross_user_access_is_hidden(client):
    first = await register_user(client, "first@example.com")
    first_headers = {"Authorization": f"Bearer {first.json()['access_token']}"}
    categories = (await client.get("/api/v1/categories", headers=first_headers)).json()
    food = next(item for item in categories if item["name"] == "Food")
    transaction = (
        await client.post(
            "/api/v1/transactions",
            headers=first_headers,
            json={
                "type": "EXPENSE",
                "amount": "20",
                "transaction_date": date.today().isoformat(),
                "category_id": food["id"],
            },
        )
    ).json()
    second = await register_user(client, "second@example.com")
    second_headers = {"Authorization": f"Bearer {second.json()['access_token']}"}
    response = await client.get(f"/api/v1/transactions/{transaction['id']}", headers=second_headers)
    assert response.status_code == 404
