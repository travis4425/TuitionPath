import { randomBytes } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import express, { type NextFunction, type Request, type Response } from "express";
import { isWorldLanguageCode } from "../client/world-languages";
import { ALL_COUNTRY_POLICIES } from "../core/country-policies";
import { exportComparisonCsv, exportComparisonMarkdown } from "../core/export";
import { compareOptions, optimizeAidKnapsack } from "../core/finance";
import { STUDENT_PRESETS } from "../core/presets";
import { VERIFIED_INSTITUTIONS } from "../core/institutions";
import { INSTITUTION_SCHOLARSHIPS, SCHOLARSHIP_HUNTING_PLAYBOOK } from "../core/scholarships";
import type {
  ChatHistoryTurn,
  CollegeOption,
  CopilotWorkflowState,
  SavedPlan,
  WhatIfParams,
} from "../core/types";
import {
  answerStudyAbroadQuestionAsync,
  type ChatQuickIntent,
  type ChatRequestPayload,
} from "./chat";
import { getCopilotCapabilities } from "./copilot-llm";
import { isValidWorkflowId } from "./copilot-workflows";
import {
  benchmarkWithGradBuddy,
  getGradBuddyStatus,
  type GradBuddyConfig,
} from "./gradbuddy";
import { getOrTranslateBundle } from "./i18n-translator";
import { createPlanStore, MAX_PLANS_PER_SESSION, PlanLimitExceededError } from "./store";
import {
  validateCreatePlanRequest,
  validateOptimizeRequest,
  validatePlanId,
  validateSimulateRequest,
} from "./validation";

export interface AppOptions {
  dataDir?: string;
  staticDir?: string;
  /** Max requests per minute per IP for chat & mutating plan endpoints (default: 60). */
  rateLimitMax?: number;
  /** Optional Express `trust proxy` setting (falls back to TRUST_PROXY env var when unset). */
  trustProxy?: boolean | number | string;
  /** Max in-memory PlanStore handles cached per server instance (default: 500). */
  maxCachedSessions?: number;
  /** Optional GradBuddy API configuration (defaults to GRADBUDDY_API_URL / GRADBUDDY_API_KEY env vars). */
  gradBuddy?: GradBuddyConfig;
  /** Optional fetch implementation override for testing the GradBuddy adapter. */
  gradBuddyFetch?: typeof fetch;
  /** Optional environment override for Copilot LLM provider detection (defaults to process.env). */
  copilotEnv?: NodeJS.ProcessEnv;
}

const VALID_CHAT_INTENTS: ReadonlySet<ChatQuickIntent> = new Set([
  "europe_cs_budget",
  "why_red",
  "compare_selected",
  "full_ride_profile",
]);

const SESSION_ID_REGEX = /^[a-zA-Z0-9_-]{12,64}$/;
const DEFAULT_MAX_CACHED_SESSIONS = 500;

function resolveTrustProxy(
  explicit?: boolean | number | string,
): boolean | number | string | undefined {
  if (explicit !== undefined) return explicit;
  const raw = process.env.TRUST_PROXY?.trim();
  if (!raw) return undefined;
  if (raw === "true") return true;
  if (raw === "false") return false;
  if (/^\d+$/.test(raw)) return Number(raw);
  return raw;
}

function createRateLimiter(maxPerMinute: number): express.RequestHandler {
  const windowMs = 60_000;
  const buckets = new Map<string, number[]>();
  return (req: Request, res: Response, next: NextFunction) => {
    const ip = req.ip || req.socket.remoteAddress || "local";
    const now = Date.now();
    const recent = (buckets.get(ip) ?? []).filter((ts) => now - ts < windowMs);
    if (recent.length >= maxPerMinute) {
      res.setHeader("Retry-After", "60");
      res.status(429).json({ error: "Too many requests. Please wait a minute and try again." });
      return;
    }
    recent.push(now);
    buckets.set(ip, recent);
    // Keep memory bounded if many unique IPs hit the server.
    if (buckets.size > 5_000) {
      for (const [k, list] of buckets) {
        if (list.every((ts) => now - ts >= windowMs)) buckets.delete(k);
      }
    }
    next();
  };
}

interface BodyParserError extends Error {
  status?: number;
  type?: string;
}

