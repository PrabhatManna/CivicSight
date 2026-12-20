from typing import Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile

from app.config import Settings, get_settings
from app.models.issue import AiEngineTelemetry, AnalyzeResponse, UserPublic
from app.services import gemini_service
from app.services.auth_service import get_current_user, require_authority
from app.services.gemini_router import get_gemini_router

router = APIRouter(prefix="/api", tags=["analysis"])

ALLOWED_IMAGE_TYPES = {"image/jpeg", "image/png", "image/webp"}
ALLOWED_VIDEO_TYPES = {"video/mp4", "video/webm", "video/quicktime"}


@router.post("/analyze", response_model=AnalyzeResponse)
async def analyze_issue(
    image: UploadFile = File(...),
    video: Optional[UploadFile] = File(default=None),
    voiceDescription: Optional[str] = Form(default=None),
    modelMode: Optional[str] = Form(default="auto"),
    _user: UserPublic = Depends(get_current_user),
    settings: Settings = Depends(get_settings),
) -> AnalyzeResponse:
    content_type = (image.content_type or "").lower()
    if content_type not in ALLOWED_IMAGE_TYPES:
        raise HTTPException(
            status_code=400,
            detail="Unsupported image format. Please capture JPEG, PNG, or WebP.",
        )

    image_bytes = await image.read()
    if not image_bytes:
        raise HTTPException(status_code=400, detail="Captured image file is empty.")
    if len(image_bytes) > settings.max_image_bytes:
        raise HTTPException(
            status_code=413,
            detail=f"Image exceeds the {settings.max_image_bytes // (1024 * 1024)} MB limit.",
        )

    if video is not None and video.filename:
        video_type = (video.content_type or "").lower()
        if video_type and video_type not in ALLOWED_VIDEO_TYPES:
            raise HTTPException(
                status_code=400,
                detail="Unsupported video format. Please upload MP4, WebM, or MOV.",
            )
        video_bytes = await video.read()
        if len(video_bytes) > settings.max_video_bytes:
            raise HTTPException(
                status_code=413,
                detail=f"Video exceeds the {settings.max_video_bytes // (1024 * 1024)} MB limit.",
            )

    clean_mode = (modelMode or "auto").strip().lower()
    if clean_mode not in ("auto", "neon"):
        clean_mode = "auto"

    return gemini_service.analyze_civic_image(
        image_bytes=image_bytes,
        mime_type=content_type,
        settings=settings,
        voice_description=voiceDescription.strip() if voiceDescription else None,
        model_mode=clean_mode,
    )


@router.get("/ai/telemetry", response_model=AiEngineTelemetry)
def get_ai_telemetry(
    _user: UserPublic = Depends(get_current_user),
    settings: Settings = Depends(get_settings),
) -> AiEngineTelemetry:
    return get_gemini_router().get_telemetry(settings)


@router.post("/ai/probe", response_model=AiEngineTelemetry)
def probe_ai_models(
    _user: UserPublic = Depends(require_authority),
    settings: Settings = Depends(get_settings),
) -> AiEngineTelemetry:
    return get_gemini_router().probe_models(settings)
