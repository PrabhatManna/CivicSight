import secrets
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status

from app.config import Settings, get_settings
from app.models.issue import (
    AuthResponse,
    LoginRequest,
    RegisterCitizenRequest,
    UserPublic,
    UserStored,
)
from app.services.auth_service import (
    create_access_token,
    get_current_user,
    hash_password,
    to_public_user,
    validate_email,
    verify_password,
)
from app.services.storage_service import get_storage_services

router = APIRouter(prefix="/api/auth", tags=["auth"])


@router.post("/register", response_model=AuthResponse, status_code=status.HTTP_201_CREATED)
def register_citizen(
    payload: RegisterCitizenRequest,
    settings: Settings = Depends(get_settings),
) -> AuthResponse:
    email = validate_email(payload.email)
    display_name = payload.displayName.strip()
    if len(display_name) < 2:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Display name must be at least 2 characters.",
        )
    if len(payload.password) < 8:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Password must be at least 8 characters long.",
        )

    repo, _ = get_storage_services(settings)
    if repo.get_user_by_email(email) is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )

    # Role is strictly hardcoded to "citizen". Municipal authority accounts
    # must be provisioned through a controlled administrative process.
    stored = UserStored(
        userId=f"USR-{secrets.token_hex(4).upper()}",
        email=email,
        displayName=display_name,
        role="citizen",
        department=None,
        createdAt=datetime.now(timezone.utc).isoformat(),
        passwordHash=hash_password(payload.password),
    )
    repo.create_user(stored)
    public_user = to_public_user(stored)
    token = create_access_token(public_user, settings)
    return AuthResponse(accessToken=token, user=public_user)


@router.post("/login", response_model=AuthResponse)
def login(
    payload: LoginRequest,
    settings: Settings = Depends(get_settings),
) -> AuthResponse:
    raw_id = (payload.identifier or payload.email or "").strip()
    if not raw_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Email or Authority ID is required.",
        )
    if not payload.password:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Password is required.",
        )

    repo, _ = get_storage_services(settings)
    if "@" in raw_id:
        email = validate_email(raw_id)
        stored = repo.get_user_by_email(email)
    else:
        stored = repo.get_user_by_id(raw_id.upper())

    if stored is None or not verify_password(payload.password, stored.passwordHash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid credentials. Please check your email/ID and password.",
        )

    # Role is strictly validated on the backend; never trust frontend portal selection
    # to elevate permissions. Reject citizen accounts attempting the Authority portal.
    if payload.portal == "authority" and stored.role != "authority":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This account does not have Municipal Authority access. Please use standard Sign In.",
        )

    public_user = to_public_user(stored)
    token = create_access_token(public_user, settings)
    return AuthResponse(accessToken=token, user=public_user)


@router.get("/me", response_model=UserPublic)
def get_me(current_user: UserPublic = Depends(get_current_user)) -> UserPublic:
    return current_user
