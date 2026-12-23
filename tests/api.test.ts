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

describe("TuitionPath API", () => {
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

  it("GET /api/presets returns 3 presets", async () => {
    const res = await fetch(`${baseUrl}/api/presets`);
    assert.equal(res.status, 200);

    const body = (await res.json()) as { presets: StudentPreset[] };
    assert.ok(Array.isArray(body.presets));
    assert.equal(body.presets.length, 3);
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
    assert.ok(body.markdown.includes("# TuitionPath 4-Year Comparison"));
    assert.ok(body.csv.startsWith("option_id,option_name,option_type,"));
    assert.equal(body.csv.trim().split("\n").length, preset.options.length + 1);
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
});
