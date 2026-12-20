import hashlib
import json
import secrets
from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile, status

from app.config import Settings, get_settings
from app.models.issue import (
    ALLOWED_CATEGORIES,
    ALLOWED_SEVERITIES,
    AUTHORITY_DIRECT_STATUSES,
    AuditLogEntry,
    AuthorityAssignmentRecord,
    CitizenReopenRequest,
    DashboardStatsResponse,
    EvidenceRecord,
    IssueRecord,
    IssueStatusUpdateRequest,
    NotificationRecord,
    ResolutionVerification,
    UserPublic,
    VerificationState,
    VerifyResolutionRequest,
)
from app.services.analytics_service import compute_dashboard_stats
from app.services.auth_service import get_current_user, require_authority
from app.services.storage_service import get_storage_services, haversine_meters

router = APIRouter(prefix="/api", tags=["issues"])

ALLOWED_IMAGE_TYPES = {"image/jpeg", "image/png", "image/webp"}
ALLOWED_VIDEO_TYPES = {"video/mp4", "video/webm", "video/quicktime"}

EXT_BY_MIME = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
    "video/mp4": ".mp4",
    "video/webm": ".webm",
    "video/quicktime": ".mov",
}


def generate_issue_id() -> str:
    year = datetime.now(timezone.utc).year
    suffix = secrets.token_hex(3).upper()
    return f"CS-{year}-{suffix}"


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _sanitize_for_citizen(issue: IssueRecord) -> IssueRecord:
    """Strip authority-only internal remarks before returning a record to a citizen."""
    clean_history = [
        entry.model_copy(update={"internalRemarks": None})
        for entry in issue.statusHistory
    ]
    return issue.model_copy(update={"statusHistory": clean_history})


def _can_user_read_issue(issue: IssueRecord, user: UserPublic) -> bool:
    if user.role == "authority":
        return True
    # Citizens can view complaints they own (or legacy unowned records looked up directly by ID)
    return issue.citizenId == user.userId or issue.citizenId is None


def _compute_verification_state(
    location_source: str,
    accuracy_meters: Optional[float],
    max_accuracy_meters: float,
) -> VerificationState:
    if location_source == "gps":
        if accuracy_meters is not None and accuracy_meters <= max_accuracy_meters:
            return "Location Verified"
        return "Pending Verification"
    # Manual fallback is never marked GPS Location Verified
    return "Integrity Recorded"


