import type {
  AidItem,
  CollegeOption,
  StudentHunterProfile,
  StudentProfile,
  WhatIfParams,
} from "../core/types";

export const WORKSPACE_STORAGE_KEY = "uniatlas_workspace_v1";
const MAX_SHARED_SCHOOLS = 5;
const SAFE_SCHOOL_ID_REGEX = /^[a-z0-9-]+$/i;

export type AppPage = "tuition" | "scholarships" | "simulator";

export interface ParsedHashState {
  page: AppPage;
  schoolIds: string[];
}

export interface WorkspaceSnapshot {
  v: 1;
  profile: StudentProfile;
  hunter: StudentHunterProfile;
  options: CollegeOption[];
  whatIf: WhatIfParams;
  aidCatalog?: AidItem[];
  activePresetId?: string | null;
}

export interface WorkspaceDefaults {
  profile: StudentProfile;
  hunter: StudentHunterProfile;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isFiniteNum(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function isValidPage(value: string): value is AppPage {
  return value === "tuition" || value === "scholarships" || value === "simulator";
}

export function parseHashState(hash: string): ParsedHashState {
  const cleaned = (hash ?? "").replace(/^#\/?/, "").trim();
  if (!cleaned) {
    return { page: "tuition", schoolIds: [] };
  }
  const qIdx = cleaned.indexOf("?");
  const rawPage = (qIdx >= 0 ? cleaned.slice(0, qIdx) : cleaned).replace(/\/+$/, "");
  const page: AppPage = isValidPage(rawPage) ? rawPage : "tuition";

  const schoolIds: string[] = [];
  if (qIdx >= 0) {
    const queryStr = cleaned.slice(qIdx + 1);
    const params = new URLSearchParams(queryStr);
    const rawSchools = params.get("schools");
    if (rawSchools) {
      const seen = new Set<string>();
      for (const part of rawSchools.split(",")) {
        const trimmed = part.trim();
        if (!trimmed || !SAFE_SCHOOL_ID_REGEX.test(trimmed)) continue;
        if (seen.has(trimmed)) continue;
        seen.add(trimmed);
        schoolIds.push(trimmed);
        if (schoolIds.length >= MAX_SHARED_SCHOOLS) break;
      }
    }
  }

  return { page, schoolIds };
}

export function buildShareUrl(
  baseUrl: string,
  page: AppPage,
  options: readonly Pick<CollegeOption, "id" | "institutionId">[],
): string {
  const cleanBase = baseUrl.split("#")[0];
  const ids: string[] = [];
  const seen = new Set<string>();
  for (const opt of options) {
    const rawId = (opt.institutionId ?? opt.id).trim();
    if (!rawId || !SAFE_SCHOOL_ID_REGEX.test(rawId) || seen.has(rawId)) continue;
    seen.add(rawId);
    ids.push(rawId);
    if (ids.length >= MAX_SHARED_SCHOOLS) break;
  }
  if (ids.length === 0) {
    return `${cleanBase}#${page}`;
  }
  return `${cleanBase}#${page}?schools=${ids.join(",")}`;
}

function isValidOption(item: unknown): item is CollegeOption {
  if (!isRecord(item)) return false;
  return (
    isNonEmptyString(item.id) &&
    isNonEmptyString(item.name) &&
    isFiniteNum(item.annualTuitionYears1To2) &&
    item.annualTuitionYears1To2 >= 0 &&
    isFiniteNum(item.annualTuitionYears3To4) &&
    item.annualTuitionYears3To4 >= 0 &&
    isFiniteNum(item.annualLivingCost) &&
    item.annualLivingCost >= 0 &&
    isFiniteNum(item.annualMeritScholarship) &&
    isFiniteNum(item.annualNeedGrant) &&
    isFiniteNum(item.tuitionInflationPercent)
  );
}

function isValidAidItem(item: unknown): item is AidItem {
  if (!isRecord(item)) return false;
  return (
    isNonEmptyString(item.id) &&
    isNonEmptyString(item.name) &&
    (item.category === "scholarship" ||
      item.category === "grant" ||
      item.category === "work_study" ||
      item.category === "assistantship") &&
    isFiniteNum(item.annualValueUsd) &&
    item.annualValueUsd >= 0 &&
    isFiniteNum(item.weeklyHours) &&
    item.weeklyHours >= 0
  );
}

export function serializeWorkspace(snap: Omit<WorkspaceSnapshot, "v">): string {
  const payload: WorkspaceSnapshot = {
    v: 1,
    profile: snap.profile,
    hunter: snap.hunter,
    options: snap.options.slice(0, MAX_SHARED_SCHOOLS),
    whatIf: snap.whatIf,
    ...(snap.aidCatalog ? { aidCatalog: snap.aidCatalog } : {}),
    ...(snap.activePresetId !== undefined ? { activePresetId: snap.activePresetId } : {}),
  };
  return JSON.stringify(payload);
}

export function parseWorkspaceSnapshot(
  raw: string | null | undefined,
  defaults: WorkspaceDefaults,
): WorkspaceSnapshot | null {
  if (!raw || typeof raw !== "string") return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isRecord(parsed) || parsed.v !== 1) return null;
  if (!isRecord(parsed.profile) || !isRecord(parsed.hunter) || !Array.isArray(parsed.options)) {
    return null;
  }
  if (parsed.options.length > MAX_SHARED_SCHOOLS) return null;
  if (!parsed.options.every(isValidOption)) return null;

  const p = parsed.profile;
  if (
    !isFiniteNum(p.expectedStartingSalary) ||
    !isFiniteNum(p.annualFamilyContribution) ||
    !isFiniteNum(p.workHoursPerWeek) ||
    !isFiniteNum(p.hourlyWage) ||
    !isFiniteNum(p.weeksPerYear) ||
    !isFiniteNum(p.defaultLoanAprPercent) ||
    !isFiniteNum(p.loanTermYears)
  ) {
    return null;
  }

  const h = parsed.hunter;
  if (
    !isFiniteNum(h.gpaScale4) ||
    h.gpaScale4 < 0 ||
    h.gpaScale4 > 4.0 ||
    !isFiniteNum(h.ieltsScore) ||
    h.ieltsScore < 0 ||
    h.ieltsScore > 9.0 ||
    typeof h.hasResearchOrOlympiad !== "boolean" ||
    typeof h.hasCommunityLeadership !== "boolean" ||
    typeof h.needsFinancialAid !== "boolean"
  ) {
    return null;
  }

  const profile: StudentProfile = {
    ...defaults.profile,
    ...(p as Partial<StudentProfile>),
    division: "College/University",
  };

  const hunter: StudentHunterProfile = {
    ...defaults.hunter,
    ...(h as Partial<StudentHunterProfile>),
    studentStage: h.studentStage === "current" ? "current" : "incoming",
  };

  const whatIf: WhatIfParams = isRecord(parsed.whatIf)
    ? { ...(parsed.whatIf as WhatIfParams) }
    : { loseMeritAfterYear1: false };

  const aidCatalog =
    Array.isArray(parsed.aidCatalog) && parsed.aidCatalog.every(isValidAidItem)
      ? parsed.aidCatalog
      : undefined;

  const activePresetId =
    typeof parsed.activePresetId === "string" || parsed.activePresetId === null
      ? parsed.activePresetId
      : undefined;

  return {
    v: 1,
    profile,
    hunter,
    options: parsed.options,
    whatIf,
    ...(aidCatalog !== undefined ? { aidCatalog } : {}),
    ...(activePresetId !== undefined ? { activePresetId } : {}),
  };
}

export function loadWorkspaceFromStorage(defaults: WorkspaceDefaults): WorkspaceSnapshot | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(WORKSPACE_STORAGE_KEY);
    return parseWorkspaceSnapshot(raw, defaults);
  } catch {
    return null;
  }
}

export function saveWorkspaceToStorage(snap: Omit<WorkspaceSnapshot, "v">): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(WORKSPACE_STORAGE_KEY, serializeWorkspace(snap));
  } catch {
    // Ignore storage quota or private-mode restrictions.
  }
}
