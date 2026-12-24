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

async function checkUrl(entry: AuditEntry): Promise<AuditResult> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 9_000);
  try {
    const res = await fetch(entry.url, {
      method: "HEAD",
      redirect: "follow",
      signal: controller.signal,
      headers: { "User-Agent": "Mozilla/5.0 (compatible; UniAtlasLinkAudit/1.0)" },
    });
    if (res.status === 405 || res.status === 501) {
      const getRes = await fetch(entry.url, {
        method: "GET",
        redirect: "follow",
        signal: controller.signal,
        headers: { "User-Agent": "Mozilla/5.0 (compatible; UniAtlasLinkAudit/1.0)" },
      });
      return {
        url: entry.url,
        refs: entry.refs,
        status: getRes.status,
        note: getRes.ok ? "ok" : getRes.status === 403 || getRes.status === 429 ? "bot-walled" : "broken",
      };
    }
    return {
      url: entry.url,
      refs: entry.refs,
      status: res.status,
      note: res.ok ? "ok" : res.status === 403 || res.status === 429 ? "bot-walled" : "broken",
    };
  } catch (err) {
    return {
      url: entry.url,
      refs: entry.refs,
      status: "ERR",
      note: err instanceof Error ? err.message : "network error",
    };
  } finally {
    clearTimeout(timer);
  }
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