@router.post("/issues", response_model=IssueRecord, status_code=status.HTTP_201_CREATED)
async def create_issue(
    image: UploadFile = File(...),
    video: Optional[UploadFile] = File(default=None),
    category: str = Form(...),
    description: str = Form(...),
    severity: str = Form(...),
    severityReasoning: str = Form(...),
    safetyReasoning: Optional[str] = Form(default=None),
    recommendedAction: Optional[str] = Form(default=None),
    visibleEvidence: str = Form(default="[]"),
    confidence: float = Form(...),
    latitude: float = Form(...),
    longitude: float = Form(...),
    accuracyMeters: Optional[float] = Form(default=None),
    locationSource: str = Form(default="gps"),
    clientCaptureTimestamp: Optional[str] = Form(default=None),
    captureMethod: str = Form(default="camera"),
    areaName: str = Form(default="Unspecified Area"),
    voiceDescription: Optional[str] = Form(default=None),
    aiModel: str = Form(default="gemini-3.5-flash-lite"),
    isCivicIssue: str = Form(default="true"),
    current_user: UserPublic = Depends(get_current_user),
    settings: Settings = Depends(get_settings),
) -> IssueRecord:
    if captureMethod.strip().lower() != "camera":
        raise HTTPException(
            status_code=400,
            detail="Verified civic complaints require live camera evidence capture.",
        )

    if isCivicIssue.strip().lower() != "true":
        raise HTTPException(
            status_code=400,
            detail="Rejected images cannot be submitted as civic complaints.",
        )

    cat_clean = category.strip().lower()
    if cat_clean not in ALLOWED_CATEGORIES:
        raise HTTPException(
            status_code=400,
            detail=f"Invalid category '{category}'. Allowed: {', '.join(ALLOWED_CATEGORIES)}.",
        )

    sev_clean = severity.strip().title()
    if sev_clean not in ALLOWED_SEVERITIES:
        raise HTTPException(
            status_code=400,
            detail=f"Invalid severity '{severity}'. Allowed: {', '.join(ALLOWED_SEVERITIES)}.",
        )

    loc_src = locationSource.strip().lower()
    if loc_src not in ("gps", "manual"):
        raise HTTPException(status_code=400, detail="locationSource must be 'gps' or 'manual'.")

    if not (-90.0 <= latitude <= 90.0 and -180.0 <= longitude <= 180.0):
        raise HTTPException(
            status_code=400,
            detail="Invalid GPS coordinates. Latitude must be [-90, 90] and longitude [-180, 180].",
        )

    if accuracyMeters is not None and accuracyMeters < 0:
        raise HTTPException(status_code=400, detail="GPS accuracy must be non-negative.")

    if not (0.0 <= confidence <= 1.0):
        raise HTTPException(
            status_code=400,
            detail="Confidence score must be between 0.0 and 1.0.",
        )

    desc_clean = description.strip()
    if not desc_clean:
        raise HTTPException(status_code=400, detail="Issue description is required.")

    try:
        evidence_raw = json.loads(visibleEvidence)
        if not isinstance(evidence_raw, list):
            raise ValueError("Must be a list")
        evidence_list = [str(item).strip() for item in evidence_raw if str(item).strip()]
    except (json.JSONDecodeError, ValueError) as exc:
        raise HTTPException(
            status_code=400,
            detail="visibleEvidence must be a valid JSON array of strings.",
        ) from exc

    image_type = (image.content_type or "").lower()
    if image_type not in ALLOWED_IMAGE_TYPES:
        raise HTTPException(
            status_code=400,
            detail="Unsupported image format. Please capture JPEG, PNG, or WebP.",
        )
    image_bytes = await image.read()
    if not image_bytes:
        raise HTTPException(status_code=400, detail="Image file is empty.")
    if len(image_bytes) > settings.max_image_bytes:
        raise HTTPException(
            status_code=413,
            detail=f"Image exceeds the {settings.max_image_bytes // (1024 * 1024)} MB limit.",
        )

    video_bytes: Optional[bytes] = None
    video_type = ""
    if video is not None and video.filename:
        video_type = (video.content_type or "video/mp4").lower()
        if video_type not in ALLOWED_VIDEO_TYPES:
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

    repo, media_storage = get_storage_services(settings)
    issue_id = generate_issue_id()
    server_ts = _now_iso()
    capture_ts = (clientCaptureTimestamp or "").strip() or server_ts

    # Backend-generated SHA-256 hash of received image bytes
    sha256_hash = hashlib.sha256(image_bytes).hexdigest()

    verification_state = _compute_verification_state(
        location_source=loc_src,
        accuracy_meters=accuracyMeters,
        max_accuracy_meters=settings.max_gps_accuracy_meters,
    )

    duplicate_of = repo.find_nearby_duplicate(
        category=cat_clean,
        latitude=latitude,
        longitude=longitude,
        radius_meters=settings.duplicate_radius_meters,
    )

    image_ext = EXT_BY_MIME.get(image_type, ".jpg")
    image_url, storage_path = media_storage.upload(
        issue_id=issue_id,
        filename=f"before_repair_{secrets.token_hex(2)}{image_ext}",
        data=image_bytes,
        content_type=image_type,
    )

    video_url: Optional[str] = None
    if video_bytes:
        video_ext = EXT_BY_MIME.get(video_type, ".mp4")
        video_url, _ = media_storage.upload(
            issue_id=issue_id,
            filename=f"evidence_video{video_ext}",
            data=video_bytes,
            content_type=video_type,
        )

    evidence_id = f"EV-{secrets.token_hex(4).upper()}"
    original_evidence = EvidenceRecord(
        evidenceId=evidence_id,
        complaintId=issue_id,
        evidenceType="BEFORE_REPAIR",
        imageUrl=image_url,
        storagePath=storage_path,
        sha256=sha256_hash,
        latitude=round(latitude, 6),
        longitude=round(longitude, 6),
        accuracyMeters=round(accuracyMeters, 1) if accuracyMeters is not None else None,
        locationSource=loc_src,  # type: ignore[arg-type]
        clientCaptureTimestamp=capture_ts,
        serverSubmissionTimestamp=server_ts,
        submittedBy=current_user.userId,
        submittedByName=current_user.displayName,
        verificationState=verification_state,
    )
    repo.create_evidence_record(original_evidence)

    audit_submitted = AuditLogEntry(
        auditId=f"AUD-{secrets.token_hex(4).upper()}",
        complaintId=issue_id,
        previousStatus=None,
        newStatus="Submitted",
        updatedBy=current_user.userId,
        updatedByName=current_user.displayName,
        updatedByRole=current_user.role,
        timestamp=server_ts,
        remarks="Complaint submitted with live camera evidence.",
        evidenceId=evidence_id,
    )
    audit_ai = AuditLogEntry(
        auditId=f"AUD-{secrets.token_hex(4).upper()}",
        complaintId=issue_id,
        previousStatus="Submitted",
        newStatus="AI Verified",
        updatedBy="SYSTEM-GEMINI",
        updatedByName="CivicSight AI Verification",
        updatedByRole="system",
        timestamp=server_ts,
        remarks=f"Classified as {cat_clean} ({sev_clean} severity, {round(confidence * 100)}% confidence).",
        evidenceId=evidence_id,
    )
    repo.append_audit_log(audit_submitted)
    repo.append_audit_log(audit_ai)

    record = IssueRecord(
        issueId=issue_id,
        citizenId=current_user.userId,
        citizenName=current_user.displayName,
        category=cat_clean,  # type: ignore[arg-type]
        description=desc_clean,
        severity=sev_clean,  # type: ignore[arg-type]
        latitude=round(latitude, 6),
        longitude=round(longitude, 6),
        locationAccuracy=round(accuracyMeters, 1) if accuracyMeters is not None else None,
        locationSource=loc_src,  # type: ignore[arg-type]
        captureTimestamp=capture_ts,
        serverTimestamp=server_ts,
        verificationState=verification_state,
        imageUrl=image_url,
        videoUrl=video_url,
        voiceDescription=voiceDescription.strip() if voiceDescription and voiceDescription.strip() else None,
        areaName=areaName.strip() or "Unspecified Area",
        confidence=round(confidence, 4),
        status="AI Verified",
        duplicateOf=duplicate_of,
        severityReasoning=severityReasoning.strip(),
        safetyReasoning=safetyReasoning.strip() if safetyReasoning and safetyReasoning.strip() else None,
        recommendedAction=recommendedAction.strip() if recommendedAction and recommendedAction.strip() else None,
        visibleEvidence=evidence_list,
        aiModel=aiModel.strip() or settings.gemini_model,
        createdAt=server_ts,
        updatedAt=server_ts,
        latestPublicUpdate="Complaint verified by Gemini AI and queued for municipal review.",
        originalEvidence=original_evidence,
        statusHistory=[audit_submitted, audit_ai],
    )
    created = repo.create(record)

    # Emit notifications
    repo.create_notification(
        NotificationRecord(
            notificationId=f"NTF-{secrets.token_hex(4).upper()}",
            userId=current_user.userId,
            complaintId=issue_id,
            message=f"Your complaint {issue_id} has been submitted.",
            createdAt=server_ts,
        )
    )
    repo.create_notification(
        NotificationRecord(
            notificationId=f"NTF-{secrets.token_hex(4).upper()}",
            userId=None,
            targetRole="authority",
            complaintId=issue_id,
            message=f"New {sev_clean}-severity {cat_clean} complaint submitted ({issue_id}).",
            createdAt=server_ts,
        )
    )

    return created


