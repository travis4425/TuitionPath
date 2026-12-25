import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  benchmarkWithGradBuddy,
  getGradBuddyStatus,
  validateGradBuddyUrl,
} from "../src/server/gradbuddy";
import { STUDENT_PRESETS } from "../src/core/presets";

describe("GradBuddy optional env-gated adapter & SSRF validation", () => {
  it("validateGradBuddyUrl blocks non-HTTPS, credentials, localhost, and private IP ranges", () => {
    const blocked = [
      "",
      "http://plan.gradbuddy.io/api/v1/benchmark",
      "https://user:pass@plan.gradbuddy.io/api",
      "https://localhost/api",
      "https://127.0.0.1/api",
      "https://169.254.169.254/latest/meta-data",
      "https://10.0.0.1/api",
      "https://192.168.1.5/api",
      "https://172.16.0.1/api",
      "https://[::1]/api",
      "https://internal.service.local/api",
      "javascript:alert(1)",
    ];
    for (const url of blocked) {
      assert.equal(validateGradBuddyUrl(url).ok, false, `Should reject unsafe URL: ${url}`);
    }

    const okRes = validateGradBuddyUrl("https://uat.gradbuddy.io/api/v1/plans");
    assert.equal(okRes.ok, true);
    if (okRes.ok) {
      assert.equal(okRes.host, "uat.gradbuddy.io");
    }
  });

  it("getGradBuddyStatus never leaks API key and reports live vs offline_verified honestly", () => {
    const unconfigured = getGradBuddyStatus({ apiUrl: "", apiKey: "" });
    assert.equal(unconfigured.configured, false);
    assert.equal(unconfigured.mode, "offline_verified");
    assert.equal(unconfigured.endpointHost, null);

    const invalid = getGradBuddyStatus({ apiUrl: "http://127.0.0.1:8080/api", apiKey: "secret-key-xyz" });
    assert.equal(invalid.configured, false);
    assert.equal(invalid.reason, "invalid_endpoint");
    assert.ok(!JSON.stringify(invalid).includes("secret-key-xyz"));

    const live = getGradBuddyStatus({
      apiUrl: "https://uat.gradbuddy.io/api/v1/benchmark",
      apiKey: "secret-key-xyz",
    });
    assert.equal(live.configured, true);
    assert.equal(live.mode, "live");
    assert.equal(live.endpointHost, "uat.gradbuddy.io");
    assert.ok(!JSON.stringify(live).includes("secret-key-xyz"));
  });

  it("benchmarkWithGradBuddy runs $0 offline cleanly, supports mocked live fetch, and falls back gracefully on timeout/500", async () => {
    const preset = STUDENT_PRESETS[3];

    // 1. Offline mode (zero network calls)
    let fetchCalled = false;
    const offline = await benchmarkWithGradBuddy(preset.profile, preset.options, {}, "USD", {
      config: { apiUrl: "", apiKey: "" },
      fetchImpl: (async () => {
        fetchCalled = true;
        throw new Error("Should not call fetch offline");
      }) as unknown as typeof fetch,
    });
    assert.equal(fetchCalled, false);
    assert.equal(offline.mode, "offline_verified");
    assert.equal(offline.liveApiConnected, false);
    assert.equal(offline.fallbackReason, "unconfigured");
    assert.equal(offline.exportPayload.schemaVersion, "uniatlas-gradbuddy-v1");
    assert.equal(offline.exportPayload.pathways.length, preset.options.length);

    // 2. Mocked live HTTPS success
    const live = await benchmarkWithGradBuddy(preset.profile, preset.options, {}, "USD", {
      config: {
        apiUrl: "https://uat.gradbuddy.io/api/v1/benchmark",
        apiKey: "gb-test-key",
      },
      fetchImpl: (async (_url: unknown, init?: RequestInit) => {
        assert.equal((init?.headers as Record<string, string>)?.Authorization, "Bearer gb-test-key");
        return new Response(JSON.stringify({ acknowledged: true }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }) as unknown as typeof fetch,
    });
    assert.equal(live.mode, "live");
    assert.equal(live.liveApiConnected, true);
    assert.equal(live.endpointHost, "uat.gradbuddy.io");
    assert.equal(live.upstreamStatus, 200);
    assert.equal(live.upstreamAck, true);

    // 3. Mocked HTTP 500 -> graceful offline_verified fallback
    const upstreamFail = await benchmarkWithGradBuddy(preset.profile, preset.options, {}, "USD", {
      config: {
        apiUrl: "https://uat.gradbuddy.io/api/v1/benchmark",
        apiKey: "gb-test-key",
      },
      fetchImpl: (async () => new Response("Service Down", { status: 500 })) as unknown as typeof fetch,
    });
    assert.equal(upstreamFail.mode, "offline_verified");
    assert.equal(upstreamFail.liveApiConnected, false);
    assert.equal(upstreamFail.fallbackReason, "upstream_unavailable");
    assert.equal(upstreamFail.localSummary.results.length, preset.options.length);

    // 4. Mocked timeout (AbortError) -> graceful fallback
    const timedOut = await benchmarkWithGradBuddy(preset.profile, preset.options, {}, "USD", {
      config: {
        apiUrl: "https://uat.gradbuddy.io/api/v1/benchmark",
        apiKey: "gb-test-key",
      },
      timeoutMs: 100,
      fetchImpl: (async (_url: unknown, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => {
            reject(new DOMException("Aborted", "AbortError"));
          });
        })) as unknown as typeof fetch,
    });
    assert.equal(timedOut.mode, "offline_verified");
    assert.equal(timedOut.liveApiConnected, false);
    assert.equal(timedOut.fallbackReason, "timeout");
  });
});
