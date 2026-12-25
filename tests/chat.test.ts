import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { answerStudyAbroadQuestion, type ChatQuickIntent } from "../src/server/chat";
import { CHAT_PHRASES, type ReplyLang } from "../src/server/chat-i18n";
import { TRANSLATIONS } from "../src/client/i18n-dict";
import { ar, id } from "../src/client/i18n-pack-ar-id";
import { ja, ko, zhCN } from "../src/client/i18n-pack-cjk";
import { de, es } from "../src/client/i18n-pack-de-es";
import { pt, it as itDict } from "../src/client/i18n-pack-pt-it";
import { ru, nl } from "../src/client/i18n-pack-ru-nl";
import { zhTW, th } from "../src/client/i18n-pack-zh-tw-th";
import { VERIFIED_INSTITUTIONS } from "../src/core/institutions";
import { REGION_TO_CONTINENT } from "../src/core/types";

const ALL_16_PACKS: Array<{ code: ReplyLang; dict: Record<string, string> }> = [
  { code: "en", dict: TRANSLATIONS.en },
  { code: "fr", dict: TRANSLATIONS.fr },
  { code: "vi", dict: TRANSLATIONS.vi },
  { code: "ar", dict: ar },
  { code: "id", dict: id },
  { code: "ja", dict: ja },
  { code: "ko", dict: ko },
  { code: "zh-CN", dict: zhCN },
  { code: "de", dict: de },
  { code: "es", dict: es },
  { code: "pt", dict: pt },
  { code: "it", dict: itDict },
  { code: "ru", dict: ru },
  { code: "nl", dict: nl },
  { code: "zh-TW", dict: zhTW },
  { code: "th", dict: th },
];

const VERIFIED_IDS = new Set(VERIFIED_INSTITUTIONS.map((i) => i.id));

const EUROPEAN_SCHOOL_NAMES = VERIFIED_INSTITUTIONS.filter(
  (i) => REGION_TO_CONTINENT[i.region] === "EUROPE",
).map((i) => i.name);

const DEFAULT_HUNTER = {
  gpaScale4: 3.5,
  ieltsScore: 6.5,
  studentStage: "incoming" as const,
  hasResearchOrOlympiad: false,
  hasCommunityLeadership: false,
  needsFinancialAid: false,
};

function assertValidActions(actions: ReturnType<typeof answerStudyAbroadQuestion>["actions"], ctx: string) {
  assert.ok(Array.isArray(actions), `${ctx}: actions must be an array`);
  assert.ok(actions.length >= 1 && actions.length <= 3, `${ctx}: expected 1..3 actions, got ${actions.length}`);
  for (const a of actions) {
    assert.ok(typeof a.label === "string" && a.label.trim().length > 0, `${ctx}: empty action label`);
    if (a.type === "compare_schools") {
      assert.ok(a.schoolIds.length >= 1 && a.schoolIds.length <= 5, `${ctx}: invalid schoolIds length`);
      for (const sid of a.schoolIds) {
        assert.ok(VERIFIED_IDS.has(sid), `${ctx}: unverified schoolId ${sid}`);
      }
    }
  }
}