@router.get("/issues", response_model=list[IssueRecord])
def list_issues(
    category: Optional[str] = Query(default=None),
    severity: Optional[str] = Query(default=None),
    status_filter: Optional[str] = Query(default=None, alias="status"),
    area: Optional[str] = Query(default=None),
    dateFrom: Optional[str] = Query(default=None),
    dateTo: Optional[str] = Query(default=None),
    search: Optional[str] = Query(default=None),
    current_user: UserPublic = Depends(get_current_user),
    settings: Settings = Depends(get_settings),
) -> list[IssueRecord]:
    repo, _ = get_storage_services(settings)
    citizen_scope = None if current_user.role == "authority" else current_user.userId
    records = repo.list(
        category=category,
        severity=severity,
        status=status_filter,
        search=search,
        area=area,
        date_from=dateFrom,
        date_to=dateTo,
        citizen_id=citizen_scope,
    )
    if current_user.role == "authority":
        return records
    return [_sanitize_for_citizen(r) for r in records]


@router.get("/issues/{issue_id}", response_model=IssueRecord)
def get_issue(
    issue_id: str,
    current_user: UserPublic = Depends(get_current_user),
    settings: Settings = Depends(get_settings),
) -> IssueRecord:
    repo, _ = get_storage_services(settings)
    record = repo.get(issue_id)
    if record is None:
        raise HTTPException(status_code=404, detail=f"Issue '{issue_id}' not found.")
    if not _can_user_read_issue(record, current_user):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You are not authorized to view this complaint.",
        )
    return record if current_user.role == "authority" else _sanitize_for_citizen(record)


