import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { answerStudyAbroadQuestion, type ChatQuickIntent } from "../src/server/chat";
import { TRANSLATIONS } from "../src/client/i18n-dict";
import { ar, id } from "../src/client/i18n-pack-ar-id";
import { ja, ko, zhCN } from "../src/client/i18n-pack-cjk";
import { de, es } from "../src/client/i18n-pack-de-es";
import { pt, it as itDict } from "../src/client/i18n-pack-pt-it";
import { ru, nl } from "../src/client/i18n-pack-ru-nl";
import { zhTW, th } from "../src/client/i18n-pack-zh-tw-th";
import { VERIFIED_INSTITUTIONS } from "../src/core/institutions";
import { REGION_TO_CONTINENT } from "../src/core/types";

const ALL_16_PACKS: Array<{ code: string; dict: Record<string, string> }> = [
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

describe("multilingual chat quick prompts & free-text intent routing (16 languages)", () => {
  it("routes chat.q1..q4 accurately across ALL 16 languages via explicit intent", () => {
    const intents: Array<{ key: "chat.q1" | "chat.q2" | "chat.q3" | "chat.q4"; intent: ChatQuickIntent }> = [
      { key: "chat.q1", intent: "europe_cs_budget" },
      { key: "chat.q2", intent: "why_red" },
      { key: "chat.q3", intent: "compare_selected" },
      { key: "chat.q4", intent: "full_ride_profile" },
    ];

    for (const { code, dict } of ALL_16_PACKS) {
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
        assert.ok(!res.reply.includes("Try asking something specific"), `${code}/${key} fell through to generic overview`);

        if (intent === "europe_cs_budget") {
          assert.ok(
            EUROPEAN_SCHOOL_NAMES.some((n) => res.reply.includes(n)),
            `${code}/${key} (intent) should recommend European CS universities`,
          );
          assert.ok(
            res.reply.includes("Europe") || res.reply.includes("Châu Âu"),
            `${code}/${key} (intent) should confirm Europe filter`,
          );
        } else if (intent === "why_red") {
          assert.match(res.reply, /GPA 3\.50/, `${code}/${key} (intent) should diagnose GPA 3.50 profile`);
        } else if (intent === "compare_selected") {
          assert.ok(
            res.reply.includes("TU Munich") && res.reply.includes("Aalto"),
            `${code}/${key} (intent) should compare selected TUM & Aalto`,
          );
        } else if (intent === "full_ride_profile") {
          assert.ok(res.reply.includes("100%"), `${code}/${key} (intent) should return 100% full-ride scholarships`);
        }
      }
    }
  });

  it("routes chat.q1..q4 accurately across ALL 16 languages as free-typed text (no intent field)", () => {
    for (const { code, dict } of ALL_16_PACKS) {
      // q1: Europe CS under $10k/yr (or 10.000 €/Jahr / 300 triệu / 1万ドル)
      const q1Res = answerStudyAbroadQuestion({
        message: dict["chat.q1"],
        language: code,
        currency: "USD",
        hunter: DEFAULT_HUNTER,
      });
      assert.ok(
        EUROPEAN_SCHOOL_NAMES.some((n) => q1Res.reply.includes(n)),
        `Free-text ${code}/chat.q1 ("${dict["chat.q1"]}") failed to match European CS schools: ${q1Res.reply}`,
      );
      assert.ok(
        q1Res.reply.includes("Europe") || q1Res.reply.includes("Châu Âu"),
        `Free-text ${code}/chat.q1 did not detect Europe continent: ${q1Res.reply}`,
      );
      assert.ok(
        q1Res.reply.includes("Computer Science") ||
          q1Res.reply.includes("Informatique") ||
          q1Res.reply.includes("Khoa học Máy tính"),
        `Free-text ${code}/chat.q1 did not detect CS major: ${q1Res.reply}`,
      );

      // q2: Why scholarships are red
      const q2Res = answerStudyAbroadQuestion({
        message: dict["chat.q2"],
        language: code,
        currency: "USD",
        hunter: DEFAULT_HUNTER,
      });
      assert.match(
        q2Res.reply,
        /GPA 3\.50/,
        `Free-text ${code}/chat.q2 ("${dict["chat.q2"]}") missed why_red diagnosis: ${q2Res.reply}`,
      );

      // q3: Compare selected universities
      const q3Res = answerStudyAbroadQuestion({
        message: dict["chat.q3"],
        language: code,
        currency: "USD",
        hunter: DEFAULT_HUNTER,
        selectedInstitutionIds: ["tum-munich", "aalto-fi"],
      });
      assert.ok(
        q3Res.reply.includes("TU Munich") && q3Res.reply.includes("Aalto"),
        `Free-text ${code}/chat.q3 ("${dict["chat.q3"]}") missed compare_selected branch: ${q3Res.reply}`,
      );

      // q4: Full-ride scholarships for GPA & IELTS
      const q4Res = answerStudyAbroadQuestion({
        message: dict["chat.q4"],
        language: code,
        currency: "USD",
        hunter: DEFAULT_HUNTER,
      });
      assert.ok(
        q4Res.reply.includes("100%") && !q4Res.reply.includes("Try asking something specific"),
        `Free-text ${code}/chat.q4 ("${dict["chat.q4"]}") missed full-ride scholarship branch: ${q4Res.reply}`,
      );
    }
  });
});
