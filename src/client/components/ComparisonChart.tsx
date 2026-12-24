import type { DisplayCurrency, SimulationResult } from "../../core/types";
import { formatMoney, formatMoneyCompact } from "../format";
import { useI18nTheme } from "../i18n";

const SERIES_COLORS = ["#059669", "#1d4ed8", "#d97706", "#7c3aed", "#0f766e", "#be123c"];

interface ComparisonChartProps {
  results: SimulationResult[];
  currency: DisplayCurrency;
}

function computeNiceScale(maxValue: number): { max: number; ticks: number[] } {
  if (!Number.isFinite(maxValue) || maxValue <= 0) {
    return { max: 10_000, ticks: [0, 2_500, 5_000, 7_500, 10_000] };
  }
  const targetTicks = 4;
  const rawStep = maxValue / targetTicks;
  const magnitude = Math.pow(10, Math.floor(Math.log10(rawStep)));
  const normalized = rawStep / magnitude;
  const niceNorm = normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 2.5 ? 2.5 : normalized <= 5 ? 5 : 10;
  const step = niceNorm * magnitude;
  const max = Math.ceil(maxValue / step) * step;
  const ticks: number[] = [];
  for (let v = 0; v <= max + step * 0.001; v += step) {
    ticks.push(Math.round(v));
  }
  return { max, ticks };
}

