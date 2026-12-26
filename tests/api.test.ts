import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import type { AddressInfo } from "node:net";
import { createApp } from "../src/server/app";
import { STUDENT_PRESETS } from "../src/core/presets";
import type {
  ComparisonSummary,
  OptimizationResult,
  SavedPlan,
  StudentPreset,
} from "../src/core/types";

let server: http.Server;
let baseUrl: string;
let tempDataDir: string;

function clonePreset(index = 0): StudentPreset {
  return structuredClone(STUDENT_PRESETS[index]);
}

async function rawRequest(
  urlPath: string,
  init: { method?: string; headers?: Record<string, string>; body?: string } = {},
): Promise<{ status: number; headers: http.IncomingHttpHeaders; text: string }> {
  return new Promise((resolve, reject) => {
    const url = new URL(urlPath, baseUrl);
    const req = http.request(
      {
        hostname: url.hostname,
        port: url.port,
        path: `${url.pathname}${url.search}`,
        method: init.method ?? "GET",
        headers: init.headers,
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on("data", (chunk: Buffer) => chunks.push(chunk));
        res.on("end", () => {
          resolve({
            status: res.statusCode ?? 0,
            headers: res.headers,
            text: Buffer.concat(chunks).toString("utf8"),
          });
        });
      },
    );
    req.on("error", reject);
    if (init.body !== undefined) {
      req.write(init.body);
    }
    req.end();
  });
}

