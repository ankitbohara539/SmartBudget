import csv
import io
import math
from datetime import UTC, date, datetime, timedelta
from decimal import Decimal
from uuid import UUID

from dateutil.relativedelta import relativedelta
from fastapi import APIRouter, Cookie, Query, Request, Response
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import StreamingResponse
from sqlalchemy import asc, delete, desc, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.core.exceptions import DomainError
from app.core.security import (
    create_access_token,
    hash_password,
    hash_token,
    new_refresh_token,
    verify_password,
)
from app.dependencies import CurrentUser, SessionDep
from app.models import (
    Budget,
    CategorizationSource,
    Category,
    CategoryRule,
    Prediction,
    RefreshToken,
    Transaction,
    TransactionType,
    User,
    utcnow,
)
from app.modules.budgets.domain.services import calculate_budget_status
from app.modules.predictions.application.service import predict_next_month
from app.modules.transactions.domain.services import rule_category_name
from app.modules.transactions.infrastructure.ml_categorizer import BasicMLCategorizer
from app.schemas import (
    BudgetUpsert,
    CategoryCreate,
    CategoryOut,
    CategoryUpdate,
    LoginRequest,
    TokenResponse,
    TransactionCreate,
    TransactionOut,
    TransactionUpdate,
    UserCreate,
    UserOut,
    UserUpdate,
)

settings = get_settings()
router = APIRouter(prefix=settings.api_v1_prefix)
login_attempts: dict[str, list[datetime]] = {}


def first_of_month(value: date) -> date:
    return value.replace(day=1)


def next_month(value: date) -> date:
    return first_of_month(value) + relativedelta(months=1)


def set_refresh_cookie(response: Response, token: str) -> None:
    response.set_cookie(
        "refresh_token",
        token,
        httponly=True,
        secure=settings.secure_cookies,
        samesite="lax",
        max_age=settings.refresh_token_days * 86400,
        path=f"{settings.api_v1_prefix}/auth",
    )


async def issue_session(session: AsyncSession, user: User, response: Response) -> TokenResponse:
    raw = new_refresh_token()
    session.add(
        RefreshToken(
            user_id=user.id,
            token_hash=hash_token(raw),
            expires_at=datetime.now(UTC) + timedelta(days=settings.refresh_token_days),
        )
    )
    await session.commit()
    set_refresh_cookie(response, raw)
    return TokenResponse(
        access_token=create_access_token(user.id), user=UserOut.model_validate(user)
    )


@router.post("/auth/register", response_model=TokenResponse, status_code=201)
async def register(payload: UserCreate, response: Response, session: SessionDep):
    email = payload.email.lower()
    if await session.scalar(select(User.id).where(User.email == email)):
        raise DomainError(
            "EMAIL_UNAVAILABLE", "An account cannot be created with those details.", 409
        )
    user = User(
        email=email,
        full_name=payload.full_name.strip(),
        password_hash=hash_password(payload.password),
    )
    session.add(user)
    await session.flush()
    return await issue_session(session, user, response)


@router.post("/auth/login", response_model=TokenResponse)
async def login(payload: LoginRequest, request: Request, response: Response, session: SessionDep):
    key = request.client.host if request.client else "unknown"
    cutoff = datetime.now(UTC) - timedelta(minutes=1)
    login_attempts[key] = [attempt for attempt in login_attempts.get(key, []) if attempt > cutoff]
    if len(login_attempts[key]) >= 10:
        raise DomainError("RATE_LIMITED", "Too many login attempts. Try again shortly.", 429)
    login_attempts[key].append(datetime.now(UTC))
    user = await session.scalar(select(User).where(User.email == payload.email.lower()))
    if (
        user is None
        or not verify_password(payload.password, user.password_hash)
        or not user.is_active
    ):
        raise DomainError("INVALID_CREDENTIALS", "Invalid email or password.", 401)
    login_attempts.pop(key, None)
    return await issue_session(session, user, response)


