import { useState } from "react";
import { DEFAULT_FRAMESENSE_CONFIG } from "@framesense/config/defaults";
import type { CaptureDecision, CompositionResult, FramingTemplate } from "@framesense/core";
import {
  deriveAdaptiveChecks,
  deriveAutoShutterPhase,
  type CheckTone,
} from "../utils/studioViewModel.js";

export interface FramingAssistantPanelProps {
  readonly composition: CompositionResult | null;
  readonly template: FramingTemplate;
  readonly isAutoCapture: boolean;
  readonly captureDecision: CaptureDecision | null;
  readonly autoCaptureCountdownSec: number | null;
  readonly isAutoCaptureCooldown: boolean;
  readonly onToggleAutoCapture: () => void;
}

const TONE_CLASS: Record<CheckTone, string> = {
  good: "tone-good",
  warn: "tone-warn",
  bad: "tone-bad",
  muted: "tone-muted",
};

const METRIC_LABELS: Record<string, string> = {
  RULE_OF_THIRDS: "Rule of thirds",
  HEADROOM: "Headroom",
  SUBJECT_SIZE: "Subject scale",
  HORIZON_ALIGNMENT: "Horizon level",
  SUBJECT_POSITION: "Subject position",
  SYMMETRY: "Visual symmetry",
  NEGATIVE_SPACE: "Negative space",
};

export function FramingAssistantPanel({
  composition,
  template,
  isAutoCapture,
  captureDecision,
  autoCaptureCountdownSec,
  isAutoCaptureCooldown,
  onToggleAutoCapture,
}: FramingAssistantPanelProps) {
  const [showAllMetrics, setShowAllMetrics] = useState(false);

  const compCfg = DEFAULT_FRAMESENSE_CONFIG.composition;
  const guidCfg = DEFAULT_FRAMESENSE_CONFIG.guidance;
  const score = composition?.overallScore ?? 0;

  let statusTag = "STANDBY";
  let statusClass = "status-muted";
  if (composition) {
    if (score >= compCfg.excellentScore) {
      statusTag = "OPTIMAL";
      statusClass = "status-optimal";
    } else if (score >= compCfg.minimumAcceptableScore) {
      statusTag = "GOOD";
      statusClass = "status-good";
    } else {
      statusTag = "ADJUSTING";
      statusClass = "status-adjusting";
    }
  }

  const adaptiveChecks = deriveAdaptiveChecks(
    composition,
    template,
    compCfg.minimumAcceptableScore,
  );
  const phaseInfo = deriveAutoShutterPhase({
    isAutoCapture,
    captureDecision,
    countdownSec: autoCaptureCountdownSec,
    isCooldown: isAutoCaptureCooldown,
    stabilityDurationMs: guidCfg.stabilityDurationMs,
    autoCaptureDelayMs: guidCfg.autoCaptureDelayMs ?? 2500,
    autoCaptureCooldownMs: guidCfg.autoCaptureCooldownMs ?? 4000,
    totalSegments: 8,
  });

  return (
    <aside className="assistant-sidebar" aria-label="Framing assistant">
      <header className="assistant-header">
        <div className="assistant-badge-icon" aria-hidden="true">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M12 3l1.9 5.8L20 10.7l-6.1 1.9L12 18.4l-1.9-5.8L4 10.7l6.1-1.9L12 3z" />
          </svg>
        </div>
        <div>
          <h2>Framing assistant</h2>
          <p>Adapts to the detected scene</p>
        </div>
      </header>

      {/* Composition Score Card */}
      <section className="assistant-score-card" aria-label="Composition score">
        <div className="score-card-top">
          <span className="section-eyebrow">COMPOSITION SCORE</span>
          <span className={`score-status-pill ${statusClass}`}>{statusTag}</span>
        </div>

        <div className="score-card-number-row">
          <strong className="score-big tabular-val">{composition ? score : "--"}</strong>
          <span className="score-denom">/ 100</span>
        </div>

        <div className="score-progress-track" aria-hidden="true">
          <div
            className={`score-progress-fill ${statusClass}`}
            style={{ width: `${Math.min(100, Math.max(0, score))}%` }}
          />
        </div>
      </section>

      {/* Scene-Adaptive Checks */}
      <section className="assistant-checks-section">
        <div className="checks-header-row">
          <span className="section-eyebrow">
            {showAllMetrics ? "ALL METRICS" : "COMPOSITION CHECKS"}
          </span>
          {composition && composition.metrics.length > 0 && (
            <button
              type="button"
              className="checks-mode-toggle"
              onClick={() => setShowAllMetrics((prev) => !prev)}
            >
              {showAllMetrics ? "Adaptive" : "All metrics"}
            </button>
          )}
        </div>

        {!showAllMetrics ? (
          <ul className="checks-list">
            {adaptiveChecks.map((item) => (
              <li key={item.id} className="check-row">
                <span className="check-label">{item.label}</span>
                <span className={`check-val ${TONE_CLASS[item.tone]}`}>{item.value}</span>
              </li>
            ))}
          </ul>
        ) : (
          <ul className="checks-list metrics-compact">
            {composition?.metrics.map((m) => {
              const tone: CheckTone =
                m.score >= compCfg.excellentScore
                  ? "good"
                  : m.score >= compCfg.minimumAcceptableScore
                    ? "warn"
                    : "bad";
              return (
                <li key={m.type} className="check-row-bar">
                  <div className="check-row">
                    <span className="check-label">{METRIC_LABELS[m.type] ?? m.type}</span>
                    <span className={`check-val ${TONE_CLASS[tone]}`}>{m.score}%</span>
                  </div>
                  <div className="mini-bar-track" aria-hidden="true">
                    <div className={`mini-bar-fill ${TONE_CLASS[tone]}`} style={{ width: `${m.score}%` }} />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* 3-Phase Auto-Shutter Card */}
      <section
        className={`auto-shutter-card ${isAutoCapture ? "armed" : ""}`}
        aria-label="Auto-shutter control"
      >
        <div className="auto-shutter-head">
          <span className="auto-title">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <circle cx="12" cy="12" r="9" />
              <polyline points="12 7 12 12 15.5 14" />
            </svg>
            Auto-shutter
          </span>
          <button
            type="button"
            role="switch"
            aria-checked={isAutoCapture}
            aria-label="Toggle Auto-shutter"
            className={`studio-switch ${isAutoCapture ? "on" : ""}`}
            onClick={onToggleAutoCapture}
            title="Toggle Auto-Shutter (A)"
          >
            <span className="studio-switch-thumb" />
          </button>
        </div>

        <div className="phase-header-row">
          <strong className="phase-title">{phaseInfo.title}</strong>
          <span className="phase-tag">{phaseInfo.phaseTag}</span>
        </div>
        <p className="phase-desc">{phaseInfo.description}</p>

        <div className="hold-meta-row">
          <span>STABILITY HOLD</span>
          <span className="tabular-val">
            {phaseInfo.holdMs} / {phaseInfo.holdTargetMs} ms
          </span>
        </div>

        <div className="hold-segments" aria-hidden="true">
          {Array.from({ length: 8 }).map((_, idx) => (
            <span
              key={idx}
              className={`hold-seg ${idx < phaseInfo.segmentsLit ? "lit" : ""}`}
            />
          ))}
        </div>

        <div className="phase-footer-hint">{phaseInfo.footerHint}</div>
      </section>
    </aside>
  );
}
