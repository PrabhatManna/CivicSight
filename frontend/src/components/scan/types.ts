import type { IssueRecord } from "../../types/issue";

export type DefectSeverity = "High" | "Medium" | "Low";

export interface DetectedDefect {
  id: string;
  label: string;
  shortLabel: string;
  severity: DefectSeverity;
  confidence: number;
  /** Scroll progress threshold (0–1) at which this defect box reveals in Scene 2 */
  revealAt: number;
  /** Scroll progress threshold (0–1) at which this defect's AI card reveals in Scene 3 */
  analysisRevealAt: number;
  /** Exact visually verified bounding-box percentages inside locked 16:9 stage */
  box: { x: number; y: number; width: number; height: number };
  labelPosition?: "top" | "bottom";
  labelAlign?: "left" | "right";
  zone: string;
  evidence: string;
  action: string;
}

export interface DynamicMapIssue {
  id: string;
  category:
    | "Open Manhole"
    | "Road Pothole"
    | "Garbage Accumulation"
    | "Waterlogging"
    | "Damaged Road"
    | "Drainage Blockage";
  severity: DefectSeverity;
  mapPos: { x: number; y: number };
  zone: string;
  evidence: string;
  action: string;
  /** Rapidly staggered appearance threshold inside Scene 4 (0.62–0.80) */
  appearAt: number;
}

export interface DynamicMapCluster {
  id: string;
  cx: number;
  cy: number;
  r: number;
  count: number;
  label: string;
  severity: DefectSeverity;
  appearAt: number;
}

export interface ScanSceneMeta {
  id: string;
  num: string;
  shortLabel: string;
  start: number;
  end: number;
  jumpTo: number;
}

export const SCAN_SCENES: ScanSceneMeta[] = [
  { id: "scan", num: "01", shortLabel: "Sunset Scan", start: 0, end: 0.16, jumpTo: 0.06 },
  { id: "detect", num: "02", shortLabel: "Defect Detection", start: 0.16, end: 0.44, jumpTo: 0.42 },
  { id: "analyze", num: "03", shortLabel: "Gemini AI", start: 0.44, end: 0.62, jumpTo: 0.59 },
  { id: "map", num: "04", shortLabel: "City Map", start: 0.62, end: 0.8, jumpTo: 0.78 },
  { id: "real-map", num: "05", shortLabel: "Real Map", start: 0.8, end: 1, jumpTo: 0.94 },
];

export const DEFECT_SEVERITY_HEX: Record<DefectSeverity, string> = {
  High: "#EF5350",
  Medium: "#F5A623",
  Low: "#14B8A6",
};

/**
 * Verified tight bounding boxes on d:\CivicSight\frontend\public\images\city-defects-scene.png.
 * Progressive Scene 2 timeline (NO scanning beam or grid in Scene 2):
 *   0.16 – 0.22 : completely unannotated original street photo (0/5 boxes)
 *   0.22        : OPEN MANHOLE | HIGH SEVERITY | 97%
 *   0.265       : ROAD POTHOLE | HIGH SEVERITY | 95%
 *   0.31        : GARBAGE ACCUMULATION | MEDIUM SEVERITY | 93%
 *   0.355       : WATERLOGGING | MEDIUM SEVERITY | 94%
 *   0.40        : DAMAGED ROAD | LOW SEVERITY | 91%
 */
export const SCAN_DEFECTS: DetectedDefect[] = [
  {
    id: "open_manhole",
    label: "OPEN MANHOLE",
    shortLabel: "Open Manhole",
    severity: "High",
    confidence: 0.97,
    revealAt: 0.22,
    analysisRevealAt: 0.47,
    box: { x: 5.1, y: 66.1, width: 37.0, height: 27.1 },
    labelPosition: "top",
    labelAlign: "left",
    zone: "Sector 14 · West Arterial",
    evidence: "Missing or displaced manhole cover exposing open shaft",
    action: "Immediate safety inspection & barricade",
  },
  {
    id: "road_pothole",
    label: "ROAD POTHOLE",
    shortLabel: "Road Pothole",
    severity: "High",
    confidence: 0.95,
    revealAt: 0.265,
    analysisRevealAt: 0.495,
    box: { x: 28.6, y: 43.5, width: 22.0, height: 17.7 },
    labelPosition: "top",
    labelAlign: "left",
    zone: "Sector 14 · Central Lane",
    evidence: "Deep jagged asphalt cavity exposing loose gravel sub-base",
    action: "Priority road maintenance inspection",
  },
  {
    id: "garbage_heap",
    label: "GARBAGE ACCUMULATION",
    shortLabel: "Garbage Accumulation",
    severity: "Medium",
    confidence: 0.93,
    revealAt: 0.31,
    analysisRevealAt: 0.52,
    box: { x: 83.4, y: 21.8, width: 16.0, height: 16.2 },
    labelPosition: "top",
    labelAlign: "right",
    zone: "Market Cross · East Curb",
    evidence: "Overflowing tied plastic bags and scattered roadside waste",
    action: "Sanitation crew pickup dispatch",
  },
  {
    id: "waterlogging",
    label: "WATERLOGGING",
    shortLabel: "Waterlogging",
    severity: "Medium",
    confidence: 0.94,
    revealAt: 0.355,
    analysisRevealAt: 0.545,
    box: { x: 56.9, y: 36.8, width: 30.1, height: 18.0 },
    labelPosition: "bottom",
    labelAlign: "left",
    zone: "Sector 14 · Curbside Drain",
    evidence: "Standing reflective rainwater puddle flooding traffic edge",
    action: "Drainage clearance & pump inspection",
  },
  {
    id: "damaged_road",
    label: "DAMAGED ROAD",
    shortLabel: "Damaged Road",
    severity: "Low",
    confidence: 0.91,
    revealAt: 0.4,
    analysisRevealAt: 0.57,
    box: { x: 36.6, y: 20.4, width: 33.3, height: 13.8 },
    labelPosition: "top",
    labelAlign: "left",
    zone: "North Ring · Outer Patch",
    evidence: "Alligator cracking and weathered surface deterioration",
    action: "Schedule routine resurfacing cycle",
  },
];

