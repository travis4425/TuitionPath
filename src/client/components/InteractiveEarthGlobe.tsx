import { useEffect, useMemo, useRef, useState } from "react";
import {
  REGION_LABELS,
  type ContinentCode,
  type DisplayCurrency,
  type InstitutionBenchmark,
  type RegionCode,
} from "../../core/types";
import { formatMoneyCompact } from "../format";
import { useI18nTheme, type TKey } from "../i18n";
import { getLocalizedRegionName } from "../world-languages";

interface GlobeSchoolSpot {
  institutionId: string;
  fallbackName: string;
  region: RegionCode;
  lat: number;
  lon: number;
  accent: string;
  slot: "top" | "mid" | "bot";
}

interface ContinentShowcase {
  continent: ContinentCode;
  centerLon: number;
  tiltLat: number;
  schools: [GlobeSchoolSpot, GlobeSchoolSpot, GlobeSchoolSpot];
}

interface LandPolygon {
  id: string;
  fill: string;
  stroke: string;
  /** [lon, lat] pairs in degrees */
  coords: Array<[number, number]>;
}

/**
 * Simplified, geographically recognizable world landmasses in [lon, lat] degrees
 * rendered in full color on our 3D orthographic rotating Earth.
 */
const WORLD_LANDMASSES: LandPolygon[] = [
  // North America
  {
    id: "na",
    fill: "url(#land-lush)",
    stroke: "#6EE7B7",
    coords: [
      [-166, 65], [-145, 70], [-125, 69], [-96, 68], [-80, 62], [-64, 58],
      [-55, 50], [-66, 44], [-75, 36], [-81, 25], [-85, 29], [-97, 26],
      [-98, 20], [-88, 15], [-82, 9], [-85, 11], [-94, 15], [-105, 20],
      [-113, 30], [-120, 34], [-124, 42], [-125, 49], [-136, 57], [-152, 60],
      [-162, 58],
    ],
  },
  // Greenland
  {
    id: "greenland",
    fill: "url(#land-ice)",
    stroke: "#BAE6FD",
    coords: [
      [-52, 61], [-42, 60], [-22, 70], [-18, 80], [-42, 82], [-58, 76], [-54, 68],
    ],
  },
  // South America
  {
    id: "sa",
    fill: "url(#land-tropical)",
    stroke: "#6EE7B7",
    coords: [
      [-78, 9], [-68, 11], [-52, 5], [-35, -6], [-39, -15], [-42, -23],
      [-53, -34], [-64, -42], [-68, -54], [-74, -48], [-73, -36], [-71, -20],
      [-80, -6], [-80, 2],
    ],
  },
  // Europe
  {
    id: "europe",
    fill: "url(#land-lush)",
    stroke: "#A7F3D0",
    coords: [
      [-9, 37], [-9, 43], [-2, 44], [-5, 48], [2, 51], [8, 54], [10, 58],
      [6, 62], [16, 69], [28, 70], [40, 66], [42, 56], [38, 46], [28, 41],
      [23, 37], [16, 40], [12, 45], [5, 43], [-1, 37],
    ],
  },
  // Great Britain & Ireland
  {
    id: "uk",
    fill: "url(#land-lush)",
    stroke: "#A7F3D0",
    coords: [
      [-6, 50], [1, 51], [1, 54], [-2, 58], [-6, 57], [-7, 52],
    ],
  },
  // Africa
  {
    id: "africa",
    fill: "url(#land-savanna)",
    stroke: "#FDE68A",
    coords: [
      [-17, 15], [-13, 28], [-6, 36], [10, 37], [25, 32], [33, 31],
      [39, 20], [43, 12], [51, 11], [41, -2], [40, -14], [33, -26],
      [20, -35], [15, -26], [12, -12], [9, 3], [-4, 5], [-14, 9],
    ],
  },
  // Madagascar
  {
    id: "madagascar",
    fill: "url(#land-tropical)",
    stroke: "#6EE7B7",
    coords: [
      [44, -25], [47, -25], [50, -14], [48, -13], [44, -20],
    ],
  },
  // Arabian Peninsula & Middle East
  {
    id: "arabia",
    fill: "url(#land-desert)",
    stroke: "#FCD34D",
    coords: [
      [35, 31], [40, 36], [48, 30], [56, 26], [59, 22], [53, 16],
      [44, 13], [39, 21], [35, 28],
    ],
  },
  // Asia Mainland
  {
    id: "asia",
    fill: "url(#land-lush)",
    stroke: "#6EE7B7",
    coords: [
      [40, 38], [42, 56], [44, 67], [70, 72], [104, 74], [140, 72],
      [172, 66], [162, 56], [142, 52], [134, 42], [128, 35], [121, 38],
      [122, 31], [116, 22], [109, 20], [109, 11], [103, 2], [100, 12],
      [96, 16], [89, 22], [80, 10], [76, 8], [72, 20], [67, 25], [56, 27],
      [48, 30],
    ],
  },
  // Japan
  {
    id: "japan",
    fill: "url(#land-tropical)",
    stroke: "#A7F3D0",
    coords: [
      [130, 32], [135, 34], [141, 36], [144, 43], [141, 44], [137, 37], [131, 34],
    ],
  },
  // Maritime Southeast Asia (Borneo / Sumatra / Java simplified)
  {
    id: "se-asia-islands",
    fill: "url(#land-tropical)",
    stroke: "#6EE7B7",
    coords: [
      [109, 1], [115, 6], [118, 1], [114, -3], [109, -2],
    ],
  },
  // Australia
  {
    id: "australia",
    fill: "url(#land-outback)",
    stroke: "#FDBA74",
    coords: [
      [114, -22], [122, -16], [132, -12], [142, -11], [149, -20],
      [153, -28], [150, -37], [141, -38], [131, -32], [121, -34], [114, -32],
    ],
  },
  // New Zealand
  {
    id: "nz",
    fill: "url(#land-tropical)",
    stroke: "#6EE7B7",
    coords: [
      [167, -46], [172, -42], [178, -37], [175, -35], [170, -43],
    ],
  },
];

