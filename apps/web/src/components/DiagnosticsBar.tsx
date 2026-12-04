import { DEFAULT_FRAMESENSE_CONFIG } from "@framesense/config/defaults";
import type { DiagnosticSample } from "@framesense/core";
import type { PerformanceCompliance } from "@framesense/feedback";
import type { TelemetryPoint } from "../utils/studioViewModel.js";
import { ActivityIcon, CloseIcon } from "./Icons.js";

export interface DiagnosticsBarProps {
  readonly sample: DiagnosticSample | null;
  readonly compliance: PerformanceCompliance | null;
  readonly history: readonly TelemetryPoint[];
  readonly uiFps: number;
  readonly isStreaming: boolean;
  readonly expanded: boolean;
  readonly onToggleExpanded: () => void;
}

function buildSparklinePoints(values: readonly number[], width = 76, height = 22): string {
  if (values.length === 0) return "";
  if (values.length === 1) return `0,${height / 2} ${width},${height / 2}`;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = Math.max(1, max - min);
  return values
    .map((val, idx) => {
      const x = (idx / (values.length - 1)) * width;
      const y = height - 2 - ((val - min) / span) * (height - 4);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
}

function Sparkline({
  values,
  tone = "lime",
}: {
  readonly values: readonly number[];
  readonly tone?: "lime" | "gold";
}) {
  const points = buildSparklinePoints(values);
  return (
    <svg className={`diag-sparkline ${tone}`} width="76" height="22" viewBox="0 0 76 22" aria-hidden="true">
      {points && <polyline fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" points={points} />}
    </svg>
  );
}

export function DiagnosticsBar({
  sample,
  compliance,
  history,
  uiFps,
  isStreaming,
  expanded,
  onToggleExpanded,
}: DiagnosticsBarProps) {
  const perfCfg = DEFAULT_FRAMESENSE_CONFIG.performance;
  const cameraFps = sample?.cameraFps ?? 0;
  const analysisFps = sample?.processingFps ?? 0;
  const e2eMs = sample?.endToEndLatencyMs ?? 0;
  const infMs = sample?.inferenceLatencyMs ?? 0;
  const workerBackend = sample?.runtime.backend ?? "web-worker";

  const statusText = !isStreaming
    ? "Standby"
    : compliance?.allPass
      ? "Targets met"
      : "Threshold not met";
  const statusGood = !isStreaming || Boolean(compliance?.allPass);

  return (
    <footer className={`diagnostics-bar-shell ${expanded ? "is-expanded" : ""}`} aria-label="Live diagnostics">
      {expanded && (
        <div className="diagnostics-expanded-panel">
          <div className="diag-expanded-head">
            <div className="diag-expanded-title">
              <ActivityIcon size={15} />
              <div>
                <strong>Live diagnostics</strong>
                <span>On-device camera pipeline</span>
              </div>
            </div>

            <div className="diag-expanded-kpis">
              <div className="diag-kpi-card">
                <span className="diag-kpi-label">Camera capture</span>
                <div className="diag-kpi-val-row">
                  <strong className="tabular-val">
                    {cameraFps} <small>FPS</small>
                  </strong>
                  <Sparkline values={history.map((p) => p.cameraFps)} />
                </div>
              </div>

              <div className="diag-kpi-card">
                <span className="diag-kpi-label">Viewfinder UI</span>
                <div className="diag-kpi-val-row">
                  <strong className="tabular-val">
                    {uiFps} <small>FPS</small>
                  </strong>
                  <Sparkline values={history.map((p) => p.uiFps)} />
                </div>
              </div>

              <div className="diag-kpi-card">
                <span className="diag-kpi-label">Analysis ({infMs} ms)</span>
                <div className="diag-kpi-val-row">
                  <strong className="tabular-val">
                    {analysisFps} <small>FPS</small>
                  </strong>
                  <Sparkline values={history.map((p) => p.processingFps)} />
                </div>
              </div>

              <div className="diag-kpi-card">
                <span className="diag-kpi-label">End-to-end latency</span>
                <div className="diag-kpi-val-row">
                  <strong className="tabular-val">
                    {e2eMs} <small>ms</small>
                  </strong>
                  <Sparkline
                    values={history.map((p) => p.endToEndLatencyMs)}
                    tone={e2eMs > perfCfg.targetEndToEndLatencyMs ? "gold" : "lime"}
                  />
                </div>
              </div>
            </div>

            <div className="diag-expanded-right">
              <div className="diag-status-stack">
                <span className="worker-state-dot">
                  {workerBackend === "web-worker" ? "Web Worker active" : workerBackend}
                </span>
                <span className={`threshold-line ${statusGood ? "good" : "warn"}`}>
                  {statusText}
                </span>
                {sample?.memory && (
                  <span className="heap-line">Heap: {sample.memory.usedMb} MB</span>
                )}
              </div>
              <button
                type="button"
                className="close-mini-btn"
                onClick={onToggleExpanded}
                aria-label="Collapse diagnostics"
                title="Collapse diagnostics"
              >
                <CloseIcon size={14} />
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="diagnostics-collapsed-strip">
        <button
          type="button"
          className="diag-toggle-btn"
          onClick={onToggleExpanded}
          aria-expanded={expanded}
        >
          <ActivityIcon size={14} />
          <span>Live diagnostics</span>
          <span className="diag-chevron" aria-hidden="true">
            {expanded ? "⌄" : "⌃"}
          </span>
        </button>

        <div className="diag-summary-line tabular-val">
          <span>CAM {cameraFps} FPS</span>
          <span className="diag-sep">/</span>
          <span>UI {uiFps} FPS</span>
          <span className="diag-sep">/</span>
          <span>AI {analysisFps} FPS</span>
          <span className="diag-sep">/</span>
          <span>{e2eMs} ms</span>
        </div>

        <div className="diag-compliance-summary">
          <span className="diag-worker-label">
            {isStreaming ? "Worker active" : "Worker ready"}
          </span>
          <span className={`diag-threshold-chip ${statusGood ? "good" : "warn"}`}>
            {statusText}
          </span>
        </div>
      </div>
    </footer>
  );
}
