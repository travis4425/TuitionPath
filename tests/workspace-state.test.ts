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
});
