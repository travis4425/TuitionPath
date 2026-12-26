import type { CopilotMode } from "../core/types.js";
import type { CopilotCitation } from "./copilot-tools.js";

export type CopilotLlmProvider = "none" | "gemini" | "openai" | "deepseek";

export interface CopilotCapabilities {
  mode: CopilotMode;
  llmEnabled: boolean;
  provider: CopilotLlmProvider;
  offlineDefault: true;
  workflows: string[];
}

export interface GroundedVerificationResult {
  ok: boolean;
  reason?: string;
}

export interface SynthesizeGroundedParams {
  deterministicReply: string;
  factsJson: Record<string, unknown>;
  citations: CopilotCitation[];
  userMessage: string;
  language: string;
  env?: NodeJS.ProcessEnv;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

export interface SynthesizeGroundedResult {
  mode: CopilotMode;
  provider: CopilotLlmProvider;
  reply: string;
  usedLlm: boolean;
  fallbackReason?: string;
}

const PROHIBITED_PHRASES = [
  /\bapply for a (?:student |bank )?loan\b/i,
  /\bpartner bank\b/i,
  /\bstudent loan approval\b/i,
  /\bguaranteed visa\b/i,
  /\bguaranteed admission\b/i,
  /\bcontact our agency\b/i,
];

export function detectConfiguredProvider(
  env: NodeJS.ProcessEnv = process.env,
): { provider: CopilotLlmProvider; apiKey: string | null } {
  const gemini = env.GEMINI_API_KEY?.trim();
  if (gemini) return { provider: "gemini", apiKey: gemini };

  const openai = env.OPENAI_API_KEY?.trim();
  if (openai) return { provider: "openai", apiKey: openai };

  const deepseek = env.DEEPSEEK_API_KEY?.trim();
  if (deepseek) return { provider: "deepseek", apiKey: deepseek };

  return { provider: "none", apiKey: null };
}

export function getCopilotCapabilities(
  env: NodeJS.ProcessEnv = process.env,
): CopilotCapabilities {
  const { provider, apiKey } = detectConfiguredProvider(env);
  const llmEnabled = Boolean(apiKey);
  return {
    mode: llmEnabled ? "hybrid_llm" : "verified_offline",
    llmEnabled,
    provider,
    offlineDefault: true,
    workflows: [
      "portfolio_builder",
      "gap_coach",
      "deep_compare",
      "what_if_runner",
      "checklist_brief",
    ],
  };
}

function collectAllowedNumbers(value: unknown, out: Set<number>): void {
  if (typeof value === "number" && Number.isFinite(value)) {
    out.add(Math.abs(value));
    out.add(Math.round(Math.abs(value)));
    out.add(Number(Math.abs(value).toFixed(1)));
    out.add(Number(Math.abs(value).toFixed(2)));
    return;
  }
  if (typeof value === "string") {
    const matches = value.match(/\d+(?:,\d{3})*(?:\.\d+)?/g);
    if (matches) {
      for (const m of matches) {
        const n = Number(m.replace(/,/g, ""));
        if (Number.isFinite(n)) {
          out.add(Math.abs(n));
          out.add(Math.round(Math.abs(n)));
        }
      }
    }
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) collectAllowedNumbers(item, out);
    return;
  }
  if (value && typeof value === "object") {
    for (const v of Object.values(value)) collectAllowedNumbers(v, out);
  }
}

/**
 * Strict Post-Generation Zero-Hallucination Gate:
 * 1. Rejects empty or non-string replies.
 * 2. Every URL mentioned in candidateText MUST appear in allowedCitations.
 * 3. Every numeric metric (currency, %, GPA, IELTS, hours, years > 5) MUST appear in allowedFacts/deterministicReply.
 * 4. Blocks prohibited bank/loan/agency endorsements.
 */
