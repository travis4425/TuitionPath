import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type { AddressInfo } from "node:net";
import { createApp } from "../src/server/app";
import { answerStudyAbroadQuestion, sanitizeActions } from "../src/server/chat";
import {
  getCopilotCapabilities,
  synthesizeGroundedReply,
  verifyGroundedReply,
} from "../src/server/copilot-llm";
import { compareOptions } from "../src/core/finance";
import { VERIFIED_INSTITUTIONS } from "../src/core/institutions";
import { institutionToOptionServer, normalizeProfile } from "../src/server/copilot-tools";

const BASE_PROFILE = {
  name: "Minh",
  division: "College/University" as const,
  major: "Computer Science",
  expectedStartingSalary: 48_000,
  annualFamilyContribution: 10_000,
  workHoursPerWeek: 15,
  hourlyWage: 14,
  weeksPerYear: 36,
};

const BASE_HUNTER = {
  gpaScale4: 3.5,
  ieltsScore: 6.5,
  studentStage: "incoming" as const,
  hasResearchOrOlympiad: false,
  hasCommunityLeadership: false,
  needsFinancialAid: false,
};

describe("Wave 3 UniAtlas Decision Copilot v2", () => {
  it("runs 3-step portfolio_builder workflow offline ($0) -> returns 5 balanced schools + portfolio_card + Load action", () => {
    // Step 1: Launch portfolio builder
    const turn1 = answerStudyAbroadQuestion({
      message: "Build a balanced portfolio",
      workflowId: "portfolio_builder",
      language: "en",
      currency: "USD",
      profile: BASE_PROFILE,
      hunter: BASE_HUNTER,
    });
    assert.equal(turn1.mode, "verified_offline");
    assert.equal(turn1.workflowState?.workflowId, "portfolio_builder");
    assert.equal(turn1.workflowState?.step, 1);
    assert.ok(turn1.cards.some((c) => c.type === "slot_picker_card"));

    // Step 2: Pick Major & Region -> asks for budget pre-filled from profile.annualFamilyContribution ($10,000)
    const turn2 = answerStudyAbroadQuestion({
      message: "Computer Science in Europe",
      workflowState: turn1.workflowState,
      language: "en",
      currency: "USD",
      profile: BASE_PROFILE,
      hunter: BASE_HUNTER,
    });
    assert.equal(turn2.workflowState?.step, 2);
    assert.ok(turn2.reply.includes("$10,000"), "Should use profile.annualFamilyContribution ($10,000)");
    assert.ok(turn2.cards.some((c) => c.type === "slot_picker_card"));

    // Step 3: Confirm profile budget -> generates 5-school portfolio_card
    const turn3 = answerStudyAbroadQuestion({
      message: "Use my profile budget",
      workflowState: turn2.workflowState,
      language: "en",
      currency: "USD",
      profile: BASE_PROFILE,
      hunter: BASE_HUNTER,
    });
    assert.equal(turn3.workflowState, null);
    const pCard = turn3.cards.find((c) => c.type === "portfolio_card");
    assert.ok(pCard && pCard.type === "portfolio_card");
    assert.equal(pCard.tiers.length, 5);
    assert.ok(pCard.tiers.some((t) => t.tier === "dream"));
    assert.ok(pCard.tiers.some((t) => t.tier === "target"));
    assert.ok(pCard.tiers.some((t) => t.tier === "safety"));
    assert.ok(
      turn3.actions.some((a) => a.type === "compare_schools" && a.schoolIds.length === 5),
      "Should include 1-click Load 5 schools action",
    );
    assert.ok(turn3.citations.length >= 3);
  });

  it("runs gap_coach workflow using real computeProfileUpgradeImpacts() -> returns gap_coach_card + update_hunter action", () => {
    const res = answerStudyAbroadQuestion({
      message: "Run scholarship gap coach",
      workflowId: "gap_coach",
      language: "en",
      currency: "USD",
      profile: BASE_PROFILE,
      hunter: BASE_HUNTER,
      selectedInstitutionIds: ["tum-munich", "aalto-fi", "nus-singapore"],
    });
    const gCard = res.cards.find((c) => c.type === "gap_coach_card");
    assert.ok(gCard && gCard.type === "gap_coach_card");
    assert.ok(gCard.upgrades.length >= 2);
    assert.ok(gCard.roadmapSteps.length >= 3);
    assert.ok(res.actions.some((a) => a.type === "update_hunter" || a.type === "navigate"));
  });

  it("runs deep_compare workflow -> returns comparison_table_card with Visa PoF, Legal Work Cap, Post-Study Visa & .gov citations", () => {
    const res = answerStudyAbroadQuestion({
      message: "Deep compare my selected schools",
      workflowId: "deep_compare",
      language: "en",
      currency: "USD",
      profile: BASE_PROFILE,
      hunter: BASE_HUNTER,
      selectedInstitutionIds: ["tum-munich", "nus-singapore", "waterloo-coop"],
    });
    const cCard = res.cards.find((c) => c.type === "comparison_table_card");
    assert.ok(cCard && cCard.type === "comparison_table_card");
    assert.equal(cCard.rows.length, 3);
    for (const row of cCard.rows) {
      assert.match(row.officialUrl, /^https:\/\//);
      assert.match(row.policyUrl, /^https:\/\//);
      assert.ok(row.legalWorkCapLabel.length > 0);
      assert.ok(row.postStudyLabel.length > 0);
    }
    assert.ok(res.actions.some((a) => a.type === "compare_schools" && a.mode === "merge"));
  });

  it("runs what_if_runner with exact live compareOptions() math parity + 1-click apply_what_if action", () => {
    const selectedIds = ["tum-munich", "aalto-fi"];
    const res = answerStudyAbroadQuestion({
      message: "What if I fail 2 courses and boost IELTS to 7.5?",
      workflowId: "what_if_runner",
      language: "en",
      currency: "USD",
      profile: BASE_PROFILE,
      hunter: BASE_HUNTER,
      selectedInstitutionIds: selectedIds,
    });

    const wCard = res.cards.find((c) => c.type === "what_if_delta_card");
    assert.ok(wCard && wCard.type === "what_if_delta_card");
    assert.equal(wCard.items.length, 2);

    // Verify exact parity with direct finance.ts compareOptions()
    const opts = selectedIds.map((id) =>
      institutionToOptionServer(VERIFIED_INSTITUTIONS.find((i) => i.id === id)!),
    );
    const normProfile = normalizeProfile(BASE_PROFILE);
    const baseSim = compareOptions(opts, normProfile, { loseMeritAfterYear1: false });
    const propSim = compareOptions(opts, normProfile, {
      loseMeritAfterYear1: false,
      failedOrRetakenCreditsOverride: 6,
    });
    for (const item of wCard.items) {
      const b = baseSim.results.find((r) => r.optionId === item.optionId)!;
      const p = propSim.results.find((r) => r.optionId === item.optionId)!;
      assert.equal(item.baselineGapUsd, b.totalFundingGapUsd);
      assert.equal(item.proposedGapUsd, p.totalFundingGapUsd);
      assert.equal(item.gapDeltaUsd, p.totalFundingGapUsd - b.totalFundingGapUsd);
    }

    assert.ok(res.actions.some((a) => a.type === "apply_what_if"));
    assert.ok(res.actions.some((a) => a.type === "update_hunter"));
  });

  it("runs checklist_brief workflow -> returns checklist_export_card + export_markdown action", () => {
    const res = answerStudyAbroadQuestion({
      message: "Generate checklist and export brief",
      workflowId: "checklist_brief",
      language: "en",
      currency: "USD",
      profile: BASE_PROFILE,
      hunter: BASE_HUNTER,
      selectedInstitutionIds: ["tum-munich", "hust-standard"],
    });
    const bCard = res.cards.find((c) => c.type === "checklist_export_card");
    assert.ok(bCard && bCard.type === "checklist_export_card");
    assert.ok(bCard.markdownContent.includes("UniAtlas Personalized Study-Abroad Action Brief"));
    assert.ok(bCard.markdownContent.includes("Zero assumed bank loans"));
    assert.ok(res.actions.some((a) => a.type === "export_markdown" && a.filename.endsWith(".md")));
  });

  it("fixes the scholarship + budget routing collision (e.g. 'Scholarships in Germany under $10k/yr')", () => {
    const res = answerStudyAbroadQuestion({
      message: "Scholarships in Germany under $10k/yr?",
      language: "en",
      currency: "USD",
      profile: BASE_PROFILE,
      hunter: BASE_HUNTER,
    });
    assert.match(res.reply, /scholarship|DAAD|Deutschlandstipendium/i);
    assert.ok(res.citations.length >= 1);
    assert.ok(res.actions.some((a) => a.type === "navigate" && a.page === "scholarships"));
  });

  it("enforces verifyGroundedReply() zero-hallucination gate & falls back to deterministic reply on invented URL/number/loan", async () => {
    const allowedFacts = {
      school: "TU Munich",
      tuitionUsd: 6500,
      gpa: 3.5,
      waiverPct: 100,
    };
    const allowedCitations = [
      { label: "TUM", url: "https://www.tum.de/en/studies/fees" },
    ];

    // Valid grounded text passes
    const valid = verifyGroundedReply(
      "TU Munich tuition is $6,500 with GPA 3.50 and up to 100% waiver at https://www.tum.de/en/studies/fees",
      allowedFacts,
      allowedCitations,
    );
    assert.equal(valid.ok, true);

    // Invented URL rejected
    const badUrl = verifyGroundedReply(
      "Check https://fake-unverified-agency.example/loan for TU Munich $6,500.",
      allowedFacts,
      allowedCitations,
    );
    assert.equal(badUrl.ok, false);
    assert.match(badUrl.reason ?? "", /unverified_url/);

    // Altered tuition number rejected
    const badNum = verifyGroundedReply(
      "TU Munich tuition is $19,999 per year.",
      allowedFacts,
      allowedCitations,
    );
    assert.equal(badNum.ok, false);
    assert.match(badNum.reason ?? "", /ungrounded_number/);

    // Prohibited bank loan endorsement rejected
    const badLoan = verifyGroundedReply(
      "You should apply for a student loan from our partner bank to cover $6,500.",
      allowedFacts,
      allowedCitations,
    );
    assert.equal(badLoan.ok, false);
    assert.equal(badLoan.reason, "prohibited_endorsement");

    // End-to-end synthesizeGroundedReply falls back deterministically when mock LLM hallucinates
    const mockFetch: typeof fetch = async () =>
      new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: "TU Munich costs $99,999 and see https://evil.example/fake",
              },
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );

    const synth = await synthesizeGroundedReply({
      deterministicReply: "TU Munich verified tuition is $6,500.",
      factsJson: allowedFacts,
      citations: allowedCitations,
      userMessage: "Tell me about TUM",
      language: "en",
      env: { OPENAI_API_KEY: "test-key-mock" } as NodeJS.ProcessEnv,
      fetchImpl: mockFetch,
    });
    assert.equal(synth.mode, "hybrid_llm");
    assert.equal(synth.usedLlm, false);
    assert.equal(synth.reply, "TU Munich verified tuition is $6,500.");
  });

  it("sanitizes all expanded ChatAction variants strictly", () => {
    const cleaned = sanitizeActions(
      [
        { type: "compare_schools", label: "Compare", schoolIds: ["tum-munich", "fake-id"], mode: "merge" },
        { type: "apply_scholarship", label: "Bad Schol", institutionId: "tum-munich", scholarshipId: "nonexistent" },
        { type: "apply_what_if", label: "Clamp Hours", patch: { workHoursPerWeekOverride: 99 } },
        { type: "update_hunter", label: "Clamp GPA", patch: { gpaScale4: 5.5, ieltsScore: 10.5 } },
        { type: "export_markdown", label: "Export", filename: "../evil.md", content: "# Safe" },
      ],
      5,
    );
    assert.equal(cleaned.length, 4);
    assert.deepEqual(
      cleaned[0].type === "compare_schools" ? cleaned[0].schoolIds : [],
      ["tum-munich"],
    );
    assert.equal(
      cleaned[1].type === "apply_what_if" ? cleaned[1].patch.workHoursPerWeekOverride : -1,
      40,
    );
    assert.equal(
      cleaned[2].type === "update_hunter" ? cleaned[2].patch.gpaScale4 : -1,
      4,
    );
    assert.equal(
      cleaned[3].type === "export_markdown" ? cleaned[3].filename : "",
      ".._evil.md",
    );
  });

  it("serves GET /api/chat/capabilities and async POST /api/chat for all 5 workflows offline ($0)", async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "uniatlas-copilot-v2-"));
    const app = createApp({ dataDir: tmpDir, copilotEnv: {} });
    const server = await new Promise<ReturnType<typeof app.listen>>((resolve) => {
      const s = app.listen(0, "127.0.0.1", () => resolve(s));
    });
    const { port } = server.address() as AddressInfo;
    const baseUrl = `http://127.0.0.1:${port}`;

    try {
      const capRes = await fetch(`${baseUrl}/api/chat/capabilities`);
      assert.equal(capRes.status, 200);
      const capJson = (await capRes.json()) as ReturnType<typeof getCopilotCapabilities>;
      assert.equal(capJson.mode, "verified_offline");
      assert.equal(capJson.llmEnabled, false);
      assert.equal(capJson.provider, "none");
      assert.equal(capJson.offlineDefault, true);
      assert.equal(capJson.workflows.length, 5);

      const workflows = [
        { workflowId: "portfolio_builder", message: "Computer Science in Europe under $10k/yr" },
        { workflowId: "gap_coach", message: "Coach my scholarship gaps" },
        { workflowId: "deep_compare", message: "Deep compare selected schools" },
        { workflowId: "what_if_runner", message: "What if I fail 2 courses?" },
        { workflowId: "checklist_brief", message: "Export checklist brief" },
      ] as const;

      for (const wf of workflows) {
        const res = await fetch(`${baseUrl}/api/chat`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            message: wf.message,
            workflowId: wf.workflowId,
            language: "en",
            currency: "USD",
            profile: BASE_PROFILE,
            hunter: BASE_HUNTER,
            selectedInstitutionIds: ["tum-munich", "aalto-fi"],
          }),
        });
        assert.equal(res.status, 200, `${wf.workflowId} HTTP status`);
        const json = (await res.json()) as {
          reply: string;
          cards: unknown[];
          actions: unknown[];
          citations: unknown[];
        };
        assert.ok(json.reply.length > 20, `${wf.workflowId} reply`);
        assert.ok(Array.isArray(json.cards) && json.cards.length >= 1, `${wf.workflowId} cards`);
        assert.ok(Array.isArray(json.actions) && json.actions.length >= 1, `${wf.workflowId} actions`);
        assert.ok(Array.isArray(json.citations) && json.citations.length >= 1, `${wf.workflowId} citations`);
      }
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
