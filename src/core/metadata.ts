import { COUNTRY_POLICIES } from "./country-policies.js";
import { VERIFIED_INSTITUTIONS, getInstitutionVerificationStatus } from "./institutions.js";
import { INSTITUTION_SCHOLARSHIPS } from "./scholarships.js";
import { CONTINENT_CODES, DATASET_VERSION } from "./types.js";

export interface CatalogMetadata {
  datasetVersion: string;
  /** Total catalog program/track entries (backwards-compatible alias of `totalPrograms`, e.g. 112). */
  totalInstitutions: number;
  /** Explicit count of catalog program/track entries (e.g. 112 entries across 104 distinct universities). */
  totalPrograms: number;
  /** Count of distinct universities/institutions after grouping multi-track, residency-tier & transfer entries (BUG-033). */
  distinctUniversities: number;
  exactVerifiedInstitutions: number;
  verifiedRangeInstitutions: number;
  verifiedInstitutions: number;
  benchmarkInstitutions: number;
  verifiedInstitutionPercent: number;
  totalScholarships: number;
  verifiedScholarships: number;
  sourceLinkedScholarships: number;
  verifiedScholarshipPercent: number;
  totalCountries: number;
  totalContinents: number;
  totalLanguages: number;
}

/**
 * Canonical university grouping for multi-track, multi-campus, residency-tier, and 2+2 pathway entries
 * so `distinctUniversities` accurately reflects unique institutions without double-counting (BUG-033).
 */
const CANONICAL_UNIVERSITY_GROUP: Readonly<Record<string, string>> = {
  "hust-standard": "hust",
  "hust-elitech": "hust",
  "hust-ai-ds": "hust",
  "hcmut-standard": "hcmut",
  "hcmut-advanced": "hcmut",
  "fpt-university": "fpt-university",
  "fpt-danang": "fpt-university",
  "uc-berkeley-instate": "uc-berkeley",
  "uc-berkeley-oos": "uc-berkeley",
  "de-anza-uc-berkeley-2plus2": "uc-berkeley",
  "purdue-instate": "purdue",
  "purdue-oos": "purdue",
  "georgia-tech-instate": "georgia-tech",
  "georgia-tech-oos": "georgia-tech",
};

export function resolveCanonicalUniversityId(institutionId: string): string {
  return CANONICAL_UNIVERSITY_GROUP[institutionId] ?? institutionId;
}

const exactVerifiedInstitutions = VERIFIED_INSTITUTIONS.filter(
  (inst) => getInstitutionVerificationStatus(inst) === "verified",
).length;

const verifiedRangeInstitutions = VERIFIED_INSTITUTIONS.filter(
  (inst) => getInstitutionVerificationStatus(inst) === "verified_range",
).length;

const verifiedInstitutions = exactVerifiedInstitutions + verifiedRangeInstitutions;
const totalInstitutions = VERIFIED_INSTITUTIONS.length;
const totalPrograms = totalInstitutions;
const distinctUniversities = new Set(
  VERIFIED_INSTITUTIONS.map((inst) => resolveCanonicalUniversityId(inst.id)),
).size;
const benchmarkInstitutions = Math.max(0, totalInstitutions - verifiedInstitutions);
const verifiedInstitutionPercent =
  totalInstitutions > 0 ? Math.round((verifiedInstitutions / totalInstitutions) * 1000) / 10 : 0;

const totalScholarships = INSTITUTION_SCHOLARSHIPS.length;
const verifiedScholarships = INSTITUTION_SCHOLARSHIPS.filter(
  (s) => s.verificationStatus === "verified" || Boolean(s.verifiedAt),
).length;
const sourceLinkedScholarships = Math.max(0, totalScholarships - verifiedScholarships);
const verifiedScholarshipPercent =
  totalScholarships > 0 ? Math.round((verifiedScholarships / totalScholarships) * 1000) / 10 : 0;

/**
 * Single source of truth for all UniAtlas catalog counts (BUG-022).
 * Consumed by UI, API metadata endpoint, audit scripts, and README regression tests.
 */
export const CATALOG_METADATA: Readonly<CatalogMetadata> = Object.freeze({
  datasetVersion: DATASET_VERSION,
  totalInstitutions,
  totalPrograms,
  distinctUniversities,
  exactVerifiedInstitutions,
  verifiedRangeInstitutions,
  verifiedInstitutions,
  benchmarkInstitutions,
  verifiedInstitutionPercent,
  totalScholarships,
  verifiedScholarships,
  sourceLinkedScholarships,
  verifiedScholarshipPercent,
  totalCountries: Object.keys(COUNTRY_POLICIES).length,
  totalContinents: CONTINENT_CODES.length,
  totalLanguages: 16,
});
