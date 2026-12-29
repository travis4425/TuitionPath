import { COUNTRY_POLICIES } from "./country-policies.js";
import { VERIFIED_INSTITUTIONS, getInstitutionVerificationStatus } from "./institutions.js";
import { INSTITUTION_SCHOLARSHIPS } from "./scholarships.js";
import { CONTINENT_CODES, DATASET_VERSION } from "./types.js";

export interface CatalogMetadata {
  datasetVersion: string;
  totalInstitutions: number;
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

const exactVerifiedInstitutions = VERIFIED_INSTITUTIONS.filter(
  (inst) => getInstitutionVerificationStatus(inst) === "verified",
).length;

const verifiedRangeInstitutions = VERIFIED_INSTITUTIONS.filter(
  (inst) => getInstitutionVerificationStatus(inst) === "verified_range",
).length;

const verifiedInstitutions = exactVerifiedInstitutions + verifiedRangeInstitutions;
const totalInstitutions = VERIFIED_INSTITUTIONS.length;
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
