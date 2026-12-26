import { describe, it } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import type { AddressInfo } from "node:net";
import { compareOptions } from "../src/core/finance";
import { STUDENT_PRESETS } from "../src/core/presets";
import type { SavedPlan } from "../src/core/types";
import { createApp } from "../src/server/app";
import { PlanLimitExceededError } from "../src/server/store";
import {
  createSupabasePlanStore,
  resolveSupabaseConfig,
} from "../src/server/supabase-store";

interface StoredRow {
  id: string;
  session_id: string;
  title: string;
  created_at: string;
  profile: SavedPlan["profile"];
  options: SavedPlan["options"];
  what_if: SavedPlan["whatIf"];
  summary: SavedPlan["summary"];
}

function createMockSupabaseFetch(maxPlans = 20): {
  fetchImpl: typeof fetch;
  rows: StoredRow[];
  seenHeaders: Array<Record<string, string>>;
} {
  const rows: StoredRow[] = [];
  const seenHeaders: Array<Record<string, string>> = [];

  const fetchImpl = (async (input: string | URL | Request, init?: RequestInit) => {
    const urlStr = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const url = new URL(urlStr);
    const method = (init?.method ?? "GET").toUpperCase();
    const headers = (init?.headers ?? {}) as Record<string, string>;
    seenHeaders.push(headers);

    const sessionId = headers["X-UniAtlas-Session"];
    if (!headers.apikey || !sessionId) {
      return new Response(JSON.stringify({ message: "Unauthorized" }), { status: 401 });
    }

    if (method === "GET") {
      const matching = rows.filter((r) => r.session_id === sessionId);
      return new Response(JSON.stringify(matching), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }

    if (method === "POST") {
      const body = JSON.parse(String(init?.body ?? "{}")) as StoredRow;
      const count = rows.filter((r) => r.session_id === sessionId).length;
      if (count >= maxPlans) {
        return new Response(
          JSON.stringify({ code: "P0001", message: "PLAN_LIMIT_EXCEEDED" }),
          { status: 400, headers: { "Content-Type": "application/json" } },
        );
      }
      rows.push(body);
      return new Response(null, { status: 201 });
    }

    if (method === "DELETE") {
      const idFilter = url.searchParams.get("id") ?? "";
      const id = idFilter.startsWith("eq.") ? idFilter.slice(3) : "";
      const idx = rows.findIndex((r) => r.id === id && r.session_id === sessionId);
      if (idx === -1) {
        return new Response(JSON.stringify([]), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      const [removed] = rows.splice(idx, 1);
      return new Response(JSON.stringify([{ id: removed.id }]), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }

    return new Response("Method Not Allowed", { status: 405 });
  }) as typeof fetch;

  return { fetchImpl, rows, seenHeaders };
}

describe("SupabasePlanStore", () => {
  it("resolves server-side config from env vars and rejects invalid URLs", () => {
    assert.equal(resolveSupabaseConfig({}), null);
    assert.equal(
      resolveSupabaseConfig({ SUPABASE_URL: "not-a-url", SUPABASE_PUBLISHABLE_KEY: "sb_publishable_123" }),
      null,
    );
    assert.deepEqual(
      resolveSupabaseConfig({
        SUPABASE_URL: "https://demo.supabase.co/rest/v1",
        SUPABASE_PUBLISHABLE_KEY: "sb_publishable_demo",
      }),
      { url: "https://demo.supabase.co", apiKey: "sb_publishable_demo" },
    );
    // Service role key takes precedence when both are present
    assert.deepEqual(
      resolveSupabaseConfig({
        SUPABASE_URL: "https://demo.supabase.co",
        SUPABASE_PUBLISHABLE_KEY: "sb_publishable_demo",
        SUPABASE_SERVICE_ROLE_KEY: "eyJservice.role.jwt",
      }),
      { url: "https://demo.supabase.co", apiKey: "eyJservice.role.jwt" },
    );
  });

  it("omits Authorization header for sb_publishable_ keys and includes Bearer for legacy JWT keys", async () => {
    const pubMock = createMockSupabaseFetch();
    const pubStore = createSupabasePlanStore(
      { url: "https://demo.supabase.co", apiKey: "sb_publishable_abc" },
      pubMock.fetchImpl,
    );
    await pubStore.list("sess_headers_0001");
    assert.equal(pubMock.seenHeaders[0].apikey, "sb_publishable_abc");
    assert.equal(pubMock.seenHeaders[0].Authorization, undefined);
    assert.equal(pubMock.seenHeaders[0]["X-UniAtlas-Session"], "sess_headers_0001");

    const jwtMock = createMockSupabaseFetch();
    const jwtStore = createSupabasePlanStore(
      { url: "https://demo.supabase.co", apiKey: "eyJhbGciOiJIUzI1NiJ9.payload.sig" },
      jwtMock.fetchImpl,
    );
    await jwtStore.list("sess_headers_0002");
    assert.equal(jwtMock.seenHeaders[0].Authorization, "Bearer eyJhbGciOiJIUzI1NiJ9.payload.sig");
  });

  it("maps PLAN_LIMIT_EXCEEDED error from Postgres trigger to PlanLimitExceededError", async () => {
    const mock = createMockSupabaseFetch(1);
    const store = createSupabasePlanStore(
      { url: "https://demo.supabase.co", apiKey: "sb_publishable_abc" },
      mock.fetchImpl,
    );
    const preset = STUDENT_PRESETS[0];
    const basePlan: SavedPlan = {
      id: "plan_111111111111",
      title: "Plan 1",
      createdAt: new Date().toISOString(),
      profile: preset.profile,
      options: preset.options,
      whatIf: {},
      summary: compareOptions(preset.options, preset.profile, {}),
    };
    await store.add("sess_limit_00001", basePlan);
    await assert.rejects(
      () => store.add("sess_limit_00001", { ...basePlan, id: "plan_222222222222", title: "Plan 2" }),
      (err: unknown) => err instanceof PlanLimitExceededError,
    );
  });

  it("integrates end-to-end with Express /api/plans with session isolation and HTTP 409 cap", async () => {
    const mock = createMockSupabaseFetch(1);
    const app = createApp({
      supabase: { url: "https://demo.supabase.co", apiKey: "sb_publishable_abc" },
      supabaseFetch: mock.fetchImpl,
      serveStatic: false,
    });
    const server: http.Server = app.listen(0, "127.0.0.1");
    await new Promise<void>((resolve) => server.once("listening", resolve));
    const baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

    try {
      const preset = STUDENT_PRESETS[0];
      const sessA = "sess_cloud_alpha_1";
      const sessB = "sess_cloud_bravo_2";

      const createA = await fetch(`${baseUrl}/api/plans`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-UniAtlas-Session": sessA },
        body: JSON.stringify({ title: "Cloud Plan A", profile: preset.profile, options: preset.options }),
      });
      assert.equal(createA.status, 201);
      const { plan } = (await createA.json()) as { plan: SavedPlan };

      // Second plan in same session hits HTTP 409 cap
      const createA2 = await fetch(`${baseUrl}/api/plans`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-UniAtlas-Session": sessA },
        body: JSON.stringify({ title: "Over Limit", profile: preset.profile, options: preset.options }),
      });
      assert.equal(createA2.status, 409);

      // Session B sees 0 plans and cannot delete Session A's plan
      const listB = await fetch(`${baseUrl}/api/plans`, { headers: { "X-UniAtlas-Session": sessB } });
      assert.deepEqual(await listB.json(), { plans: [] });

      const delB = await fetch(`${baseUrl}/api/plans/${plan.id}`, {
        method: "DELETE",
        headers: { "X-UniAtlas-Session": sessB },
      });
      assert.equal(delB.status, 404);

      // Session A lists and deletes its plan cleanly
      const listA = await fetch(`${baseUrl}/api/plans`, { headers: { "X-UniAtlas-Session": sessA } });
      const bodyA = (await listA.json()) as { plans: SavedPlan[] };
      assert.equal(bodyA.plans.length, 1);
      assert.equal(bodyA.plans[0].id, plan.id);

      const delA = await fetch(`${baseUrl}/api/plans/${plan.id}`, {
        method: "DELETE",
        headers: { "X-UniAtlas-Session": sessA },
      });
      assert.equal(delA.status, 200);
      assert.deepEqual(await delA.json(), { deleted: true, id: plan.id });
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });
});