@router.post("/auth/refresh", response_model=TokenResponse)
async def refresh(
    response: Response, session: SessionDep, refresh_token: str | None = Cookie(default=None)
):
    if not refresh_token:
        raise DomainError("INVALID_REFRESH_TOKEN", "Your session could not be refreshed.", 401)
    record = await session.scalar(
        select(RefreshToken).where(RefreshToken.token_hash == hash_token(refresh_token))
    )
    now = datetime.now(UTC)
    if (
        record is None
        or record.revoked_at is not None
        or record.expires_at.replace(tzinfo=UTC) <= now
    ):
        raise DomainError("INVALID_REFRESH_TOKEN", "Your session could not be refreshed.", 401)
    record.revoked_at = now
    user = await session.get(User, record.user_id)
    if user is None or not user.is_active:
        raise DomainError("INVALID_REFRESH_TOKEN", "Your session could not be refreshed.", 401)
    return await issue_session(session, user, response)


@router.post("/auth/logout", status_code=204)
async def logout(
    response: Response, session: SessionDep, refresh_token: str | None = Cookie(default=None)
):
    if refresh_token:
        record = await session.scalar(
            select(RefreshToken).where(RefreshToken.token_hash == hash_token(refresh_token))
        )
        if record:
            record.revoked_at = datetime.now(UTC)
            await session.commit()
    response.delete_cookie("refresh_token", path=f"{settings.api_v1_prefix}/auth")


@router.get("/users/me", response_model=UserOut)
async def me(user: CurrentUser):
    return user


@router.patch("/users/me", response_model=UserOut)
async def update_me(payload: UserUpdate, user: CurrentUser, session: SessionDep):
    changes = payload.model_dump(exclude_unset=True)
    if "preferred_currency" in changes:
        changes["preferred_currency"] = changes["preferred_currency"].upper()
    for key, value in changes.items():
        setattr(user, key, value)
    await session.commit()
    return user


@router.get("/categories", response_model=list[CategoryOut])
async def categories(user: CurrentUser, session: SessionDep, type: TransactionType | None = None):
    query = select(Category).where(or_(Category.user_id == user.id, Category.is_system.is_(True)))
    if type:
        query = query.where(Category.type == type)
    return (await session.scalars(query.order_by(Category.type, Category.name))).all()


@router.post("/categories", response_model=CategoryOut, status_code=201)
async def create_category(payload: CategoryCreate, user: CurrentUser, session: SessionDep):
    existing = await session.scalar(
        select(Category.id).where(
            Category.user_id == user.id,
            func.lower(Category.name) == payload.name.lower(),
            Category.type == payload.type,
        )
    )
    if existing:
        raise DomainError("CATEGORY_EXISTS", "A category with this name already exists.", 409)
    category = Category(user_id=user.id, is_system=False, **payload.model_dump())
    session.add(category)
    await session.commit()
    return category


async def owned_custom_category(category_id: UUID, user: User, session: AsyncSession) -> Category:
    category = await session.scalar(
        select(Category).where(
            Category.id == category_id, Category.user_id == user.id, Category.is_system.is_(False)
        )
    )
    if category is None:
        raise DomainError("CATEGORY_NOT_FOUND", "Category was not found or cannot be changed.", 404)
    return category


@router.patch("/categories/{category_id}", response_model=CategoryOut)
async def update_category(
    category_id: UUID, payload: CategoryUpdate, user: CurrentUser, session: SessionDep
):
    category = await owned_custom_category(category_id, user, session)
    for key, value in payload.model_dump(exclude_unset=True).items():
        setattr(category, key, value)
    await session.commit()
    return category


@router.delete("/categories/{category_id}", status_code=204)
async def delete_category(category_id: UUID, user: CurrentUser, session: SessionDep):
    category = await owned_custom_category(category_id, user, session)
    in_use = await session.scalar(
        select(func.count())
        .select_from(Transaction)
        .where(
            Transaction.user_id == user.id,
            Transaction.category_id == category.id,
            Transaction.deleted_at.is_(None),
        )
    )
    if in_use:
        raise DomainError(
            "CATEGORY_IN_USE", "Reassign transactions before deleting this category.", 409
        )
    await session.delete(category)
    await session.commit()