@router.get("/track/{issue_id}", response_model=IssueRecord)
def track_issue(
    issue_id: str,
    current_user: UserPublic = Depends(get_current_user),
    settings: Settings = Depends(get_settings),
) -> IssueRecord:
    return get_issue(issue_id=issue_id, current_user=current_user, settings=settings)


@router.patch("/issues/{issue_id}/status", response_model=IssueRecord)
def update_issue_status(
    issue_id: str,
    payload: IssueStatusUpdateRequest,
    authority: UserPublic = Depends(require_authority),
    settings: Settings = Depends(get_settings),
) -> IssueRecord:
    if payload.status == "Resolved":
        raise HTTPException(
            status_code=400,
            detail=(
                "Complaints cannot be marked Resolved directly. "
                "Submit live resolution evidence and approve verification first."
            ),
        )
    if payload.status not in AUTHORITY_DIRECT_STATUSES:
        raise HTTPException(
            status_code=400,
            detail=f"Invalid direct status transition to '{payload.status}'. Allowed: {', '.join(AUTHORITY_DIRECT_STATUSES)}.",
        )

    repo, _ = get_storage_services(settings)
    record = repo.get(issue_id)
    if record is None:
        raise HTTPException(status_code=404, detail=f"Issue '{issue_id}' not found.")

    now = _now_iso()
    prev_status = record.status

    assigned_id = record.assignedAuthorityId
    assigned_name = record.assignedAuthorityName
    assigned_dept = record.assignedDepartment
    if payload.assignedAuthorityId:
        target_auth = repo.get_user_by_id(payload.assignedAuthorityId)
        if target_auth is None or target_auth.role != "authority":
            raise HTTPException(status_code=400, detail="Assigned user must be a valid authority account.")
        assigned_id = target_auth.userId
        assigned_name = target_auth.displayName
        assigned_dept = payload.assignedDepartment or target_auth.department
        repo.create_assignment(
            AuthorityAssignmentRecord(
                assignmentId=f"ASN-{secrets.token_hex(4).upper()}",
                complaintId=issue_id,
                assignedAuthorityId=assigned_id,
                assignedAuthorityName=assigned_name,
                assignedDepartment=assigned_dept,
                assignedBy=authority.userId,
                assignedAt=now,
                remarks=payload.publicRemarks,
            )
        )
    elif payload.assignedDepartment is not None:
        assigned_dept = payload.assignedDepartment.strip() or assigned_dept

    default_public = {
        "Under Review": "Your complaint is under municipal review.",
        "Assigned": f"Your complaint has been assigned to {assigned_dept or assigned_name or 'a municipal team'}.",
        "In Progress": "Work has started on your complaint.",
        "Rejected": "Your complaint was reviewed and rejected.",
    }[payload.status]
    public_note = (payload.publicRemarks or "").strip() or default_public

    audit_entry = AuditLogEntry(
        auditId=f"AUD-{secrets.token_hex(4).upper()}",
        complaintId=issue_id,
        previousStatus=prev_status,
        newStatus=payload.status,
        updatedBy=authority.userId,
        updatedByName=authority.displayName,
        updatedByRole=authority.role,
        timestamp=now,
        remarks=public_note,
        internalRemarks=(payload.internalRemarks or "").strip() or None,
    )
    repo.append_audit_log(audit_entry)

    updated = record.model_copy(
        update={
            "status": payload.status,
            "updatedAt": now,
            "assignedAuthorityId": assigned_id,
            "assignedAuthorityName": assigned_name,
            "assignedDepartment": assigned_dept,
            "latestPublicUpdate": public_note,
            "statusHistory": [*record.statusHistory, audit_entry],
        }
    )
    saved = repo.save(updated)

    if record.citizenId:
        repo.create_notification(
            NotificationRecord(
                notificationId=f"NTF-{secrets.token_hex(4).upper()}",
                userId=record.citizenId,
                complaintId=issue_id,
                message=public_note,
                createdAt=now,
            )
        )

    return saved


