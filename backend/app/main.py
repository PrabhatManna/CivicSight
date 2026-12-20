from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, Response
from fastapi.staticfiles import StaticFiles

from app.config import get_settings
from app.routes import analyze, auth, issues, live
from app.services.gemini_router import get_gemini_router
from app.services.storage_service import LocalMediaStorage, get_storage_services

settings = get_settings()

app = FastAPI(
    title="CivicSight API",
    description="AI-powered civic infrastructure issue reporting, tracking, and resolution API.",
    version="2.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(analyze.router)
app.include_router(issues.router)
app.include_router(live.router)


@app.get("/api/health")
def health_check() -> dict[str, object]:
    repo, _ = get_storage_services(settings)
    telemetry = get_gemini_router().get_telemetry(settings)
    return {
        "status": "ok",
        "storageMode": repo.mode_name,
        "geminiConfigured": settings.gemini_configured,
        "geminiModel": settings.gemini_model,
        "fallbackModel": settings.gemini_fallback_model,
        "liveModel": settings.gemini_live_model,
        "aiEngine": telemetry.model_dump(),
        "maxGpsAccuracyMeters": settings.max_gps_accuracy_meters,
        "resolutionMaxDistanceMeters": settings.resolution_max_distance_meters,
    }


@app.get("/api/media/{blob_path:path}")
def serve_cloud_media(blob_path: str) -> Response:
    if (
        not blob_path.startswith("civic_issues/")
        or ".." in blob_path
        or "\\" in blob_path
    ):
        raise HTTPException(status_code=400, detail="Invalid media path.")
    _, media_storage_svc = get_storage_services(settings)
    result = media_storage_svc.download(blob_path)
    if result is None:
        raise HTTPException(status_code=404, detail="Media object not found.")
    data, content_type = result
    return Response(
        content=data,
        media_type=content_type,
        headers={"Cache-Control": "public, max-age=3600"},
    )


# Serve local uploaded media when running in local storage fallback mode
_, media_storage = get_storage_services(settings)
if isinstance(media_storage, LocalMediaStorage):
    app.mount(
        "/uploads",
        StaticFiles(directory=str(media_storage.uploads_dir)),
        name="uploads",
    )

# Serve built frontend SPA in single-container production deployments (Cloud Run)
FRONTEND_DIST = Path(__file__).resolve().parent.parent.parent / "frontend" / "dist"
if FRONTEND_DIST.exists() and (FRONTEND_DIST / "index.html").exists():
    assets_dir = FRONTEND_DIST / "assets"
    if assets_dir.exists():
        app.mount("/assets", StaticFiles(directory=str(assets_dir)), name="assets")

    @app.get("/{full_path:path}")
    def serve_spa(full_path: str):
        dist_root = FRONTEND_DIST.resolve()
        candidate = (FRONTEND_DIST / full_path).resolve()
        if full_path and candidate.is_relative_to(dist_root) and candidate.is_file():
            return FileResponse(str(candidate))
        return FileResponse(str(FRONTEND_DIST / "index.html"))
