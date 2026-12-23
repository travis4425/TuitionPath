import type { ComparisonSummary } from "../../core/types";

export const SERIES_COLORS = ["#059669", "#2563eb", "#d97706", "#0d9488", "#475569"];

interface ComparisonChartProps {
  summary: ComparisonSummary;
  colorByOptionId: Record<string, string>;
}

const CHART_WIDTH = 760;
const CHART_HEIGHT = 276;
const MARGIN = { top: 28, right: 20, bottom: 42, left: 68 };
const PLOT_WIDTH = CHART_WIDTH - MARGIN.left - MARGIN.right;
const PLOT_HEIGHT = CHART_HEIGHT - MARGIN.top - MARGIN.bottom;

function formatUsd(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(amount);
}

function formatCompactUsd(amount: number): string {
  if (amount <= 0) return "$0";
  if (amount >= 1000) {
    const thousands = amount / 1000;
    return `$${thousands >= 100 ? Math.round(thousands) : thousands.toFixed(1).replace(/\.0$/, "")}k`;
  }
  return `$${Math.round(amount)}`;
}

function computeNiceScale(maxValue: number, tickCount = 4): { max: number; ticks: number[] } {
  if (maxValue <= 0) {
    return { max: 10_000, ticks: [0, 2_500, 5_000, 7_500, 10_000] };
  }
  const rawStep = maxValue / tickCount;
  const magnitude = Math.pow(10, Math.floor(Math.log10(rawStep)));
  const normalized = rawStep / magnitude;
  let niceMultiplier = 1;
  if (normalized <= 1) niceMultiplier = 1;
  else if (normalized <= 2) niceMultiplier = 2;
  else if (normalized <= 2.5) niceMultiplier = 2.5;
  else if (normalized <= 5) niceMultiplier = 5;
  else niceMultiplier = 10;

  const step = niceMultiplier * magnitude;
  const max = Math.ceil(maxValue / step) * step;
  const ticks: number[] = [];
  for (let v = 0; v <= max + step * 0.001; v += step) {
    ticks.push(Math.round(v));
  }
  return { max, ticks };
}

function shortenName(name: string): string {
  if (name.length <= 28) return name;
  return `${name.slice(0, 26).trimEnd()}…`;
}

