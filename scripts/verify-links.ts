/**
 * Audits all official university & scholarship URLs in the UniAtlas catalog
 * to catch link rot (404/DNS errors) before releases or hackathon demos.
 *
 * Usage: npm run verify-links
 */
import { VERIFIED_INSTITUTIONS } from "../src/core/institutions";
import { INSTITUTION_SCHOLARSHIPS } from "../src/core/scholarships";

interface AuditEntry {
  url: string;
  refs: string[];
}

interface AuditResult {
  url: string;
  refs: string[];
  status: number | "ERR";
  note: string;
}

function collectUniqueUrls(): AuditEntry[] {
  const map = new Map<string, string[]>();
  for (const inst of VERIFIED_INSTITUTIONS) {
    const list = map.get(inst.officialSourceUrl) ?? [];
    list.push(`inst:${inst.id}`);
    map.set(inst.officialSourceUrl, list);
  }
  for (const s of INSTITUTION_SCHOLARSHIPS) {
    const list = map.get(s.officialUrl) ?? [];
    list.push(`schol:${s.id}`);
    map.set(s.officialUrl, list);
  }
  return [...map.entries()].map(([url, refs]) => ({ url, refs }));
}

async function fetchWithTimeout(url: string, method: "HEAD" | "GET", timeoutMs = 18_000): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      method,
      redirect: "follow",
      signal: controller.signal,
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
      },
    });
  } finally {
    clearTimeout(timer);
  }
}

function classifyStatus(status: number): "ok" | "bot-walled" | "broken" {
  if (status >= 200 && status < 300) return "ok";
  if (status === 403 || status === 429) return "bot-walled";
  return "broken";
}

async function checkUrl(entry: AuditEntry): Promise<AuditResult> {
  const retryOnHeadStatuses = new Set([400, 404, 405, 412, 501]);
  try {
    const res = await fetchWithTimeout(entry.url, "HEAD");
    if (!retryOnHeadStatuses.has(res.status)) {
      return {
        url: entry.url,
        refs: entry.refs,
        status: res.status,
        note: classifyStatus(res.status),
      };
    }
  } catch {
    // Some servers reset connections on HEAD; fall back to GET below.
  }

  const maxAttempts = 3;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      const getRes = await fetchWithTimeout(entry.url, "GET", 18_000);
      await getRes.body?.cancel().catch(() => undefined);
      return {
        url: entry.url,
        refs: entry.refs,
        status: getRes.status,
        note: classifyStatus(getRes.status),
      };
    } catch (err) {
      if (attempt === maxAttempts - 1) {
        return {
          url: entry.url,
          refs: entry.refs,
          status: "ERR",
          note: err instanceof Error ? err.message : "network error",
        };
      }
      await new Promise((resolve) => setTimeout(resolve, 500 * (attempt + 1)));
    }
  }

  return {
    url: entry.url,
    refs: entry.refs,
    status: "ERR",
    note: "network error",
  };
}

async function main() {
  const entries = collectUniqueUrls();
  console.log(
    `Auditing ${entries.length} unique official URLs across ${VERIFIED_INSTITUTIONS.length} universities and ${INSTITUTION_SCHOLARSHIPS.length} scholarships...`,
  );

  const results: AuditResult[] = [];
  const concurrency = 10;
  let idx = 0;

  async function worker() {
    while (idx < entries.length) {
      const current = entries[idx++];
      results.push(await checkUrl(current));
    }
  }

  await Promise.all(Array.from({ length: concurrency }, () => worker()));

  const ok = results.filter((r) => r.note === "ok");
  const walled = results.filter((r) => r.note === "bot-walled");
  const broken = results.filter((r) => r.note !== "ok" && r.note !== "bot-walled");

  console.log(`\nSummary: ${ok.length} OK · ${walled.length} bot-walled (403/429) · ${broken.length} broken/unreachable`);
  if (broken.length > 0) {
    console.log("\nBroken / unreachable URLs:");
    for (const r of broken) {
      console.log(`  [${r.status}] ${r.url} (${r.refs.join(", ")}) — ${r.note}`);
    }
    process.exitCode = 1;
  }
}

main();