@router.post("/issues/{issue_id}/resolution-evidence", response_model=IssueRecord)
async def submit_resolution_evidence(
    issue_id: str,
    image: UploadFile = File(...),
    latitude: float = Form(...),
    longitude: float = Form(...),
    accuracyMeters: Optional[float] = Form(default=None),
    locationSource: str = Form(default="gps"),
    clientCaptureTimestamp: Optional[str] = Form(default=None),
    captureMethod: str = Form(default="camera"),
    completionRemarks: str = Form(...),
    authority: UserPublic = Depends(require_authority),
    settings: Settings = Depends(get_settings),
) -> IssueRecord:
    if captureMethod.strip().lower() != "camera":
        raise HTTPException(
            status_code=400,
            detail="Resolution evidence must be captured live using the device camera.",
        )

    remarks = completionRemarks.strip()
    if len(remarks) < 5:
        raise HTTPException(
            status_code=400,
            detail="Please provide completion remarks (at least 5 characters).",
        )

    loc_src = locationSource.strip().lower()
    if loc_src not in ("gps", "manual"):
        raise HTTPException(status_code=400, detail="locationSource must be 'gps' or 'manual'.")

    if not (-90.0 <= latitude <= 90.0 and -180.0 <= longitude <= 180.0):
        raise HTTPException(status_code=400, detail="Invalid GPS coordinates.")

    image_type = (image.content_type or "").lower()
    if image_type not in ALLOWED_IMAGE_TYPES:
        raise HTTPException(
            status_code=400,
            detail="Unsupported image format. Please capture JPEG, PNG, or WebP.",
        )
    image_bytes = await image.read()
    if not image_bytes:
        raise HTTPException(status_code=400, detail="Resolution image is empty.")
    if len(image_bytes) > settings.max_image_bytes:
        raise HTTPException(status_code=413, detail="Resolution image exceeds the 10 MB limit.")

    repo, media_storage = get_storage_services(settings)
    record = repo.get(issue_id)
    if record is None:
        raise HTTPException(status_code=404, detail=f"Issue '{issue_id}' not found.")

    server_ts = _now_iso()
    capture_ts = (clientCaptureTimestamp or "").strip() or server_ts
    sha256_hash = hashlib.sha256(image_bytes).hexdigest()

    distance_m = haversine_meters(record.latitude, record.longitude, latitude, longitude)
    distance_flagged = distance_m > settings.resolution_max_distance_meters
    verification_state = _compute_verification_state(
        location_source=loc_src,
        accuracy_meters=accuracyMeters,
        max_accuracy_meters=settings.max_gps_accuracy_meters,
    )
    if distance_flagged:
        verification_state = "Pending Verification"

    image_ext = EXT_BY_MIME.get(image_type, ".jpg")
    image_url, storage_path = media_storage.upload(
        issue_id=issue_id,
        filename=f"after_repair_{secrets.token_hex(3)}{image_ext}",
        data=image_bytes,
        content_type=image_type,
    )

    evidence_id = f"EV-{secrets.token_hex(4).upper()}"
    after_evidence = EvidenceRecord(
        evidenceId=evidence_id,
        complaintId=issue_id,
        evidenceType="AFTER_REPAIR",
        imageUrl=image_url,
        storagePath=storage_path,
        sha256=sha256_hash,
        latitude=round(latitude, 6),
        longitude=round(longitude, 6),
        accuracyMeters=round(accuracyMeters, 1) if accuracyMeters is not None else None,
        locationSource=loc_src,  # type: ignore[arg-type]
        clientCaptureTimestamp=capture_ts,
        serverSubmissionTimestamp=server_ts,
        submittedBy=authority.userId,
        submittedByName=authority.displayName,
        verificationState=verification_state,
        distanceFromOriginalMeters=round(distance_m, 1),
        distanceFlagged=distance_flagged,
        remarks=remarks,
    )
    repo.create_evidence_record(after_evidence)

    flag_note = (
        f" (Flagged: captured {round(distance_m)}m from original location; exceeds {round(settings.resolution_max_distance_meters)}m threshold.)"
        if distance_flagged
        else f" (Captured {round(distance_m)}m from original location.)"
    )
    audit_entry = AuditLogEntry(
        auditId=f"AUD-{secrets.token_hex(4).upper()}",
        complaintId=issue_id,
        previousStatus=record.status,
        newStatus="Resolution Submitted",
        updatedBy=authority.userId,
        updatedByName=authority.displayName,
        updatedByRole=authority.role,
        timestamp=server_ts,
        remarks=f"Resolution evidence submitted: {remarks}{flag_note}",
        evidenceId=evidence_id,
    )
    repo.append_audit_log(audit_entry)

    updated = record.model_copy(
        update={
            "status": "Resolution Submitted",
            "updatedAt": server_ts,
            "resolutionEvidence": after_evidence,
            "resolutionEvidenceHistory": [*record.resolutionEvidenceHistory, after_evidence],
            "resolutionVerification": None,
            "latestPublicUpdate": "Resolution evidence has been submitted and is awaiting final verification.",
            "statusHistory": [*record.statusHistory, audit_entry],
        }
    )
    saved = repo.save(updated)

    if record.citizenId:
        repo.create_notification(
            NotificationRecord(
                notificationId=f"NTF-{secrets.token_hex(4).upper()}",
                userId=record.citizenId,
                complaintId=issue_id,
                message=f"Resolution evidence has been submitted for complaint {issue_id}.",
                createdAt=server_ts,
            )
        )

    return saved