export function ComparisonChart({ summary, colorByOptionId }: ComparisonChartProps) {
  const { results } = summary;
  const years: Array<1 | 2 | 3 | 4> = [1, 2, 3, 4];

  const maxDebt = results.reduce((acc, r) => {
    const localMax = r.years.reduce((m, y) => Math.max(m, y.cumulativeDebt), 0);
    return Math.max(acc, localMax);
  }, 0);

  const { max: yMax, ticks } = computeNiceScale(maxDebt * 1.08, 4);
  const groupCount = years.length;
  const groupWidth = PLOT_WIDTH / groupCount;
  const seriesCount = Math.max(results.length, 1);
  const innerGroupWidth = Math.min(groupWidth * 0.72, seriesCount * 42);
  const barGap = seriesCount > 1 ? 6 : 0;
  const barWidth = Math.max(12, (innerGroupWidth - barGap * (seriesCount - 1)) / seriesCount);
  const actualGroupWidth = barWidth * seriesCount + barGap * (seriesCount - 1);

  return (
    <section className="panel charts-stack" aria-label="Debt and cost comparison charts">
      <div>
        <div className="panel-header" style={{ marginBottom: 12 }}>
          <div>
            <h2 className="panel-title">Cumulative Debt Across Years 1–4</h2>
            <p className="panel-subtitle">
              Watch how tuition jumps or a Year 2 merit scholarship cliff reshape total borrowing
            </p>
          </div>
          <div className="chart-legend" aria-label="Scenario legend">
            {results.map((r, idx) => (
              <span className="legend-item" key={r.optionId}>
                <span
                  className="legend-swatch"
                  style={{ backgroundColor: colorByOptionId[r.optionId] ?? SERIES_COLORS[idx % SERIES_COLORS.length] }}
                />
                <span>{shortenName(r.optionName)}</span>
              </span>
            ))}
          </div>
        </div>

        <div className="svg-chart-wrap">
          <svg
            className="svg-chart"
            viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`}
            role="img"
            aria-label={`Grouped bar chart showing cumulative student debt from Year 1 to Year 4 across ${results.length} college options`}
          >
            {/* Horizontal gridlines & Y-axis labels */}
            {ticks.map((tick) => {
              const y = MARGIN.top + PLOT_HEIGHT - (tick / yMax) * PLOT_HEIGHT;
              return (
                <g key={tick}>
                  <line
                    x1={MARGIN.left}
                    y1={y}
                    x2={CHART_WIDTH - MARGIN.right}
                    y2={y}
                    stroke={tick === 0 ? "#cbd5e1" : "#e2e8f0"}
                    strokeWidth={tick === 0 ? 1.5 : 1}
                    strokeDasharray={tick === 0 ? undefined : "4 4"}
                  />
                  <text
                    x={MARGIN.left - 10}
                    y={y + 4}
                    textAnchor="end"
                    fontSize="11.5"
                    fill="#64748b"
                    style={{ fontVariantNumeric: "tabular-nums" }}
                  >
                    {formatCompactUsd(tick)}
                  </text>
                </g>
              );
            })}

            {/* Year groups */}
            {years.map((yearNum, gIdx) => {
              const groupCenter = MARGIN.left + gIdx * groupWidth + groupWidth / 2;
              const startX = groupCenter - actualGroupWidth / 2;

              return (
                <g key={yearNum}>
                  {results.map((result, sIdx) => {
                    const yData = result.years.find((item) => item.year === yearNum);
                    const debt = yData?.cumulativeDebt ?? 0;
                    const barHeight = Math.max(debt > 0 ? 3 : 0, (debt / yMax) * PLOT_HEIGHT);
                    const x = startX + sIdx * (barWidth + barGap);
                    const y = MARGIN.top + PLOT_HEIGHT - barHeight;
                    const fill =
                      colorByOptionId[result.optionId] ?? SERIES_COLORS[sIdx % SERIES_COLORS.length];

                    return (
                      <g key={`${result.optionId}-y${yearNum}`}>
                        <rect
                          x={x}
                          y={y}
                          width={barWidth}
                          height={barHeight}
                          rx={4}
                          ry={4}
                          fill={fill}
                          fillOpacity={0.92}
                        >
                          <title>{`${result.optionName} · Year ${yearNum}: ${formatUsd(debt)} cumulative debt`}</title>
                        </rect>
                        <text
                          x={x + barWidth / 2}
                          y={Math.max(MARGIN.top - 6, y - 6)}
                          textAnchor="middle"
                          fontSize="10.5"
                          fontWeight="600"
                          fill="#334155"
                          style={{ fontVariantNumeric: "tabular-nums" }}
                        >
                          {formatCompactUsd(debt)}
                        </text>
                      </g>
                    );
                  })}

                  <text
                    x={groupCenter}
                    y={CHART_HEIGHT - 16}
                    textAnchor="middle"
                    fontSize="12.5"
                    fontWeight="600"
                    fill="#334155"
                  >
                    Year {yearNum}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      {/* 4-Year Total Cost Breakdown */}
      <div className="breakdown-section">
        <div className="breakdown-header">
          <h3 className="breakdown-title">4-Year Total Cost Breakdown</h3>
          <div className="chart-legend">
            <span className="legend-item">
              <span className="legend-swatch" style={{ backgroundColor: "#059669" }} />
              Aid (Merit + Grants)
            </span>
            <span className="legend-item">
              <span className="legend-swatch" style={{ backgroundColor: "#2563eb" }} />
              Family + Work
            </span>
            <span className="legend-item">
              <span className="legend-swatch" style={{ backgroundColor: "#dc2626" }} />
              Loan Debt
            </span>
          </div>
        </div>

        <div className="breakdown-list">
          {results.map((r) => {
            const familyPlusWork = r.totalFamilyPaid + r.totalWorkIncome;
            const total = Math.max(r.totalAid + familyPlusWork + r.totalDebtAtGraduation, 1);
            const aidPct = (r.totalAid / total) * 100;
            const familyPct = (familyPlusWork / total) * 100;
            const debtPct = (r.totalDebtAtGraduation / total) * 100;

            return (
              <div className="breakdown-row" key={r.optionId}>
                <div className="breakdown-row-top">
                  <span className="breakdown-row-name">{r.optionName}</span>
                  <span className="breakdown-row-total tabular">
                    {formatUsd(r.totalGrossCost)} gross
                  </span>
                </div>
                <div
                  className="stacked-bar-track"
                  role="img"
                  aria-label={`${r.optionName}: Aid ${formatUsd(r.totalAid)}, Family and Work ${formatUsd(familyPlusWork)}, Loan Debt ${formatUsd(r.totalDebtAtGraduation)}`}
                >
                  <div
                    className="stacked-seg-aid"
                    style={{ width: `${aidPct}%` }}
                    title={`Aid: ${formatUsd(r.totalAid)} (${aidPct.toFixed(0)}%)`}
                  />
                  <div
                    className="stacked-seg-family"
                    style={{ width: `${familyPct}%` }}
                    title={`Family + Work: ${formatUsd(familyPlusWork)} (${familyPct.toFixed(0)}%)`}
                  />
                  <div
                    className="stacked-seg-debt"
                    style={{ width: `${debtPct}%` }}
                    title={`Loan Debt: ${formatUsd(r.totalDebtAtGraduation)} (${debtPct.toFixed(0)}%)`}
                  />
                </div>
                <div className="breakdown-row-meta tabular">
                  <span>Aid: {formatUsd(r.totalAid)}</span>
                  <span>Family + Work: {formatUsd(familyPlusWork)}</span>
                  <span>Debt: {formatUsd(r.totalDebtAtGraduation)}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
