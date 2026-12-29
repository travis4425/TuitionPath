import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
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

const CONTINENT_SHOWCASES: ContinentShowcase[] = [
  {
    continent: "ASIA",
    centerLon: 112,
    tiltLat: 22,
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
        accent: "#A855F7",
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
    centerLon: 148,
    tiltLat: -24,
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
    centerLon: -95,
    tiltLat: 26,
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
        accent: "#A855F7",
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
    tiltLat: 30,
    schools: [
      {
        institutionId: "oxford-uk",
        fallbackName: "Univ. of Oxford",
        region: "UK",
        lat: 51.8,
        lon: -1.3,
        accent: "#A855F7",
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
    centerLon: 40,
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
const SVG_H = 350;
const GLOBE_CX = 230;
const GLOBE_CY = 174;
const GLOBE_R = 124;
/** Canvas square size in viewBox units (sphere diameter = 248, plus atmospheric halo padding = 310) */
const CANVAS_BOX = 310;
const SPHERE_NORM_R = GLOBE_R / (CANVAS_BOX / 2); // 124 / 155 = 0.8000 exact

const SLOT_ANCHORS: Record<"top" | "mid" | "bot", { x: number; y: number }> = {
  top: { x: 114, y: 40 },
  mid: { x: 348, y: 162 },
  bot: { x: 118, y: 304 },
};

const VERTEX_SHADER_SRC = `
attribute vec2 aPos;
varying vec2 vUv;
void main() {
  vUv = aPos;
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

/**
 * Analytical Ray-Traced 3D Blue Marble Earth Shader:
 * - Infinite-resolution sphere normal (zero polygon faceting)
 * - Exact inverse orthographic projection matching SVG country pin coordinates
 * - Photorealistic NASA Blue Marble satellite surface with lifted cerulean oceans,
 *   ocean-only sun-glint specular reflection, dramatic terminator shading, and
 *   soft Fresnel atmospheric indigo/cyan rim glow (expanding when spinning/dragging).
 */
const FRAGMENT_SHADER_SRC = `
precision highp float;
varying vec2 vUv;
uniform sampler2D uEarthTex;
uniform float uCenterLon;
uniform float uTiltLat;
uniform float uSphereR;
uniform float uSpinEnergy;
uniform float uHasTex;

const float PI = 3.141592653589793;

void main() {
  vec2 p = vUv / uSphereR;
  float r2 = dot(p, p);
  float r = sqrt(r2);

  // Outer atmospheric glow halo around the planet limb
  if (r > 1.0) {
    float haloDist = (r - 1.0) / 0.25;
    if (haloDist >= 1.0) discard;
    float halo = pow(1.0 - haloDist, 2.6);
    vec3 baseHalo = mix(vec3(0.22, 0.52, 0.96), vec3(0.56, 0.36, 0.98), uSpinEnergy);
    float alpha = halo * (0.38 + uSpinEnergy * 0.22);
    gl_FragColor = vec4(baseHalo * alpha, alpha);
    return;
  }

  float nz = sqrt(max(0.0, 1.0 - r2));
  vec3 N = vec3(p.x, p.y, nz);

  // Exact inverse of projectOrtho(lat, lon, centerLon, tiltLat)
  float cosT = cos(uTiltLat);
  float sinT = sin(uTiltLat);
  float sx = N.x;
  float sy = cosT * N.y + sinT * N.z;
  float sz = -sinT * N.y + cosT * N.z;

  float lat = asin(clamp(sy, -1.0, 1.0));
  float dLon = atan(sx, sz);
  float lon = uCenterLon + dLon;

  float u = fract((lon / (2.0 * PI)) + 0.5);
  float v = clamp(0.5 - (lat / PI), 0.001, 0.999);

  vec3 texColor = vec3(0.05, 0.30, 0.58);
  if (uHasTex > 0.5) {
    texColor = texture2D(uEarthTex, vec2(u, v)).rgb;
  }

  // Classify ocean vs landmass from NASA Blue Marble color signature
  float oceanMask = smoothstep(0.015, 0.11, texColor.b - max(texColor.r, texColor.g) * 0.94);

  // Lift deep raw Blue Marble ocean into TripMemo-style vibrant cerulean/cobalt
  vec3 liftedOcean = mix(
    vec3(0.035, 0.24, 0.48),
    vec3(0.06, 0.42, 0.72),
    clamp(texColor.b * 2.4, 0.0, 1.0)
  );
  // Crisp natural terrain contrast (greens, deserts, alpine snow)
  vec3 enhancedLand = pow(max(texColor, vec3(0.001)), vec3(0.86)) * 1.18;
  vec3 albedo = mix(enhancedLand, liftedOcean, oceanMask);

  // Directional sunlight (upper-right front) -> bright sunlit face + dramatic lower-left terminator
  vec3 L = normalize(vec3(0.48, 0.44, 0.76));
  vec3 V = vec3(0.0, 0.0, 1.0);
  vec3 H = normalize(L + V);

  float ndotl = dot(N, L);
  float diffuse = smoothstep(-0.24, 0.90, ndotl);
  float ambient = 0.28;

  // Large soft specular sun-glint highlight primarily across oceans
  float specBroad = pow(max(dot(N, H), 0.0), 18.0) * (0.28 * oceanMask + 0.04);
  float specTight = pow(max(dot(N, H), 0.0), 64.0) * (0.34 * oceanMask);
  vec3 specColor = vec3(0.86, 0.93, 1.0) * (specBroad + specTight) * smoothstep(-0.05, 0.35, ndotl);

  // Fresnel atmospheric rim light hugging the limb
  float fresnel = pow(1.0 - clamp(N.z, 0.0, 1.0), 3.1);
  vec3 rimColor = mix(vec3(0.28, 0.68, 1.0), vec3(0.66, 0.48, 1.0), uSpinEnergy * 0.85);
  vec3 rimLight = rimColor * fresnel * (0.48 + 0.45 * max(ndotl + 0.25, 0.0));

  vec3 lit = albedo * (ambient + 0.86 * diffuse) + specColor + rimLight;

  // Smooth anti-aliased sphere limb edge
  float edgeAlpha = 1.0 - smoothstep(0.986, 1.0, r);
  gl_FragColor = vec4(lit * edgeAlpha, edgeAlpha);
}
`;

function normalizeAngle(deg: number): number {
  let a = (((deg + 180) % 360) + 360) % 360 - 180;
  if (a === -180) a = 180;
  return a;
}

function angularDistance(a: number, b: number): number {
  return Math.abs(normalizeAngle(a - b));
}

function projectOrtho(
  latDeg: number,
  lonDeg: number,
  centerLonDeg: number,
  tiltLatDeg: number,
): { x: number; y: number; z: number } {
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
  };
}

interface WebGlGlobeHandle {
  render: (centerLonDeg: number, tiltLatDeg: number, spinEnergy: number) => void;
  setTextureImage: (img: HTMLImageElement) => void;
  dispose: () => void;
}

function initWebGlGlobe(canvas: HTMLCanvasElement): WebGlGlobeHandle | null {
  const gl =
    canvas.getContext("webgl", { alpha: true, antialias: true, premultipliedAlpha: true }) ||
    (canvas.getContext("experimental-webgl", {
      alpha: true,
      antialias: true,
      premultipliedAlpha: true,
    }) as WebGLRenderingContext | null);
  if (!gl) return null;

  const compile = (type: number, src: string) => {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, src);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      gl.deleteShader(shader);
      return null;
    }
    return shader;
  };

  const vs = compile(gl.VERTEX_SHADER, VERTEX_SHADER_SRC);
  const fs = compile(gl.FRAGMENT_SHADER, FRAGMENT_SHADER_SRC);
  if (!vs || !fs) return null;

  const program = gl.createProgram();
  if (!program) return null;
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }

  gl.useProgram(program);

  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
    gl.STATIC_DRAW,
  );
  const aPos = gl.getAttribLocation(program, "aPos");
  gl.enableVertexAttribArray(aPos);
  gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

  const texture = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  // 1x1 fallback ocean pixel until earth-day.jpg loads
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    gl.RGBA,
    1,
    1,
    0,
    gl.RGBA,
    gl.UNSIGNED_BYTE,
    new Uint8Array([12, 84, 152, 255]),
  );

  const uEarthTex = gl.getUniformLocation(program, "uEarthTex");
  const uCenterLon = gl.getUniformLocation(program, "uCenterLon");
  const uTiltLat = gl.getUniformLocation(program, "uTiltLat");
  const uSphereR = gl.getUniformLocation(program, "uSphereR");
  const uSpinEnergy = gl.getUniformLocation(program, "uSpinEnergy");
  const uHasTex = gl.getUniformLocation(program, "uHasTex");

  gl.uniform1i(uEarthTex, 0);
  gl.uniform1f(uSphereR, SPHERE_NORM_R);
  gl.uniform1f(uHasTex, 0.0);

  let hasTexture = false;

  return {
    setTextureImage(img: HTMLImageElement) {
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 0);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      // Generate mipmaps for crisp downsampling if power-of-two (2048x1024 is POT!)
      if ((img.width & (img.width - 1)) === 0 && (img.height & (img.height - 1)) === 0) {
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      }
      hasTexture = true;
      gl.uniform1f(uHasTex, 1.0);
    },
    render(centerLonDeg: number, tiltLatDeg: number, spinEnergy: number) {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform1f(uCenterLon, centerLonDeg * DEG2RAD);
      gl.uniform1f(uTiltLat, tiltLatDeg * DEG2RAD);
      gl.uniform1f(uSpinEnergy, spinEnergy);
      gl.uniform1f(uHasTex, hasTexture ? 1.0 : 0.0);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    },
    dispose() {
      gl.deleteTexture(texture);
      gl.deleteBuffer(buf);
      gl.deleteProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
    },
  };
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
  const [tiltLat, setTiltLat] = useState<number>(22);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [webglReady, setWebglReady] = useState<boolean>(true);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const glHandleRef = useRef<WebGlGlobeHandle | null>(null);

  const rotRef = useRef<number>(112);
  const tiltRef = useRef<number>(22);
  const velLonRef = useRef<number>(0);
  const velLatRef = useRef<number>(0);
  const targetLonRef = useRef<number | null>(null);
  const targetTiltRef = useRef<number | null>(null);
  const holdUntilRef = useRef<number>(0);
  const pausedRef = useRef<boolean>(false);
  const dragRef = useRef<{ active: boolean; lastX: number; lastY: number }>({
    active: false,
    lastX: 0,
    lastY: 0,
  });
  const spinEnergyRef = useRef<number>(0);

  const instMap = useMemo(() => {
    const map = new Map<string, InstitutionBenchmark>();
    for (const inst of institutions) {
      map.set(inst.id, inst);
    }
    return map;
  }, [institutions]);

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

  // Initialize WebGL Blue Marble sphere + load local 2K NASA satellite texture
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(CANVAS_BOX * dpr);
    canvas.height = Math.round(CANVAS_BOX * dpr);

    const handle = initWebGlGlobe(canvas);
    if (!handle) {
      setWebglReady(false);
      return;
    }
    glHandleRef.current = handle;
    handle.render(rotRef.current, tiltRef.current, 0);

    const img = new Image();
    img.crossOrigin = "anonymous";
    img.decoding = "async";
    img.onload = () => {
      handle.setTextureImage(img);
      handle.render(rotRef.current, tiltRef.current, spinEnergyRef.current);
    };
    img.src = "/earth-day.jpg";

    return () => {
      glHandleRef.current = null;
      handle.dispose();
    };
  }, []);

  // Continuous 60fps rotation + drag momentum + smooth continent targeting
  useEffect(() => {
    const reduced =
      typeof window === "undefined" ||
      (typeof window.matchMedia === "function" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    if (reduced) return;

    let rafId = 0;
    let lastTs = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;

      let speedBoost = 0;

      if (dragRef.current.active) {
        speedBoost = 1;
      } else if (targetLonRef.current !== null) {
        const diff = normalizeAngle(targetLonRef.current - rotRef.current);
        if (Math.abs(diff) < 0.35) {
          rotRef.current = targetLonRef.current;
          targetLonRef.current = null;
          targetTiltRef.current = null;
          holdUntilRef.current = now + 3200;
        } else {
          rotRef.current = normalizeAngle(rotRef.current + diff * Math.min(1, dt * 6.5));
          speedBoost = Math.min(1, Math.abs(diff) / 45);
        }
        if (targetTiltRef.current !== null) {
          tiltRef.current += (targetTiltRef.current - tiltRef.current) * Math.min(1, dt * 6.5);
        }
      } else if (Math.abs(velLonRef.current) > 0.35 || Math.abs(velLatRef.current) > 0.25) {
        // TripMemo-style smooth inertia damping after user releases drag
        rotRef.current = normalizeAngle(rotRef.current + velLonRef.current * dt);
        tiltRef.current = Math.max(-50, Math.min(55, tiltRef.current + velLatRef.current * dt));
        const damp = Math.exp(-3.4 * dt);
        velLonRef.current *= damp;
        velLatRef.current *= damp;
        speedBoost = Math.min(1, Math.abs(velLonRef.current) / 90);
      } else if (!pausedRef.current && now >= holdUntilRef.current) {
        // Continuous smooth eastward rotation (~10.5 deg/sec)
        rotRef.current = normalizeAngle(rotRef.current + dt * 10.5);
        // Gently ease tilt toward the currently facing continent
        let desiredTilt = 16;
        let minD = Infinity;
        for (const sc of CONTINENT_SHOWCASES) {
          const d = angularDistance(rotRef.current, sc.centerLon);
          if (d < minD) {
            minD = d;
            desiredTilt = sc.tiltLat;
          }
        }
        tiltRef.current += (desiredTilt - tiltRef.current) * Math.min(1, dt * 2.2);
      }

      spinEnergyRef.current += (speedBoost - spinEnergyRef.current) * Math.min(1, dt * 6);

      glHandleRef.current?.render(rotRef.current, tiltRef.current, spinEnergyRef.current);
      setRotLon(rotRef.current);
      setTiltLat(tiltRef.current);
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  // Click-and-drag globe spin handlers
  const handlePointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    targetLonRef.current = null;
    targetTiltRef.current = null;
    velLonRef.current = 0;
    velLatRef.current = 0;
    dragRef.current = { active: true, lastX: e.clientX, lastY: e.clientY };
    setIsDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.lastX;
    const dy = e.clientY - dragRef.current.lastY;
    dragRef.current.lastX = e.clientX;
    dragRef.current.lastY = e.clientY;

    const dLon = -dx * 0.48;
    const dLat = dy * 0.36;
    rotRef.current = normalizeAngle(rotRef.current + dLon);
    tiltRef.current = Math.max(-52, Math.min(55, tiltRef.current + dLat));
    velLonRef.current = dLon * 24;
    velLatRef.current = dLat * 18;
    glHandleRef.current?.render(rotRef.current, tiltRef.current, 1);
    setRotLon(rotRef.current);
    setTiltLat(tiltRef.current);
  };

  const handlePointerUp = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!dragRef.current.active) return;
    dragRef.current.active = false;
    setIsDragging(false);
    holdUntilRef.current = performance.now() + 2600;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const activePins = useMemo(() => {
    return activeShowcase.schools.map((spot) => {
      const proj = projectOrtho(spot.lat, spot.lon, rotLon, tiltLat);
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
  }, [activeShowcase, rotLon, tiltLat, instMap, currency, language, t]);

  const jumpToContinent = (showcase: ContinentShowcase) => {
    velLonRef.current = 0;
    velLatRef.current = 0;
    targetLonRef.current = showcase.centerLon;
    targetTiltRef.current = showcase.tiltLat;
    // Immediately update if reduced motion is active
    if (
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      rotRef.current = showcase.centerLon;
      tiltRef.current = showcase.tiltLat;
      glHandleRef.current?.render(showcase.centerLon, showcase.tiltLat, 0);
      setRotLon(showcase.centerLon);
      setTiltLat(showcase.tiltLat);
    }
  };

  // Position WebGL canvas centered cleanly inside the 460×350 stage aspect box
  const canvasLeftPct = ((GLOBE_CX - CANVAS_BOX / 2) / SVG_W) * 100;
  const canvasTopPct = ((GLOBE_CY - CANVAS_BOX / 2) / SVG_H) * 100;
  const canvasWidthPct = (CANVAS_BOX / SVG_W) * 100;
  const canvasHeightPct = (CANVAS_BOX / SVG_H) * 100;

  return (
    <div className="earth-stage">
      {/* Facing Continent Live Pill */}
      <div className="earth-continent-badge" aria-live="polite">
        <span className="earth-continent-dot" aria-hidden="true" />
        <span>{t(`continent.${activeShowcase.continent}` as TKey)}</span>
      </div>

      {/* Unified Aspect-Locked 460×350 Globe + Live Connector Stage */}
      <div className="earth-viewport">
        {/* WebGL Photorealistic NASA Blue Marble Sphere */}
        {webglReady ? (
          <canvas
            ref={canvasRef}
            className={`earth-webgl-canvas ${isDragging ? "is-dragging" : ""}`}
            style={{
              left: `${canvasLeftPct}%`,
              top: `${canvasTopPct}%`,
              width: `${canvasWidthPct}%`,
              height: `${canvasHeightPct}%`,
            }}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            aria-label={t(`continent.${activeShowcase.continent}` as TKey)}
          />
        ) : (
          <div
            className="earth-fallback-sphere"
            style={{
              left: `${((GLOBE_CX - GLOBE_R) / SVG_W) * 100}%`,
              top: `${((GLOBE_CY - GLOBE_R) / SVG_H) * 100}%`,
              width: `${((GLOBE_R * 2) / SVG_W) * 100}%`,
              height: `${((GLOBE_R * 2) / SVG_H) * 100}%`,
            }}
          />
        )}

        {/* Pixel-Exact SVG Overlay for Dynamic Country Pins, Ripples & Curved Leader Lines */}
        <svg
          className="earth-overlay-svg"
          viewBox={`0 0 ${SVG_W} ${SVG_H}`}
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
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
              {/* Concentric expanding ripple rings (TripMemo-inspired) */}
              <circle
                cx={pinX}
                cy={pinY}
                r="13"
                stroke={spot.accent}
                strokeWidth="1.3"
                strokeOpacity="0.65"
                fill="none"
                className="pin-ripple-outer"
              />
              <circle
                cx={pinX}
                cy={pinY}
                r="8.5"
                fill={spot.accent}
                fillOpacity="0.3"
                className="hub-pulse"
              />
              <circle
                cx={pinX}
                cy={pinY}
                r="4.5"
                fill={spot.accent}
                stroke="#FFFFFF"
                strokeWidth="1.7"
              />
            </g>
          ))}
        </svg>

        {/* 3 Floating Top-University Callout Cards Connected Live to Their Countries */}
        <div
          key={activeShowcase.continent}
          className="earth-cards-layer"
          onMouseEnter={() => {
            pausedRef.current = true;
          }}
          onMouseLeave={() => {
            pausedRef.current = false;
          }}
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
      </div>

      {/* Interactive Continent Selector Pills (click any continent to spin the 3D Earth straight there) */}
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
