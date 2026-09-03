"""Initial Smart Budget schema."""
import sqlalchemy as sa

from alembic import op

revision = "20260901_0001"
down_revision = None
branch_labels = None
depends_on = None


def upgrade():
    op.create_table("users", sa.Column("id", sa.Uuid(), primary_key=True), sa.Column("email", sa.String(320), nullable=False), sa.Column("full_name", sa.String(120), nullable=False), sa.Column("password_hash", sa.String(255), nullable=False), sa.Column("preferred_currency", sa.String(3), nullable=False, server_default="NPR"), sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.true()), sa.Column("created_at", sa.DateTime(timezone=True), nullable=False), sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False), sa.UniqueConstraint("email"))
    op.create_index("ix_users_email", "users", ["email"])
    op.create_table("categories", sa.Column("id", sa.Uuid(), primary_key=True), sa.Column("user_id", sa.Uuid(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=True), sa.Column("name", sa.String(60), nullable=False), sa.Column("type", sa.Enum("INCOME", "EXPENSE", name="transactiontype"), nullable=False), sa.Column("color", sa.String(20), nullable=False), sa.Column("icon", sa.String(40), nullable=False), sa.Column("is_system", sa.Boolean(), nullable=False), sa.Column("created_at", sa.DateTime(timezone=True), nullable=False), sa.UniqueConstraint("user_id", "name", "type", name="uq_category_owner_name_type"))
    op.create_table("transactions", sa.Column("id", sa.Uuid(), primary_key=True), sa.Column("user_id", sa.Uuid(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False), sa.Column("category_id", sa.Uuid(), sa.ForeignKey("categories.id", ondelete="RESTRICT"), nullable=False), sa.Column("type", sa.Enum("INCOME", "EXPENSE", name="transactiontype"), nullable=False), sa.Column("amount", sa.Numeric(14, 2), nullable=False), sa.Column("transaction_date", sa.Date(), nullable=False), sa.Column("merchant", sa.String(120)), sa.Column("description", sa.Text()), sa.Column("categorization_source", sa.Enum("MANUAL", "RULE", "ML", name="categorizationsource"), nullable=False), sa.Column("categorization_confidence", sa.Numeric(5, 4)), sa.Column("created_at", sa.DateTime(timezone=True), nullable=False), sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False), sa.Column("deleted_at", sa.DateTime(timezone=True)))
    op.create_index("ix_transaction_user_date", "transactions", ["user_id", "transaction_date"])
    op.create_index("ix_transaction_user_category", "transactions", ["user_id", "category_id"])
    op.create_table("budgets", sa.Column("id", sa.Uuid(), primary_key=True), sa.Column("user_id", sa.Uuid(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False), sa.Column("category_id", sa.Uuid(), sa.ForeignKey("categories.id", ondelete="RESTRICT")), sa.Column("month", sa.Date(), nullable=False), sa.Column("limit_amount", sa.Numeric(14, 2), nullable=False), sa.Column("alert_threshold_percentage", sa.Integer(), nullable=False), sa.Column("created_at", sa.DateTime(timezone=True), nullable=False), sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False), sa.UniqueConstraint("user_id", "category_id", "month", name="uq_budget_owner_category_month"))
    op.create_index("ix_budget_user_month", "budgets", ["user_id", "month"])
    op.create_table("category_rules", sa.Column("id", sa.Uuid(), primary_key=True), sa.Column("user_id", sa.Uuid(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False), sa.Column("keyword", sa.String(80), nullable=False), sa.Column("category_id", sa.Uuid(), sa.ForeignKey("categories.id", ondelete="CASCADE"), nullable=False), sa.Column("priority", sa.Integer(), nullable=False), sa.Column("created_at", sa.DateTime(timezone=True), nullable=False))
    op.create_table("predictions", sa.Column("id", sa.Uuid(), primary_key=True), sa.Column("user_id", sa.Uuid(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False), sa.Column("target_month", sa.Date(), nullable=False), sa.Column("predicted_expense", sa.Numeric(14, 2), nullable=False), sa.Column("model_name", sa.String(60), nullable=False), sa.Column("model_version", sa.String(30), nullable=False), sa.Column("trained_rows", sa.Integer(), nullable=False), sa.Column("generated_at", sa.DateTime(timezone=True), nullable=False), sa.UniqueConstraint("user_id", "target_month", name="uq_prediction_owner_month"))
    op.create_index("ix_prediction_user_month", "predictions", ["user_id", "target_month"])
    op.create_table("refresh_tokens", sa.Column("id", sa.Uuid(), primary_key=True), sa.Column("user_id", sa.Uuid(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False), sa.Column("token_hash", sa.String(64), nullable=False), sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False), sa.Column("revoked_at", sa.DateTime(timezone=True)), sa.Column("created_at", sa.DateTime(timezone=True), nullable=False), sa.UniqueConstraint("token_hash"))
    op.create_index("ix_refresh_tokens_token_hash", "refresh_tokens", ["token_hash"])


def downgrade():
    for table in ["refresh_tokens", "predictions", "category_rules", "budgets", "transactions", "categories", "users"]: op.drop_table(table)