const CONTINENT_SHOWCASES: ContinentShowcase[] = [
  {
    continent: "ASIA",
    centerLon: 112,
    tiltLat: 20,
    schools: [
      {
        institutionId: "utokyo-japan",
        fallbackName: "Univ. of Tokyo",
        region: "JP",
        lat: 35.7,
        lon: 139.7,
        accent: "#38BDF8",
        slot: "top",
      },
      {
        institutionId: "kaist-korea",
        fallbackName: "KAIST",
        region: "KR",
        lat: 36.4,
        lon: 127.4,
        accent: "#818CF8",
        slot: "mid",
      },
      {
        institutionId: "nus-singapore",
        fallbackName: "NUS Singapore",
        region: "SG",
        lat: 1.3,
        lon: 103.8,
        accent: "#10B981",
        slot: "bot",
      },
    ],
  },
  {
    continent: "OCEANIA",
    centerLon: 152,
    tiltLat: -22,
    schools: [
      {
        institutionId: "usyd-au",
        fallbackName: "Univ. of Sydney",
        region: "AU",
        lat: -33.9,
        lon: 151.2,
        accent: "#38BDF8",
        slot: "top",
      },
      {
        institutionId: "auckland-nz",
        fallbackName: "Univ. of Auckland",
        region: "NZ",
        lat: -36.8,
        lon: 174.8,
        accent: "#10B981",
        slot: "mid",
      },
      {
        institutionId: "unimelb-au",
        fallbackName: "Univ. of Melbourne",
        region: "AU",
        lat: -37.8,
        lon: 145.0,
        accent: "#F97316",
        slot: "bot",
      },
    ],
  },
  {
    continent: "NORTH_AMERICA",
    centerLon: -92,
    tiltLat: 24,
    schools: [
      {
        institutionId: "utoronto-ca",
        fallbackName: "Univ. of Toronto",
        region: "CA",
        lat: 43.7,
        lon: -79.4,
        accent: "#38BDF8",
        slot: "top",
      },
      {
        institutionId: "mit-us",
        fallbackName: "MIT",
        region: "US",
        lat: 42.4,
        lon: -71.1,
        accent: "#818CF8",
        slot: "mid",
      },
      {
        institutionId: "uc-berkeley-oos",
        fallbackName: "UC Berkeley",
        region: "US",
        lat: 37.9,
        lon: -122.3,
        accent: "#F97316",
        slot: "bot",
      },
    ],
  },
  {
    continent: "EUROPE",
    centerLon: 10,
    tiltLat: 28,
    schools: [
      {
        institutionId: "oxford-uk",
        fallbackName: "Univ. of Oxford",
        region: "UK",
        lat: 51.8,
        lon: -1.3,
        accent: "#818CF8",
        slot: "top",
      },
      {
        institutionId: "eth-zurich-ch",
        fallbackName: "ETH Zurich",
        region: "CH",
        lat: 47.4,
        lon: 8.5,
        accent: "#38BDF8",
        slot: "mid",
      },
      {
        institutionId: "lmu-munich-de",
        fallbackName: "LMU Munich",
        region: "DE",
        lat: 48.1,
        lon: 11.6,
        accent: "#10B981",
        slot: "bot",
      },
    ],
  },
  {
    continent: "MIDDLE_EAST_AFRICA",
    centerLon: 44,
    tiltLat: 6,
    schools: [
      {
        institutionId: "nyuad-ae",
        fallbackName: "NYU Abu Dhabi",
        region: "AE",
        lat: 24.5,
        lon: 54.4,
        accent: "#38BDF8",
        slot: "top",
      },
      {
        institutionId: "kfupm-sa",
        fallbackName: "KFUPM",
        region: "SA",
        lat: 26.3,
        lon: 50.1,
        accent: "#F97316",
        slot: "mid",
      },
      {
        institutionId: "uct-za",
        fallbackName: "Univ. of Cape Town",
        region: "ZA",
        lat: -33.9,
        lon: 18.5,
        accent: "#10B981",
        slot: "bot",
      },
    ],
  },
];