async def accessible_category(
    category_id: UUID, expected_type: TransactionType, user: User, session: AsyncSession
) -> Category:
    category = await session.scalar(
        select(Category).where(
            Category.id == category_id,
            Category.type == expected_type,
            or_(Category.user_id == user.id, Category.is_system.is_(True)),
        )
    )
    if category is None:
        raise DomainError(
            "INVALID_CATEGORY", f"Select an accessible {expected_type.value.lower()} category.", 422
        )
    return category


async def suggested_category(
    payload: TransactionCreate, user: User, session: AsyncSession
) -> tuple[Category, CategorizationSource, Decimal | None]:
    rule_rows = (
        await session.execute(
            select(CategoryRule.keyword, Category.name)
            .join(Category, Category.id == CategoryRule.category_id)
            .where(CategoryRule.user_id == user.id, Category.type == payload.type)
            .order_by(CategoryRule.priority.desc(), CategoryRule.created_at)
        )
    ).all()
    name, confidence = rule_category_name(
        payload.merchant,
        payload.description,
        list(rule_rows),
    )
    source = CategorizationSource.RULE
    if payload.type == TransactionType.INCOME:
        name = (
            "Salary" if "salary" in f"{payload.merchant} {payload.description}".lower() else "Other"
        )
    if not name and payload.type == TransactionType.EXPENSE:
        labeled_rows = (
            await session.execute(
                select(Transaction.merchant, Transaction.description, Category.name)
                .join(Category, Category.id == Transaction.category_id)
                .where(
                    Transaction.user_id == user.id,
                    Transaction.type == payload.type,
                    Transaction.categorization_source == CategorizationSource.MANUAL,
                    Transaction.deleted_at.is_(None),
                )
                .limit(500)
            )
        ).all()
        examples = [
            (f"{merchant or ''} {description or ''}", category_name)
            for merchant, description, category_name in labeled_rows
        ]
        classifier = BasicMLCategorizer(settings.ml_confidence_threshold)
        if await run_in_threadpool(classifier.train, examples):
            prediction = await run_in_threadpool(
                classifier.predict,
                payload.merchant,
                payload.description,
            )
            if prediction.accepted:
                name = prediction.category_name
                confidence = prediction.confidence
                source = CategorizationSource.ML
    category = await session.scalar(
        select(Category).where(
            Category.is_system.is_(True),
            Category.type == payload.type,
            Category.name == (name or "Other"),
        )
    )
    if category is None:
        raise DomainError("CATEGORY_SETUP_MISSING", "System categories have not been seeded.", 503)
    return category, source, Decimal(str(confidence or 0.5))


@router.post("/transactions", response_model=TransactionOut, status_code=201)
async def create_transaction(payload: TransactionCreate, user: CurrentUser, session: SessionDep):
    if payload.category_id:
        category = await accessible_category(payload.category_id, payload.type, user, session)
        source, confidence = CategorizationSource.MANUAL, None
    else:
        category, source, confidence = await suggested_category(payload, user, session)
    transaction = Transaction(
        user_id=user.id,
        category_id=category.id,
        type=payload.type,
        amount=payload.amount,
        transaction_date=payload.transaction_date,
        merchant=payload.merchant,
        description=payload.description,
        categorization_source=source,
        categorization_confidence=confidence,
    )
    session.add(transaction)
    await session.commit()
    await session.refresh(transaction)
    return transaction


def transaction_filters(
    user_id: UUID,
    transaction_type: TransactionType | None,
    category_id: UUID | None,
    date_from: date | None,
    date_to: date | None,
    search: str | None,
):
    filters = [Transaction.user_id == user_id, Transaction.deleted_at.is_(None)]
    if transaction_type:
        filters.append(Transaction.type == transaction_type)
    if category_id:
        filters.append(Transaction.category_id == category_id)
    if date_from:
        filters.append(Transaction.transaction_date >= date_from)
    if date_to:
        filters.append(Transaction.transaction_date <= date_to)
    if search:
        term = f"%{search.strip()}%"
        filters.append(or_(Transaction.merchant.ilike(term), Transaction.description.ilike(term)))
    return filters


