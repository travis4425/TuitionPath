import { useEffect, useState } from "react";
import type {
  CollegeOption,
  DisplayCurrency,
  StudentProfile,
  WhatIfParams,
} from "../../core/types";
import { useI18nTheme } from "../i18n";

interface GradBuddyStatusResponse {
  configured: boolean;
  mode: "live" | "offline_verified";
  endpointHost: string | null;
}

interface GradBuddyBenchmarkResult {
  mode: "live" | "offline_verified";
  liveApiConnected: boolean;
  endpointHost: string | null;
  upstreamStatus?: number;
  exportPayload: Record<string, unknown>;
}

interface GradBuddySyncStripProps {
  profile: StudentProfile;
  options: CollegeOption[];
  whatIf: WhatIfParams;
  currency: DisplayCurrency;
  onExportJson: (filename: string, jsonText: string) => void;
}

export function GradBuddySyncStrip({
  profile,
  options,
  whatIf,
  currency,
  onExportJson,
}: GradBuddySyncStripProps) {
  const { t } = useI18nTheme();
  const [status, setStatus] = useState<GradBuddyStatusResponse | null>(null);
  const [checking, setChecking] = useState(false);
  const [result, setResult] = useState<GradBuddyBenchmarkResult | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/gradbuddy/status")
      .then((res) => (res.ok ? (res.json() as Promise<GradBuddyStatusResponse>) : null))
      .then((data) => {
        if (active && data) setStatus(data);
      })
      .catch(() => {
        // Offline default fallback
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    setResult(null);
    setErrorMsg(null);
  }, [profile, options, whatIf, currency]);

  const runCrossCheck = async (): Promise<GradBuddyBenchmarkResult | null> => {
    if (options.length === 0) return null;
    setChecking(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/gradbuddy/benchmark", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ profile, options, whatIf, currency }),
      });
      const data = (await res.json()) as GradBuddyBenchmarkResult & { error?: string };
      if (!res.ok || !data.exportPayload) {
        throw new Error(data.error ?? "Could not cross-check plan.");
      }
      setResult(data);
      return data;
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not cross-check plan.");
      return null;
    } finally {
      setChecking(false);
    }
  };

  const handleExport = async () => {
    const activeResult = result ?? (await runCrossCheck());
    if (!activeResult) return;
    onExportJson(
      "uniatlas-gradbuddy-plan.json",
      JSON.stringify(activeResult.exportPayload, null, 2),
    );
  };

  const isLive = status?.mode === "live";

  return (
    <section className="gradbuddy-strip" aria-labelledby="gradbuddy-heading">
      <div className="gradbuddy-strip-top">
        <div>
          <div className="gradbuddy-title-row">
            <h2 id="gradbuddy-heading" className="panel-title">
              {t("gradbuddy.title")}
            </h2>
            <span className={`gradbuddy-mode-badge ${isLive ? "is-live" : "is-offline"}`}>
              {isLive ? t("gradbuddy.modeLive") : t("gradbuddy.modeOffline")}
            </span>
          </div>
          <p className="panel-subtitle">{t("gradbuddy.subtitle")}</p>
        </div>

        <div className="gradbuddy-strip-actions">
          <button
            type="button"
            className="btn btn-apply-schol btn-sm"
            disabled={checking || options.length === 0}
            onClick={() => void runCrossCheck()}
          >
            {checking ? t("gradbuddy.checking") : t("gradbuddy.crossCheckBtn")}
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            disabled={checking || options.length === 0}
            onClick={() => void handleExport()}
          >
            {t("gradbuddy.exportJsonBtn")}
          </button>
        </div>
      </div>

      {errorMsg && (
        <p className="gradbuddy-error-line" role="alert">
          {errorMsg}
        </p>
      )}

      {result && (
        <p className="gradbuddy-result-line" role="status">
          {result.liveApiConnected && result.endpointHost
            ? t("gradbuddy.resultLive", {
                n: options.length,
                host: result.endpointHost,
                status: result.upstreamStatus ?? 200,
              })
            : t("gradbuddy.resultOffline", { n: options.length })}
        </p>
      )}
    </section>
  );
}