/**
 * 18 illustrative civic issues for Scene 4 rapid population map (NOT live backend data).
 * Counts: 18 Total | 06 High | 08 Medium | 04 Low
 */
export const DYNAMIC_MAP_ISSUES: DynamicMapIssue[] = [
  // First wave: High severity (6 total)
  { id: "dm-1", category: "Open Manhole", severity: "High", mapPos: { x: 245, y: 285 }, zone: "Sector 14 West", evidence: "Displaced manhole cover on arterial curb", action: "Immediate barricade & repair", appearAt: 0.64 },
  { id: "dm-2", category: "Road Pothole", severity: "High", mapPos: { x: 278, y: 312 }, zone: "Sector 14 West", evidence: "Deep cavity in fast traffic lane", action: "Priority asphalt patch", appearAt: 0.646 },
  { id: "dm-3", category: "Open Manhole", severity: "High", mapPos: { x: 568, y: 245 }, zone: "Market Cross", evidence: "Uncovered stormwater pit beside crossing", action: "Immediate safety inspection", appearAt: 0.652 },
  { id: "dm-4", category: "Drainage Blockage", severity: "High", mapPos: { x: 262, y: 335 }, zone: "Sector 14 West", evidence: "Overflowing blocked drain grating", action: "Jetting truck dispatch", appearAt: 0.658 },
  { id: "dm-5", category: "Road Pothole", severity: "High", mapPos: { x: 598, y: 265 }, zone: "Market Cross", evidence: "Wide wheel-breaking road depression", action: "Emergency cold-mix patch", appearAt: 0.664 },
  { id: "dm-6", category: "Waterlogging", severity: "High", mapPos: { x: 742, y: 372 }, zone: "South Corridor", evidence: "Severe standing water submerging lane", action: "Deploy dewatering pump", appearAt: 0.67 },

  // Second wave: Medium severity (8 total)
  { id: "dm-7", category: "Waterlogging", severity: "Medium", mapPos: { x: 298, y: 296 }, zone: "Sector 14 West", evidence: "Mid-lane rainwater pooling after rain", action: "Clear curb inlet grate", appearAt: 0.676 },
  { id: "dm-8", category: "Garbage Accumulation", severity: "Medium", mapPos: { x: 652, y: 175 }, zone: "East Bazaar", evidence: "Illegal curbside dumping pile", action: "Schedule sanitation collection", appearAt: 0.682 },
  { id: "dm-9", category: "Garbage Accumulation", severity: "Medium", mapPos: { x: 678, y: 192 }, zone: "East Bazaar", evidence: "Overflowing municipal waste bin", action: "Add extra collection sweep", appearAt: 0.688 },
  { id: "dm-10", category: "Drainage Blockage", severity: "Medium", mapPos: { x: 428, y: 195 }, zone: "Central Avenue", evidence: "Silt buildup obstructing storm channel", action: "Desilting maintenance", appearAt: 0.694 },
  { id: "dm-11", category: "Road Pothole", severity: "Medium", mapPos: { x: 472, y: 220 }, zone: "Central Avenue", evidence: "Cluster of medium surface potholes", action: "Road maintenance inspection", appearAt: 0.7 },
  { id: "dm-12", category: "Waterlogging", severity: "Medium", mapPos: { x: 542, y: 274 }, zone: "Market Cross", evidence: "Slow-draining puddle near bus stop", action: "Inspect roadside slope", appearAt: 0.706 },
  { id: "dm-13", category: "Garbage Accumulation", severity: "Medium", mapPos: { x: 185, y: 182 }, zone: "West Plaza", evidence: "Scattered plastic and cardboard debris", action: "Morning sweep assignment", appearAt: 0.712 },
  { id: "dm-14", category: "Drainage Blockage", severity: "Medium", mapPos: { x: 716, y: 348 }, zone: "South Corridor", evidence: "Debris clogging culvert mouth", action: "Clear culvert blockage", appearAt: 0.718 },

  // Third wave: Low severity (4 total)
  { id: "dm-15", category: "Damaged Road", severity: "Low", mapPos: { x: 382, y: 145 }, zone: "North Ring", evidence: "Early surface cracking on shoulder", action: "Include in resurfacing plan", appearAt: 0.724 },
  { id: "dm-16", category: "Damaged Road", severity: "Low", mapPos: { x: 492, y: 398 }, zone: "Parkside Lane", evidence: "Faded asphalt patch and minor spalling", action: "Routine inspection", appearAt: 0.73 },
  { id: "dm-17", category: "Damaged Road", severity: "Low", mapPos: { x: 790, y: 235 }, zone: "East Extension", evidence: "Minor pavement wear near sidewalk", action: "Quarterly road check", appearAt: 0.736 },
  { id: "dm-18", category: "Damaged Road", severity: "Low", mapPos: { x: 162, y: 392 }, zone: "West Residential", evidence: "Hairline cracks along service lane", action: "Monitor during next audit", appearAt: 0.742 },
];