@router.get("/transactions")
async def list_transactions(
    user: CurrentUser,
    session: SessionDep,
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    type: TransactionType | None = None,
    category_id: UUID | None = None,
    date_from: date | None = None,
    date_to: date | None = None,
    search: str | None = Query(default=None, max_length=120),
    sort_by: str = Query("date", pattern="^(date|amount)$"),
    sort_order: str = Query("desc", pattern="^(asc|desc)$"),
):
    filters = transaction_filters(user.id, type, category_id, date_from, date_to, search)
    total = await session.scalar(select(func.count()).select_from(Transaction).where(*filters)) or 0
    column = Transaction.amount if sort_by == "amount" else Transaction.transaction_date
    ordering = asc(column) if sort_order == "asc" else desc(column)
    items = (
        (
            await session.scalars(
                select(Transaction)
                .where(*filters)
                .order_by(ordering, desc(Transaction.created_at))
                .offset((page - 1) * page_size)
                .limit(page_size)
            )
        )
        .unique()
        .all()
    )
    return {
        "items": [TransactionOut.model_validate(item) for item in items],
        "pagination": {
            "page": page,
            "page_size": page_size,
            "total_items": total,
            "total_pages": math.ceil(total / page_size) if total else 0,
        },
    }


async def owned_transaction(transaction_id: UUID, user: User, session: AsyncSession) -> Transaction:
    item = await session.scalar(
        select(Transaction).where(
            Transaction.id == transaction_id,
            Transaction.user_id == user.id,
            Transaction.deleted_at.is_(None),
        )
    )
    if item is None:
        raise DomainError("TRANSACTION_NOT_FOUND", "Transaction was not found.", 404)
    return item


@router.get("/transactions/{transaction_id}", response_model=TransactionOut)
async def get_transaction(transaction_id: UUID, user: CurrentUser, session: SessionDep):
    return await owned_transaction(transaction_id, user, session)


@router.patch("/transactions/{transaction_id}", response_model=TransactionOut)
async def update_transaction(
    transaction_id: UUID, payload: TransactionUpdate, user: CurrentUser, session: SessionDep
):
    item = await owned_transaction(transaction_id, user, session)
    changes = payload.model_dump(exclude_unset=True)
    new_type = changes.get("type", item.type)
    if "category_id" in changes and changes["category_id"]:
        category = await accessible_category(changes.pop("category_id"), new_type, user, session)
        item.category_id = category.id
        item.categorization_source = CategorizationSource.MANUAL
        item.categorization_confidence = None
    elif "type" in changes and item.category.type != new_type:
        raise DomainError(
            "CATEGORY_TYPE_MISMATCH", "Choose a category matching the transaction type.", 422
        )
    for key, value in changes.items():
        setattr(item, key, value)
    await session.commit()
    await session.refresh(item)
    return item


@router.delete("/transactions/{transaction_id}", status_code=204)
async def delete_transaction(transaction_id: UUID, user: CurrentUser, session: SessionDep):
    item = await owned_transaction(transaction_id, user, session)
    item.deleted_at = datetime.now(UTC)
    await session.commit()


async def expense_sum(
    session: AsyncSession, user_id: UUID, start: date, end: date, category_id: UUID | None = None
) -> Decimal:
    query = select(func.coalesce(func.sum(Transaction.amount), 0)).where(
        Transaction.user_id == user_id,
        Transaction.type == TransactionType.EXPENSE,
        Transaction.deleted_at.is_(None),
        Transaction.transaction_date >= start,
        Transaction.transaction_date < end,
    )
    if category_id:
        query = query.where(Transaction.category_id == category_id)
    return Decimal(await session.scalar(query) or 0)