export function ComparisonChart({ results, currency }: ComparisonChartProps) {
  const { language, t } = useI18nTheme();
  const formatCompactUsd = (value: number) => formatMoneyCompact(value, currency, language);
  const formatUsd = (value: number) => formatMoney(value, currency, language);
  const yearNumbers = Array.from(
    new Set(results.flatMap((r) => r.years.map((y) => y.year))),
  ).sort((a, b) => a - b);
  const years = yearNumbers.length > 0 ? yearNumbers : [1, 2, 3, 4];

  const width = 760;
  const height = 280;
  const margin = { top: 28, right: 20, bottom: 38, left: 66 };
  const plotWidth = width - margin.left - margin.right;
  const plotHeight = height - margin.top - margin.bottom;

  const maxDebt = Math.max(
    0,
    ...results.flatMap((r) => r.years.map((y) => y.cumulativeDebt)),
  );
  const { max: yMax, ticks } = computeNiceScale(maxDebt);

  const count = Math.max(results.length, 1);
  const groupWidth = plotWidth / years.length;
  const innerGap = 6;
  const maxGroupSpan = groupWidth * 0.72;
  const barWidth = Math.max(
    12,
    Math.min(40, (maxGroupSpan - innerGap * (count - 1)) / count),
  );
  const actualGroupWidth = barWidth * count + innerGap * (count - 1);

  return (
    <section className="panel chart-panel" aria-labelledby="chart-heading">
      <div className="panel-head-row">
        <div>
          <h2 id="chart-heading" className="panel-title">
            {t("chart.title", { n: years[years.length - 1] })}
          </h2>
          <p className="panel-subtitle">
            {t("chart.subtitle")}
          </p>
        </div>

        <ul className="chart-legend" aria-label={t("chart.legendAria")}>
          {results.map((res, idx) => (
            <li key={res.optionId} className="chart-legend-item">
              <span
                className="legend-dot"
                style={{ backgroundColor: SERIES_COLORS[idx % SERIES_COLORS.length] }}
              />
              <span>{res.optionName}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="svg-wrap">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label={t("chart.aria")}
          className="debt-svg"
        >
          {ticks.map((tick) => {
            const y = margin.top + plotHeight - (tick / yMax) * plotHeight;
            return (
              <g key={tick}>
                <line
                  x1={margin.left}
                  y1={y}
                  x2={width - margin.right}
                  y2={y}
                  className={tick === 0 ? "chart-axis-line" : "chart-grid-line"}
                />
                <text
                  x={margin.left - 10}
                  y={y + 4}
                  textAnchor="end"
                  className="chart-tick-label"
                >
                  {formatCompactUsd(tick)}
                </text>
              </g>
            );
          })}

          {years.map((year, yrIdx) => {
            const groupCenterX = margin.left + groupWidth * yrIdx + groupWidth / 2;
            const groupStartX = groupCenterX - actualGroupWidth / 2;

            return (
              <g key={year}>
                {results.map((res, sIdx) => {
                  const row = res.years.find((y) => y.year === year);
                  const debt = row ? row.cumulativeDebt : res.totalDebtAtGraduation;
                  const graduated = !row;
                  const barHeight = Math.max(0, (debt / yMax) * plotHeight);
                  const x = groupStartX + sIdx * (barWidth + innerGap);
                  const y = margin.top + plotHeight - barHeight;
                  const color = SERIES_COLORS[sIdx % SERIES_COLORS.length];

                  return (
                    <g key={res.optionId}>
                      <rect
                        x={x}
                        y={barHeight > 0 ? y : margin.top + plotHeight - 2}
                        width={barWidth}
                        height={Math.max(barHeight, 2)}
                        rx={4}
                        fill={color}
                        opacity={graduated ? 0.25 : 0.94}
                      >
                        <title>
                          {graduated
                            ? t("chart.graduatedTip", { name: res.optionName, debt: formatUsd(debt) })
                            : t("chart.yearTip", { name: res.optionName, year, debt: formatUsd(debt) })}
                        </title>
                      </rect>
                      {!graduated && debt > 0 && (
                        <text
                          x={x + barWidth / 2}
                          y={Math.max(14, y - 6)}
                          textAnchor="middle"
                          className="chart-bar-value"
                        >
                          {formatCompactUsd(debt)}
                        </text>
                      )}
                    </g>
                  );
                })}
                <text
                  x={groupCenterX}
                  y={height - 14}
                  textAnchor="middle"
                  className="chart-x-label"
                >
                  {t("chart.year", { n: year })}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      <div className="breakdown-section">
        <div className="breakdown-header">
          <h3>{t("breakdown.title")}</h3>
          <div className="breakdown-key">
            <span><i className="bk-swatch bk-aid" /> {t("breakdown.aid")}</span>
            <span><i className="bk-swatch bk-paid" /> {t("breakdown.paid")}</span>
            <span><i className="bk-swatch bk-debt" /> {t("breakdown.debt")}</span>
          </div>
        </div>

        <div className="breakdown-rows">
          {results.map((res) => {
            const paidSelf = res.totalFamilyPaid + res.totalWorkIncome + res.totalCoopEarningsUsd;
            const totalBar = Math.max(res.totalAid + paidSelf + res.totalDebtAtGraduation, 1);
            const aidPct = (res.totalAid / totalBar) * 100;
            const paidPct = (paidSelf / totalBar) * 100;
            const debtPct = (res.totalDebtAtGraduation / totalBar) * 100;

            return (
              <div key={res.optionId} className="breakdown-row">
                <div className="breakdown-row-label">
                  <span className="breakdown-name">{res.optionName}</span>
                  <span className="breakdown-total mono">
                    {t("breakdown.gross", { v: formatUsd(res.totalGrossCost) })}
                  </span>
                </div>
                <div
                  className="breakdown-bar"
                  role="img"
                  aria-label={t("breakdown.aria", {
                    name: res.optionName,
                    aid: formatUsd(res.totalAid),
                    self: formatUsd(paidSelf),
                    debt: formatUsd(res.totalDebtAtGraduation),
                  })}
                >
                  {aidPct > 0 && (
                    <span className="bk-seg bk-aid" style={{ width: `${aidPct}%` }} />
                  )}
                  {paidPct > 0 && (
                    <span className="bk-seg bk-paid" style={{ width: `${paidPct}%` }} />
                  )}
                  {debtPct > 0 && (
                    <span className="bk-seg bk-debt" style={{ width: `${debtPct}%` }} />
                  )}
                </div>
                <div className="breakdown-figures mono">
                  <span>{t("breakdown.aidFig", { v: formatUsd(res.totalAid) })}</span>
                  <span>{t("breakdown.selfFig", { v: formatUsd(paidSelf) })}</span>
                  <span>{t("breakdown.debtFig", { v: formatUsd(res.totalDebtAtGraduation) })}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
