import { isIP } from "node:net";
import { calculateDtiMetrics, compareOptions } from "../core/finance";
import type {
  CollegeOption,
  ComparisonSummary,
  DisplayCurrency,
  DtiBand,
  StudentProfile,
  WhatIfParams,
} from "../core/types";

export interface GradBuddyConfig {
  apiUrl?: string;
  apiKey?: string;
}

export interface GradBuddyStatus {
  configured: boolean;
  mode: "live" | "offline_verified";
  endpointHost: string | null;
  reason?: "unconfigured" | "invalid_endpoint";
}

export interface GradBuddyPathwayRecord {
  optionId: string;
  optionName: string;
  region?: string;
  calendarYearsToGraduate: number;
  totalGrossCostUsd: number;
  totalAidUsd: number;
  totalDebtAtGraduationUsd: number;
  monthlyLoanPaymentUsd: number;
  totalLoanInterestUsd: number;
  breakEvenRoiYears: number;
  dtiPercent: number;
  dtiBand: DtiBand;
  riskLevel: "low" | "moderate" | "high";
  alertsCount: number;
  officialSourceUrl?: string;
}

export interface GradBuddyPlanPayload {
  schemaVersion: "uniatlas-gradbuddy-v1";
  generatedAt: string;
  division: StudentProfile["division"];
  currency: DisplayCurrency;
  student: {
    major: string;
    expectedStartingSalaryUsd: number;
    annualFamilyContributionUsd: number;
    defaultLoanAprPercent: number;
    loanTermYears: number;
  };
  pathways: GradBuddyPathwayRecord[];
  recommendations: {
    lowestDebtOptionId: string;
    bestEconomicOptionId: string;
    fastestGradOptionId: string;
    maxDebtSavingsUsd: number;
  };
}

export interface GradBuddyBenchmarkResponse {
  mode: "live" | "offline_verified";
  liveApiConnected: boolean;
  endpointHost: string | null;
  upstreamStatus?: number;
  upstreamAck?: boolean;
  fallbackReason?: "unconfigured" | "invalid_endpoint" | "timeout" | "upstream_unavailable";
  localSummary: ComparisonSummary;
  exportPayload: GradBuddyPlanPayload;
}

const DEFAULT_TIMEOUT_MS = 5_000;

const BLOCKED_HOST_SUFFIXES = [
  ".localhost",
  ".local",
  ".internal",
  ".home.arpa",
  ".lan",
  ".corp",
];

function isPrivateOrBlockedHost(rawHostname: string): boolean {
  const host = rawHostname.trim().toLowerCase().replace(/^\[|\]$/g, "").replace(/\.+$/, "");
  if (!host) return true;

  // Reject ALL raw IPv4 and IPv6 literals unconditionally (eliminates WHATWG hex-normalized
  // IPv4-mapped IPv6 bypasses like [::ffff:7f00:1], [::ffff:a9fe:a9fe], [fe90::1], etc.)
  if (isIP(host) !== 0 || host.includes(":")) {
    return true;
  }

  // Require a valid multi-label public FQDN
  if (
    !host.includes(".") ||
    host.includes("..") ||
    !/^[a-z0-9.-]+$/.test(host) ||
    host.startsWith("-") ||
    host.endsWith("-") ||
    host === "localhost" ||
    BLOCKED_HOST_SUFFIXES.some((suffix) => host.endsWith(suffix))
  ) {
    return true;
  }

  return false;
}

export function validateGradBuddyUrl(
  raw?: string,
): { ok: true; url: URL; host: string } | { ok: false; error: string } {
  const trimmed = raw?.trim();
  if (!trimmed) {
    return { ok: false, error: "Endpoint URL is empty" };
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, error: "Invalid URL format" };
  }
  if (parsed.protocol !== "https:") {
    return { ok: false, error: "GradBuddy endpoint must use HTTPS" };
  }
  if (parsed.username || parsed.password) {
    return { ok: false, error: "Embedded credentials are not allowed" };
  }
  if (isPrivateOrBlockedHost(parsed.hostname)) {
    return { ok: false, error: "Private, loopback, or local hosts are blocked" };
  }
  return { ok: true, url: parsed, host: parsed.host };
}

function resolveConfig(explicit?: GradBuddyConfig): { apiUrl: string; apiKey: string } {
  return {
    apiUrl: (explicit?.apiUrl ?? process.env.GRADBUDDY_API_URL ?? "").trim(),
    apiKey: (explicit?.apiKey ?? process.env.GRADBUDDY_API_KEY ?? "").trim(),
  };
}

export function getGradBuddyStatus(config?: GradBuddyConfig): GradBuddyStatus {
  const { apiUrl, apiKey } = resolveConfig(config);
  if (!apiUrl || !apiKey) {
    return {
      configured: false,
      mode: "offline_verified",
      endpointHost: null,
      reason: "unconfigured",
    };
  }
  const checked = validateGradBuddyUrl(apiUrl);
  if (!checked.ok) {
    return {
      configured: false,
      mode: "offline_verified",
      endpointHost: null,
      reason: "invalid_endpoint",
    };
  }
  return {
    configured: true,
    mode: "live",
    endpointHost: checked.host,
  };
}