export function createApp(options: AppOptions = {}): express.Express {
  const dataDir = options.dataDir ?? path.join(process.cwd(), "data");
  const staticDir = path.resolve(options.staticDir ?? path.join(process.cwd(), "dist"));
  const defaultStore = createPlanStore(dataDir);
  const sessionStores = new Map<string, ReturnType<typeof createPlanStore>>();
  const maxCachedSessions = Math.max(1, options.maxCachedSessions ?? DEFAULT_MAX_CACHED_SESSIONS);
  const rateLimitMax = options.rateLimitMax ?? 60;
  const chatRateLimiter = createRateLimiter(rateLimitMax);
  const planWriteRateLimiter = createRateLimiter(rateLimitMax);

  function resolvePlanStore(
    req: Request,
    res: Response,
  ): ReturnType<typeof createPlanStore> | null {
    const rawHeader = req.header("x-uniatlas-session");
    if (!rawHeader) return defaultStore;
    const sessionId = rawHeader.trim();
    if (!SESSION_ID_REGEX.test(sessionId)) {
      res.status(400).json({ error: "Invalid session identifier" });
      return null;
    }
    const existing = sessionStores.get(sessionId);
    if (existing) {
      // Promote to MRU position.
      sessionStores.delete(sessionId);
      sessionStores.set(sessionId, existing);
      return existing;
    }
    if (sessionStores.size >= maxCachedSessions) {
      const oldestKey = sessionStores.keys().next().value;
      if (oldestKey !== undefined) {
        sessionStores.delete(oldestKey);
      }
    }
    const sessionDir = path.join(dataDir, "sessions", sessionId);
    const created = createPlanStore(sessionDir);
    sessionStores.set(sessionId, created);
    return created;
  }

  const app = express();
  app.disable("x-powered-by");
  const trustProxySetting = resolveTrustProxy(options.trustProxy);
  if (trustProxySetting !== undefined) {
    app.set("trust proxy", trustProxySetting);
  }

  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader("Referrer-Policy", "no-referrer");
    next();
  });

  app.use(express.json({ limit: "64kb" }));

  // Handle malformed JSON and oversized request bodies without leaking stack traces.
  app.use((err: BodyParserError, _req: Request, res: Response, next: NextFunction) => {
    if (err.type === "entity.too.large" || err.status === 413) {
      res.status(413).json({ error: "Payload exceeds 64kb limit" });
      return;
    }
    if (err instanceof SyntaxError && (err.status === 400 || err.type === "entity.parse.failed")) {
      res.status(400).json({ error: "Invalid JSON payload" });
      return;
    }
    next(err);
  });

  app.get("/api/health", (_req: Request, res: Response) => {
    res.status(200).json({ ok: true, division: "College/University" });
  });

  app.get("/api/presets", (_req: Request, res: Response) => {
    res.status(200).json({ presets: STUDENT_PRESETS });
  });

  app.get("/api/institutions", (_req: Request, res: Response) => {
    res.status(200).json({ institutions: VERIFIED_INSTITUTIONS });
  });

  app.get("/api/country-policies", (_req: Request, res: Response) => {
    res.status(200).json({ policies: ALL_COUNTRY_POLICIES });
  });

  app.get("/api/scholarships", (_req: Request, res: Response) => {
    res.status(200).json({
      scholarships: INSTITUTION_SCHOLARSHIPS,
      huntingPlaybook: SCHOLARSHIP_HUNTING_PLAYBOOK,
    });
  });

  app.get("/api/i18n/:lang", async (req: Request, res: Response) => {
    const rawLang = String(req.params.lang ?? "").trim();
    if (!isWorldLanguageCode(rawLang)) {
      res.status(400).json({ error: "Unsupported language code" });
      return;
    }
    const includeScholarships = req.query.scholarships === "1" || req.query.scholarships === "true";
    try {
      const bundle = await getOrTranslateBundle(rawLang, dataDir, includeScholarships);
      res.status(200).json(bundle);
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : "Translation service unavailable",
      });
    }
  });

  app.get("/api/chat/capabilities", (_req: Request, res: Response) => {
    res.status(200).json(getCopilotCapabilities(options.copilotEnv));
  });

  app.post("/api/chat", chatRateLimiter, async (req: Request, res: Response) => {
    const body = req.body as Record<string, unknown> | null | undefined;
    if (!body || typeof body !== "object" || typeof body.message !== "string") {
      res.status(400).json({ error: "Field 'message' must be a non-empty string." });
      return;
    }
    const trimmed = body.message.trim();
    if (trimmed.length === 0 || trimmed.length > 1000) {
      res.status(400).json({ error: "Message must be between 1 and 1000 characters." });
      return;
    }

    const rawIntent = typeof body.intent === "string" ? body.intent : undefined;
    const intent =
      rawIntent && VALID_CHAT_INTENTS.has(rawIntent as ChatQuickIntent)
        ? (rawIntent as ChatQuickIntent)
        : undefined;

    const workflowId = isValidWorkflowId(body.workflowId) ? body.workflowId : undefined;

    const rawHistory = Array.isArray(body.history) ? body.history : [];
    const history: ChatHistoryTurn[] = rawHistory
      .filter(
        (h): h is ChatHistoryTurn =>
          Boolean(h) &&
          typeof h === "object" &&
          ((h as ChatHistoryTurn).role === "user" || (h as ChatHistoryTurn).role === "assistant") &&
          typeof (h as ChatHistoryTurn).text === "string",
      )
      .slice(-8)
      .map((h) => ({ role: h.role, text: h.text.slice(0, 600) }));

    let workflowState: CopilotWorkflowState | null = null;
    if (body.workflowState && typeof body.workflowState === "object") {
      const ws = body.workflowState as Record<string, unknown>;
      if (isValidWorkflowId(ws.workflowId) && typeof ws.step === "number") {
        workflowState = {
          workflowId: ws.workflowId,
          step: Math.max(0, Math.min(5, Math.round(ws.step))),
          slots:
            ws.slots && typeof ws.slots === "object"
              ? (ws.slots as CopilotWorkflowState["slots"])
              : {},
        };
      }
    }

    const activePage =
      body.activePage === "tuition" ||
      body.activePage === "scholarships" ||
      body.activePage === "simulator"
        ? body.activePage
        : undefined;

    const optionsList = Array.isArray(body.options)
      ? (body.options as CollegeOption[])
          .filter(
            (o) =>
              Boolean(o) &&
              typeof o === "object" &&
              typeof o.id === "string" &&
              typeof o.name === "string" &&
              typeof o.annualTuitionYears1To2 === "number",
          )
          .slice(0, 5)
      : undefined;

    const whatIf =
      body.whatIf && typeof body.whatIf === "object"
        ? (body.whatIf as WhatIfParams)
        : undefined;

    const payload: ChatRequestPayload = {
      message: trimmed,
      intent,
      workflowId,
      workflowState,
      history,
      activePage,
      options: optionsList,
      whatIf,
      language: typeof body.language === "string" ? body.language : "en",
      currency: body.currency === "USD" ? "USD" : "VND",
      profile:
        body.profile && typeof body.profile === "object"
          ? (body.profile as ChatRequestPayload["profile"])
          : undefined,
      hunter:
        body.hunter && typeof body.hunter === "object"
          ? (body.hunter as ChatRequestPayload["hunter"])
          : undefined,
      selectedInstitutionIds: Array.isArray(body.selectedInstitutionIds)
        ? body.selectedInstitutionIds.filter((x): x is string => typeof x === "string").slice(0, 10)
        : undefined,
    };

    const result = await answerStudyAbroadQuestionAsync(payload, { env: options.copilotEnv });
    res.status(200).json(result);
  });

  app.get("/api/gradbuddy/status", (_req: Request, res: Response) => {
    res.json(getGradBuddyStatus(options.gradBuddy));
  });

  app.post("/api/gradbuddy/benchmark", chatRateLimiter, async (req: Request, res: Response) => {
    const parsed = validateSimulateRequest(req.body);
    if (!parsed.ok) {
      res.status(400).json({ error: parsed.error });
      return;
    }
    const rawCurrency = (req.body as Record<string, unknown>)?.currency;
    const currency = rawCurrency === "VND" ? "VND" : "USD";
    const result = await benchmarkWithGradBuddy(
      parsed.value.profile,
      parsed.value.options,
      parsed.value.whatIf,
      currency,
      {
        config: options.gradBuddy,
        fetchImpl: options.gradBuddyFetch,
      },
    );
    res.status(200).json(result);
  });

  app.post("/api/simulate", (req: Request, res: Response) => {
    const parsed = validateSimulateRequest(req.body);
    if (!parsed.ok) {
      res.status(400).json({ error: parsed.error });
      return;
    }

    const rawCurrency =
      req.body && typeof req.body === "object"
        ? (req.body as Record<string, unknown>).currency
        : undefined;
    const currency = rawCurrency === "VND" ? "VND" : "USD";
    const { profile, options: collegeOptions, whatIf } = parsed.value;
    const summary = compareOptions(collegeOptions, profile, whatIf);
    const markdown = exportComparisonMarkdown(profile, summary, currency);
    const csv = exportComparisonCsv(summary, currency);

    res.status(200).json({ summary, markdown, csv });
  });

  app.post("/api/optimize", (req: Request, res: Response) => {
    const parsed = validateOptimizeRequest(req.body);
    if (!parsed.ok) {
      res.status(400).json({ error: parsed.error });
      return;
    }

    const { items, maxWeeklyHours, targetGapUsd } = parsed.value;
    const result = optimizeAidKnapsack(items, maxWeeklyHours, targetGapUsd);
    res.status(200).json(result);
  });

  app.get("/api/plans", (req: Request, res: Response) => {
    const store = resolvePlanStore(req, res);
    if (!store) return;
    res.status(200).json({ plans: store.list() });
  });

  app.post("/api/plans", planWriteRateLimiter, (req: Request, res: Response) => {
    const store = resolvePlanStore(req, res);
    if (!store) return;
    const parsed = validateCreatePlanRequest(req.body);
    if (!parsed.ok) {
      res.status(400).json({ error: parsed.error });
      return;
    }

    const { title, profile, options: collegeOptions, whatIf } = parsed.value;
    const summary = compareOptions(collegeOptions, profile, whatIf);
    const plan: SavedPlan = {
      id: `plan_${randomBytes(6).toString("hex")}`,
      title,
      createdAt: new Date().toISOString(),
      profile,
      options: collegeOptions,
      whatIf,
      summary,
    };

    try {
      store.add(plan);
    } catch (err) {
      if (err instanceof PlanLimitExceededError) {
        res.status(409).json({
          error: `Maximum of ${MAX_PLANS_PER_SESSION} saved plans per session reached. Delete an older plan to save a new one.`,
        });
        return;
      }
      throw err;
    }
    res.status(201).json({ plan });
  });

  app.delete("/api/plans/:id", planWriteRateLimiter, (req: Request, res: Response) => {
    const store = resolvePlanStore(req, res);
    if (!store) return;
    const parsedId = validatePlanId(req.params.id);
    if (!parsedId.ok) {
      res.status(400).json({ error: parsedId.error });
      return;
    }

    const removed = store.remove(parsedId.value);
    if (!removed) {
      res.status(404).json({ error: "Plan not found" });
      return;
    }

    res.status(200).json({ deleted: true, id: parsedId.value });
  });

  // Express 5 catch-all for unknown API routes (avoids bare "*" wildcard).
  app.use("/api", (_req: Request, res: Response) => {
    res.status(404).json({ error: "API route not found" });
  });

  if (fs.existsSync(staticDir)) {
    app.use(
      express.static(staticDir, {
        setHeaders: (res, filePath) => {
          if (filePath.endsWith("index.html")) {
            res.setHeader("Cache-Control", "no-store");
          }
        },
      }),
    );
    const indexHtml = path.join(staticDir, "index.html");
    app.use((req: Request, res: Response, next: NextFunction) => {
      if (req.method !== "GET" || req.path === "/api" || req.path.startsWith("/api/")) {
        next();
        return;
      }
      if (!fs.existsSync(indexHtml)) {
        next();
        return;
      }
      res.setHeader("Cache-Control", "no-store");
      res.sendFile(indexHtml);
    });
  }

  app.use((_err: Error, _req: Request, res: Response, _next: NextFunction) => {
    res.status(500).json({ error: "Internal server error" });
  });

  return app;
}