export const DYNAMIC_MAP_CLUSTERS: DynamicMapCluster[] = [
  { id: "cl-west", cx: 270, cy: 308, r: 54, count: 4, label: "CLUSTER · 4", severity: "High", appearAt: 0.752 },
  { id: "cl-market", cx: 572, cy: 262, r: 50, count: 3, label: "CLUSTER · 3", severity: "High", appearAt: 0.758 },
  { id: "cl-east", cx: 665, cy: 184, r: 38, count: 2, label: "CLUSTER · 2", severity: "Medium", appearAt: 0.764 },
];

export const DYNAMIC_MAP_CATEGORIES: DynamicMapIssue["category"][] = [
  "Open Manhole",
  "Road Pothole",
  "Garbage Accumulation",
  "Waterlogging",
  "Damaged Road",
  "Drainage Blockage",
];

const DEMO_ISSUE_DEFAULTS = {
  citizenId: null,
  citizenName: null,
  updatedAt: null,
  locationAccuracy: 12,
  locationSource: "gps" as const,
  captureTimestamp: null,
  serverTimestamp: null,
  verificationState: "Location Verified" as const,
  assignedAuthorityId: null,
  assignedAuthorityName: null,
  assignedDepartment: null,
  latestPublicUpdate: null,
  originalEvidence: null,
  resolutionEvidence: null,
  resolutionEvidenceHistory: [],
  resolutionVerification: null,
  statusHistory: [],
};

/**
 * Clearly labeled simulated demonstration issues pinned around Central New Delhi
 * (Connaught Place corridor) for Scene 5's real Google Maps / Leaflet showcase.
 */