@router.post("/issues/{issue_id}/verify-resolution", response_model=IssueRecord)
def verify_resolution(
    issue_id: str,
    payload: VerifyResolutionRequest,
    reviewer: UserPublic = Depends(require_authority),
    settings: Settings = Depends(get_settings),
) -> IssueRecord:
    repo, _ = get_storage_services(settings)
    record = repo.get(issue_id)
    if record is None:
        raise HTTPException(status_code=404, detail=f"Issue '{issue_id}' not found.")

    if record.status != "Resolution Submitted" or record.resolutionEvidence is None:
        raise HTTPException(
            status_code=400,
            detail="Resolution verification requires submitted after-repair evidence.",
        )

    remarks = payload.remarks.strip()
    if payload.decision == "REJECT" and len(remarks) < 5:
        raise HTTPException(
            status_code=400,
            detail="A rejection reason (at least 5 characters) is required when rejecting resolution evidence.",
        )

    now = _now_iso()
    ev_id = record.resolutionEvidence.evidenceId

    if payload.decision == "APPROVE":
        new_status = "Resolved"
        decision_str = "APPROVED"
        public_msg = f"Your complaint {issue_id} has been resolved."
        audit_note = remarks or "Resolution evidence inspected and approved."
    else:
        new_status = "In Progress"
        decision_str = "REJECTED"
        public_msg = "Submitted resolution evidence required revision; work returned to In Progress."
        audit_note = f"Resolution rejected: {remarks}"

    verification = ResolutionVerification(
        decision=decision_str,  # type: ignore[arg-type]
        reviewedBy=reviewer.userId,
        reviewerName=reviewer.displayName,
        reviewedAt=now,
        remarks=audit_note,
        evidenceId=ev_id,
    )

    audit_entry = AuditLogEntry(
        auditId=f"AUD-{secrets.token_hex(4).upper()}",
        complaintId=issue_id,
        previousStatus=record.status,
        newStatus=new_status,
        updatedBy=reviewer.userId,
        updatedByName=reviewer.displayName,
        updatedByRole=reviewer.role,
        timestamp=now,
        remarks=audit_note,
        evidenceId=ev_id,
    )
    repo.append_audit_log(audit_entry)

    # Preserve ALL historical evidence (originalEvidence + resolutionEvidenceHistory) untouched
    updated = record.model_copy(
        update={
            "status": new_status,
            "updatedAt": now,
            "resolutionVerification": verification,
            "latestPublicUpdate": public_msg,
            "statusHistory": [*record.statusHistory, audit_entry],
        }
    )
    saved = repo.save(updated)

    if record.citizenId:
        repo.create_notification(
            NotificationRecord(
                notificationId=f"NTF-{secrets.token_hex(4).upper()}",
                userId=record.citizenId,
                complaintId=issue_id,
                message=public_msg,
                createdAt=now,
            )
        )
    if payload.decision == "REJECT" and record.assignedAuthorityId:
        repo.create_notification(
            NotificationRecord(
                notificationId=f"NTF-{secrets.token_hex(4).upper()}",
                userId=record.assignedAuthorityId,
                complaintId=issue_id,
                message=f"Resolution evidence rejected for {issue_id}: {remarks}",
                createdAt=now,
            )
        )

    return saved