export function buildGradBuddyPlanPayload(
  profile: StudentProfile,
  summary: ComparisonSummary,
  currency: DisplayCurrency,
): GradBuddyPlanPayload {
  const pathways: GradBuddyPathwayRecord[] = summary.results.map((res) => {
    const dti = calculateDtiMetrics(res, profile.expectedStartingSalary);
    return {
      optionId: res.optionId,
      optionName: res.optionName,
      ...(res.region ? { region: res.region } : {}),
      calendarYearsToGraduate: res.calendarYearsToGraduate,
      totalGrossCostUsd: res.totalGrossCost,
      totalAidUsd: res.totalAid,
      totalDebtAtGraduationUsd: res.totalDebtAtGraduation,
      monthlyLoanPaymentUsd: res.monthlyLoanPayment,
      totalLoanInterestUsd: res.totalLoanInterest,
      breakEvenRoiYears: res.breakEvenRoiYears,
      dtiPercent: dti.dtiPercent,
      dtiBand: dti.band,
      riskLevel: res.riskLevel,
      alertsCount: res.alerts.length,
      ...(res.officialSourceUrl ? { officialSourceUrl: res.officialSourceUrl } : {}),
    };
  });

  return {
    schemaVersion: "uniatlas-gradbuddy-v1",
    generatedAt: new Date().toISOString(),
    division: profile.division,
    currency,
    student: {
      major: profile.major,
      expectedStartingSalaryUsd: profile.expectedStartingSalary,
      annualFamilyContributionUsd: profile.annualFamilyContribution,
      defaultLoanAprPercent: profile.defaultLoanAprPercent,
      loanTermYears: profile.loanTermYears,
    },
    pathways,
    recommendations: {
      lowestDebtOptionId: summary.lowestDebtOptionId,
      bestEconomicOptionId: summary.bestEconomicOptionId,
      fastestGradOptionId: summary.fastestGradOptionId,
      maxDebtSavingsUsd: summary.maxDebtSavingsUsd,
    },
  };
}

export async function benchmarkWithGradBuddy(
  profile: StudentProfile,
  options: CollegeOption[],
  whatIf: WhatIfParams,
  currency: DisplayCurrency,
  opts?: {
    config?: GradBuddyConfig;
    fetchImpl?: typeof fetch;
    timeoutMs?: number;
  },
): Promise<GradBuddyBenchmarkResponse> {
  const localSummary = compareOptions(options, profile, whatIf);
  const exportPayload = buildGradBuddyPlanPayload(profile, localSummary, currency);

  const { apiUrl, apiKey } = resolveConfig(opts?.config);
  if (!apiUrl || !apiKey) {
    return {
      mode: "offline_verified",
      liveApiConnected: false,
      endpointHost: null,
      fallbackReason: "unconfigured",
      localSummary,
      exportPayload,
    };
  }

  const checked = validateGradBuddyUrl(apiUrl);
  if (!checked.ok) {
    return {
      mode: "offline_verified",
      liveApiConnected: false,
      endpointHost: null,
      fallbackReason: "invalid_endpoint",
      localSummary,
      exportPayload,
    };
  }

  const fetchFn = opts?.fetchImpl ?? globalThis.fetch;
  const timeoutMs = Math.max(100, opts?.timeoutMs ?? DEFAULT_TIMEOUT_MS);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetchFn(checked.url.toString(), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify(exportPayload),
      redirect: "error",
      signal: controller.signal,
    });

    if (!res.ok) {
      return {
        mode: "offline_verified",
        liveApiConnected: false,
        endpointHost: checked.host,
        fallbackReason: "upstream_unavailable",
        localSummary,
        exportPayload,
      };
    }

    const body = (await res.json().catch(() => null)) as unknown;
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return {
        mode: "offline_verified",
        liveApiConnected: false,
        endpointHost: checked.host,
        fallbackReason: "upstream_unavailable",
        localSummary,
        exportPayload,
      };
    }

    return {
      mode: "live",
      liveApiConnected: true,
      endpointHost: checked.host,
      upstreamStatus: res.status,
      upstreamAck: true,
      localSummary,
      exportPayload,
    };
  } catch (err) {
    const isAbort =
      (err instanceof DOMException && err.name === "AbortError") ||
      (err instanceof Error && err.name === "AbortError");
    return {
      mode: "offline_verified",
      liveApiConnected: false,
      endpointHost: checked.host,
      fallbackReason: isAbort ? "timeout" : "upstream_unavailable",
      localSummary,
      exportPayload,
    };
  } finally {
    clearTimeout(timer);
  }
}
