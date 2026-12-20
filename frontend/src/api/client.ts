import type {
  AiEngineTelemetry,
  AnalyzeResponse,
  AuthResponse,
  DashboardStatsResponse,
  HealthResponse,
  IssueRecord,
  IssueStatus,
  LocationSource,
  NotificationRecord,
  UserPublic,
} from "../types/issue";

const API_BASE = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/$/, "");
const TOKEN_KEY = "civicsight_access_token";

export function getAuthToken(): string | null {
  try {
    return window.sessionStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setAuthToken(token: string | null): void {
  try {
    if (token) {
      window.sessionStorage.setItem(TOKEN_KEY, token);
    } else {
      window.sessionStorage.removeItem(TOKEN_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

function authHeaders(extra: Record<string, string> = {}): Record<string, string> {
  const token = getAuthToken();
  if (token) {
    return { ...extra, Authorization: `Bearer ${token}` };
  }
  return extra;
}

export function resolveMediaUrl(url: string): string {
  if (!url) return "";
  if (url.startsWith("http://") || url.startsWith("https://") || url.startsWith("data:")) {
    return url;
  }
  return `${API_BASE}${url.startsWith("/") ? "" : "/"}${url}`;
}

async function handleResponse<T>(res: Response): Promise<T> {
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      if (typeof data?.detail === "string") {
        message = data.detail;
      } else if (Array.isArray(data?.detail)) {
        message = data.detail.map((e: { msg?: string }) => e.msg || "Invalid input").join("; ");
      }
    } catch {
      // ignore non-JSON body
    }
    throw new Error(message);
  }
  return res.json() as Promise<T>;
}

// Health
export async function fetchHealth(): Promise<HealthResponse> {
  const res = await fetch(`${API_BASE}/api/health`);
  return handleResponse<HealthResponse>(res);
}

// Authentication
export async function loginUser(
  identifier: string,
  password: string,
  portal?: "citizen" | "authority"
): Promise<AuthResponse> {
  const cleanId = identifier.trim();
  const res = await fetch(`${API_BASE}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: cleanId.includes("@") ? cleanId : undefined,
      identifier: cleanId,
      password,
      portal,
    }),
  });
  return handleResponse<AuthResponse>(res);
}

export async function registerCitizen(
  email: string,
  password: string,
  displayName: string
): Promise<AuthResponse> {
  const res = await fetch(`${API_BASE}/api/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password, displayName }),
  });
  return handleResponse<AuthResponse>(res);
}

export async function fetchMe(): Promise<UserPublic> {
  const res = await fetch(`${API_BASE}/api/auth/me`, {
    headers: authHeaders(),
  });
  return handleResponse<UserPublic>(res);
}

// Gemini Analysis & Telemetry
export async function analyzeIssueEvidence(params: {
  image: File;
  video?: File | null;
  voiceDescription?: string;
  modelMode?: "auto" | "neon";
}): Promise<AnalyzeResponse> {
  const form = new FormData();
  form.append("image", params.image);
  if (params.video) {
    form.append("video", params.video);
  }
  if (params.voiceDescription?.trim()) {
    form.append("voiceDescription", params.voiceDescription.trim());
  }
  if (params.modelMode) {
    form.append("modelMode", params.modelMode);
  }

  const res = await fetch(`${API_BASE}/api/analyze`, {
    method: "POST",
    headers: authHeaders(),
    body: form,
  });
  return handleResponse<AnalyzeResponse>(res);
}

export async function fetchAiTelemetry(): Promise<AiEngineTelemetry> {
  const res = await fetch(`${API_BASE}/api/ai/telemetry`, {
    headers: authHeaders(),
  });
  return handleResponse<AiEngineTelemetry>(res);
}

export async function probeAiModels(): Promise<AiEngineTelemetry> {
  const res = await fetch(`${API_BASE}/api/ai/probe`, {
    method: "POST",
    headers: authHeaders(),
  });
  return handleResponse<AiEngineTelemetry>(res);
}

export function getLiveWebSocketUrl(): string {
  const token = getAuthToken() || "";
  const base = API_BASE || window.location.origin;
  const wsBase = base.replace(/^https:/i, "wss:").replace(/^http:/i, "ws:");
  return `${wsBase}/api/live/ws?token=${encodeURIComponent(token)}`;
}

// Citizen Complaint Submission (camera-captured verified evidence)
export async function submitIssue(params: {
  image: File;
  video?: File | null;
  analysis: AnalyzeResponse;
  latitude: number;
  longitude: number;
  accuracyMeters?: number | null;
  locationSource: LocationSource;
  clientCaptureTimestamp: string;
  areaName: string;
  voiceDescription?: string;
}): Promise<IssueRecord> {
  const form = new FormData();
  form.append("image", params.image);
  if (params.video) {
    form.append("video", params.video);
  }
  form.append("category", params.analysis.category);
  form.append("description", params.analysis.description);
  form.append("severity", params.analysis.severity);
  form.append("severityReasoning", params.analysis.severityReasoning);
  if (params.analysis.safetyReasoning) {
    form.append("safetyReasoning", params.analysis.safetyReasoning);
  }
  if (params.analysis.recommendedAction) {
    form.append("recommendedAction", params.analysis.recommendedAction);
  }
  form.append("visibleEvidence", JSON.stringify(params.analysis.visibleEvidence));
  form.append("confidence", String(params.analysis.confidence));
  form.append("latitude", String(params.latitude));
  form.append("longitude", String(params.longitude));
  if (params.accuracyMeters !== null && params.accuracyMeters !== undefined) {
    form.append("accuracyMeters", String(params.accuracyMeters));
  }
  form.append("locationSource", params.locationSource);
  form.append("clientCaptureTimestamp", params.clientCaptureTimestamp);
  form.append("captureMethod", "camera");
  form.append("areaName", params.areaName.trim() || "Unspecified Area");
  form.append("aiModel", params.analysis.aiModel);
  form.append("isCivicIssue", String(params.analysis.isCivicIssue));
  if (params.voiceDescription?.trim()) {
    form.append("voiceDescription", params.voiceDescription.trim());
  }

  const res = await fetch(`${API_BASE}/api/issues`, {
    method: "POST",
    headers: authHeaders(),
    body: form,
  });
  return handleResponse<IssueRecord>(res);
}

export interface IssueFilters {
  category?: string;
  severity?: string;
  status?: string;
  area?: string;
  dateFrom?: string;
  dateTo?: string;
  search?: string;
}

export async function fetchIssues(filters: IssueFilters = {}): Promise<IssueRecord[]> {
  const params = new URLSearchParams();
  if (filters.category && filters.category !== "all") params.set("category", filters.category);
  if (filters.severity && filters.severity !== "all") params.set("severity", filters.severity);
  if (filters.status && filters.status !== "all") params.set("status", filters.status);
  if (filters.area && filters.area.trim() && filters.area !== "all") params.set("area", filters.area.trim());
  if (filters.dateFrom?.trim()) params.set("dateFrom", filters.dateFrom.trim());
  if (filters.dateTo?.trim()) params.set("dateTo", filters.dateTo.trim());
  if (filters.search?.trim()) params.set("search", filters.search.trim());

  const qs = params.toString();
  const res = await fetch(`${API_BASE}/api/issues${qs ? `?${qs}` : ""}`, {
    headers: authHeaders(),
  });
  return handleResponse<IssueRecord[]>(res);
}

export async function fetchIssueById(issueId: string): Promise<IssueRecord> {
  const res = await fetch(`${API_BASE}/api/issues/${encodeURIComponent(issueId)}`, {
    headers: authHeaders(),
  });
  return handleResponse<IssueRecord>(res);
}

export async function trackComplaint(issueId: string): Promise<IssueRecord> {
  const res = await fetch(`${API_BASE}/api/track/${encodeURIComponent(issueId)}`, {
    headers: authHeaders(),
  });
  return handleResponse<IssueRecord>(res);
}

export async function updateAuthorityStatus(
  issueId: string,
  payload: {
    status: IssueStatus;
    assignedAuthorityId?: string;
    assignedDepartment?: string;
    publicRemarks?: string;
    internalRemarks?: string;
  }
): Promise<IssueRecord> {
  const res = await fetch(`${API_BASE}/api/issues/${encodeURIComponent(issueId)}/status`, {
    method: "PATCH",
    headers: authHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify(payload),
  });
  return handleResponse<IssueRecord>(res);
}

export async function submitResolutionEvidence(
  issueId: string,
  params: {
    image: File;
    latitude: number;
    longitude: number;
    accuracyMeters?: number | null;
    locationSource: LocationSource;
    clientCaptureTimestamp: string;
    completionRemarks: string;
  }
): Promise<IssueRecord> {
  const form = new FormData();
  form.append("image", params.image);
  form.append("latitude", String(params.latitude));
  form.append("longitude", String(params.longitude));
  if (params.accuracyMeters !== null && params.accuracyMeters !== undefined) {
    form.append("accuracyMeters", String(params.accuracyMeters));
  }
  form.append("locationSource", params.locationSource);
  form.append("clientCaptureTimestamp", params.clientCaptureTimestamp);
  form.append("captureMethod", "camera");
  form.append("completionRemarks", params.completionRemarks);

  const res = await fetch(
    `${API_BASE}/api/issues/${encodeURIComponent(issueId)}/resolution-evidence`,
    {
      method: "POST",
      headers: authHeaders(),
      body: form,
    }
  );
  return handleResponse<IssueRecord>(res);
}

export async function verifyResolution(
  issueId: string,
  decision: "APPROVE" | "REJECT",
  remarks: string
): Promise<IssueRecord> {
  const res = await fetch(
    `${API_BASE}/api/issues/${encodeURIComponent(issueId)}/verify-resolution`,
    {
      method: "POST",
      headers: authHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify({ decision, remarks }),
    }
  );
  return handleResponse<IssueRecord>(res);
}

export async function reopenComplaint(issueId: string, reason: string): Promise<IssueRecord> {
  const res = await fetch(`${API_BASE}/api/issues/${encodeURIComponent(issueId)}/reopen`, {
    method: "POST",
    headers: authHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify({ reason }),
  });
  return handleResponse<IssueRecord>(res);
}

export async function fetchAuthorities(): Promise<UserPublic[]> {
  const res = await fetch(`${API_BASE}/api/authorities`, {
    headers: authHeaders(),
  });
  return handleResponse<UserPublic[]>(res);
}

export async function fetchNotifications(): Promise<NotificationRecord[]> {
  const res = await fetch(`${API_BASE}/api/notifications`, {
    headers: authHeaders(),
  });
  return handleResponse<NotificationRecord[]>(res);
}

export async function markNotificationRead(
  notificationId: string
): Promise<NotificationRecord> {
  const res = await fetch(
    `${API_BASE}/api/notifications/${encodeURIComponent(notificationId)}/read`,
    {
      method: "PATCH",
      headers: authHeaders(),
    }
  );
  return handleResponse<NotificationRecord>(res);
}

export async function fetchDashboardStats(): Promise<DashboardStatsResponse> {
  const res = await fetch(`${API_BASE}/api/dashboard/stats`);
  return handleResponse<DashboardStatsResponse>(res);
}
