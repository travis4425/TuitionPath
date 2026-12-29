import { useMemo } from "react";
import { buildMatrixAnalytics } from "../../core/comparison-matrix";
import type {
  CollegeOption,
  DisplayCurrency,
  InstitutionBenchmark,
  InstitutionScholarship,
  SimulationResult,
  StudentHunterProfile,
} from "../../core/types";
import { formatMoney, formatMoneyCompact } from "../format";
import { useI18nTheme } from "../i18n";

interface TuitionVisualDiffChartProps {
  options: CollegeOption[];
  results: SimulationResult[];
  institutions: InstitutionBenchmark[];
  scholarships: InstitutionScholarship[];
  hunter: StudentHunterProfile;
  currency: DisplayCurrency;
  colorByOptionId: Record<string, string>;
}

const FALLBACK_COLORS = ["#059669", "#1d4ed8", "#d97706", "#7c3aed", "#0f766e", "#be123c"];

function computeNiceScale(maxValue: number): { max: number; ticks: number[] } {
  if (!Number.isFinite(maxValue) || maxValue <= 0) {
    return { max: 10_000, ticks: [0, 2_500, 5_000, 7_500, 10_000] };
  }
  const rawStep = maxValue / 4;
  const magnitude = Math.pow(10, Math.floor(Math.log10(rawStep)));
  const normalized = rawStep / magnitude;
  const niceNorm =
    normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 2.5 ? 2.5 : normalized <= 5 ? 5 : 10;
  const step = niceNorm * magnitude;
  const max = Math.ceil(maxValue / step) * step;
  const ticks: number[] = [];
  for (let v = 0; v <= max + step * 0.001; v += step) {
    ticks.push(Math.round(v));
  }
  return { max, ticks };
}

