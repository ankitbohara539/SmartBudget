import asyncio
import random
from datetime import date, timedelta
from decimal import Decimal

from dateutil.relativedelta import relativedelta
from sqlalchemy import select

from app.core.database import SessionLocal
from app.core.security import hash_password
from app.models import Budget, Category, Transaction, TransactionType, User

CATEGORIES = [
    ("Food", "EXPENSE", "#f59e0b", "utensils"),
    ("Transport", "EXPENSE", "#3b82f6", "bus"),
    ("Housing", "EXPENSE", "#8b5cf6", "house"),
    ("Utilities", "EXPENSE", "#06b6d4", "zap"),
    ("Education", "EXPENSE", "#6366f1", "book"),
    ("Health", "EXPENSE", "#ef4444", "heart-pulse"),
    ("Entertainment", "EXPENSE", "#ec4899", "film"),
    ("Shopping", "EXPENSE", "#a855f7", "shopping-bag"),
    ("Salary", "INCOME", "#10b981", "briefcase"),
    ("Freelance", "INCOME", "#14b8a6", "laptop"),
    ("Gift", "INCOME", "#f97316", "gift"),
    ("Other", "EXPENSE", "#64748b", "circle"),
    ("Other", "INCOME", "#64748b", "circle"),
]


async def main():
    async with SessionLocal() as session:
        categories = {}
        for name, kind, color, icon in CATEGORIES:
            category = await session.scalar(
                select(Category).where(
                    Category.is_system.is_(True),
                    Category.name == name,
                    Category.type == TransactionType(kind),
                )
            )
            if not category:
                category = Category(
                    name=name, type=TransactionType(kind), color=color, icon=icon, is_system=True
                )
                session.add(category)
                await session.flush()
            categories[(name, kind)] = category
        user = await session.scalar(select(User).where(User.email == "demo@smartbudget.dev"))
        if not user:
            user = User(
                email="demo@smartbudget.dev",
                full_name="Demo Student",
                password_hash=hash_password("DemoBudget123!"),
                preferred_currency="NPR",
            )
            session.add(user)
            await session.flush()
            today = date.today()
            merchants = [
                ("Food", "Himalayan Java", "Cafe and lunch"),
                ("Transport", "Pathao", "Taxi ride"),
                ("Utilities", "WorldLink", "Home internet"),
                ("Shopping", "Bhat-Bhateni", "Household shopping"),
            ]
            random.seed(42)
            for offset in range(7):
                month = today.replace(day=1) - relativedelta(months=offset)
                session.add(
                    Transaction(
                        user_id=user.id,
                        category_id=categories[("Salary", "INCOME")].id,
                        type=TransactionType.INCOME,
                        amount=Decimal(80000 + offset * 1000),
                        transaction_date=month + timedelta(days=1),
                        merchant="Employer",
                        description="Monthly salary",
                    )
                )
                for day in (3, 9, 16, 23):
                    category_name, merchant, description = random.choice(merchants)
                    session.add(
                        Transaction(
                            user_id=user.id,
                            category_id=categories[(category_name, "EXPENSE")].id,
                            type=TransactionType.EXPENSE,
                            amount=Decimal(random.randint(500, 9000)),
                            transaction_date=month + timedelta(days=min(day, 27)),
                            merchant=merchant,
                            description=description,
                        )
                    )
            session.add(
                Budget(
                    user_id=user.id,
                    month=today.replace(day=1),
                    limit_amount=Decimal("70000"),
                    alert_threshold_percentage=80,
                )
            )
        await session.commit()
        print("Seed complete. Demo login: demo@smartbudget.dev / DemoBudget123!")


if __name__ == "__main__":
    asyncio.run(main())
