import { useEffect, useRef, useState } from "react";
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
  fallbackReason?: "unconfigured" | "invalid_endpoint" | "timeout" | "upstream_unavailable";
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
  const seqRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);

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
    seqRef.current += 1;
    abortRef.current?.abort();
    abortRef.current = null;
    setChecking(false);
    setResult(null);
    setErrorMsg(null);
    return () => {
      abortRef.current?.abort();
      abortRef.current = null;
    };
  }, [profile, options, whatIf, currency]);

  const runCrossCheck = async (): Promise<GradBuddyBenchmarkResult | null> => {
    if (options.length === 0) return null;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const seq = ++seqRef.current;

    setChecking(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/gradbuddy/benchmark", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({ profile, options, whatIf, currency }),
      });
      const data = (await res.json()) as GradBuddyBenchmarkResult & { error?: string };
      if (seq !== seqRef.current || controller.signal.aborted) return null;
      if (!res.ok || !data.exportPayload) {
        throw new Error(data.error ?? "Could not cross-check plan.");
      }
      setResult(data);
      return data;
    } catch (err) {
      if (
        seq !== seqRef.current ||
        controller.signal.aborted ||
        (err instanceof DOMException && err.name === "AbortError")
      ) {
        return null;
      }
      setErrorMsg(err instanceof Error ? err.message : "Could not cross-check plan.");
      return null;
    } finally {
      if (seq === seqRef.current) {
        setChecking(false);
      }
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
  const isUpstreamFallback =
    result?.fallbackReason === "timeout" || result?.fallbackReason === "upstream_unavailable";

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
            : isUpstreamFallback
              ? t("gradbuddy.resultFallback", {
                  n: options.length,
                  host: result.endpointHost ?? "GradBuddy",
                })
              : t("gradbuddy.resultOffline", { n: options.length })}
        </p>
      )}
    </section>
  );
}