const DEG2RAD = Math.PI / 180;
const SVG_W = 460;
const SVG_H = 340;
const GLOBE_CX = 230;
const GLOBE_CY = 166;
const GLOBE_R = 114;

/** Fixed anchor coordinates (in SVG 460×340 viewBox) where each of the 3 floating callout cards attaches its leader line */
const SLOT_ANCHORS: Record<"top" | "mid" | "bot", { x: number; y: number }> = {
  top: { x: 116, y: 42 },
  mid: { x: 344, y: 156 },
  bot: { x: 122, y: 292 },
};

function normalizeAngle(deg: number): number {
  let a = ((deg + 180) % 360 + 360) % 360 - 180;
  if (a === -180) a = 180;
  return a;
}

function angularDistance(a: number, b: number): number {
  return Math.abs(normalizeAngle(a - b));
}

interface ProjectedPoint {
  x: number;
  y: number;
  z: number;
  visible: boolean;
}

function projectOrtho(
  latDeg: number,
  lonDeg: number,
  centerLonDeg: number,
  tiltLatDeg: number,
): ProjectedPoint {
  const lat = latDeg * DEG2RAD;
  const dLon = (lonDeg - centerLonDeg) * DEG2RAD;
  const tilt = tiltLatDeg * DEG2RAD;

  const cosLat = Math.cos(lat);
  const sinLat = Math.sin(lat);
  const sinTilt = Math.sin(tilt);
  const cosTilt = Math.cos(tilt);

  const x3 = cosLat * Math.sin(dLon);
  const y3 = cosTilt * sinLat - sinTilt * cosLat * Math.cos(dLon);
  const z3 = sinTilt * sinLat + cosTilt * cosLat * Math.cos(dLon);

  return {
    x: GLOBE_CX + GLOBE_R * x3,
    y: GLOBE_CY - GLOBE_R * y3,
    z: z3,
    visible: z3 >= -0.04,
  };
}