@router.post("/issues/{issue_id}/reopen", response_model=IssueRecord)
def reopen_complaint(
    issue_id: str,
    payload: CitizenReopenRequest,
    current_user: UserPublic = Depends(get_current_user),
    settings: Settings = Depends(get_settings),
) -> IssueRecord:
    reason = payload.reason.strip()
    if len(reason) < 5:
        raise HTTPException(
            status_code=400,
            detail="Please describe why this complaint remains unresolved (at least 5 characters).",
        )

    repo, _ = get_storage_services(settings)
    record = repo.get(issue_id)
    if record is None:
        raise HTTPException(status_code=404, detail=f"Issue '{issue_id}' not found.")

    if current_user.role != "citizen" or (record.citizenId and record.citizenId != current_user.userId):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only the reporting citizen can submit a reopen request.",
        )

    if record.status not in ("Resolved", "Resolution Submitted"):
        raise HTTPException(
            status_code=400,
            detail="Only complaints with submitted or approved resolution can be reopened.",
        )

    now = _now_iso()
    audit_entry = AuditLogEntry(
        auditId=f"AUD-{secrets.token_hex(4).upper()}",
        complaintId=issue_id,
        previousStatus=record.status,
        newStatus="Reopened",
        updatedBy=current_user.userId,
        updatedByName=current_user.displayName,
        updatedByRole=current_user.role,
        timestamp=now,
        remarks=f"Citizen reopen request: {reason}",
    )
    repo.append_audit_log(audit_entry)

    updated = record.model_copy(
        update={
            "status": "Reopened",
            "updatedAt": now,
            "latestPublicUpdate": "Reopen request submitted and awaiting municipal authority review.",
            "statusHistory": [*record.statusHistory, audit_entry],
        }
    )
    saved = repo.save(updated)

    repo.create_notification(
        NotificationRecord(
            notificationId=f"NTF-{secrets.token_hex(4).upper()}",
            userId=None,
            targetRole="authority",
            complaintId=issue_id,
            message=f"Citizen requested reopening complaint {issue_id}: {reason}",
            createdAt=now,
        )
    )
    return _sanitize_for_citizen(saved)


@router.get("/authorities", response_model=list[UserPublic])
def list_authorities(
    _authority: UserPublic = Depends(require_authority),
    settings: Settings = Depends(get_settings),
) -> list[UserPublic]:
    repo, _ = get_storage_services(settings)
    return repo.list_authorities()


@router.get("/notifications", response_model=list[NotificationRecord])
def list_notifications(
    current_user: UserPublic = Depends(get_current_user),
    settings: Settings = Depends(get_settings),
) -> list[NotificationRecord]:
    repo, _ = get_storage_services(settings)
    return repo.list_notifications_for_user(current_user)


@router.patch("/notifications/{notification_id}/read", response_model=NotificationRecord)
def mark_notification_read(
    notification_id: str,
    current_user: UserPublic = Depends(get_current_user),
    settings: Settings = Depends(get_settings),
) -> NotificationRecord:
    repo, _ = get_storage_services(settings)
    updated = repo.mark_notification_read(notification_id, current_user)
    if updated is None:
        raise HTTPException(status_code=404, detail="Notification not found.")
    return updated


@router.get("/dashboard/stats", response_model=DashboardStatsResponse)
def get_dashboard_stats(
    settings: Settings = Depends(get_settings),
) -> DashboardStatsResponse:
    repo, _ = get_storage_services(settings)
    issues = repo.list()
    return compute_dashboard_stats(issues)