@router.get("/budgets")
async def list_budgets(user: CurrentUser, session: SessionDep, month: date | None = None):
    target = first_of_month(month or date.today())
    budgets = (
        (
            await session.scalars(
                select(Budget).where(Budget.user_id == user.id, Budget.month == target)
            )
        )
        .unique()
        .all()
    )
    items = []
    for budget in budgets:
        spent = await expense_sum(session, user.id, target, next_month(target), budget.category_id)
        status = calculate_budget_status(
            spent, budget.limit_amount, budget.alert_threshold_percentage
        )
        items.append(
            {
                "id": budget.id,
                "category": CategoryOut.model_validate(budget.category)
                if budget.category
                else None,
                "month": budget.month,
                "limit_amount": budget.limit_amount,
                "alert_threshold_percentage": budget.alert_threshold_percentage,
                **status.__dict__,
            }
        )
    return items


@router.put("/budgets/{month}")
async def upsert_budgets(
    month: date, payload: BudgetUpsert, user: CurrentUser, session: SessionDep
):
    target = first_of_month(month)
    for incoming in payload.budgets:
        if incoming.category_id:
            await accessible_category(incoming.category_id, TransactionType.EXPENSE, user, session)
        existing = await session.scalar(
            select(Budget).where(
                Budget.user_id == user.id,
                Budget.month == target,
                Budget.category_id == incoming.category_id,
            )
        )
        if existing:
            existing.limit_amount = incoming.limit_amount
            existing.alert_threshold_percentage = incoming.alert_threshold_percentage
        else:
            session.add(Budget(user_id=user.id, month=target, **incoming.model_dump()))
    await session.commit()
    return await list_budgets(user, session, target)


@router.delete("/budgets/{budget_id}", status_code=204)
async def delete_budget(budget_id: UUID, user: CurrentUser, session: SessionDep):
    result = await session.execute(
        delete(Budget).where(Budget.id == budget_id, Budget.user_id == user.id)
    )
    if not result.rowcount:
        raise DomainError("BUDGET_NOT_FOUND", "Budget was not found.", 404)
    await session.commit()


async def totals(
    session: AsyncSession, user_id: UUID, start: date, end: date
) -> dict[str, Decimal]:
    rows = (
        await session.execute(
            select(Transaction.type, func.coalesce(func.sum(Transaction.amount), 0))
            .where(
                Transaction.user_id == user_id,
                Transaction.deleted_at.is_(None),
                Transaction.transaction_date >= start,
                Transaction.transaction_date < end,
            )
            .group_by(Transaction.type)
        )
    ).all()
    result = {"income": Decimal("0"), "expenses": Decimal("0")}
    for kind, amount in rows:
        result["income" if kind == TransactionType.INCOME else "expenses"] = Decimal(amount)
    result["balance"] = result["income"] - result["expenses"]
    return result


@router.get("/dashboard/summary")
async def dashboard(user: CurrentUser, session: SessionDep):
    month = first_of_month(date.today())
    summary = await totals(session, user.id, month, next_month(month))
    recent = (
        (
            await session.scalars(
                select(Transaction)
                .where(Transaction.user_id == user.id, Transaction.deleted_at.is_(None))
                .order_by(desc(Transaction.transaction_date), desc(Transaction.created_at))
                .limit(5)
            )
        )
        .unique()
        .all()
    )
    budget_items = await list_budgets(user, session, month)
    breakdown = await category_breakdown(user, session, month, date.today())
    trend = await monthly_trend(user, session, 6)
    prediction = await get_prediction(user, session)
    return {
        **summary,
        "month": month,
        "budgets": budget_items,
        "recent_transactions": [TransactionOut.model_validate(item) for item in recent],
        "category_breakdown": breakdown,
        "monthly_trend": trend,
        "prediction": prediction,
    }


@router.get("/reports/category-breakdown")
async def category_breakdown(
    user: CurrentUser,
    session: SessionDep,
    date_from: date = Query(default_factory=lambda: first_of_month(date.today())),
    date_to: date = Query(default_factory=date.today),
):
    rows = (
        await session.execute(
            select(
                Category.id,
                Category.name,
                Category.color,
                func.sum(Transaction.amount).label("total"),
            )
            .join(Transaction, Transaction.category_id == Category.id)
            .where(
                Transaction.user_id == user.id,
                Transaction.type == TransactionType.EXPENSE,
                Transaction.deleted_at.is_(None),
                Transaction.transaction_date >= date_from,
                Transaction.transaction_date <= date_to,
            )
            .group_by(Category.id, Category.name, Category.color)
            .order_by(desc("total"))
        )
    ).all()
    return [
        {"category_id": row.id, "category_name": row.name, "color": row.color, "total": row.total}
        for row in rows
    ]