function projectPolygonPath(
  coords: Array<[number, number]>,
  centerLon: number,
  tiltLat: number,
): string | null {
  // Densify edges slightly so horizon-wrapping silhouettes stay smooth
  const dense: Array<[number, number]> = [];
  for (let i = 0; i < coords.length; i++) {
    const [lon1, lat1] = coords[i];
    const [lon2, lat2] = coords[(i + 1) % coords.length];
    dense.push([lon1, lat1]);
    const steps = 2;
    for (let s = 1; s < steps; s++) {
      const f = s / steps;
      dense.push([lon1 + (lon2 - lon1) * f, lat1 + (lat2 - lat1) * f]);
    }
  }

  let visibleCount = 0;
  const pts = dense.map(([lon, lat]) => {
    const p = projectOrtho(lat, lon, centerLon, tiltLat);
    if (p.z > 0) visibleCount++;
    if (p.z < 0) {
      // Clamp back-hemisphere vertices smoothly onto the spherical limb
      const dx = p.x - GLOBE_CX;
      const dy = p.y - GLOBE_CY;
      const len = Math.hypot(dx, dy) || 1;
      return {
        x: GLOBE_CX + (dx / len) * GLOBE_R,
        y: GLOBE_CY + (dy / len) * GLOBE_R,
      };
    }
    return { x: p.x, y: p.y };
  });

  if (visibleCount === 0) return null;

  return (
    pts
      .map((pt, i) => `${i === 0 ? "M" : "L"}${pt.x.toFixed(1)},${pt.y.toFixed(1)}`)
      .join(" ") + " Z"
  );
}

function buildGraticulePaths(centerLon: number, tiltLat: number): string[] {
  const paths: string[] = [];
  // Parallels (latitude rings)
  for (const lat of [-45, -20, 0, 25, 50]) {
    let seg = "";
    let drawing = false;
    for (let lon = -180; lon <= 180; lon += 10) {
      const p = projectOrtho(lat, lon, centerLon, tiltLat);
      if (p.z > 0) {
        seg += `${drawing ? "L" : "M"}${p.x.toFixed(1)},${p.y.toFixed(1)} `;
        drawing = true;
      } else {
        drawing = false;
      }
    }
    if (seg) paths.push(seg.trim());
  }
  // Meridians (longitude arcs)
  for (let lon = -150; lon <= 180; lon += 30) {
    let seg = "";
    let drawing = false;
    for (let lat = -80; lat <= 80; lat += 10) {
      const p = projectOrtho(lat, lon, centerLon, tiltLat);
      if (p.z > 0) {
        seg += `${drawing ? "L" : "M"}${p.x.toFixed(1)},${p.y.toFixed(1)} `;
        drawing = true;
      } else {
        drawing = false;
      }
    }
    if (seg) paths.push(seg.trim());
  }
  return paths;
}

interface InteractiveEarthGlobeProps {
  institutions: InstitutionBenchmark[];
  currency: DisplayCurrency;
  onSelectInstitution: (institutionId: string, continent: ContinentCode, region: RegionCode) => void;
}