export function TuitionVisualDiffChart({
  options,
  results,
  institutions,
  scholarships,
  hunter,
  currency,
  colorByOptionId,
}: TuitionVisualDiffChartProps) {
  const { language, t } = useI18nTheme();

  const analytics = useMemo(
    () => buildMatrixAnalytics(options, results, institutions, scholarships, hunter),
    [options, results, institutions, scholarships, hunter],
  );

  if (analytics.columns.length === 0) return null;

  const { columns } = analytics;
  const money = (v: number) => formatMoney(v, currency, language);
  const compact = (v: number) => formatMoneyCompact(v, currency, language);

  const yearNumbers = Array.from(
    new Set(columns.flatMap((c) => c.result.years.map((y) => y.year))),
  ).sort((a, b) => a - b);
  const years = yearNumbers.length > 0 ? yearNumbers : [1, 2, 3, 4];
  const maxYear = years[years.length - 1];

  // Chart 1: Published vs Potential Net Tuition
  const maxTotal = Math.max(
    0,
    ...columns.map((c) => Math.max(c.totalPublishedTuitionUsd, c.potentialNetTuitionUsd)),
  );
  const { max: totalYMax, ticks: totalTicks } = computeNiceScale(maxTotal);

  // Chart 2: Year 1 -> Year N Annual Tuition Trajectory
  const maxAnnual = Math.max(
    0,
    ...columns.flatMap((c) => c.result.years.map((y) => y.tuition)),
  );
  const { max: annualYMax, ticks: annualTicks } = computeNiceScale(maxAnnual);

  // Chart 1: Horizontal Grouped Bar Chart — Base Tuition vs Potential Net Tuition (BUG-029: zero X-axis label overlap even with 5 schools)
  const hSvgW = 540;
  const hMargin = { top: 14, right: 62, bottom: 28, left: 132 };
  const hRowH = 44;
  const hSvgH = Math.max(210, hMargin.top + hMargin.bottom + columns.length * hRowH);
  const hPlotW = hSvgW - hMargin.left - hMargin.right;
  const hPlotH = hSvgH - hMargin.top - hMargin.bottom;
  const hBarH = 12;

  // Chart 2: Year 1 -> Year N Annual Tuition Trajectory
  const svgW = 540;
  const svgH = 240;
  const margin = { top: 28, right: 34, bottom: 44, left: 64 };
  const plotW = svgW - margin.left - margin.right;
  const plotH = svgH - margin.top - margin.bottom;

  const yearStepX = years.length > 1 ? plotW / (years.length - 1) : 0;

  return (
    <section className="panel vdiff-panel" aria-labelledby="vdiff-heading">
      <div className="panel-head-row">
        <div>
          <h2 id="vdiff-heading" className="panel-title">
            {t("vdiff.title")}
          </h2>
          <p className="panel-subtitle">{t("vdiff.subtitle", { n: maxYear })}</p>
        </div>
        <ul className="chart-legend" aria-label={t("chart.legendAria")}>
          {columns.map((c, idx) => (
            <li key={c.option.id} className="chart-legend-item">
              <span
                className="legend-dot"
                style={{
                  backgroundColor:
                    colorByOptionId[c.option.id] ?? FALLBACK_COLORS[idx % FALLBACK_COLORS.length],
                }}
              />
              <span>{c.institution?.shortName ?? c.option.name}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="vdiff-grid">
        {/* Panel 1: Sticker vs Potential Net Tuition */}
        <div className="vdiff-card">
          <div className="vdiff-card-head">
            <h3 className="vdiff-card-title">{t("vdiff.stickerVsNet")}</h3>
            <div className="vdiff-mini-legend">
              <span>
                <i className="vdiff-swatch is-published" style={{ background: "#64748b", opacity: 0.75 }} />{" "}
                {t("vdiff.publishedLegend")}
              </span>
              <span>
                <i className="vdiff-swatch is-net" style={{ background: "#059669", opacity: 1 }} />{" "}
                {t("vdiff.netLegend")}
              </span>
            </div>
          </div>

          <div className="svg-wrap">
            <svg
              viewBox={`0 0 ${hSvgW} ${hSvgH}`}
              role="img"
              aria-label={t("vdiff.stickerVsNet")}
              className="debt-svg"
            >
              {totalTicks.map((tick) => {
                const x = hMargin.left + (tick / totalYMax) * hPlotW;
                return (
                  <g key={tick}>
                    <line
                      x1={x}
                      y1={hMargin.top}
                      x2={x}
                      y2={hMargin.top + hPlotH}
                      className={tick === 0 ? "chart-axis-line" : "chart-grid-line"}
                    />
                    <text
                      x={x}
                      y={hSvgH - 8}
                      textAnchor="middle"
                      className="chart-tick-label"
                    >
                      {compact(tick)}
                    </text>
                  </g>
                );
              })}

              {columns.map((col, idx) => {
                const rowY = hMargin.top + idx * hRowH;
                const yBase = rowY + 6;
                const yNet = rowY + 6 + hBarH + 4;
                const wBase = Math.max(2, (col.totalPublishedTuitionUsd / totalYMax) * hPlotW);
                const wNet = Math.max(2, (col.potentialNetTuitionUsd / totalYMax) * hPlotW);
                const color =
                  colorByOptionId[col.option.id] ?? FALLBACK_COLORS[idx % FALLBACK_COLORS.length];
                const rawLabel = col.institution?.shortName ?? col.option.name;
                const label = rawLabel.length > 18 ? `${rawLabel.slice(0, 17)}…` : rawLabel;
                const sameValue =
                  Math.abs(col.totalPublishedTuitionUsd - col.potentialNetTuitionUsd) < 1;

                return (
                  <g key={col.option.id} className="vdiff-col-group">
                    <text
                      x={hMargin.left - 8}
                      y={rowY + hRowH / 2 + 1}
                      textAnchor="end"
                      className="chart-axis-label"
                    >
                      <title>{col.option.name}</title>
                      {label}
                    </text>
                    <rect
                      x={hMargin.left}
                      y={yBase}
                      width={wBase}
                      height={hBarH}
                      rx={4}
                      fill="#64748b"
                      opacity={0.72}
                      className="vdiff-bar"
                    >
                      <title>
                        {col.option.name} — {t("vdiff.publishedLegend")}:{" "}
                        {money(col.totalPublishedTuitionUsd)}
                      </title>
                    </rect>
                    <rect
                      x={hMargin.left}
                      y={yNet}
                      width={wNet}
                      height={hBarH}
                      rx={4}
                      fill="#059669"
                      opacity={0.96}
                      className="vdiff-bar"
                    >
                      <title>
                        {col.option.name} — {t("vdiff.netLegend")}:{" "}
                        {money(col.potentialNetTuitionUsd)}
                      </title>
                    </rect>
                    {sameValue ? (
                      <text
                        x={hMargin.left + wBase + 6}
                        y={rowY + hRowH / 2 + 2}
                        textAnchor="start"
                        className="chart-bar-value"
                      >
                        {compact(col.totalPublishedTuitionUsd)}
                      </text>
                    ) : (
                      <>
                        <text
                          x={hMargin.left + wBase + 6}
                          y={yBase + hBarH - 2}
                          textAnchor="start"
                          className="chart-bar-value"
                        >
                          {compact(col.totalPublishedTuitionUsd)}
                        </text>
                        <text
                          x={hMargin.left + wNet + 6}
                          y={yNet + hBarH - 2}
                          textAnchor="start"
                          className="chart-bar-value"
                        >
                          {compact(col.potentialNetTuitionUsd)}
                        </text>
                      </>
                    )}
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        {/* Panel 2: Year 1 -> Year N Annual Tuition Trajectory */}
        <div className="vdiff-card">
          <div className="vdiff-card-head">
            <h3 className="vdiff-card-title">{t("vdiff.trajectory", { n: maxYear })}</h3>
          </div>

          <div className="svg-wrap">
            <svg
              viewBox={`0 0 ${svgW} ${svgH}`}
              role="img"
              aria-label={t("vdiff.trajectory", { n: maxYear })}
              className="debt-svg"
            >
              {annualTicks.map((tick) => {
                const y = margin.top + plotH - (tick / annualYMax) * plotH;
                return (
                  <g key={tick}>
                    <line
                      x1={margin.left}
                      y1={y}
                      x2={svgW - margin.right}
                      y2={y}
                      className={tick === 0 ? "chart-axis-line" : "chart-grid-line"}
                    />
                    <text
                      x={margin.left - 8}
                      y={y + 4}
                      textAnchor="end"
                      className="chart-tick-label"
                    >
                      {compact(tick)}
                    </text>
                  </g>
                );
              })}

              {years.map((yr, yrIdx) => {
                const x =
                  years.length > 1
                    ? margin.left + yrIdx * yearStepX
                    : margin.left + plotW / 2;
                return (
                  <text
                    key={yr}
                    x={x}
                    y={svgH - 14}
                    textAnchor="middle"
                    className="chart-axis-label"
                  >
                    {t("scenario.yearShort", { n: yr })}
                  </text>
                );
              })}

              {columns.map((col, idx) => {
                const color =
                  colorByOptionId[col.option.id] ?? FALLBACK_COLORS[idx % FALLBACK_COLORS.length];
                const pts = col.result.years
                  .map((yRow) => {
                    const yrIdx = years.indexOf(yRow.year);
                    if (yrIdx < 0) return null;
                    const x =
                      years.length > 1
                        ? margin.left + yrIdx * yearStepX
                        : margin.left + plotW / 2;
                    const y = margin.top + plotH - (yRow.tuition / annualYMax) * plotH;
                    return { x, y, year: yRow.year, tuition: yRow.tuition };
                  })
                  .filter((p): p is { x: number; y: number; year: number; tuition: number } =>
                    Boolean(p),
                  );

                if (pts.length === 0) return null;
                const d = pts.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x} ${p.y}`).join(" ");

                return (
                  <g key={col.option.id}>
                    {pts.length > 1 && (
                      <path
                        d={d}
                        pathLength={100}
                        fill="none"
                        stroke={color}
                        strokeWidth={2.75}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className="vdiff-line-path"
                        style={{ animationDelay: `${idx * 90}ms` }}
                      />
                    )}
                    {pts.map((p, pIdx) => (
                      <circle
                        key={p.year}
                        cx={p.x}
                        cy={p.y}
                        r={4.75}
                        fill={color}
                        className="vdiff-point"
                        style={{
                          transformOrigin: `${p.x}px ${p.y}px`,
                          animationDelay: `${idx * 90 + pIdx * 55 + 160}ms`,
                        }}
                      >
                        <title>
                          {col.option.name} — {t("scenario.yearShort", { n: p.year })}:{" "}
                          {money(p.tuition)}
                          {p.year === 1 && col.hasCreditPaceTuitionDelta
                            ? ` (${language === "vi" ? "Công bố" : "Published"}: ${money(col.publishedAnnualTuitionY1Usd)} · ${col.simulatedCreditsPerSemester}/${col.standardCreditsPerSemester} ${language === "vi" ? "TC/kỳ" : "cr/sem"})`
                            : ""}
                        </title>
                      </circle>
                    ))}
                  </g>
                );
              })}
            </svg>
          </div>
        </div>
      </div>
    </section>
  );
}
