import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  buildShareUrl,
  parseHashState,
  parseWorkspaceSnapshot,
  serializeWorkspace,
} from "../src/client/workspace-state";
import { STUDENT_PRESETS } from "../src/core/presets";
import type { StudentHunterProfile, StudentProfile } from "../src/core/types";

const DEFAULTS: { profile: StudentProfile; hunter: StudentHunterProfile } = {
  profile: STUDENT_PRESETS[0].profile,
  hunter: {
    gpaScale4: 3.5,
    ieltsScore: 6.5,
    studentStage: "incoming",
    hasResearchOrOlympiad: false,
    hasCommunityLeadership: false,
    needsFinancialAid: false,
  },
};

describe("workspace-state hash routing, share URLs & snapshot persistence", () => {
  it("parses valid hash routes and schools query parameters with dedupe, 5-school cap, and sanitization", () => {
    assert.deepEqual(parseHashState("#tuition"), { page: "tuition", schoolIds: [] });
    assert.deepEqual(parseHashState("#scholarships"), { page: "scholarships", schoolIds: [] });
    assert.deepEqual(parseHashState("#unknown-tab"), { page: "tuition", schoolIds: [] });

    const parsed = parseHashState("#simulator?schools=hust-standard,purdue-instate,hust-standard");
    assert.equal(parsed.page, "simulator");
    assert.deepEqual(parsed.schoolIds, ["hust-standard", "purdue-instate"]);

    const cappedAndSanitized = parseHashState(
      "#tuition?schools=../etc/passwd,<script>,s1,s2,s3,s4,s5,s6",
    );
    assert.equal(cappedAndSanitized.page, "tuition");
    assert.deepEqual(cappedAndSanitized.schoolIds, ["s1", "s2", "s3", "s4", "s5"]);
  });

  it("round-trips buildShareUrl with parseHashState cleanly", () => {
    const preset = STUDENT_PRESETS[3]; // us-cs-pathways
    const url = buildShareUrl("https://uniatlas.local/", "simulator", preset.options);
    assert.ok(url.startsWith("https://uniatlas.local/#simulator?schools="));
    const hash = url.slice(url.indexOf("#"));
    const parsed = parseHashState(hash);
    assert.equal(parsed.page, "simulator");
    assert.deepEqual(
      parsed.schoolIds,
      preset.options.map((o) => o.institutionId ?? o.id),
    );

    const emptyUrl = buildShareUrl("https://uniatlas.local/#tuition?schools=old", "scholarships", []);
    assert.equal(emptyUrl, "https://uniatlas.local/#scholarships");
  });

  it("serializes and parses workspace snapshots round-trip and rejects malformed or oversized payloads", () => {
    const preset = STUDENT_PRESETS[0];
    const serialized = serializeWorkspace({
      profile: preset.profile,
      hunter: DEFAULTS.hunter,
      options: preset.options,
      whatIf: { loseMeritAfterYear1: true, creditsPerSemesterOverride: 18 },
      aidCatalog: preset.aidCatalog,
      activePresetId: preset.id,
    });

    const restored = parseWorkspaceSnapshot(serialized, DEFAULTS);
    assert.ok(restored);
    assert.equal(restored.v, 1);
    assert.equal(restored.options.length, preset.options.length);
    assert.equal(restored.activePresetId, preset.id);
    assert.equal(restored.whatIf.loseMeritAfterYear1, true);
    assert.equal(restored.whatIf.creditsPerSemesterOverride, 18);
    assert.equal(restored.aidCatalog?.length, preset.aidCatalog.length);

    // Reject malformed JSON, wrong schema version, invalid options, or >5 options
    assert.equal(parseWorkspaceSnapshot("{not-json", DEFAULTS), null);
    assert.equal(parseWorkspaceSnapshot(JSON.stringify({ v: 2 }), DEFAULTS), null);
    assert.equal(
      parseWorkspaceSnapshot(
        JSON.stringify({
          v: 1,
          profile: preset.profile,
          hunter: DEFAULTS.hunter,
          options: [
            ...preset.options,
            ...preset.options,
          ], // 6 options > cap of 5
          whatIf: {},
        }),
        DEFAULTS,
      ),
      null,
    );
    assert.equal(
      parseWorkspaceSnapshot(
        JSON.stringify({
          v: 1,
          profile: preset.profile,
          hunter: { ...DEFAULTS.hunter, gpaScale4: 9.9 }, // out of range
          options: [],
          whatIf: {},
        }),
        DEFAULTS,
      ),
      null,
    );
  });

  it("enforces server-parity bounds on profile, options, and allowlisted whatIf fields", () => {
    const preset = STUDENT_PRESETS[0];
    const basePayload = {
      v: 1,
      profile: preset.profile,
      hunter: DEFAULTS.hunter,
      options: preset.options.slice(0, 2),
      whatIf: { loseMeritAfterYear1: false },
    };

    // Invalid loanTermYears (0, 31, non-integer 7.5)
    for (const badTerm of [0, 31, 7.5]) {
      assert.equal(
        parseWorkspaceSnapshot(
          JSON.stringify({
            ...basePayload,
            profile: { ...preset.profile, loanTermYears: badTerm },
          }),
          DEFAULTS,
        ),
        null,
        `Should reject loanTermYears=${badTerm}`,
      );
    }

    // Invalid workHoursPerWeek > 40 & defaultLoanAprPercent > 40
    assert.equal(
      parseWorkspaceSnapshot(
        JSON.stringify({
          ...basePayload,
          profile: { ...preset.profile, workHoursPerWeek: 45 },
        }),
        DEFAULTS,
      ),
      null,
    );
    assert.equal(
      parseWorkspaceSnapshot(
        JSON.stringify({
          ...basePayload,
          profile: { ...preset.profile, defaultLoanAprPercent: 55 },
        }),
        DEFAULTS,
      ),
      null,
    );

    // Invalid whatIf bounds & wrong types
    assert.equal(
      parseWorkspaceSnapshot(
        JSON.stringify({
          ...basePayload,
          whatIf: { creditsPerSemesterOverride: 30 },
        }),
        DEFAULTS,
      ),
      null,
    );
    assert.equal(
      parseWorkspaceSnapshot(
        JSON.stringify({
          ...basePayload,
          whatIf: { loseMeritAfterYear1: "yes" },
        }),
        DEFAULTS,
      ),
      null,
    );

    // Duplicate option.id & inverted flatRateMinCredits > flatRateMaxCredits
    assert.equal(
      parseWorkspaceSnapshot(
        JSON.stringify({
          ...basePayload,
          options: [preset.options[0], preset.options[0]],
        }),
        DEFAULTS,
      ),
      null,
    );
    assert.equal(
      parseWorkspaceSnapshot(
        JSON.stringify({
          ...basePayload,
          options: [{ ...preset.options[0], flatRateMinCredits: 20, flatRateMaxCredits: 15 }],
        }),
        DEFAULTS,
      ),
      null,
    );

    // Unknown keys in whatIf must be stripped (never blindly spread)
    const stripped = parseWorkspaceSnapshot(
      JSON.stringify({
        ...basePayload,
        whatIf: {
          loseMeritAfterYear1: true,
          creditsPerSemesterOverride: 18,
          injectedKey: "evil",
        },
      }),
      DEFAULTS,
    );
    assert.ok(stripped);
    assert.equal(stripped.whatIf.loseMeritAfterYear1, true);
    assert.equal(stripped.whatIf.creditsPerSemesterOverride, 18);
    assert.equal("injectedKey" in stripped.whatIf, false);
  });

  it("validates optional CollegeOption fields to server parity and strips unknown properties", () => {
    const preset = STUDENT_PRESETS[0];
    const baseOpt = preset.options[0];
    const wrap = (opt: Record<string, unknown>) =>
      JSON.stringify({
        v: 1,
        profile: preset.profile,
        hunter: DEFAULTS.hunter,
        options: [opt],
        whatIf: { loseMeritAfterYear1: false },
      });

    // Reject empty activeScholarshipName
    assert.equal(parseWorkspaceSnapshot(wrap({ ...baseOpt, activeScholarshipName: "   " }), DEFAULTS), null);
    // Reject negative or >8-element tuitionStepSchedule
    assert.equal(
      parseWorkspaceSnapshot(wrap({ ...baseOpt, tuitionStepSchedule: [1000, -50] }), DEFAULTS),
      null,
    );
    assert.equal(
      parseWorkspaceSnapshot(
        wrap({ ...baseOpt, tuitionStepSchedule: [1, 2, 3, 4, 5, 6, 7, 8, 9] }),
        DEFAULTS,
      ),
      null,
    );
    // Reject out-of-range creditsPerCourse
    assert.equal(parseWorkspaceSnapshot(wrap({ ...baseOpt, creditsPerCourse: 0 }), DEFAULTS), null);
    assert.equal(parseWorkspaceSnapshot(wrap({ ...baseOpt, creditsPerCourse: 20 }), DEFAULTS), null);
    // Reject javascript: officialSourceUrl
    assert.equal(
      parseWorkspaceSnapshot(wrap({ ...baseOpt, officialSourceUrl: "javascript:alert(1)" }), DEFAULTS),
      null,
    );

    // Strip unknown extra properties on valid options
    const cleaned = parseWorkspaceSnapshot(
      wrap({ ...baseOpt, evilProp: "drop-me", anotherExtra: 123 }),
      DEFAULTS,
    );
    assert.ok(cleaned);
    assert.equal(cleaned.options.length, 1);
    assert.equal("evilProp" in cleaned.options[0], false);
    assert.equal("anotherExtra" in cleaned.options[0], false);
  });

  it("persists appliedKnapsack when targetOptionId matches options and auto-prunes when dangling or malformed", () => {
    const preset = STUDENT_PRESETS[3];
    const target = preset.options[0];
    const validKnap = {
      targetOptionId: target.id,
      targetOptionName: target.name,
      prevAnnualNeedGrant: 0,
      addedAnnualUsd: 5_400,
      totalWeeklyHours: 8,
      itemCount: 2,
    };

    const rawValid = serializeWorkspace({
      profile: preset.profile,
      hunter: DEFAULTS.hunter,
      options: preset.options,
      whatIf: { loseMeritAfterYear1: false },
      appliedKnapsack: validKnap,
    });
    const restoredValid = parseWorkspaceSnapshot(rawValid, DEFAULTS);
    assert.ok(restoredValid);
    assert.deepEqual(restoredValid.appliedKnapsack, validKnap);

    // Dangling targetOptionId (not present in options) must auto-prune to null without losing options
    const rawDangling = serializeWorkspace({
      profile: preset.profile,
      hunter: DEFAULTS.hunter,
      options: preset.options.slice(1),
      whatIf: { loseMeritAfterYear1: false },
      appliedKnapsack: validKnap,
    });
    const restoredDangling = parseWorkspaceSnapshot(rawDangling, DEFAULTS);
    assert.ok(restoredDangling);
    assert.equal(restoredDangling.options.length, preset.options.length - 1);
    assert.equal(restoredDangling.appliedKnapsack, null);

    // Malformed appliedKnapsack (addedAnnualUsd <= 0) must auto-prune to null
    const rawBad = serializeWorkspace({
      profile: preset.profile,
      hunter: DEFAULTS.hunter,
      options: preset.options,
      whatIf: { loseMeritAfterYear1: false },
      appliedKnapsack: { ...validKnap, addedAnnualUsd: 0 },
    });
    const restoredBad = parseWorkspaceSnapshot(rawBad, DEFAULTS);
    assert.ok(restoredBad);
    assert.equal(restoredBad.appliedKnapsack, null);
  });
});