@router.get("/reports/monthly-trend")
async def monthly_trend(
    user: CurrentUser, session: SessionDep, months: int = Query(6, ge=1, le=24)
):
    end = next_month(first_of_month(date.today()))
    items = []
    for offset in range(months - 1, -1, -1):
        start = end - relativedelta(months=offset + 1)
        items.append(
            {
                "month": start,
                **(await totals(session, user.id, start, start + relativedelta(months=1))),
            }
        )
    return items


@router.get("/reports/export.csv")
async def export_csv(user: CurrentUser, session: SessionDep, date_from: date, date_to: date):
    items = (
        (
            await session.scalars(
                select(Transaction)
                .where(*transaction_filters(user.id, None, None, date_from, date_to, None))
                .order_by(Transaction.transaction_date)
            )
        )
        .unique()
        .all()
    )
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(["date", "type", "amount", "category", "merchant", "description"])
    for item in items:
        writer.writerow(
            [
                item.transaction_date.isoformat(),
                item.type.value,
                str(item.amount),
                item.category.name,
                item.merchant or "",
                item.description or "",
            ]
        )
    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv",
        headers={
            "Content-Disposition": f'attachment; filename="smart-budget-{date_from}-{date_to}.csv"'
        },
    )


async def expense_history(user: User, session: AsyncSession) -> tuple[list[date], list[Decimal]]:
    first = await session.scalar(
        select(func.min(Transaction.transaction_date)).where(
            Transaction.user_id == user.id,
            Transaction.type == TransactionType.EXPENSE,
            Transaction.deleted_at.is_(None),
        )
    )
    if first is None:
        return [], []
    cursor, current = first_of_month(first), first_of_month(date.today())
    months, values = [], []
    while cursor <= current:
        months.append(cursor)
        values.append(await expense_sum(session, user.id, cursor, next_month(cursor)))
        cursor = next_month(cursor)
    return months, values


@router.get("/predictions/next-month")
async def get_prediction(user: CurrentUser, session: SessionDep):
    target = next_month(first_of_month(date.today()))
    existing = await session.scalar(
        select(Prediction).where(Prediction.user_id == user.id, Prediction.target_month == target)
    )
    if existing:
        return {
            "available": True,
            "target_month": target,
            "predicted_expense": existing.predicted_expense,
            "model_name": existing.model_name,
            "trained_rows": existing.trained_rows,
            "generated_at": existing.generated_at,
            "disclaimer": "Estimate only; not financial advice.",
        }
    months, values = await expense_history(user, session)
    result = predict_next_month(values, settings.prediction_min_months)
    return {
        "available": result.available,
        "target_month": target,
        "predicted_expense": result.amount,
        "trained_rows": result.trained_rows,
        "reason": result.reason,
        "disclaimer": "Estimate only; not financial advice.",
    }


@router.post("/predictions/next-month/recalculate")
async def recalculate_prediction(user: CurrentUser, session: SessionDep):
    months, values = await expense_history(user, session)
    result = predict_next_month(values, settings.prediction_min_months)
    target = next_month(first_of_month(date.today()))
    if not result.available:
        return {
            "available": False,
            "target_month": target,
            "reason": result.reason,
            "trained_rows": result.trained_rows,
        }
    existing = await session.scalar(
        select(Prediction).where(Prediction.user_id == user.id, Prediction.target_month == target)
    )
    if existing:
        existing.predicted_expense = result.amount
        existing.trained_rows = result.trained_rows
        existing.generated_at = utcnow()
    else:
        session.add(
            Prediction(
                user_id=user.id,
                target_month=target,
                predicted_expense=result.amount,
                model_name="LinearRegression",
                model_version="1.0",
                trained_rows=result.trained_rows,
            )
        )
    await session.commit()
    return await get_prediction(user, session)
