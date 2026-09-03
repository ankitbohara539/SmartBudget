import os

os.environ["ENVIRONMENT"] = "test"
os.environ["DATABASE_URL"] = "sqlite+aiosqlite:///:memory:"
os.environ["JWT_SECRET"] = "test-secret-that-is-at-least-thirty-two-characters"

import pytest_asyncio
from httpx import ASGITransport, AsyncClient

from app.core.database import Base, SessionLocal, engine
from app.main import app
from app.models import Category, TransactionType


@pytest_asyncio.fixture(autouse=True)
async def database():
    async with engine.begin() as connection:
        await connection.run_sync(Base.metadata.create_all)
    async with SessionLocal() as session:
        session.add_all(
            [
                Category(
                    name="Food",
                    type=TransactionType.EXPENSE,
                    color="#f59e0b",
                    icon="utensils",
                    is_system=True,
                ),
                Category(
                    name="Transport",
                    type=TransactionType.EXPENSE,
                    color="#3b82f6",
                    icon="bus",
                    is_system=True,
                ),
                Category(
                    name="Salary",
                    type=TransactionType.INCOME,
                    color="#10b981",
                    icon="briefcase",
                    is_system=True,
                ),
                Category(
                    name="Other",
                    type=TransactionType.EXPENSE,
                    color="#64748b",
                    icon="circle",
                    is_system=True,
                ),
                Category(
                    name="Other",
                    type=TransactionType.INCOME,
                    color="#64748b",
                    icon="circle",
                    is_system=True,
                ),
            ]
        )
        await session.commit()
    yield
    async with engine.begin() as connection:
        await connection.run_sync(Base.metadata.drop_all)


@pytest_asyncio.fixture
async def client():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as instance:
        yield instance


async def register_user(client: AsyncClient, email: str = "user@example.com"):
    response = await client.post(
        "/api/v1/auth/register",
        json={"full_name": "Test User", "email": email, "password": "StrongPass123"},
    )
    assert response.status_code == 201, response.text
    return response
