import type { SavedPlan } from "../core/types.js";
import { MAX_PLANS_PER_SESSION, PlanLimitExceededError } from "./store.js";

export interface SupabaseStoreConfig {
  url: string;
  apiKey: string;
}

export interface AsyncPlanStore {
  list(sessionId: string): Promise<SavedPlan[]>;
  add(sessionId: string, plan: SavedPlan): Promise<void>;
  remove(sessionId: string, planId: string): Promise<boolean>;
}

interface SupabaseSavedPlanRow {
  id: string;
  title: string;
  created_at: string;
  profile: SavedPlan["profile"];
  options: SavedPlan["options"];
  what_if: SavedPlan["whatIf"];
  summary: SavedPlan["summary"];
}

export function resolveSupabaseConfig(
  env: NodeJS.ProcessEnv = process.env,
): SupabaseStoreConfig | null {
  const rawUrl = env.SUPABASE_URL?.trim();
  const apiKey = (
    env.SUPABASE_SERVICE_ROLE_KEY ||
    env.SUPABASE_PUBLISHABLE_KEY ||
    env.SUPABASE_ANON_KEY ||
    ""
  ).trim();

  if (!rawUrl || !apiKey) return null;

  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return null;
    }
    return {
      url: parsed.origin,
      apiKey,
    };
  } catch {
    return null;
  }
}

function buildHeaders(
  apiKey: string,
  sessionId: string,
  extra?: Record<string, string>,
): Record<string, string> {
  const headers: Record<string, string> = {
    apikey: apiKey,
    "X-UniAtlas-Session": sessionId,
    Accept: "application/json",
    ...extra,
  };
  // Legacy anon & service_role keys are JWTs (start with "eyJ") and should be
  // passed as Bearer tokens; modern sb_publishable_ keys authenticate via apikey.
  if (apiKey.startsWith("eyJ")) {
    headers.Authorization = `Bearer ${apiKey}`;
  }
  return headers;
}

function rowToSavedPlan(row: SupabaseSavedPlanRow): SavedPlan {
  return {
    id: row.id,
    title: row.title,
    createdAt: row.created_at,
    profile: row.profile,
    options: row.options,
    whatIf: row.what_if,
    summary: row.summary,
  };
}

export class SupabasePlanStore implements AsyncPlanStore {
  private readonly baseUrl: string;
  private readonly apiKey: string;
  private readonly fetchImpl: typeof fetch;

  constructor(config: SupabaseStoreConfig, fetchImpl: typeof fetch = fetch) {
    this.baseUrl = config.url.replace(/\/+$/, "");
    this.apiKey = config.apiKey;
    this.fetchImpl = fetchImpl;
  }

  async list(sessionId: string): Promise<SavedPlan[]> {
    const endpoint =
      `${this.baseUrl}/rest/v1/saved_plans` +
      `?select=id,title,created_at,profile,options,what_if,summary` +
      `&session_id=eq.${encodeURIComponent(sessionId)}` +
      `&order=created_at.asc`;

    const res = await this.fetchImpl(endpoint, {
      method: "GET",
      headers: buildHeaders(this.apiKey, sessionId),
    });

    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      throw new Error(`Supabase list plans failed (${res.status}): ${detail.slice(0, 200)}`);
    }

    const rows = (await res.json()) as SupabaseSavedPlanRow[];
    return Array.isArray(rows) ? rows.map(rowToSavedPlan) : [];
  }

  async add(sessionId: string, plan: SavedPlan): Promise<void> {
    const endpoint = `${this.baseUrl}/rest/v1/saved_plans`;
    const res = await this.fetchImpl(endpoint, {
      method: "POST",
      headers: buildHeaders(this.apiKey, sessionId, {
        "Content-Type": "application/json",
        Prefer: "return=minimal",
      }),
      body: JSON.stringify({
        id: plan.id,
        session_id: sessionId,
        title: plan.title,
        created_at: plan.createdAt,
        profile: plan.profile,
        options: plan.options,
        what_if: plan.whatIf,
        summary: plan.summary,
      }),
    });

    if (res.ok) return;

    const rawError = await res.text().catch(() => "");
    if (rawError.includes("PLAN_LIMIT_EXCEEDED")) {
      throw new PlanLimitExceededError(MAX_PLANS_PER_SESSION);
    }
    throw new Error(`Supabase insert plan failed (${res.status}): ${rawError.slice(0, 200)}`);
  }

  async remove(sessionId: string, planId: string): Promise<boolean> {
    const endpoint =
      `${this.baseUrl}/rest/v1/saved_plans` +
      `?id=eq.${encodeURIComponent(planId)}` +
      `&session_id=eq.${encodeURIComponent(sessionId)}` +
      `&select=id`;

    const res = await this.fetchImpl(endpoint, {
      method: "DELETE",
      headers: buildHeaders(this.apiKey, sessionId, {
        Prefer: "return=representation",
      }),
    });

    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      throw new Error(`Supabase delete plan failed (${res.status}): ${detail.slice(0, 200)}`);
    }

    const deletedRows = (await res.json()) as Array<{ id: string }>;
    return Array.isArray(deletedRows) && deletedRows.length > 0;
  }
}

export function createSupabasePlanStore(
  config: SupabaseStoreConfig,
  fetchImpl: typeof fetch = fetch,
): SupabasePlanStore {
  return new SupabasePlanStore(config, fetchImpl);
}
