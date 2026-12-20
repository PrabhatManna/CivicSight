from typing import Literal, Optional

from pydantic import BaseModel, Field, field_validator

IssueCategory = Literal[
    "pothole",
    "road damage",
    "garbage",
    "waterlogging",
    "broken streetlight",
    "drainage issue",
    "other",
]

SeverityLevel = Literal["High", "Medium", "Low"]

IssueStatus = Literal[
    "Submitted",
    "AI Verified",
    "Under Review",
    "Assigned",
    "In Progress",
    "Resolution Submitted",
    "Resolved",
    "Reopened",
    "Rejected",
]

VerificationState = Literal[
    "Pending Verification",
    "Location Verified",
    "Integrity Recorded",
    "Verification Failed",
]

UserRole = Literal["citizen", "authority"]
EvidenceType = Literal["BEFORE_REPAIR", "AFTER_REPAIR"]
LocationSource = Literal["gps", "manual"]

ALLOWED_CATEGORIES: tuple[str, ...] = (
    "pothole",
    "road damage",
    "garbage",
    "waterlogging",
    "broken streetlight",
    "drainage issue",
    "other",
)
ALLOWED_SEVERITIES: tuple[str, ...] = ("High", "Medium", "Low")
ALLOWED_STATUSES: tuple[str, ...] = (
    "Submitted",
    "AI Verified",
    "Under Review",
    "Assigned",
    "In Progress",
    "Resolution Submitted",
    "Resolved",
    "Reopened",
    "Rejected",
)
# Authority PATCH /status cannot bypass resolution evidence verification by setting Resolved directly
AUTHORITY_DIRECT_STATUSES: tuple[str, ...] = (
    "Under Review",
    "Assigned",
    "In Progress",
    "Rejected",
)


class UserPublic(BaseModel):
    userId: str
    email: str
    displayName: str
    role: UserRole
    department: Optional[str] = None
    createdAt: str


class UserStored(UserPublic):
    passwordHash: str


class LoginRequest(BaseModel):
    email: Optional[str] = None
    identifier: Optional[str] = None
    password: str
    portal: Optional[Literal["citizen", "authority"]] = None


class RegisterCitizenRequest(BaseModel):
    email: str
    password: str
    displayName: str


class AuthResponse(BaseModel):
    accessToken: str
    tokenType: str = "bearer"
    user: UserPublic


class GeminiAnalysisResult(BaseModel):
    """Structured JSON schema returned by Gemini for civic issue inspection."""

    is_civic_issue: bool = Field(
        description=(
            "True only if the image clearly shows a genuine outdoor or public "
            "civic infrastructure issue (e.g., pothole, damaged road, garbage pile, "
            "waterlogging, broken streetlight, blocked/damaged drain). False for "
            "selfies, indoor rooms, food, pets, documents, screenshots, menus, "
            "abstract graphics, or clean undamaged scenes."
        )
    )
    rejection_reason: Optional[str] = Field(
        default=None,
        description=(
            "If is_civic_issue is false, explain briefly and politely why the "
            "image was rejected. Null when is_civic_issue is true."
        ),
    )
    category: IssueCategory = Field(
        description="Primary civic issue category. Use 'other' if rejected or not listed."
    )
    description: str = Field(
        description=(
            "Concise, factual, objective description based strictly on visible "
            "evidence in the photo. Never invent GPS coordinates or street names."
        )
    )
    severity: SeverityLevel = Field(
        description=(
            "Recommended severity based on safety hazard, traffic disruption, "
            "flooding, or public health risk: High, Medium, or Low."
        )
    )
    severity_reasoning: str = Field(
        description="Clear explanation justifying the assigned severity level."
    )
    safety_reasoning: str = Field(
        description=(
            "Specific public safety, hazard, or infrastructure risk reasoning "
            "supporting the severity assessment."
        )
    )
    recommended_action: str = Field(
        description="Concise municipal inspection or maintenance action recommended."
    )
    visible_evidence: list[str] = Field(
        description="2 to 5 short, concrete visual cues directly observable in the image."
    )
    confidence: float = Field(
        ge=0.0,
        le=1.0,
        description="Calibrated confidence score between 0.0 and 1.0.",
    )


class AnalyzeResponse(BaseModel):
    isCivicIssue: bool
    rejectionReason: Optional[str] = None
    category: IssueCategory
    description: str
    severity: SeverityLevel
    severityReasoning: str
    safetyReasoning: str = ""
    recommendedAction: str = ""
    visibleEvidence: list[str]
    confidence: float = Field(ge=0.0, le=1.0)
    aiModel: str
    analyzedAt: str
    fallbackUsed: bool = False
    attemptedModels: list[str] = Field(default_factory=list)
    latencyMs: Optional[int] = None


class ModelHealthItem(BaseModel):
    modelId: str
    role: str
    displayName: str
    status: Literal["unverified", "online", "degraded", "unavailable", "offline"] = "unverified"
    lastLatencyMs: Optional[int] = None
    lastCheckedAt: Optional[str] = None
    lastError: Optional[str] = None
    successCount: int = 0
    errorCount: int = 0


