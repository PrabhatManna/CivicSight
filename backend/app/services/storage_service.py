from __future__ import annotations

import json
import logging
import math
import re
import threading
import uuid
from abc import ABC, abstractmethod
from datetime import datetime, timezone
from pathlib import Path
from typing import Optional
from urllib.parse import quote

from app.config import Settings
from app.models.issue import (
    AuditLogEntry,
    AuthorityAssignmentRecord,
    EvidenceRecord,
    IssueRecord,
    IssueStatus,
    NotificationRecord,
    UserPublic,
    UserStored,
)
from app.services.auth_service import hash_password, to_public_user

logger = logging.getLogger(__name__)


def haversine_meters(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Great-circle distance between two GPS coordinates in meters."""
    r = 6_371_000.0
    phi1 = math.radians(lat1)
    phi2 = math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlambda = math.radians(lon2 - lon1)
    a = (
        math.sin(dphi / 2.0) ** 2
        + math.cos(phi1) * math.cos(phi2) * math.sin(dlambda / 2.0) ** 2
    )
    return 2.0 * r * math.atan2(math.sqrt(a), math.sqrt(1.0 - a))


def sanitize_filename(name: str) -> str:
    cleaned = re.sub(r"[^a-zA-Z0-9._-]", "_", name)
    return cleaned[-80:] if len(cleaned) > 80 else cleaned or "upload.bin"


def filter_and_sort_issues(
    issues: list[IssueRecord],
    category: Optional[str] = None,
    severity: Optional[str] = None,
    status: Optional[str] = None,
    search: Optional[str] = None,
    area: Optional[str] = None,
    date_from: Optional[str] = None,
    date_to: Optional[str] = None,
    citizen_id: Optional[str] = None,
) -> list[IssueRecord]:
    result = issues
    if citizen_id:
        result = [i for i in result if i.citizenId == citizen_id]
    if category and category.lower() != "all":
        cat_norm = category.lower()
        result = [i for i in result if i.category.lower() == cat_norm]
    if severity and severity.lower() != "all":
        sev_norm = severity.lower()
        result = [i for i in result if i.severity.lower() == sev_norm]
    if status and status.lower() != "all":
        st_norm = status.lower()
        result = [i for i in result if i.status.lower() == st_norm]
    if area and area.lower() != "all":
        area_norm = area.strip().lower()
        result = [i for i in result if area_norm in (i.areaName or "").lower()]
    if date_from and date_from.strip():
        df = date_from.strip()
        result = [i for i in result if (i.createdAt or "")[:10] >= df]
    if date_to and date_to.strip():
        dt = date_to.strip()
        result = [i for i in result if (i.createdAt or "")[:10] <= dt]
    if search and search.strip():
        q = search.strip().lower()
        result = [
            i
            for i in result
            if q in i.issueId.lower()
            or q in i.category.lower()
            or q in i.description.lower()
            or q in i.areaName.lower()
            or (i.voiceDescription and q in i.voiceDescription.lower())
            or (i.assignedAuthorityName and q in i.assignedAuthorityName.lower())
        ]
    return sorted(result, key=lambda x: x.createdAt, reverse=True)


def match_nearby_duplicate(
    issues: list[IssueRecord],
    category: str,
    latitude: float,
    longitude: float,
    radius_meters: float,
) -> Optional[str]:
    candidates = [
        i
        for i in issues
        if i.category == category and i.status not in ("Resolved", "Rejected")
    ]
    closest_id: Optional[str] = None
    closest_dist = radius_meters
    for item in candidates:
        dist = haversine_meters(latitude, longitude, item.latitude, item.longitude)
        if dist <= closest_dist:
            closest_dist = dist
            closest_id = item.issueId
    return closest_id


def _build_default_users(settings: Settings) -> list[UserStored]:
    now = datetime.now(timezone.utc).isoformat()
    return [
        UserStored(
            userId="USR-CITIZEN-01",
            email=settings.default_citizen_email.strip().lower(),
            displayName="Aarav Sharma (Citizen)",
            role="citizen",
            department=None,
            createdAt=now,
            passwordHash=hash_password(settings.default_citizen_password),
        ),
        UserStored(
            userId="USR-AUTH-01",
            email=settings.default_authority_email.strip().lower(),
            displayName="Priya Kulkarni (Field Officer)",
            role="authority",
            department="Road Maintenance & Drainage",
            createdAt=now,
            passwordHash=hash_password(settings.default_authority_password),
        ),
        UserStored(
            userId="USR-AUTH-02",
            email=settings.default_reviewer_email.strip().lower(),
            displayName="Vikram Deshmukh (Verification Lead)",
            role="authority",
            department="Civic Quality & Audit",
            createdAt=now,
            passwordHash=hash_password(settings.default_reviewer_password),
        ),
    ]


class IssueRepository(ABC):
    @property
    @abstractmethod
    def mode_name(self) -> str: ...

    # Issues
    @abstractmethod
    def create(self, issue: IssueRecord) -> IssueRecord: ...

    @abstractmethod
    def save(self, issue: IssueRecord) -> IssueRecord: ...

    @abstractmethod
    def list(
        self,
        category: Optional[str] = None,
        severity: Optional[str] = None,
        status: Optional[str] = None,
        search: Optional[str] = None,
        area: Optional[str] = None,
        date_from: Optional[str] = None,
        date_to: Optional[str] = None,
        citizen_id: Optional[str] = None,
    ) -> list[IssueRecord]: ...

    @abstractmethod
    def get(self, issue_id: str) -> Optional[IssueRecord]: ...

    @abstractmethod
    def update_status(
        self, issue_id: str, status: IssueStatus
    ) -> Optional[IssueRecord]: ...

    @abstractmethod
    def find_nearby_duplicate(
        self,
        category: str,
        latitude: float,
        longitude: float,
        radius_meters: float,
    ) -> Optional[str]: ...

    # Users
    @abstractmethod
    def seed_default_users(self, settings: Settings) -> None: ...

    @abstractmethod
    def get_user_by_email(self, email: str) -> Optional[UserStored]: ...

    @abstractmethod
    def get_user_by_id(self, user_id: str) -> Optional[UserStored]: ...

    @abstractmethod
    def create_user(self, user: UserStored) -> UserStored: ...

    @abstractmethod
    def list_authorities(self) -> list[UserPublic]: ...

    # Accountability collections
    @abstractmethod
    def create_evidence_record(self, record: EvidenceRecord) -> EvidenceRecord: ...

    @abstractmethod
    def list_evidence_for_complaint(self, complaint_id: str) -> list[EvidenceRecord]: ...

    @abstractmethod
    def create_assignment(
        self, assignment: AuthorityAssignmentRecord
    ) -> AuthorityAssignmentRecord: ...

    @abstractmethod
    def append_audit_log(self, entry: AuditLogEntry) -> AuditLogEntry: ...

    @abstractmethod
    def list_audit_logs(self, complaint_id: str) -> list[AuditLogEntry]: ...

    @abstractmethod
    def create_notification(
        self, notification: NotificationRecord
    ) -> NotificationRecord: ...

    @abstractmethod
    def list_notifications_for_user(
        self, user: UserPublic
    ) -> list[NotificationRecord]: ...

    @abstractmethod
    def mark_notification_read(
        self, notification_id: str, user: UserPublic
    ) -> Optional[NotificationRecord]: ...


class MediaStorage(ABC):
    @abstractmethod
    def upload(
        self,
        issue_id: str,
        filename: str,
        data: bytes,
        content_type: str,
    ) -> tuple[str, str]:
        """Return (public_url, storage_path)."""

    def download(self, storage_path: str) -> Optional[tuple[bytes, str]]:
        """Optional media retrieval via backend ADC (used by private GCS buckets)."""
        return None


class LocalJsonRepository(IssueRepository):
    """Thread-safe local JSON persistence fallback mirroring Firestore collections."""

    def __init__(self, data_dir: Path) -> None:
        self._data_dir = data_dir
        self._data_dir.mkdir(parents=True, exist_ok=True)
        self._lock = threading.Lock()
        self._files = {
            "issues": self._data_dir / "civic_issues.json",
            "users": self._data_dir / "users.json",
            "evidence": self._data_dir / "evidence_records.json",
            "assignments": self._data_dir / "authority_assignments.json",
            "audit": self._data_dir / "audit_logs.json",
            "notifications": self._data_dir / "notifications.json",
        }
        for fp in self._files.values():
            if not fp.exists():
                fp.write_text("[]", encoding="utf-8")

    @property
    def mode_name(self) -> str:
        return "local"

    def _read_json(self, key: str) -> list[dict]:
        raw = self._files[key].read_text(encoding="utf-8").strip()
        if not raw:
            return []
        return json.loads(raw)

    def _write_json(self, key: str, items: list[dict]) -> None:
        target = self._files[key]
        tmp_path = target.with_suffix(".tmp")
        tmp_path.write_text(json.dumps(items, indent=2), encoding="utf-8")
        tmp_path.replace(target)

    # Issues
    def create(self, issue: IssueRecord) -> IssueRecord:
        with self._lock:
            items = self._read_json("issues")
            items.append(issue.model_dump())
            self._write_json("issues", items)
        return issue

    def save(self, issue: IssueRecord) -> IssueRecord:
        with self._lock:
            items = self._read_json("issues")
            for idx, raw in enumerate(items):
                if raw.get("issueId") == issue.issueId:
                    items[idx] = issue.model_dump()
                    break
            else:
                items.append(issue.model_dump())
            self._write_json("issues", items)
        return issue

    def list(
        self,
        category: Optional[str] = None,
        severity: Optional[str] = None,
        status: Optional[str] = None,
        search: Optional[str] = None,
        area: Optional[str] = None,
        date_from: Optional[str] = None,
        date_to: Optional[str] = None,
        citizen_id: Optional[str] = None,
    ) -> list[IssueRecord]:
        with self._lock:
            issues = [IssueRecord.model_validate(i) for i in self._read_json("issues")]
        return filter_and_sort_issues(
            issues, category, severity, status, search, area, date_from, date_to, citizen_id
        )

    def get(self, issue_id: str) -> Optional[IssueRecord]:
        with self._lock:
            items = self._read_json("issues")
        for raw in items:
            if raw.get("issueId") == issue_id:
                return IssueRecord.model_validate(raw)
        return None

    def update_status(
        self, issue_id: str, status: IssueStatus
    ) -> Optional[IssueRecord]:
        with self._lock:
            items = self._read_json("issues")
            for idx, raw in enumerate(items):
                if raw.get("issueId") == issue_id:
                    updated = IssueRecord.model_validate(raw).model_copy(
                        update={
                            "status": status,
                            "updatedAt": datetime.now(timezone.utc).isoformat(),
                        }
                    )
                    items[idx] = updated.model_dump()
                    self._write_json("issues", items)
                    return updated
        return None

    def find_nearby_duplicate(
        self,
        category: str,
        latitude: float,
        longitude: float,
        radius_meters: float,
    ) -> Optional[str]:
        with self._lock:
            issues = [IssueRecord.model_validate(i) for i in self._read_json("issues")]
        return match_nearby_duplicate(
            issues, category, latitude, longitude, radius_meters
        )

    # Users
    def seed_default_users(self, settings: Settings) -> None:
        with self._lock:
            existing = self._read_json("users")
            existing_emails = {str(u.get("email", "")).lower() for u in existing}
            changed = False
            for user in _build_default_users(settings):
                if user.email.lower() not in existing_emails:
                    existing.append(user.model_dump())
                    changed = True
            if changed:
                self._write_json("users", existing)

    def get_user_by_email(self, email: str) -> Optional[UserStored]:
        target = email.strip().lower()
        with self._lock:
            for raw in self._read_json("users"):
                if str(raw.get("email", "")).lower() == target:
                    return UserStored.model_validate(raw)
        return None

    def get_user_by_id(self, user_id: str) -> Optional[UserStored]:
        with self._lock:
            for raw in self._read_json("users"):
                if raw.get("userId") == user_id:
                    return UserStored.model_validate(raw)
        return None

    def create_user(self, user: UserStored) -> UserStored:
        with self._lock:
            items = self._read_json("users")
            items.append(user.model_dump())
            self._write_json("users", items)
        return user

    def list_authorities(self) -> list[UserPublic]:
        with self._lock:
            return [
                to_public_user(UserStored.model_validate(raw))
                for raw in self._read_json("users")
                if raw.get("role") == "authority"
            ]

    # Evidence / Assignments / Audit / Notifications
    def create_evidence_record(self, record: EvidenceRecord) -> EvidenceRecord:
        with self._lock:
            items = self._read_json("evidence")
            items.append(record.model_dump())
            self._write_json("evidence", items)
        return record

    def list_evidence_for_complaint(self, complaint_id: str) -> list[EvidenceRecord]:
        with self._lock:
            return [
                EvidenceRecord.model_validate(raw)
                for raw in self._read_json("evidence")
                if raw.get("complaintId") == complaint_id
            ]

    def create_assignment(
        self, assignment: AuthorityAssignmentRecord
    ) -> AuthorityAssignmentRecord:
        with self._lock:
            items = self._read_json("assignments")
            items.append(assignment.model_dump())
            self._write_json("assignments", items)
        return assignment

    def append_audit_log(self, entry: AuditLogEntry) -> AuditLogEntry:
        with self._lock:
            items = self._read_json("audit")
            items.append(entry.model_dump())
            self._write_json("audit", items)
        return entry

    def list_audit_logs(self, complaint_id: str) -> list[AuditLogEntry]:
        with self._lock:
            entries = [
                AuditLogEntry.model_validate(raw)
                for raw in self._read_json("audit")
                if raw.get("complaintId") == complaint_id
            ]
        return sorted(entries, key=lambda e: e.timestamp)

    def create_notification(
        self, notification: NotificationRecord
    ) -> NotificationRecord:
        with self._lock:
            items = self._read_json("notifications")
            items.append(notification.model_dump())
            self._write_json("notifications", items)
        return notification

    def list_notifications_for_user(
        self, user: UserPublic
    ) -> list[NotificationRecord]:
        with self._lock:
            items = [
                NotificationRecord.model_validate(raw)
                for raw in self._read_json("notifications")
            ]
        matched = [
            n
            for n in items
            if n.userId == user.userId or (n.userId is None and n.targetRole == user.role)
        ]
        return sorted(matched, key=lambda n: n.createdAt, reverse=True)

    def mark_notification_read(
        self, notification_id: str, user: UserPublic
    ) -> Optional[NotificationRecord]:
        with self._lock:
            items = self._read_json("notifications")
            for idx, raw in enumerate(items):
                if raw.get("notificationId") == notification_id:
                    n = NotificationRecord.model_validate(raw)
                    if n.userId == user.userId or (n.userId is None and n.targetRole == user.role):
                        updated = n.model_copy(update={"read": True})
                        items[idx] = updated.model_dump()
                        self._write_json("notifications", items)
                        return updated
        return None


class LocalMediaStorage(MediaStorage):
    """Stores uploaded evidence locally under <data_dir>/uploads served at /uploads."""

    def __init__(self, data_dir: Path) -> None:
        self._uploads_dir = data_dir / "uploads"
        self._uploads_dir.mkdir(parents=True, exist_ok=True)

    @property
    def uploads_dir(self) -> Path:
        return self._uploads_dir

    def upload(
        self,
        issue_id: str,
        filename: str,
        data: bytes,
        content_type: str,
    ) -> tuple[str, str]:
        safe_name = sanitize_filename(filename)
        issue_dir = self._uploads_dir / issue_id
        issue_dir.mkdir(parents=True, exist_ok=True)
        dest = issue_dir / safe_name
        dest.write_bytes(data)
        storage_path = f"civic_issues/{issue_id}/{safe_name}"
        return f"/uploads/{issue_id}/{safe_name}", storage_path


def _init_firebase_app(settings: Settings):
    import firebase_admin
    from firebase_admin import credentials

    if firebase_admin._apps:
        return firebase_admin.get_app()

    options: dict[str, str] = {}
    if settings.firebase_project_id:
        options["projectId"] = settings.firebase_project_id
    if settings.firebase_storage_bucket:
        options["storageBucket"] = settings.firebase_storage_bucket

    if settings.firebase_service_account_json:
        cred_dict = json.loads(settings.firebase_service_account_json)
        cred = credentials.Certificate(cred_dict)
    elif settings.google_application_credentials:
        cred = credentials.Certificate(settings.google_application_credentials)
    else:
        cred = credentials.ApplicationDefault()

    return firebase_admin.initialize_app(cred, options or None)


class FirebaseFirestoreRepository(IssueRepository):
    """Production persistence using Firebase Firestore collections."""

    COLLECTION = "civic_issues"
    USERS = "users"
    EVIDENCE = "evidence_records"
    ASSIGNMENTS = "authority_assignments"
    AUDIT = "audit_logs"
    NOTIFICATIONS = "notifications"

    def __init__(self, settings: Settings) -> None:
        from firebase_admin import firestore

        app = _init_firebase_app(settings)
        self._db = firestore.client(app=app)
        self._col = self._db.collection(self.COLLECTION)

    @property
    def mode_name(self) -> str:
        return "firebase"

    def _fetch_all(self) -> list[IssueRecord]:
        items: list[IssueRecord] = []
        for doc in self._col.stream():
            data = doc.to_dict()
            if not data:
                continue
            data.setdefault("issueId", doc.id)
            items.append(IssueRecord.model_validate(data))
        return items

    def create(self, issue: IssueRecord) -> IssueRecord:
        self._col.document(issue.issueId).set(issue.model_dump())
        return issue

    def save(self, issue: IssueRecord) -> IssueRecord:
        self._col.document(issue.issueId).set(issue.model_dump())
        return issue

    def list(
        self,
        category: Optional[str] = None,
        severity: Optional[str] = None,
        status: Optional[str] = None,
        search: Optional[str] = None,
        area: Optional[str] = None,
        date_from: Optional[str] = None,
        date_to: Optional[str] = None,
        citizen_id: Optional[str] = None,
    ) -> list[IssueRecord]:
        return filter_and_sort_issues(
            self._fetch_all(),
            category,
            severity,
            status,
            search,
            area,
            date_from,
            date_to,
            citizen_id,
        )

    def get(self, issue_id: str) -> Optional[IssueRecord]:
        snap = self._col.document(issue_id).get()
        if not snap.exists:
            return None
        data = snap.to_dict() or {}
        data.setdefault("issueId", snap.id)
        return IssueRecord.model_validate(data)

    def update_status(
        self, issue_id: str, status: IssueStatus
    ) -> Optional[IssueRecord]:
        ref = self._col.document(issue_id)
        snap = ref.get()
        if not snap.exists:
            return None
        updated_at = datetime.now(timezone.utc).isoformat()
        ref.update({"status": status, "updatedAt": updated_at})
        data = snap.to_dict() or {}
        data["status"] = status
        data["updatedAt"] = updated_at
        data.setdefault("issueId", snap.id)
        return IssueRecord.model_validate(data)

    def find_nearby_duplicate(
        self,
        category: str,
        latitude: float,
        longitude: float,
        radius_meters: float,
    ) -> Optional[str]:
        return match_nearby_duplicate(
            self._fetch_all(), category, latitude, longitude, radius_meters
        )

    # Users
    def seed_default_users(self, settings: Settings) -> None:
        col = self._db.collection(self.USERS)
        for user in _build_default_users(settings):
            if self.get_user_by_email(user.email) is None:
                col.document(user.userId).set(user.model_dump())

    def get_user_by_email(self, email: str) -> Optional[UserStored]:
        target = email.strip().lower()
        docs = self._db.collection(self.USERS).where("email", "==", target).limit(1).stream()
        for doc in docs:
            data = doc.to_dict()
            if data:
                return UserStored.model_validate(data)
        return None

    def get_user_by_id(self, user_id: str) -> Optional[UserStored]:
        snap = self._db.collection(self.USERS).document(user_id).get()
        if not snap.exists:
            return None
        return UserStored.model_validate(snap.to_dict() or {})

    def create_user(self, user: UserStored) -> UserStored:
        self._db.collection(self.USERS).document(user.userId).set(user.model_dump())
        return user

    def list_authorities(self) -> list[UserPublic]:
        docs = self._db.collection(self.USERS).where("role", "==", "authority").stream()
        return [
            to_public_user(UserStored.model_validate(d.to_dict() or {}))
            for d in docs
            if d.to_dict()
        ]

    # Accountability collections
    def create_evidence_record(self, record: EvidenceRecord) -> EvidenceRecord:
        self._db.collection(self.EVIDENCE).document(record.evidenceId).set(record.model_dump())
        return record

    def list_evidence_for_complaint(self, complaint_id: str) -> list[EvidenceRecord]:
        docs = (
            self._db.collection(self.EVIDENCE)
            .where("complaintId", "==", complaint_id)
            .stream()
        )
        return [EvidenceRecord.model_validate(d.to_dict() or {}) for d in docs if d.to_dict()]

    def create_assignment(
        self, assignment: AuthorityAssignmentRecord
    ) -> AuthorityAssignmentRecord:
        self._db.collection(self.ASSIGNMENTS).document(assignment.assignmentId).set(
            assignment.model_dump()
        )
        return assignment

    def append_audit_log(self, entry: AuditLogEntry) -> AuditLogEntry:
        self._db.collection(self.AUDIT).document(entry.auditId).set(entry.model_dump())
        return entry

    def list_audit_logs(self, complaint_id: str) -> list[AuditLogEntry]:
        docs = (
            self._db.collection(self.AUDIT)
            .where("complaintId", "==", complaint_id)
            .stream()
        )
        entries = [AuditLogEntry.model_validate(d.to_dict() or {}) for d in docs if d.to_dict()]
        return sorted(entries, key=lambda e: e.timestamp)

    def create_notification(
        self, notification: NotificationRecord
    ) -> NotificationRecord:
        self._db.collection(self.NOTIFICATIONS).document(notification.notificationId).set(
            notification.model_dump()
        )
        return notification

    def list_notifications_for_user(
        self, user: UserPublic
    ) -> list[NotificationRecord]:
        items: list[NotificationRecord] = []
        for doc in self._db.collection(self.NOTIFICATIONS).stream():
            data = doc.to_dict()
            if not data:
                continue
            n = NotificationRecord.model_validate(data)
            if n.userId == user.userId or (n.userId is None and n.targetRole == user.role):
                items.append(n)
        return sorted(items, key=lambda n: n.createdAt, reverse=True)

    def mark_notification_read(
        self, notification_id: str, user: UserPublic
    ) -> Optional[NotificationRecord]:
        ref = self._db.collection(self.NOTIFICATIONS).document(notification_id)
        snap = ref.get()
        if not snap.exists:
            return None
        n = NotificationRecord.model_validate(snap.to_dict() or {})
        if n.userId == user.userId or (n.userId is None and n.targetRole == user.role):
            ref.update({"read": True})
            return n.model_copy(update={"read": True})
        return None


class FirebaseMediaStorage(MediaStorage):
    """Stores uploaded image/video evidence in Firebase Storage."""

    def __init__(self, settings: Settings) -> None:
        from firebase_admin import storage

        app = _init_firebase_app(settings)
        self._bucket = storage.bucket(name=settings.firebase_storage_bucket, app=app)

    def upload(
        self,
        issue_id: str,
        filename: str,
        data: bytes,
        content_type: str,
    ) -> tuple[str, str]:
        safe_name = sanitize_filename(filename)
        blob_path = f"civic_issues/{issue_id}/{safe_name}"
        blob = self._bucket.blob(blob_path)
        blob.upload_from_string(data, content_type=content_type)
        # Served via GET /api/media/{blob_path} using Cloud Run ADC — works on
        # private GCS buckets without requiring public ACLs or Firebase Console linking.
        return f"/api/media/{blob_path}", blob_path

    def download(self, storage_path: str) -> Optional[tuple[bytes, str]]:
        blob = self._bucket.blob(storage_path)
        if not blob.exists():
            return None
        data = blob.download_as_bytes()
        content_type = blob.content_type or "application/octet-stream"
        return data, content_type


_repo_instance: Optional[IssueRepository] = None
_media_instance: Optional[MediaStorage] = None
_init_lock = threading.Lock()


def reset_storage_services() -> None:
    """Reset singleton instances (used by isolated test runs)."""
    global _repo_instance, _media_instance
    with _init_lock:
        _repo_instance = None
        _media_instance = None


def get_storage_services(settings: Settings) -> tuple[IssueRepository, MediaStorage]:
    """Return Firebase services when configured, else local JSON/file fallback."""
    global _repo_instance, _media_instance
    if _repo_instance is not None and _media_instance is not None:
        return _repo_instance, _media_instance
    with _init_lock:
        if _repo_instance is None or _media_instance is None:
            if settings.firebase_configured:
                logger.info(
                    "Initializing Firebase Firestore & Storage (bucket=%s)",
                    settings.firebase_storage_bucket,
                )
                _repo_instance = FirebaseFirestoreRepository(settings)
                _media_instance = FirebaseMediaStorage(settings)
            else:
                if settings.require_cloud_storage:
                    raise RuntimeError(
                        "REQUIRE_CLOUD_STORAGE=true but FIREBASE_PROJECT_ID / "
                        "FIREBASE_STORAGE_BUCKET are not configured. "
                        "Refusing to fall back to local JSON storage."
                    )
                logger.info(
                    "Firebase credentials not configured; using local JSON/media storage at %s",
                    settings.resolved_local_data_dir,
                )
                data_dir = settings.resolved_local_data_dir
                _repo_instance = LocalJsonRepository(data_dir)
                _media_instance = LocalMediaStorage(data_dir)
            _repo_instance.seed_default_users(settings)
    return _repo_instance, _media_instance