before(async () => {
  tempDataDir = fs.mkdtempSync(path.join(os.tmpdir(), "tuition-path-api-test-"));
  const app = createApp({ dataDir: tempDataDir });
  await new Promise<void>((resolve) => {
    server = app.listen(0, "127.0.0.1", () => {
      const addr = server.address() as AddressInfo;
      baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });
});

after(async () => {
  if (server) {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  }
  if (tempDataDir && fs.existsSync(tempDataDir)) {
    fs.rmSync(tempDataDir, { recursive: true, force: true });
  }
});

describe("UniAtlas API", () => {
  it("GET /api/health returns ok metadata and security headers without x-powered-by", async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get("x-content-type-options"), "nosniff");
    assert.equal(res.headers.get("x-frame-options"), "DENY");
    assert.equal(res.headers.get("referrer-policy"), "no-referrer");
    assert.equal(res.headers.get("x-powered-by"), null);

    const body = (await res.json()) as { ok: boolean; division: string };
    assert.deepEqual(body, { ok: true, division: "College/University" });
  });

  it("GET /api/presets returns 5 cited Vietnam & global presets", async () => {
    const res = await fetch(`${baseUrl}/api/presets`);
    assert.equal(res.status, 200);

    const body = (await res.json()) as { presets: StudentPreset[] };
    assert.ok(Array.isArray(body.presets));
    assert.equal(body.presets.length, 5);
    assert.equal(body.presets[0].id, STUDENT_PRESETS[0].id);
  });

  it("POST /api/simulate returns ranked summary, markdown, and csv", async () => {
    const preset = clonePreset(0);
    const res = await fetch(`${baseUrl}/api/simulate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        profile: preset.profile,
        options: preset.options,
        whatIf: { loseMeritAfterYear1: false },
      }),
    });

    assert.equal(res.status, 200);
    const body = (await res.json()) as {
      summary: ComparisonSummary;
      markdown: string;
      csv: string;
    };

    assert.equal(body.summary.results.length, preset.options.length);
    assert.ok(body.summary.lowestDebtOptionId);
    assert.ok(body.summary.fastestRoiOptionId);
    assert.ok(body.markdown.includes("# UniAtlas Cost & Funding Gap Comparison"));
    assert.ok(body.csv.startsWith("option_id,option_name,option_type,"));
    assert.equal(body.csv.trim().split("\n").length, preset.options.length + 1);
  });

  it("GET /api/country-policies returns all 35 verified .gov country policies", async () => {
    const res = await fetch(`${baseUrl}/api/country-policies`);
    assert.equal(res.status, 200);
    const body = (await res.json()) as { policies: Array<{ region: string; verificationStatus: string }> };
    assert.equal(body.policies.length, 35);
    assert.ok(body.policies.every((p) => p.verificationStatus === "verified"));
  });

  it("POST /api/simulate rejects invalid payloads with HTTP 400", async () => {
    const base = clonePreset(0);

    // Negative tuition
    const negTuition = clonePreset(0);
    negTuition.options[0].annualTuitionYears1To2 = -500;
    const resNeg = await fetch(`${baseUrl}/api/simulate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ profile: negTuition.profile, options: negTuition.options }),
    });
    assert.equal(resNeg.status, 400);

    // Non-numeric string where number expected
    const resNaN = await fetch(`${baseUrl}/api/simulate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        profile: { ...base.profile, expectedStartingSalary: "not-a-number" },
        options: base.options,
      }),
    });
    assert.equal(resNaN.status, 400);

    // workHoursPerWeek > 40
    const resHours = await fetch(`${baseUrl}/api/simulate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        profile: { ...base.profile, workHoursPerWeek: 50 },
        options: base.options,
      }),
    });
    assert.equal(resHours.status, 400);

    // Empty options
    const resEmpty = await fetch(`${baseUrl}/api/simulate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ profile: base.profile, options: [] }),
    });
    assert.equal(resEmpty.status, 400);

    // Invalid whatIf override
    const resWhatIf = await fetch(`${baseUrl}/api/simulate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        profile: base.profile,
        options: base.options,
        whatIf: { loanAprPercentOverride: 55 },
      }),
    });
    assert.equal(resWhatIf.status, 400);

    // Inverted flatRateMinCredits > flatRateMaxCredits
    const invertedBand = clonePreset(0);
    invertedBand.options[0].flatRateMinCredits = 20;
    invertedBand.options[0].flatRateMaxCredits = 15;
    const resBand = await fetch(`${baseUrl}/api/simulate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        profile: invertedBand.profile,
        options: invertedBand.options,
      }),
    });
    assert.equal(resBand.status, 400);

    // Duplicate option IDs
    const dupOpts = clonePreset(0);
    dupOpts.options[1].id = dupOpts.options[0].id;
    const resDup = await fetch(`${baseUrl}/api/simulate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        profile: dupOpts.profile,
        options: dupOpts.options,
      }),
    });
    assert.equal(resDup.status, 400);
  });

  it("POST /api/optimize returns optimal items and rejects maxWeeklyHours > 40", async () => {
    const preset = clonePreset(0);
    const resOk = await fetch(`${baseUrl}/api/optimize`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        items: preset.aidCatalog,
        maxWeeklyHours: 16,
        targetGapUsd: 12_000,
      }),
    });

    assert.equal(resOk.status, 200);
    const result = (await resOk.json()) as OptimizationResult;
    assert.ok(result.selectedItems.length > 0);
    assert.ok(result.totalWeeklyHours <= 16);
    assert.ok(result.totalAnnualValueUsd > 0);

    const resBad = await fetch(`${baseUrl}/api/optimize`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        items: preset.aidCatalog,
        maxWeeklyHours: 45,
        targetGapUsd: 12_000,
      }),
    });
    assert.equal(resBad.status, 400);
  });

  it("POST /api/plans -> GET /api/plans -> DELETE /api/plans/:id round-trips to disk", async () => {
    const preset = clonePreset(0);

    const resCreate = await fetch(`${baseUrl}/api/plans`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: "My CS Comparison",
        profile: preset.profile,
        options: preset.options,
        whatIf: { loseMeritAfterYear1: true },
      }),
    });
    assert.equal(resCreate.status, 201);
    const created = (await resCreate.json()) as { plan: SavedPlan };
    assert.match(created.plan.id, /^plan_[a-f0-9]{12}$/);
    assert.equal(created.plan.title, "My CS Comparison");
    assert.equal(created.plan.summary.appliedWhatIf.loseMeritAfterYear1, true);

    const plansFile = path.join(tempDataDir, "plans.json");
    assert.equal(fs.existsSync(plansFile), true);
    const persisted = JSON.parse(fs.readFileSync(plansFile, "utf8")) as SavedPlan[];
    assert.equal(persisted.length, 1);
    assert.equal(persisted[0].id, created.plan.id);

    const resList = await fetch(`${baseUrl}/api/plans`);
    assert.equal(resList.status, 200);
    const listed = (await resList.json()) as { plans: SavedPlan[] };
    assert.equal(listed.plans.length, 1);
    assert.equal(listed.plans[0].id, created.plan.id);

    const resDelete = await fetch(`${baseUrl}/api/plans/${created.plan.id}`, {
      method: "DELETE",
    });
    assert.equal(resDelete.status, 200);
    const deleted = (await resDelete.json()) as { deleted: boolean; id: string };
    assert.deepEqual(deleted, { deleted: true, id: created.plan.id });

    const resListAfter = await fetch(`${baseUrl}/api/plans`);
    const listedAfter = (await resListAfter.json()) as { plans: SavedPlan[] };
    assert.equal(listedAfter.plans.length, 0);

    // Ensure no orphaned temp files remain
    const files = fs.readdirSync(tempDataDir);
    assert.deepEqual(files, ["plans.json"]);
  });

  it("DELETE /api/plans/..%2Fsecret blocks path traversal with HTTP 400", async () => {
    const res = await rawRequest("/api/plans/..%2Fsecret", { method: "DELETE" });
    assert.equal(res.status, 400);
    const body = JSON.parse(res.text) as { error: string };
    assert.ok(body.error);
  });

  it("DELETE /api/plans/nonexistent_id returns HTTP 404", async () => {
    const res = await fetch(`${baseUrl}/api/plans/nonexistent_id`, {
      method: "DELETE",
    });
    assert.equal(res.status, 404);
  });

  it("POST /api/simulate rejects malformed JSON with HTTP 400 and no stack trace", async () => {
    const res = await rawRequest("/api/simulate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{bad json",
    });
    assert.equal(res.status, 400);
    const body = JSON.parse(res.text) as { error: string };
    assert.equal(body.error, "Invalid JSON payload");
    assert.equal(res.text.includes("stack"), false);
  });

  it("POST /api/simulate enforces 64kb JSON body limit", async () => {
    const oversized = JSON.stringify({ pad: "x".repeat(70 * 1024) });
    const res = await rawRequest("/api/simulate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: oversized,
    });
    assert.equal(res.status, 413);
  });

  it("GET /api/unknown-route returns HTTP 404 JSON error", async () => {
    const res = await fetch(`${baseUrl}/api/unknown-route`);
    assert.equal(res.status, 404);
    const body = (await res.json()) as { error: string };
    assert.equal(body.error, "API route not found");
  });

  it("recovers from corrupted and non-array plans.json by backing it up and returning []", async () => {
    const corruptDir = fs.mkdtempSync(path.join(os.tmpdir(), "tuition-path-corrupt-"));
    const corruptApp = createApp({ dataDir: corruptDir });
    let corruptServer: http.Server | undefined;
    try {
      const corruptUrl = await new Promise<string>((resolve) => {
        corruptServer = corruptApp.listen(0, "127.0.0.1", () => {
          const addr = corruptServer!.address() as AddressInfo;
          resolve(`http://127.0.0.1:${addr.port}`);
        });
      });

      const plansPath = path.join(corruptDir, "plans.json");
      fs.writeFileSync(plansPath, "{not valid json", "utf8");

      const resCorrupt = await fetch(`${corruptUrl}/api/plans`);
      assert.equal(resCorrupt.status, 200);
      assert.deepEqual(await resCorrupt.json(), { plans: [] });

      const afterCorrupt = fs.readdirSync(corruptDir);
      assert.equal(
        afterCorrupt.some((f) => f.startsWith("plans.corrupt.") && f.endsWith(".json")),
        true,
      );

      // Non-array JSON structure also recovers gracefully
      fs.writeFileSync(plansPath, JSON.stringify({ not: "an array" }), "utf8");
      const resObj = await fetch(`${corruptUrl}/api/plans`);
      assert.equal(resObj.status, 200);
      assert.deepEqual(await resObj.json(), { plans: [] });

      // Subsequent writes still succeed cleanly
      const preset = clonePreset(0);
      const resCreate = await fetch(`${corruptUrl}/api/plans`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: "Recovered Plan",
          profile: preset.profile,
          options: preset.options,
        }),
      });
      assert.equal(resCreate.status, 201);
    } finally {
      if (corruptServer) {
        await new Promise<void>((resolve, reject) => {
          corruptServer!.close((err) => (err ? reject(err) : resolve()));
        });
      }
      fs.rmSync(corruptDir, { recursive: true, force: true });
    }
  });

  it("enforces upper bounds on weeklyHours, money fields, hourlyWage, and integer loanTermYears", async () => {
    const preset = clonePreset(0);

    // AidItem weeklyHours > 40
    const badItems = structuredClone(preset.aidCatalog);
    badItems[0].weeklyHours = 41;
    const resItemHours = await fetch(`${baseUrl}/api/optimize`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ items: badItems, maxWeeklyHours: 20, targetGapUsd: 10_000 }),
    });
    assert.equal(resItemHours.status, 400);

    // Extreme monetary values > 10_000_000
    const resBigSalary = await fetch(`${baseUrl}/api/simulate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        profile: { ...preset.profile, expectedStartingSalary: 10_000_001 },
        options: preset.options,
      }),
    });
    assert.equal(resBigSalary.status, 400);

    const bigTuitionOpts = structuredClone(preset.options);
    bigTuitionOpts[0].annualTuitionYears1To2 = 10_000_001;
    const resBigTuition = await fetch(`${baseUrl}/api/simulate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ profile: preset.profile, options: bigTuitionOpts }),
    });
    assert.equal(resBigTuition.status, 400);

    const resBigGap = await fetch(`${baseUrl}/api/optimize`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        items: preset.aidCatalog,
        maxWeeklyHours: 15,
        targetGapUsd: 10_000_001,
      }),
    });
    assert.equal(resBigGap.status, 400);

    // hourlyWage > 500
    const resBigWage = await fetch(`${baseUrl}/api/simulate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        profile: { ...preset.profile, hourlyWage: 501 },
        options: preset.options,
      }),
    });
    assert.equal(resBigWage.status, 400);

    // Non-integer loanTermYears
    const resFracTerm = await fetch(`${baseUrl}/api/simulate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        profile: { ...preset.profile, loanTermYears: 10.5 },
        options: preset.options,
      }),
    });
    assert.equal(resFracTerm.status, 400);
  });

  it("serves SPA fallback cleanly with relative staticDir and respects /api segment boundary", async () => {
    const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "tuition-path-spa-data-"));
    const staticAbs = fs.mkdtempSync(path.join(os.tmpdir(), "tuition-path-spa-dist-"));
    const staticRel = path.relative(process.cwd(), staticAbs);
    let spaServer: http.Server | undefined;

    try {
      const html = "<!doctype html><html><body>UniAtlas SPA</body></html>";
      fs.writeFileSync(path.join(staticAbs, "index.html"), html, "utf8");

      const spaApp = createApp({ dataDir, staticDir: staticRel });
      const spaUrl = await new Promise<string>((resolve) => {
        spaServer = spaApp.listen(0, "127.0.0.1", () => {
          const addr = spaServer!.address() as AddressInfo;
          resolve(`http://127.0.0.1:${addr.port}`);
        });
      });

      const resSpa = await fetch(`${spaUrl}/planner/overview`);
      assert.equal(resSpa.status, 200);
      assert.equal(await resSpa.text(), html);

      // Segment boundary: /api-guide is not /api or /api/*
      const resApiPrefix = await fetch(`${spaUrl}/api-guide`);
      assert.equal(resApiPrefix.status, 200);
      assert.equal(await resApiPrefix.text(), html);

      // Exact /api and /api/* still return 404 JSON
      const resApiExact = await fetch(`${spaUrl}/api`);
      assert.equal(resApiExact.status, 404);
      assert.deepEqual(await resApiExact.json(), { error: "API route not found" });
    } finally {
      if (spaServer) {
        await new Promise<void>((resolve, reject) => {
          spaServer!.close((err) => (err ? reject(err) : resolve()));
        });
      }
      fs.rmSync(dataDir, { recursive: true, force: true });
      fs.rmSync(staticAbs, { recursive: true, force: true });
    }
  });

  it("GET /api/institutions returns verified US/VN catalog and rejects javascript: officialSourceUrl", async () => {
    const instRes = await fetch(`${baseUrl}/api/institutions`);
    assert.equal(instRes.status, 200);
    const instData = (await instRes.json()) as { institutions: Array<{ id: string; officialSourceUrl: string }> };
    assert.ok(instData.institutions.length >= 11);
    assert.ok(instData.institutions.every((i) => i.officialSourceUrl.startsWith("https://")));

    const badPreset = clonePreset(0);
    badPreset.options[0].officialSourceUrl = "javascript:alert(1)";
    const simRes = await fetch(`${baseUrl}/api/simulate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        profile: badPreset.profile,
        options: badPreset.options,
        whatIf: {},
      }),
    });
    assert.equal(simRes.status, 400);
  });

  it("GET /api/scholarships returns real scholarship catalog and 5-stage hunting playbook", async () => {
    const res = await fetch(`${baseUrl}/api/scholarships`);
    assert.equal(res.status, 200);
    const body = (await res.json()) as {
      scholarships: Array<{ id: string; officialUrl: string }>;
      huntingPlaybook: Array<{ phase: string }>;
    };
    assert.ok(body.scholarships.length >= 20);
    assert.equal(body.huntingPlaybook.length, 5);
    assert.ok(body.scholarships.every((s) => s.officialUrl.startsWith("https://")));
  });

  it("GET /api/i18n/:lang serves native bundles offline and rejects unsupported or traversal codes", async () => {
    const okRes = await fetch(`${baseUrl}/api/i18n/vi`);
    assert.equal(okRes.status, 200);
    const okBody = (await okRes.json()) as {
      lang: string;
      cached: boolean;
      dict: Record<string, string>;
      huntingStages: unknown[];
    };
    assert.equal(okBody.lang, "vi");
    assert.equal(okBody.cached, true);
    assert.ok(okBody.dict["hub.title"].length > 0);
    assert.equal(okBody.huntingStages.length, 5);

    const badRes = await fetch(`${baseUrl}/api/i18n/not-a-real-lang`);
    assert.equal(badRes.status, 400);

    const travRes = await fetch(`${baseUrl}/api/i18n/..%2Fsecret`);
    assert.equal(travRes.status, 400);
  });

  it("isolates saved plans per X-UniAtlas-Session and blocks invalid session headers", async () => {
    const sessionA = "sess_alpha_11111111";
    const sessionB = "sess_beta_22222222";
    const preset = STUDENT_PRESETS[0];

    const badRes = await fetch(`${baseUrl}/api/plans`, {
      headers: { "X-UniAtlas-Session": "../escape_attempt" },
    });
    assert.equal(badRes.status, 400);

    const createA = await fetch(`${baseUrl}/api/plans`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-UniAtlas-Session": sessionA },
      body: JSON.stringify({
        title: "Session A Private Plan",
        profile: preset.profile,
        options: preset.options,
        whatIf: {},
      }),
    });
    assert.equal(createA.status, 201);
    const createdA = (await createA.json()) as { plan: SavedPlan };

    // Session B must not see or delete Session A's plan
    const listB = await fetch(`${baseUrl}/api/plans`, {
      headers: { "X-UniAtlas-Session": sessionB },
    });
    const bodyB = (await listB.json()) as { plans: SavedPlan[] };
    assert.equal(bodyB.plans.length, 0);

    const delB = await fetch(`${baseUrl}/api/plans/${createdA.plan.id}`, {
      method: "DELETE",
      headers: { "X-UniAtlas-Session": sessionB },
    });
    assert.equal(delB.status, 404);

    // Session A sees and deletes its own plan cleanly
    const listA = await fetch(`${baseUrl}/api/plans`, {
      headers: { "X-UniAtlas-Session": sessionA },
    });
    const bodyA = (await listA.json()) as { plans: SavedPlan[] };
    assert.equal(bodyA.plans.length, 1);

    const delA = await fetch(`${baseUrl}/api/plans/${createdA.plan.id}`, {
      method: "DELETE",
      headers: { "X-UniAtlas-Session": sessionA },
    });
    assert.equal(delA.status, 200);
  });

  it("enforces rate limiting on /api/chat with HTTP 429 and Retry-After", async () => {
    const rlDir = fs.mkdtempSync(path.join(os.tmpdir(), "uniatlas-rl-"));
    const rlApp = createApp({ dataDir: rlDir, rateLimitMax: 2 });
    const rlServer = rlApp.listen(0, "127.0.0.1");
    await new Promise<void>((resolve) => rlServer.once("listening", resolve));
    const addr = rlServer.address() as AddressInfo;
    const url = `http://127.0.0.1:${addr.port}/api/chat`;
    try {
      const r1 = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: "hello" }),
      });
      const r2 = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: "hello" }),
      });
      const r3 = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: "hello" }),
      });
      assert.equal(r1.status, 200);
      assert.equal(r2.status, 200);
      assert.equal(r3.status, 429);
      assert.equal(r3.headers.get("retry-after"), "60");
    } finally {
      await new Promise<void>((resolve) => rlServer.close(() => resolve()));
      fs.rmSync(rlDir, { recursive: true, force: true });
    }
  });

  it("POST /api/chat forwards whitelisted intent and POST /api/simulate validates includeLivingCosts", async () => {
    const chatRes = await fetch(`${baseUrl}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message: "歐洲年學費低於 1 萬美元的資訊科學大學有哪些？",
        intent: "europe_cs_budget",
        language: "zh-TW",
        currency: "USD",
      }),
    });
    assert.equal(chatRes.status, 200);
    const chatBody = (await chatRes.json()) as {
      reply: string;
      citations: unknown[];
      actions: unknown[];
    };
    assert.ok(chatBody.reply.includes("歐洲"));
    assert.ok(chatBody.citations.length > 0);
    assert.ok(Array.isArray(chatBody.actions) && chatBody.actions.length > 0);

    const preset = clonePreset(0);
    const simOff = await fetch(`${baseUrl}/api/simulate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        profile: preset.profile,
        options: preset.options,
        whatIf: { includeLivingCosts: false },
      }),
    });
    assert.equal(simOff.status, 200);
    const simBody = (await simOff.json()) as { summary: ComparisonSummary };
    assert.equal(simBody.summary.appliedWhatIf.includeLivingCosts, false);
    assert.ok(simBody.summary.results.every((r) => r.years.every((y) => y.livingCost === 0)));

    const simBad = await fetch(`${baseUrl}/api/simulate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        profile: preset.profile,
        options: preset.options,
        whatIf: { includeLivingCosts: "yes" },
      }),
    });
    assert.equal(simBad.status, 400);

    // VND currency export via POST /api/simulate
    const simVnd = await fetch(`${baseUrl}/api/simulate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        profile: preset.profile,
        options: preset.options,
        whatIf: { includeLivingCosts: false },
        currency: "VND",
      }),
    });
    assert.equal(simVnd.status, 200);
    const vndBody = (await simVnd.json()) as { markdown: string; csv: string };
    assert.ok(vndBody.markdown.includes("VND (1 USD = 25,400 VND)"));
    assert.ok(vndBody.csv.includes("total_gross_cost_vnd"));
  });

  it("hardens PlanStore & sessions: lazy dir creation, 20-plan cap (HTTP 409), LRU cache, and trustProxy rate-limit isolation", async () => {
    const secDir = fs.mkdtempSync(path.join(os.tmpdir(), "uniatlas-sec-"));
    const secApp = createApp({
      dataDir: secDir,
      rateLimitMax: 100,
      maxCachedSessions: 2,
      trustProxy: 1,
    });
    const secServer = secApp.listen(0, "127.0.0.1");
    await new Promise<void>((resolve) => secServer.once("listening", resolve));
    const addr = secServer.address() as AddressInfo;
    const url = `http://127.0.0.1:${addr.port}`;

    try {
      // 1. GET /api/plans with a fresh session must NOT create an empty directory on disk
      const freshSess = "sess_lazy_check_0001";
      const listRes = await fetch(`${url}/api/plans`, {
        headers: { "X-UniAtlas-Session": freshSess },
      });
      assert.equal(listRes.status, 200);
      assert.equal(fs.existsSync(path.join(secDir, "sessions", freshSess)), false);

      // 2. LRU cache eviction keeps persisted sessions readable after > maxCachedSessions unique IDs
      const preset = clonePreset(0);
      for (const sId of ["sess_lru_alpha_0001", "sess_lru_bravo_0002", "sess_lru_charlie_03"]) {
        const r = await fetch(`${url}/api/plans`, {
          method: "POST",
          headers: { "Content-Type": "application/json", "X-UniAtlas-Session": sId },
          body: JSON.stringify({ title: sId, profile: preset.profile, options: preset.options }),
        });
        assert.equal(r.status, 201);
      }
      const alphaCheck = await fetch(`${url}/api/plans`, {
        headers: { "X-UniAtlas-Session": "sess_lru_alpha_0001" },
      });
      const alphaData = (await alphaCheck.json()) as { plans: SavedPlan[] };
      assert.equal(alphaData.plans.length, 1);

      // 3. Enforce max 20 plans per session -> 21st returns HTTP 409
      const capSess = "sess_plan_cap_00001";
      for (let i = 1; i <= 20; i++) {
        const res = await fetch(`${url}/api/plans`, {
          method: "POST",
          headers: { "Content-Type": "application/json", "X-UniAtlas-Session": capSess },
          body: JSON.stringify({ title: `Plan ${i}`, profile: preset.profile, options: preset.options }),
        });
        assert.equal(res.status, 201, `Plan #${i} should succeed`);
      }
      const res21 = await fetch(`${url}/api/plans`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-UniAtlas-Session": capSess },
        body: JSON.stringify({ title: "Plan 21", profile: preset.profile, options: preset.options }),
      });
      assert.equal(res21.status, 409);

      // 4. trustProxy isolates rate limits per X-Forwarded-For client IP
      const tpApp = createApp({ dataDir: secDir, rateLimitMax: 1, trustProxy: 1 });
      const tpServer = tpApp.listen(0, "127.0.0.1");
      await new Promise<void>((resolve) => tpServer.once("listening", resolve));
      const tpUrl = `http://127.0.0.1:${(tpServer.address() as AddressInfo).port}/api/chat`;
      try {
        const a1 = await fetch(tpUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json", "X-Forwarded-For": "203.0.113.10" },
          body: JSON.stringify({ message: "hello" }),
        });
        const a2 = await fetch(tpUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json", "X-Forwarded-For": "203.0.113.10" },
          body: JSON.stringify({ message: "hello" }),
        });
        const b1 = await fetch(tpUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json", "X-Forwarded-For": "203.0.113.20" },
          body: JSON.stringify({ message: "hello" }),
        });
        assert.equal(a1.status, 200);
        assert.equal(a2.status, 429);
        assert.equal(b1.status, 200);
      } finally {
        await new Promise<void>((resolve) => tpServer.close(() => resolve()));
      }
    } finally {
      await new Promise<void>((resolve) => secServer.close(() => resolve()));
      fs.rmSync(secDir, { recursive: true, force: true });
    }
  });

  it("serves GET /api/gradbuddy/status and POST /api/gradbuddy/benchmark with offline fallback and validation", async () => {
    const statusRes = await fetch(`${baseUrl}/api/gradbuddy/status`);
    assert.equal(statusRes.status, 200);
    const statusBody = (await statusRes.json()) as {
      configured: boolean;
      mode: string;
      endpointHost: string | null;
    };
    assert.equal(statusBody.configured, false);
    assert.equal(statusBody.mode, "offline_verified");
    assert.equal(statusBody.endpointHost, null);

    const preset = clonePreset(3);
    const okRes = await fetch(`${baseUrl}/api/gradbuddy/benchmark`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        profile: preset.profile,
        options: preset.options,
        whatIf: {},
        currency: "USD",
      }),
    });
    assert.equal(okRes.status, 200);
    const okBody = (await okRes.json()) as {
      mode: string;
      liveApiConnected: boolean;
      exportPayload: { schemaVersion: string; pathways: unknown[] };
    };
    assert.equal(okBody.mode, "offline_verified");
    assert.equal(okBody.liveApiConnected, false);
    assert.equal(okBody.exportPayload.schemaVersion, "uniatlas-gradbuddy-v2");
    assert.equal(okBody.exportPayload.pathways.length, preset.options.length);

    const badRes = await fetch(`${baseUrl}/api/gradbuddy/benchmark`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ profile: {}, options: [] }),
    });
    assert.equal(badRes.status, 400);
  });
});