export const SIMULATED_GEO_ISSUES: IssueRecord[] = [
  {
    ...DEMO_ISSUE_DEFAULTS,
    issueId: "DEMO-101",
    category: "other",
    description: "Simulated open manhole hazard with displaced cover along outer arterial lane.",
    severity: "High",
    latitude: 28.6328,
    longitude: 77.2195,
    imageUrl: "/images/city-defects-scene.png",
    videoUrl: null,
    voiceDescription: null,
    areaName: "Connaught Place Outer Circle (Demo)",
    confidence: 0.97,
    status: "AI Verified",
    duplicateOf: null,
    severityReasoning: "Immediate pedestrian and vehicular fall hazard.",
    visibleEvidence: ["displaced concrete cover", "open circular shaft"],
    aiModel: "demo-preview",
    createdAt: "2026-12-19T06:00:00Z",
  },
  {
    ...DEMO_ISSUE_DEFAULTS,
    issueId: "DEMO-102",
    category: "pothole",
    description: "Simulated deep jagged pothole exposing gravel sub-base in active traffic lane.",
    severity: "High",
    latitude: 28.6304,
    longitude: 77.2177,
    imageUrl: "/images/city-defects-scene.png",
    videoUrl: null,
    voiceDescription: null,
    areaName: "Janpath Crossing (Demo)",
    confidence: 0.95,
    status: "AI Verified",
    duplicateOf: null,
    severityReasoning: "Depth poses tire and loss-of-control risk.",
    visibleEvidence: ["jagged asphalt edges", "exposed gravel"],
    aiModel: "demo-preview",
    createdAt: "2026-12-19T06:05:00Z",
  },
  {
    ...DEMO_ISSUE_DEFAULTS,
    issueId: "DEMO-103",
    category: "garbage",
    description: "Simulated roadside garbage heap overflowing along commercial curb.",
    severity: "Medium",
    latitude: 28.6341,
    longitude: 77.2242,
    imageUrl: "/images/city-defects-scene.png",
    videoUrl: null,
    voiceDescription: null,
    areaName: "Barakhamba Road (Demo)",
    confidence: 0.93,
    status: "In Progress",
    duplicateOf: null,
    severityReasoning: "Sanitation and partial sidewalk obstruction concern.",
    visibleEvidence: ["tied plastic waste bags", "scattered debris"],
    aiModel: "demo-preview",
    createdAt: "2026-12-19T06:10:00Z",
  },
  {
    ...DEMO_ISSUE_DEFAULTS,
    issueId: "DEMO-104",
    category: "waterlogging",
    description: "Simulated standing rainwater pooling across the kerbside lane after rainfall.",
    severity: "Medium",
    latitude: 28.6289,
    longitude: 77.2148,
    imageUrl: "/images/city-defects-scene.png",
    videoUrl: null,
    voiceDescription: null,
    areaName: "Sansad Marg (Demo)",
    confidence: 0.94,
    status: "AI Verified",
    duplicateOf: null,
    severityReasoning: "Reduces lane width and creates splashing/hydroplaning risk.",
    visibleEvidence: ["reflective standing water", "flooded curb edge"],
    aiModel: "demo-preview",
    createdAt: "2026-12-19T06:12:00Z",
  },
  {
    ...DEMO_ISSUE_DEFAULTS,
    issueId: "DEMO-105",
    category: "road damage",
    description: "Simulated crumbling asphalt patch with surface cracking on service road.",
    severity: "Low",
    latitude: 28.6352,
    longitude: 77.2131,
    imageUrl: "/images/city-defects-scene.png",
    videoUrl: null,
    voiceDescription: null,
    areaName: "Panchkuian Road (Demo)",
    confidence: 0.91,
    status: "AI Verified",
    duplicateOf: null,
    severityReasoning: "Minor surface wear suitable for routine resurfacing.",
    visibleEvidence: ["alligator cracking", "loose aggregate"],
    aiModel: "demo-preview",
    createdAt: "2026-12-19T06:15:00Z",
  },
  {
    ...DEMO_ISSUE_DEFAULTS,
    issueId: "DEMO-106",
    category: "drainage issue",
    description: "Simulated blocked roadside storm drain grating near pedestrian crossing.",
    severity: "High",
    latitude: 28.6275,
    longitude: 77.2211,
    imageUrl: "/images/city-scan-sunset.png",
    videoUrl: null,
    voiceDescription: null,
    areaName: "Kasturba Gandhi Marg (Demo)",
    confidence: 0.92,
    status: "AI Verified",
    duplicateOf: null,
    severityReasoning: "Blocks runoff and increases localized flooding risk.",
    visibleEvidence: ["silt buildup", "blocked grate opening"],
    aiModel: "demo-preview",
    createdAt: "2026-12-19T06:18:00Z",
  },
  {
    ...DEMO_ISSUE_DEFAULTS,
    issueId: "DEMO-107",
    category: "pothole",
    description: "Simulated mid-lane pothole along inner commuter loop.",
    severity: "Medium",
    latitude: 28.6317,
    longitude: 77.2116,
    imageUrl: "/images/city-defects-scene.png",
    videoUrl: null,
    voiceDescription: null,
    areaName: "Baba Kharak Singh Marg (Demo)",
    confidence: 0.9,
    status: "In Progress",
    duplicateOf: null,
    severityReasoning: "Moderate discomfort and vehicle wear hazard.",
    visibleEvidence: ["circular road depression", "chipped edges"],
    aiModel: "demo-preview",
    createdAt: "2026-12-19T06:22:00Z",
  },
  {
    ...DEMO_ISSUE_DEFAULTS,
    issueId: "DEMO-108",
    category: "road damage",
    description: "Simulated minor pavement spalling near junction island.",
    severity: "Low",
    latitude: 28.6296,
    longitude: 77.2249,
    imageUrl: "/images/city-scan-sunset.png",
    videoUrl: null,
    voiceDescription: null,
    areaName: "Tolstoy Marg (Demo)",
    confidence: 0.88,
    status: "Resolved",
    duplicateOf: null,
    severityReasoning: "Low-impact cosmetic degradation.",
    visibleEvidence: ["weathered asphalt", "hairline fractures"],
    aiModel: "demo-preview",
    createdAt: "2026-12-19T06:25:00Z",
  },
];
