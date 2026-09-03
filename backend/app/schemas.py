from datetime import date, datetime
from decimal import Decimal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator

from app.models import CategorizationSource, TransactionType


class ORMModel(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class UserCreate(BaseModel):
    email: EmailStr
    full_name: str = Field(min_length=2, max_length=120)
    password: str = Field(min_length=10, max_length=128)

    @field_validator("password")
    @classmethod
    def strong_password(cls, value: str) -> str:
        if not any(c.isalpha() for c in value) or not any(c.isdigit() for c in value):
            raise ValueError("Password must contain a letter and a number")
        return value


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class UserUpdate(BaseModel):
    full_name: str | None = Field(default=None, min_length=2, max_length=120)
    preferred_currency: str | None = Field(default=None, min_length=3, max_length=3)


class UserOut(ORMModel):
    id: UUID
    email: EmailStr
    full_name: str
    preferred_currency: str
    created_at: datetime


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


class CategoryCreate(BaseModel):
    name: str = Field(min_length=1, max_length=60)
    type: TransactionType
    color: str = Field(default="#64748b", max_length=20)
    icon: str = Field(default="circle", max_length=40)


class CategoryUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=60)
    color: str | None = Field(default=None, max_length=20)
    icon: str | None = Field(default=None, max_length=40)


class CategoryOut(ORMModel):
    id: UUID
    name: str
    type: TransactionType
    color: str
    icon: str
    is_system: bool


class TransactionCreate(BaseModel):
    type: TransactionType
    amount: Decimal = Field(gt=0, le=Decimal("999999999999.99"), decimal_places=2)
    transaction_date: date
    category_id: UUID | None = None
    merchant: str | None = Field(default=None, max_length=120)
    description: str | None = Field(default=None, max_length=500)


class TransactionUpdate(BaseModel):
    type: TransactionType | None = None
    amount: Decimal | None = Field(
        default=None, gt=0, le=Decimal("999999999999.99"), decimal_places=2
    )
    transaction_date: date | None = None
    category_id: UUID | None = None
    merchant: str | None = Field(default=None, max_length=120)
    description: str | None = Field(default=None, max_length=500)


class TransactionOut(ORMModel):
    id: UUID
    type: TransactionType
    amount: Decimal
    transaction_date: date
    merchant: str | None
    description: str | None
    category: CategoryOut
    categorization_source: CategorizationSource
    categorization_confidence: Decimal | None


class BudgetItem(BaseModel):
    category_id: UUID | None = None
    limit_amount: Decimal = Field(gt=0, le=Decimal("999999999999.99"))
    alert_threshold_percentage: int = Field(default=80, ge=1, le=100)


class BudgetUpsert(BaseModel):
    budgets: list[BudgetItem] = Field(min_length=1, max_length=100)
