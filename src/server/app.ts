import { randomBytes } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import express, { type NextFunction, type Request, type Response } from "express";
import { isWorldLanguageCode } from "../client/world-languages";
import { exportComparisonCsv, exportComparisonMarkdown } from "../core/export";
import { compareOptions, optimizeAidKnapsack } from "../core/finance";
import { STUDENT_PRESETS } from "../core/presets";
import { VERIFIED_INSTITUTIONS } from "../core/institutions";
import { INSTITUTION_SCHOLARSHIPS, SCHOLARSHIP_HUNTING_PLAYBOOK } from "../core/scholarships";
import type { SavedPlan } from "../core/types";
import { answerStudyAbroadQuestion, type ChatQuickIntent, type ChatRequestPayload } from "./chat";
import { getOrTranslateBundle } from "./i18n-translator";
import { createPlanStore } from "./store";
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
}

const VALID_CHAT_INTENTS: ReadonlySet<ChatQuickIntent> = new Set([
  "europe_cs_budget",
  "why_red",
  "compare_selected",
  "full_ride_profile",
]);

const SESSION_ID_REGEX = /^[a-zA-Z0-9_-]{12,64}$/;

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
    let s = sessionStores.get(sessionId);
    if (!s) {
      const sessionDir = path.join(dataDir, "sessions", sessionId);
      s = createPlanStore(sessionDir);
      sessionStores.set(sessionId, s);
    }
    return s;
  }

  const app = express();
  app.disable("x-powered-by");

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

  app.post("/api/chat", chatRateLimiter, (req: Request, res: Response) => {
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

    const payload: ChatRequestPayload = {
      message: trimmed,
      intent,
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

    const result = answerStudyAbroadQuestion(payload);
    res.status(200).json(result);
  });

  app.post("/api/simulate", (req: Request, res: Response) => {
    const parsed = validateSimulateRequest(req.body);
    if (!parsed.ok) {
      res.status(400).json({ error: parsed.error });
      return;
    }

    const { profile, options: collegeOptions, whatIf } = parsed.value;
    const summary = compareOptions(collegeOptions, profile, whatIf);
    const markdown = exportComparisonMarkdown(profile, summary);
    const csv = exportComparisonCsv(summary);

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

    store.add(plan);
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