describe("multilingual chat quick prompts, 16-language replies & agentic actions", () => {
  it("routes chat.q1..q4 natively in ALL 16 languages via explicit intent with verified actions", () => {
    const intents: Array<{ key: "chat.q1" | "chat.q2" | "chat.q3" | "chat.q4"; intent: ChatQuickIntent }> = [
      { key: "chat.q1", intent: "europe_cs_budget" },
      { key: "chat.q2", intent: "why_red" },
      { key: "chat.q3", intent: "compare_selected" },
      { key: "chat.q4", intent: "full_ride_profile" },
    ];

    for (const { code, dict } of ALL_16_PACKS) {
      const phrases = CHAT_PHRASES[code];
      for (const { key, intent } of intents) {
        const res = answerStudyAbroadQuestion({
          message: dict[key],
          intent,
          language: code,
          currency: "USD",
          hunter: DEFAULT_HUNTER,
          selectedInstitutionIds: ["tum-munich", "aalto-fi"],
        });

        assert.ok(res.reply.length > 20, `${code}/${key} reply too short`);
        assertValidActions(res.actions, `${code}/${key}`);

        if (code !== "en") {
          assert.ok(!res.reply.includes("Found "), `${code}/${key} leaked English 'Found ' chrome`);
          assert.ok(
            !res.reply.includes("Profile eligibility diagnosis"),
            `${code}/${key} leaked English diagnosis chrome`,
          );
        }

        if (intent === "europe_cs_budget") {
          assert.ok(
            EUROPEAN_SCHOOL_NAMES.some((n) => res.reply.includes(n)),
            `${code}/${key} (intent) should recommend European CS universities`,
          );
          assert.ok(
            res.reply.includes(phrases.continents.EUROPE),
            `${code}/${key} (intent) should include native Europe label (${phrases.continents.EUROPE})`,
          );
          assert.ok(
            res.reply.includes(phrases.majors.cs_ai),
            `${code}/${key} (intent) should include native CS label (${phrases.majors.cs_ai})`,
          );
          assert.ok(res.actions.some((a) => a.type === "compare_schools"));
          assert.ok(res.actions.some((a) => a.type === "apply_filter"));
        } else if (intent === "why_red") {
          assert.match(res.reply, /GPA 3\.50/, `${code}/${key} (intent) should diagnose GPA 3.50 profile`);
          assert.ok(res.actions.some((a) => a.type === "navigate" && a.page === "scholarships"));
        } else if (intent === "compare_selected") {
          assert.ok(
            res.reply.includes("TU Munich") && res.reply.includes("Aalto"),
            `${code}/${key} (intent) should compare selected TUM & Aalto`,
          );
          assert.ok(res.actions.some((a) => a.type === "compare_schools" && a.targetPage === "simulator"));
        } else if (intent === "full_ride_profile") {
          assert.ok(res.reply.includes("100%"), `${code}/${key} (intent) should return 100% full-ride scholarships`);
          assert.ok(res.actions.some((a) => a.type === "navigate" && a.page === "scholarships"));
        }
      }
    }
  });

  it("routes chat.q1..q4 accurately across ALL 16 languages as free-typed text (no intent field)", () => {
    for (const { code, dict } of ALL_16_PACKS) {
      const phrases = CHAT_PHRASES[code];

      const q1Res = answerStudyAbroadQuestion({
        message: dict["chat.q1"],
        language: code,
        currency: "USD",
        hunter: DEFAULT_HUNTER,
      });
      assert.ok(
        EUROPEAN_SCHOOL_NAMES.some((n) => q1Res.reply.includes(n)),
        `Free-text ${code}/chat.q1 failed to match European CS schools: ${q1Res.reply}`,
      );
      assert.ok(
        q1Res.reply.includes(phrases.continents.EUROPE),
        `Free-text ${code}/chat.q1 missing native Europe label (${phrases.continents.EUROPE})`,
      );
      assert.ok(
        q1Res.reply.includes(phrases.majors.cs_ai),
        `Free-text ${code}/chat.q1 missing native CS label (${phrases.majors.cs_ai})`,
      );
      assertValidActions(q1Res.actions, `free-${code}/q1`);

      const q2Res = answerStudyAbroadQuestion({
        message: dict["chat.q2"],
        language: code,
        currency: "USD",
        hunter: DEFAULT_HUNTER,
      });
      assert.match(q2Res.reply, /GPA 3\.50/);
      assertValidActions(q2Res.actions, `free-${code}/q2`);

      const q3Res = answerStudyAbroadQuestion({
        message: dict["chat.q3"],
        language: code,
        currency: "USD",
        hunter: DEFAULT_HUNTER,
        selectedInstitutionIds: ["tum-munich", "aalto-fi"],
      });
      assert.ok(q3Res.reply.includes("TU Munich") && q3Res.reply.includes("Aalto"));
      assertValidActions(q3Res.actions, `free-${code}/q3`);

      const q4Res = answerStudyAbroadQuestion({
        message: dict["chat.q4"],
        language: code,
        currency: "USD",
        hunter: DEFAULT_HUNTER,
      });
      assert.ok(q4Res.reply.includes("100%"));
      assertValidActions(q4Res.actions, `free-${code}/q4`);
    }
  });

  it("emits verified structured actions for school deep-dive and generic overview queries", () => {
    const deepDive = answerStudyAbroadQuestion({
      message: "Tell me about TU Munich",
      language: "de",
      currency: "USD",
      hunter: DEFAULT_HUNTER,
    });
    assert.ok(deepDive.reply.includes("TU Munich"));
    assert.ok(!deepDive.reply.includes("Published tuition"));
    assertValidActions(deepDive.actions, "deep-dive");
    assert.ok(deepDive.actions.some((a) => a.type === "compare_schools" && a.schoolIds.includes("tum-munich")));

    const overview = answerStudyAbroadQuestion({
      message: "hello",
      language: "ja",
      currency: "USD",
      hunter: DEFAULT_HUNTER,
    });
    assert.ok(overview.reply.includes("UniAtlas"));
    assert.ok(!overview.reply.includes("UniAtlas tracks"));
    assertValidActions(overview.actions, "overview");
    assert.ok(overview.actions.some((a) => a.type === "navigate" && a.page === "tuition"));
  });

  it("localizes country names and Min GPA labels natively across non-English replies", () => {
    const deDeep = answerStudyAbroadQuestion({
      message: "Tell me about TU Munich",
      language: "de",
      currency: "USD",
      hunter: DEFAULT_HUNTER,
    });
    assert.ok(deDeep.reply.includes("Deutschland"), `Expected 'Deutschland' in German reply: ${deDeep.reply}`);
    assert.ok(!deDeep.reply.includes(", Germany)"), "Must not leak English ', Germany)' in German reply");

    const deSchol = answerStudyAbroadQuestion({
      message: "Vollstipendium Deutschland",
      intent: "full_ride_profile",
      language: "de",
      currency: "USD",
      hunter: DEFAULT_HUNTER,
    });
    assert.ok(deSchol.reply.includes("Min. GPA"), `Expected 'Min. GPA' in German scholarship reply: ${deSchol.reply}`);
    assert.ok(!deSchol.reply.includes("Min GPA"), "Must not leak English 'Min GPA' in German reply");

    const viSchol = answerStudyAbroadQuestion({
      message: "Học bổng toàn phần",
      intent: "full_ride_profile",
      language: "vi",
      currency: "USD",
      hunter: DEFAULT_HUNTER,
    });
    assert.ok(viSchol.reply.includes("GPA tối thiểu"), `Expected 'GPA tối thiểu' in Vietnamese reply: ${viSchol.reply}`);
    assert.ok(!viSchol.reply.includes("Min GPA"), "Must not leak English 'Min GPA' in Vietnamese reply");

    const jaSchol = answerStudyAbroadQuestion({
      message: "全額奨学金",
      intent: "full_ride_profile",
      language: "ja",
      currency: "USD",
      hunter: DEFAULT_HUNTER,
    });
    assert.ok(jaSchol.reply.includes("最低GPA"), `Expected '最低GPA' in Japanese reply: ${jaSchol.reply}`);
    assert.ok(!jaSchol.reply.includes("Min GPA"), "Must not leak English 'Min GPA' in Japanese reply");
  });
});