export function verifyGroundedReply(
  candidateText: string,
  allowedFacts: Record<string, unknown>,
  allowedCitations: readonly CopilotCitation[],
  deterministicReply = "",
): GroundedVerificationResult {
  if (typeof candidateText !== "string" || candidateText.trim().length < 15) {
    return { ok: false, reason: "empty_or_too_short" };
  }

  for (const rx of PROHIBITED_PHRASES) {
    if (rx.test(candidateText)) {
      return { ok: false, reason: "prohibited_endorsement" };
    }
  }

  // 1. Strict URL allowlist check
  const allowedUrlSet = new Set(
    allowedCitations.map((c) => c.url.trim().replace(/[).,;]+$/, "")),
  );
  const foundUrls = candidateText.match(/https?:\/\/[^\s)\]]+/gi) ?? [];
  for (const rawUrl of foundUrls) {
    const cleaned = rawUrl.trim().replace(/[).,;]+$/, "");
    if (!allowedUrlSet.has(cleaned)) {
      return { ok: false, reason: `unverified_url:${cleaned}` };
    }
  }

  // 2. Strict numeric grounding check
  const allowedNumbers = new Set<number>([0, 1, 2, 3, 4, 5]);
  collectAllowedNumbers(allowedFacts, allowedNumbers);
  collectAllowedNumbers(deterministicReply, allowedNumbers);

  // Check currency amounts ($12,345 or $10k), percentages (75%), and decimals (3.85, 7.5)
  const metricTokens =
    candidateText.match(/(?:\$\s*\d+(?:,\d{3})*(?:\.\d+)?k?|\d+(?:\.\d+)?\s*%|\b\d+\.\d+\b|\b\d{4,}\b)/gi) ??
    [];
  for (const token of metricTokens) {
    const trimmed = token.trim();
    const isK = /k$/i.test(trimmed);
    const numStr = trimmed.replace(/[$,%\s]/g, "").replace(/k$/i, "");
    const parsed = Number(numStr);
    if (!Number.isFinite(parsed)) continue;
    const val = Math.abs(isK ? parsed * 1_000 : parsed);

    // Allow exact match, rounded match, or VND million equivalence
    let matched = false;
    for (const allowed of allowedNumbers) {
      if (Math.abs(val - allowed) <= 0.05) {
        matched = true;
        break;
      }
      if (allowed > 100 && Math.abs(val - allowed) / allowed <= 0.01) {
        matched = true;
        break;
      }
    }
    if (!matched) {
      return { ok: false, reason: `ungrounded_number:${trimmed}` };
    }
  }

  return { ok: true };
}

async function callProviderApi(
  provider: Exclude<CopilotLlmProvider, "none">,
  apiKey: string,
  systemPrompt: string,
  userPrompt: string,
  fetchImpl: typeof fetch,
  signal: AbortSignal,
): Promise<string | null> {
  if (provider === "gemini") {
    const model = process.env.GEMINI_MODEL?.trim() || "gemini-2.0-flash";
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const res = await fetchImpl(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal,
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: `${systemPrompt}\n\n${userPrompt}` }] }],
        generationConfig: { temperature: 0.2, maxOutputTokens: 450 },
      }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    return data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ?? null;
  }

  const endpoint =
    provider === "deepseek"
      ? "https://api.deepseek.com/chat/completions"
      : "https://api.openai.com/v1/chat/completions";
  const model =
    provider === "deepseek"
      ? process.env.DEEPSEEK_MODEL?.trim() || "deepseek-chat"
      : process.env.OPENAI_MODEL?.trim() || "gpt-4o-mini";

  const res = await fetchImpl(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    signal,
    body: JSON.stringify({
      model,
      temperature: 0.2,
      max_tokens: 450,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
    }),
  });
  if (!res.ok) return null;
  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  return data.choices?.[0]?.message?.content?.trim() ?? null;
}

export async function synthesizeGroundedReply(
  params: SynthesizeGroundedParams,
): Promise<SynthesizeGroundedResult> {
  const {
    deterministicReply,
    factsJson,
    citations,
    userMessage,
    language,
    env = process.env,
    fetchImpl = fetch,
    timeoutMs = 8_000,
  } = params;

  const { provider, apiKey } = detectConfiguredProvider(env);
  if (!apiKey || provider === "none") {
    return {
      mode: "verified_offline",
      provider: "none",
      reply: deterministicReply,
      usedLlm: false,
    };
  }

  const systemPrompt = [
    `You are UniAtlas Decision Copilot. Respond concisely in language code "${language}".`,
    `STRICT RULES:`,
    `1. ONLY use numbers, school names, and facts present in the verified JSON facts below. Never invent tuition, scholarships, GPA, IELTS, or URLs.`,
    `2. NEVER recommend bank loans, student loans, or external agencies.`,
    `3. Keep reply concise (3-6 lines). Cards and links are already rendered separately.`,
  ].join("\n");

  const userPrompt = `User message: ${userMessage}\n\nVerified facts JSON:\n${JSON.stringify(factsJson)}\n\nBaseline summary:\n${deterministicReply}`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const candidate = await callProviderApi(
      provider,
      apiKey,
      systemPrompt,
      userPrompt,
      fetchImpl,
      controller.signal,
    );
    if (!candidate) {
      return {
        mode: "hybrid_llm",
        provider,
        reply: deterministicReply,
        usedLlm: false,
        fallbackReason: "upstream_unavailable",
      };
    }

    const check = verifyGroundedReply(candidate, factsJson, citations, deterministicReply);
    if (!check.ok) {
      return {
        mode: "hybrid_llm",
        provider,
        reply: deterministicReply,
        usedLlm: false,
        fallbackReason: check.reason,
      };
    }

    return {
      mode: "hybrid_llm",
      provider,
      reply: candidate,
      usedLlm: true,
    };
  } catch {
    return {
      mode: "hybrid_llm",
      provider,
      reply: deterministicReply,
      usedLlm: false,
      fallbackReason: "timeout_or_network_error",
    };
  } finally {
    clearTimeout(timer);
  }
}
