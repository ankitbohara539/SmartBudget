from typing import Annotated

from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_session
from app.core.exceptions import DomainError
from app.core.security import decode_access_token
from app.models import User

bearer = HTTPBearer(auto_error=False)
SessionDep = Annotated[AsyncSession, Depends(get_session)]


async def get_current_user(
    session: SessionDep,
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)],
) -> User:
    if credentials is None:
        raise DomainError("AUTHENTICATION_REQUIRED", "Authentication is required.", 401)
    try:
        user_id = decode_access_token(credentials.credentials)
    except ValueError as exc:
        raise DomainError(
            "INVALID_CREDENTIALS", "Invalid authentication credentials.", 401
        ) from exc
    user = await session.scalar(select(User).where(User.id == user_id, User.is_active.is_(True)))
    if user is None:
        raise DomainError("INVALID_CREDENTIALS", "Invalid authentication credentials.", 401)
    return user


CurrentUser = Annotated[User, Depends(get_current_user)]
