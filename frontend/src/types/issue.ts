export type IssueCategory =
  | "pothole"
  | "road damage"
  | "garbage"
  | "waterlogging"
  | "broken streetlight"
  | "drainage issue"
  | "other";

export type SeverityLevel = "High" | "Medium" | "Low";

export type IssueStatus =
  | "Submitted"
  | "AI Verified"
  | "Under Review"
  | "Assigned"
  | "In Progress"
  | "Resolution Submitted"
  | "Resolved"
  | "Reopened"
  | "Rejected";

export type VerificationState =
  | "Pending Verification"
  | "Location Verified"
  | "Integrity Recorded"
  | "Verification Failed";

export type UserRole = "citizen" | "authority";
export type EvidenceType = "BEFORE_REPAIR" | "AFTER_REPAIR";
export type LocationSource = "gps" | "manual";

export interface UserPublic {
  userId: string;
  email: string;
  displayName: string;
  role: UserRole;
  department: string | null;
  createdAt: string;
}

export interface AuthResponse {
  accessToken: string;
  tokenType: string;
  user: UserPublic;
}

export interface EvidenceRecord {
  evidenceId: string;
  complaintId: string;
  evidenceType: EvidenceType;
  imageUrl: string;
  storagePath: string;
  sha256: string;
  latitude: number;
  longitude: number;
  accuracyMeters: number | null;
  locationSource: LocationSource;
  clientCaptureTimestamp: string;
  serverSubmissionTimestamp: string;
  submittedBy: string;
  submittedByName: string | null;
  verificationState: VerificationState;
  distanceFromOriginalMeters: number | null;
  distanceFlagged: boolean;
  remarks: string | null;
}

export interface AuditLogEntry {
  auditId: string;
  complaintId: string;
  previousStatus: string | null;
  newStatus: string;
  updatedBy: string;
  updatedByName: string;
  updatedByRole: string;
  timestamp: string;
  remarks: string | null;
  internalRemarks: string | null;
  evidenceId: string | null;
}

export interface ResolutionVerification {
  decision: "APPROVED" | "REJECTED";
  reviewedBy: string;
  reviewerName: string;
  reviewedAt: string;
  remarks: string;
  evidenceId: string;
}

export interface NotificationRecord {
  notificationId: string;
  userId: string | null;
  targetRole: UserRole | null;
  complaintId: string;
  message: string;
  read: boolean;
  createdAt: string;
}

export interface AnalyzeResponse {
  isCivicIssue: boolean;
  rejectionReason: string | null;
  category: IssueCategory;
  description: string;
  severity: SeverityLevel;
  severityReasoning: string;
  safetyReasoning?: string;
  recommendedAction?: string;
  visibleEvidence: string[];
  confidence: number;
  aiModel: string;
  analyzedAt: string;
  fallbackUsed?: boolean;
  attemptedModels?: string[];
  latencyMs?: number | null;
}

export interface ModelHealthItem {
  modelId: string;
  role: string;
  displayName: string;
  status: "unverified" | "online" | "degraded" | "unavailable" | "offline";
  lastLatencyMs: number | null;
  lastCheckedAt: string | null;
  lastError: string | null;
  successCount: number;
  errorCount: number;
}

export interface AiEngineTelemetry {
  primaryModel: string;
  fallbackModel: string;
  neonModel: string;
  heliumModel: string;
  liteModel: string;
  liveModel: string;
  activeModel: string | null;
  lastSuccessfulModel: string | null;
  connectionStatus:
    | "configured_unverified"
    | "verified_online"
    | "degraded_fallback"
    | "offline";
  lastSuccessfulRequestAt: string | null;
  averageLatencyMs: number | null;
  successfulAnalysisCount: number;
  failedRequestCount: number;
  fallbackInvocationCount: number;
  lastError: string | null;
  liveActiveSessions: number;
  liveTotalSessions: number;
  liveAvatarSupported: boolean;
  liveAvatarNote: string;
  models: Record<string, ModelHealthItem>;
}

export interface IssueRecord {
  issueId: string;
  category: IssueCategory;
  description: string;
  severity: SeverityLevel;
  latitude: number;
  longitude: number;
  imageUrl: string;
  videoUrl: string | null;
  voiceDescription: string | null;
  areaName: string;
  confidence: number;
  status: IssueStatus;
  duplicateOf: string | null;
  severityReasoning: string;
  safetyReasoning?: string | null;
  recommendedAction?: string | null;
  visibleEvidence: string[];
  aiModel: string;
  createdAt: string;

  citizenId: string | null;
  citizenName: string | null;
  updatedAt: string | null;
  locationAccuracy: number | null;
  locationSource: LocationSource;
  captureTimestamp: string | null;
  serverTimestamp: string | null;
  verificationState: VerificationState;
  assignedAuthorityId: string | null;
  assignedAuthorityName: string | null;
  assignedDepartment: string | null;
  latestPublicUpdate: string | null;
  originalEvidence: EvidenceRecord | null;
  resolutionEvidence: EvidenceRecord | null;
  resolutionEvidenceHistory: EvidenceRecord[];
  resolutionVerification: ResolutionVerification | null;
  statusHistory: AuditLogEntry[];
}

export interface CategoryBreakdownItem {
  category: string;
  count: number;
  percentage: number;
}

export interface AreaDistributionItem {
  areaName: string;
  count: number;
  highSeverityCount: number;
  latitude: number;
  longitude: number;
}

export interface DashboardStatsResponse {
  totalIssues: number;
  activeHighSeverity: number;
  severityCounts: Record<SeverityLevel, number>;
  statusCounts: Record<string, number>;
  categoryBreakdown: CategoryBreakdownItem[];
  areaDistribution: AreaDistributionItem[];
}

export interface HealthResponse {
  status: string;
  storageMode: "firebase" | "local";
  geminiConfigured: boolean;
  geminiModel: string;
  fallbackModel?: string;
  liveModel?: string;
  aiEngine?: AiEngineTelemetry;
  maxGpsAccuracyMeters?: number;
  resolutionMaxDistanceMeters?: number;
}

export const ISSUE_CATEGORIES: IssueCategory[] = [
  "pothole",
  "road damage",
  "garbage",
  "waterlogging",
  "broken streetlight",
  "drainage issue",
  "other",
];

export const SEVERITY_LEVELS: SeverityLevel[] = ["High", "Medium", "Low"];

export const ISSUE_STATUSES: IssueStatus[] = [
  "Submitted",
  "AI Verified",
  "Under Review",
  "Assigned",
  "In Progress",
  "Resolution Submitted",
  "Resolved",
  "Reopened",
  "Rejected",
];

export const AUTHORITY_DIRECT_STATUSES: IssueStatus[] = [
  "Under Review",
  "Assigned",
  "In Progress",
  "Rejected",
];

export const SEVERITY_COLORS: Record<SeverityLevel, string> = {
  High: "#EF5350",
  Medium: "#F5A623",
  Low: "#14B8A6",
};

export const STATUS_COLORS: Record<IssueStatus, string> = {
  Submitted: "#94A3B8",
  "AI Verified": "#14D8C5",
  "Under Review": "#38BDF8",
  Assigned: "#818CF8",
  "In Progress": "#F5A623",
  "Resolution Submitted": "#C084FC",
  Resolved: "#10B981",
  Reopened: "#FB7185",
  Rejected: "#EF5350",
};