export function InteractiveEarthGlobe({
  institutions,
  currency,
  onSelectInstitution,
}: InteractiveEarthGlobeProps) {
  const { language, t } = useI18nTheme();
  const [rotLon, setRotLon] = useState<number>(112); // Start facing Asia
  const [tiltLat, setTiltLat] = useState<number>(20);
  const [paused, setPaused] = useState<boolean>(false);

  const rotRef = useRef<number>(112);
  const tiltRef = useRef<number>(20);
  const targetLonRef = useRef<number | null>(null);
  const pausedRef = useRef<boolean>(false);

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  const instMap = useMemo(() => {
    const map = new Map<string, InstitutionBenchmark>();
    for (const inst of institutions) {
      map.set(inst.id, inst);
    }
    return map;
  }, [institutions]);

  // Identify whichever continent is currently facing the user
  const activeShowcase = useMemo(() => {
    let best = CONTINENT_SHOWCASES[0];
    let bestDist = Infinity;
    for (const item of CONTINENT_SHOWCASES) {
      const d = angularDistance(rotLon, item.centerLon);
      if (d < bestDist) {
        bestDist = d;
        best = item;
      }
    }
    return best;
  }, [rotLon]);

  // Continuous 60fps Earth rotation (respects prefers-reduced-motion & pauses cleanly on hover)
  useEffect(() => {
    if (
      typeof window === "undefined" ||
      (typeof window.matchMedia === "function" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches)
    ) {
      return;
    }

    let rafId = 0;
    let lastTs = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;

      if (targetLonRef.current !== null) {
        const diff = normalizeAngle(targetLonRef.current - rotRef.current);
        if (Math.abs(diff) < 0.4) {
          rotRef.current = targetLonRef.current;
          targetLonRef.current = null;
        } else {
          rotRef.current = normalizeAngle(rotRef.current + diff * Math.min(1, dt * 6));
        }
      } else if (!pausedRef.current) {
        // Spin eastward smoothly (~14 deg/sec -> ~25s per full revolution)
        rotRef.current = normalizeAngle(rotRef.current + dt * 14);
      }

      // Smoothly ease latitude tilt toward the facing continent
      let desiredTilt = 16;
      let minD = Infinity;
      for (const sc of CONTINENT_SHOWCASES) {
        const d = angularDistance(rotRef.current, sc.centerLon);
        if (d < minD) {
          minD = d;
          desiredTilt = sc.tiltLat;
        }
      }
      tiltRef.current += (desiredTilt - tiltRef.current) * Math.min(1, dt * 2.5);

      setRotLon(rotRef.current);
      setTiltLat(tiltRef.current);
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  const graticules = useMemo(() => buildGraticulePaths(rotLon, tiltLat), [rotLon, tiltLat]);

  const landPaths = useMemo(
    () =>
      WORLD_LANDMASSES.map((poly) => ({
        id: poly.id,
        fill: poly.fill,
        stroke: poly.stroke,
        d: projectPolygonPath(poly.coords, rotLon, tiltLat),
      })).filter((p): p is { id: string; fill: string; stroke: string; d: string } => Boolean(p.d)),
    [rotLon, tiltLat],
  );

  // Compute live projected (x, y) country pins & curved connector paths for the active continent's 3 top schools
  const activePins = useMemo(() => {
    return activeShowcase.schools.map((spot) => {
      const proj = projectOrtho(spot.lat, spot.lon, rotLon, tiltLat);
      // If a pin briefly sits slightly near the limb during sector transition, clamp onto the rim cleanly
      let pinX = proj.x;
      let pinY = proj.y;
      if (proj.z < 0.05) {
        const dx = proj.x - GLOBE_CX;
        const dy = proj.y - GLOBE_CY;
        const len = Math.hypot(dx, dy) || 1;
        pinX = GLOBE_CX + (dx / len) * (GLOBE_R - 4);
        pinY = GLOBE_CY + (dy / len) * (GLOBE_R - 4);
      }
      const anchor = SLOT_ANCHORS[spot.slot];
      const ctrlX = (anchor.x + pinX) / 2;
      const ctrlY = Math.min(anchor.y, pinY) - 18;
      const linePath = `M ${anchor.x.toFixed(1)} ${anchor.y.toFixed(1)} Q ${ctrlX.toFixed(1)} ${ctrlY.toFixed(1)} ${pinX.toFixed(1)} ${pinY.toFixed(1)}`;
      const inst = instMap.get(spot.institutionId);
      const tuitionUsd = inst?.annualTuitionYears1To2 ?? 0;
      return {
        spot,
        inst,
        name: inst?.shortName ?? inst?.name ?? spot.fallbackName,
        countryLabel: getLocalizedRegionName(language, spot.region, REGION_LABELS[spot.region]),
        tuitionLabel:
          tuitionUsd <= 500
            ? formatMoneyCompact(tuitionUsd, currency, language)
            : t("unit.perYear", { v: formatMoneyCompact(tuitionUsd, currency, language) }),
        pinX,
        pinY,
        linePath,
      };
    });
  }, [activeShowcase, rotLon, tiltLat, instMap, currency, language]);

  const jumpToContinent = (showcase: ContinentShowcase) => {
    targetLonRef.current = showcase.centerLon;
    rotRef.current = showcase.centerLon;
    tiltRef.current = showcase.tiltLat;
    setRotLon(showcase.centerLon);
    setTiltLat(showcase.tiltLat);
  };

  return (
    <div
      className="earth-stage"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      {/* Active Facing Continent Pill */}
      <div className="earth-continent-badge" aria-live="polite">
        <span className="earth-continent-dot" aria-hidden="true" />
        <span>{t(`continent.${activeShowcase.continent}` as TKey)}</span>
      </div>

      {/* Full-Color 3D Rotating Earth + Live Country Connector SVG */}
      <svg
        className="earth-globe-svg"
        viewBox={`0 0 ${SVG_W} ${SVG_H}`}
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        role="img"
        aria-label={t(`continent.${activeShowcase.continent}` as TKey)}
      >
        <defs>
          {/* 3D Sunlit Ocean Sphere */}
          <radialGradient id="earth-ocean-3d" cx="35%" cy="30%" r="68%">
            <stop offset="0%" stopColor="#38BDF8" />
            <stop offset="32%" stopColor="#0EA5E9" />
            <stop offset="68%" stopColor="#1D4ED8" />
            <stop offset="92%" stopColor="#1E3A8A" />
            <stop offset="100%" stopColor="#0F172A" />
          </radialGradient>

          {/* Atmospheric outer glow */}
          <radialGradient id="earth-atmo-halo" cx="50%" cy="50%" r="50%">
            <stop offset="68%" stopColor="#38BDF8" stopOpacity="0.28" />
            <stop offset="86%" stopColor="#6366F1" stopOpacity="0.14" />
            <stop offset="100%" stopColor="#0EA5E9" stopOpacity="0" />
          </radialGradient>

          {/* Realistic 3D sphere shading overlay (terminator & top-left specular gloss) */}
          <radialGradient id="earth-specular" cx="32%" cy="26%" r="55%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.34" />
            <stop offset="40%" stopColor="#E0F2FE" stopOpacity="0.06" />
            <stop offset="100%" stopColor="#020617" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="earth-limb-shadow" cx="38%" cy="34%" r="66%">
            <stop offset="62%" stopColor="#020617" stopOpacity="0" />
            <stop offset="88%" stopColor="#020617" stopOpacity="0.26" />
            <stop offset="100%" stopColor="#020617" stopOpacity="0.52" />
          </radialGradient>

          {/* Geographic biome fills */}
          <linearGradient id="land-lush" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#34D399" />
            <stop offset="55%" stopColor="#10B981" />
            <stop offset="100%" stopColor="#059669" />
          </linearGradient>
          <linearGradient id="land-tropical" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#4ADE80" />
            <stop offset="100%" stopColor="#0D9488" />
          </linearGradient>
          <linearGradient id="land-savanna" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FBBF24" />
            <stop offset="48%" stopColor="#34D399" />
            <stop offset="100%" stopColor="#10B981" />
          </linearGradient>
          <linearGradient id="land-desert" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FDE68A" />
            <stop offset="100%" stopColor="#F59E0B" />
          </linearGradient>
          <linearGradient id="land-outback" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FB923C" />
            <stop offset="55%" stopColor="#F59E0B" />
            <stop offset="100%" stopColor="#22C55E" />
          </linearGradient>
          <linearGradient id="land-ice" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#F8FAFC" />
            <stop offset="100%" stopColor="#BAE6FD" />
          </linearGradient>

          <clipPath id="earth-sphere-clip">
            <circle cx={GLOBE_CX} cy={GLOBE_CY} r={GLOBE_R} />
          </clipPath>
        </defs>

        {/* Atmospheric halo behind the Earth */}
        <circle cx={GLOBE_CX} cy={GLOBE_CY} r={GLOBE_R + 28} fill="url(#earth-atmo-halo)" />

        {/* Subtle outer orbital compass ring */}
        <circle
          cx={GLOBE_CX}
          cy={GLOBE_CY}
          r={GLOBE_R + 12}
          stroke="#6366F1"
          strokeOpacity="0.26"
          strokeWidth="1.2"
          strokeDasharray="4 7"
        />

        {/* 3D Ocean base */}
        <circle cx={GLOBE_CX} cy={GLOBE_CY} r={GLOBE_R} fill="url(#earth-ocean-3d)" />

        {/* Clipped Earth surface: 3D graticule + full-color continents + lighting */}
        <g clipPath="url(#earth-sphere-clip)">
          {graticules.map((d, i) => (
            <path
              key={`grat-${i}`}
              d={d}
              stroke="#E0F2FE"
              strokeOpacity="0.18"
              strokeWidth="0.85"
              fill="none"
            />
          ))}

          {landPaths.map((poly) => (
            <path
              key={poly.id}
              d={poly.d}
              fill={poly.fill}
              stroke={poly.stroke}
              strokeWidth="0.9"
              strokeLinejoin="round"
            />
          ))}

          {/* 3D Specular shine & spherical limb shading */}
          <circle cx={GLOBE_CX} cy={GLOBE_CY} r={GLOBE_R} fill="url(#earth-specular)" />
          <circle cx={GLOBE_CX} cy={GLOBE_CY} r={GLOBE_R} fill="url(#earth-limb-shadow)" />
        </g>

        {/* Crisp atmospheric rim ring */}
        <circle
          cx={GLOBE_CX}
          cy={GLOBE_CY}
          r={GLOBE_R}
          stroke="#7DD3FC"
          strokeOpacity="0.58"
          strokeWidth="1.4"
          fill="none"
        />

        {/* Dynamic Leader Lines & Glowing Country Pins for Active Continent's Top 3 Schools */}
        {activePins.map(({ spot, pinX, pinY, linePath }) => (
          <g key={`${activeShowcase.continent}-${spot.institutionId}`}>
            <path
              d={linePath}
              stroke={spot.accent}
              strokeWidth="2.1"
              strokeLinecap="round"
              strokeDasharray="5 4"
              className="earth-connector-line"
            />
            <circle
              cx={pinX}
              cy={pinY}
              r="9.5"
              fill={spot.accent}
              fillOpacity="0.28"
              className="hub-pulse"
            />
            <circle
              cx={pinX}
              cy={pinY}
              r="4.6"
              fill={spot.accent}
              stroke="#FFFFFF"
              strokeWidth="1.6"
            />
          </g>
        ))}
      </svg>

      {/* 3 Floating Interactive Top-School Cards Connected Live to Their Countries */}
      <div
        key={activeShowcase.continent}
        className="earth-cards-layer"
      >
        {activePins.map(({ spot, name, countryLabel, tuitionLabel }) => (
          <button
            key={spot.institutionId}
            type="button"
            className={`earth-school-card slot-${spot.slot}`}
            onClick={() =>
              onSelectInstitution(spot.institutionId, activeShowcase.continent, spot.region)
            }
          >
            <span
              className="earth-school-dot"
              style={{
                backgroundColor: spot.accent,
                boxShadow: `0 0 0 4px ${spot.accent}33`,
              }}
              aria-hidden="true"
            />
            <span className="earth-school-body">
              <span className="earth-school-country">
                {countryLabel} · <strong className="mono">{spot.region}</strong>
              </span>
              <span className="earth-school-name">{name}</span>
              <span className="earth-school-tuition mono">{tuitionLabel}</span>
            </span>
          </button>
        ))}
      </div>

      {/* Interactive Continent Selector Dots (click any continent to spin the Earth straight there) */}
      <div className="earth-continent-dots" role="tablist" aria-label={t("hub.continentAria")}>
        {CONTINENT_SHOWCASES.map((sc) => {
          const isActive = sc.continent === activeShowcase.continent;
          return (
            <button
              key={sc.continent}
              type="button"
              role="tab"
              aria-selected={isActive}
              className={`earth-dot-btn ${isActive ? "is-active" : ""}`}
              onClick={() => jumpToContinent(sc)}
            >
              {t(`continent.${sc.continent}` as TKey)}
            </button>
          );
        })}
      </div>
    </div>
  );
}
