/**
 * Two-stage audit tool for the UniAtlas catalog (BUG-009 fix):
 *  1. Claim-Level Data Verification Audit: reports verified vs estimated provenance
 *     across institutions, scholarships, and 35 country policies.
 *  2. Live HTTP Link Health Audit: checks reachability of ALL official URLs across
 *     institutions, scholarships, AND all 35 country policies (.gov immigration, wage,
 *     proof-of-funds, and post-study visa pages).
 *
 * IMPORTANT: HTTP 200 verifies URL reachability ONLY — never content accuracy.
 * 403/429 bot-walled responses are flagged as unverified-by-bot and require manual checks.
 *
 * Usage:
 *   npm run verify-links                    (runs both Claim Audit + Live Link Audit)
 *   npx tsx scripts/verify-links.ts --provenance-only   (offline Claim Audit only)
 */
import { fileURLToPath } from "node:url";
import { COUNTRY_POLICIES } from "../src/core/country-policies.js";
import { VERIFIED_INSTITUTIONS, getInstitutionVerificationStatus } from "../src/core/institutions.js";
import { INSTITUTION_SCHOLARSHIPS } from "../src/core/scholarships.js";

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

export function collectUniqueUrls(): AuditEntry[] {
  const map = new Map<string, string[]>();
  const add = (url: string, ref: string) => {
    if (!url) return;
    const list = map.get(url) ?? [];
    list.push(ref);
    map.set(url, list);
  };

  for (const inst of VERIFIED_INSTITUTIONS) {
    add(inst.officialSourceUrl, `inst:${inst.id}`);
  }
  for (const s of INSTITUTION_SCHOLARSHIPS) {
    add(s.officialUrl, `schol:${s.id}`);
  }
  for (const policy of Object.values(COUNTRY_POLICIES)) {
    add(policy.studentWorkLaw.immigrationUrl, `policy:${policy.region}:work`);
    add(policy.statutoryMinWage.wageLawUrl, `policy:${policy.region}:wage`);
    add(policy.proofOfFunds.pofUrl, `policy:${policy.region}:pof`);
    add(policy.postStudyWork.postStudyUrl, `policy:${policy.region}:postStudy`);
  }

  return [...map.entries()].map(([url, refs]) => ({ url, refs }));
}

function runProvenanceAudit() {
  const instVerifiedExact = VERIFIED_INSTITUTIONS.filter(
    (i) => getInstitutionVerificationStatus(i) === "verified",
  );
  const instVerifiedRange = VERIFIED_INSTITUTIONS.filter(
    (i) => getInstitutionVerificationStatus(i) === "verified_range",
  );
  const instEstimated = VERIFIED_INSTITUTIONS.filter(
    (i) => getInstitutionVerificationStatus(i) === "estimated",
  );
  const instMissingBilling = VERIFIED_INSTITUTIONS.filter((i) => !i.billingModel);
  const instWithExcerpt = VERIFIED_INSTITUTIONS.filter((i) => Boolean(i.evidenceExcerpt));

  const scholVerified = INSTITUTION_SCHOLARSHIPS.filter(
    (s) => s.verificationStatus === "verified",
  );
  const scholMasterOnly = INSTITUTION_SCHOLARSHIPS.filter((s) => s.degreeLevel === "master");
  const scholExamGated = INSTITUTION_SCHOLARSHIPS.filter(
    (s) => (s.requiredExams?.length ?? 0) > 0,
  );
  const scholExternalGated = INSTITUTION_SCHOLARSHIPS.filter(
    (s) => (s.requiredExternalChecks?.length ?? 0) > 0,
  );

  const policyCount = Object.keys(COUNTRY_POLICIES).length;

  console.log("=== STAGE 1: CLAIM-LEVEL DATA PROVENANCE AUDIT (OFFLINE) ===");
  console.log(
    `Institutions (${VERIFIED_INSTITUTIONS.length} total): ${instVerifiedExact.length} verified (exact) · ${instVerifiedRange.length} verified_range (midpoint) · ${instEstimated.length} estimated · ${instMissingBilling.length} missing billingModel`,
  );
  console.log(`Institutions with evidence excerpts: ${instWithExcerpt.length}`);
  console.log(
    `Scholarships (${INSTITUTION_SCHOLARSHIPS.length} total): ${scholVerified.length} source-verified · ${scholMasterOnly.length} Master's-only (blocked for UG) · ${scholExamGated.length} exam-gated · ${scholExternalGated.length} external-gate review`,
  );
  console.log(`Country Policies: ${policyCount} regions with 4-part .gov source citations`);
  if (instMissingBilling.length > 0) {
    console.error(
      `FAIL: ${instMissingBilling.length} institutions are missing an explicit billingModel: ${instMissingBilling.map((i) => i.id).join(", ")}`,
    );
    process.exitCode = 1;
  }
}

async function fetchWithTimeout(
  url: string,
  method: "HEAD" | "GET",
  timeoutMs = 18_000,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      method,
      redirect: "follow",
      signal: controller.signal,
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
        Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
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
  runProvenanceAudit();

  if (process.argv.includes("--provenance-only")) {
    return;
  }

  const entries = collectUniqueUrls();
  console.log("\n=== STAGE 2: LIVE HTTP LINK HEALTH AUDIT (REACHABILITY ONLY) ===");
  console.log(
    "NOTE: HTTP 200 confirms reachability only, NOT tuition/rule accuracy. 403/429 bot-walled URLs require manual check.",
  );
  console.log(
    `Checking ${entries.length} unique official URLs across ${VERIFIED_INSTITUTIONS.length} institutions, ${INSTITUTION_SCHOLARSHIPS.length} scholarships, and ${Object.keys(COUNTRY_POLICIES).length} country policies...`,
  );

  const results: AuditResult[] = [];
  const concurrency = 12;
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

  console.log(
    `\nLink Health Summary: ${ok.length} OK (2xx) · ${walled.length} bot-walled/unverified-by-bot (403/429) · ${broken.length} broken/unreachable`,
  );
  if (broken.length > 0) {
    console.log("\nBroken / unreachable URLs:");
    for (const r of broken) {
      console.log(`  [${r.status}] ${r.url} (${r.refs.join(", ")}) — ${r.note}`);
    }
    process.exitCode = 1;
  }
}

const isDirectRun =
  process.argv[1] !== undefined &&
  fileURLToPath(import.meta.url).toLowerCase() === process.argv[1].toLowerCase();

if (isDirectRun) {
  main();
}