class AiEngineTelemetry(BaseModel):
    primaryModel: str
    fallbackModel: str
    neonModel: str
    heliumModel: str
    liteModel: str
    liveModel: str
    activeModel: Optional[str] = None
    lastSuccessfulModel: Optional[str] = None
    connectionStatus: Literal[
        "configured_unverified",
        "verified_online",
        "degraded_fallback",
        "offline",
    ] = "configured_unverified"
    lastSuccessfulRequestAt: Optional[str] = None
    averageLatencyMs: Optional[int] = None
    successfulAnalysisCount: int = 0
    failedRequestCount: int = 0
    fallbackInvocationCount: int = 0
    lastError: Optional[str] = None
    liveActiveSessions: int = 0
    liveTotalSessions: int = 0
    liveAvatarSupported: bool = False
    liveAvatarNote: str = ""
    models: dict[str, ModelHealthItem] = Field(default_factory=dict)


class EvidenceRecord(BaseModel):
    evidenceId: str
    complaintId: str
    evidenceType: EvidenceType
    imageUrl: str
    storagePath: str
    sha256: str
    latitude: float = Field(ge=-90.0, le=90.0)
    longitude: float = Field(ge=-180.0, le=180.0)
    accuracyMeters: Optional[float] = None
    locationSource: LocationSource = "gps"
    clientCaptureTimestamp: str
    serverSubmissionTimestamp: str
    submittedBy: str
    submittedByName: Optional[str] = None
    verificationState: VerificationState = "Pending Verification"
    distanceFromOriginalMeters: Optional[float] = None
    distanceFlagged: bool = False
    remarks: Optional[str] = None


class AuditLogEntry(BaseModel):
    auditId: str
    complaintId: str
    previousStatus: Optional[str] = None
    newStatus: str
    updatedBy: str
    updatedByName: str
    updatedByRole: str
    timestamp: str
    remarks: Optional[str] = None
    internalRemarks: Optional[str] = None
    evidenceId: Optional[str] = None


class ResolutionVerification(BaseModel):
    decision: Literal["APPROVED", "REJECTED"]
    reviewedBy: str
    reviewerName: str
    reviewedAt: str
    remarks: str
    evidenceId: str


class AuthorityAssignmentRecord(BaseModel):
    assignmentId: str
    complaintId: str
    assignedAuthorityId: Optional[str] = None
    assignedAuthorityName: Optional[str] = None
    assignedDepartment: Optional[str] = None
    assignedBy: str
    assignedAt: str
    remarks: Optional[str] = None


class NotificationRecord(BaseModel):
    notificationId: str
    userId: Optional[str] = None
    targetRole: Optional[UserRole] = None
    complaintId: str
    message: str
    read: bool = False
    createdAt: str


class IssueRecord(BaseModel):
    issueId: str
    category: IssueCategory
    description: str
    severity: SeverityLevel
    latitude: float = Field(ge=-90.0, le=90.0)
    longitude: float = Field(ge=-180.0, le=180.0)
    imageUrl: str
    videoUrl: Optional[str] = None
    voiceDescription: Optional[str] = None
    areaName: str = "Unspecified Area"
    confidence: float = Field(ge=0.0, le=1.0)
    status: IssueStatus = "AI Verified"
    duplicateOf: Optional[str] = None
    severityReasoning: str
    safetyReasoning: Optional[str] = None
    recommendedAction: Optional[str] = None
    visibleEvidence: list[str]
    aiModel: str
    createdAt: str

    # Extended accountability lifecycle fields (defaulted for legacy records)
    citizenId: Optional[str] = None
    citizenName: Optional[str] = None
    updatedAt: Optional[str] = None
    locationAccuracy: Optional[float] = None
    locationSource: LocationSource = "gps"
    captureTimestamp: Optional[str] = None
    serverTimestamp: Optional[str] = None
    verificationState: VerificationState = "Pending Verification"
    assignedAuthorityId: Optional[str] = None
    assignedAuthorityName: Optional[str] = None
    assignedDepartment: Optional[str] = None
    latestPublicUpdate: Optional[str] = None
    originalEvidence: Optional[EvidenceRecord] = None
    resolutionEvidence: Optional[EvidenceRecord] = None
    resolutionEvidenceHistory: list[EvidenceRecord] = Field(default_factory=list)
    resolutionVerification: Optional[ResolutionVerification] = None
    statusHistory: list[AuditLogEntry] = Field(default_factory=list)

    @field_validator("status", mode="before")
    @classmethod
    def normalize_legacy_status(cls, v: object) -> object:
        if isinstance(v, str) and v.strip().lower() == "open":
            return "AI Verified"
        return v


class IssueStatusUpdateRequest(BaseModel):
    status: IssueStatus
    assignedAuthorityId: Optional[str] = None
    assignedDepartment: Optional[str] = None
    publicRemarks: Optional[str] = None
    internalRemarks: Optional[str] = None


class VerifyResolutionRequest(BaseModel):
    decision: Literal["APPROVE", "REJECT"]
    remarks: str = ""


class CitizenReopenRequest(BaseModel):
    reason: str


class CategoryBreakdownItem(BaseModel):
    category: str
    count: int
    percentage: float


class AreaDistributionItem(BaseModel):
    areaName: str
    count: int
    highSeverityCount: int
    latitude: float
    longitude: float


class DashboardStatsResponse(BaseModel):
    totalIssues: int
    activeHighSeverity: int = 0
    severityCounts: dict[str, int]
    statusCounts: dict[str, int]
    categoryBreakdown: list[CategoryBreakdownItem]
    areaDistribution: list[AreaDistributionItem]
