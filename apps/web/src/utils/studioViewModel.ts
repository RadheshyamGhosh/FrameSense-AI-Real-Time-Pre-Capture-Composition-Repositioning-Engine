import type {
  CaptureDecision,
  CompositionIssue,
  CompositionMetric,
  CompositionResult,
  DiagnosticSample,
  FramingTemplate,
  SceneType,
} from "@framesense/core";
import type { MockPerceptionPreset } from "@framesense/perception";

export type CheckTone = "good" | "warn" | "bad" | "muted";

export interface AdaptiveCheckItem {
  readonly id: string;
  readonly label: string;
  readonly value: string;
  readonly tone: CheckTone;
}

export interface AutoShutterPhaseInfo {
  readonly phaseTag: string;
  readonly title: string;
  readonly description: string;
  readonly holdMs: number;
  readonly holdTargetMs: number;
  readonly segmentsLit: number;
  readonly footerHint: string;
}

export interface TelemetryPoint {
  readonly timestamp: number;
  readonly cameraFps: number;
  readonly uiFps: number;
  readonly processingFps: number;
  readonly endToEndLatencyMs: number;
}

export interface DemoPresetOption {
  readonly value: MockPerceptionPreset;
  readonly indexLabel: string;
  readonly label: string;
  readonly shortLabel: string;
}

export const DEMO_PRESET_CATALOG: readonly DemoPresetOption[] = [
  {
    value: "PERFECT_PORTRAIT",
    indexLabel: "01 / 09",
    label: "Solo Portrait (Optimal)",
    shortLabel: "Optimal",
  },
  {
    value: "CUTOFF_HEADROOM",
    indexLabel: "02 / 09",
    label: "Headroom Cutoff (Tilt Up)",
    shortLabel: "Cutoff",
  },
  {
    value: "EXCESS_HEADROOM",
    indexLabel: "03 / 09",
    label: "Excess Headroom (Tilt Down)",
    shortLabel: "Low Head",
  },
  {
    value: "SUBJECT_TOO_SMALL",
    indexLabel: "04 / 09",
    label: "Subject Too Small (Move Closer)",
    shortLabel: "Too Far",
  },
  {
    value: "SUBJECT_TOO_LARGE",
    indexLabel: "05 / 09",
    label: "Subject Too Large (Step Back)",
    shortLabel: "Too Close",
  },
  {
    value: "TILTED_HORIZON",
    indexLabel: "06 / 09",
    label: "Tilted Horizon (Level Camera)",
    shortLabel: "Tilted",
  },
  {
    value: "GROUP_PHOTO",
    indexLabel: "07 / 09",
    label: "Group Photo (Dual Subjects)",
    shortLabel: "Group",
  },
  {
    value: "LANDSCAPE",
    indexLabel: "08 / 09",
    label: "Coastal Landscape",
    shortLabel: "Landscape",
  },
  {
    value: "EMPTY",
    indexLabel: "09 / 09",
    label: "Empty Frame (No Subject)",
    shortLabel: "Empty",
  },
];

function toneForMetric(
  metric: CompositionMetric | undefined,
  issue: CompositionIssue | undefined,
  acceptableScore: number,
): CheckTone {
  if (issue?.severity === "HIGH") return "bad";
  if (issue) return "warn";
  if (!metric || metric.confidence === 0) return "muted";
  if (metric.score >= acceptableScore) return "good";
  return "warn";
}

function formatMetricCheck(
  type: CompositionMetric["type"],
  label: string,
  composition: CompositionResult,
  acceptableScore: number,
  okText: string,
): AdaptiveCheckItem {
  const metric = composition.metrics.find((m) => m.type === type);
  const issue = composition.issues.find((i) => i.metricType === type);

  if (type === "HORIZON_ALIGNMENT") {
    if (composition.horizonAngleDegrees === undefined) {
      return { id: type, label, value: "Not visible", tone: "muted" };
    }
    const sign = composition.horizonAngleDegrees > 0 ? "+" : "";
    const degText = `${sign}${composition.horizonAngleDegrees.toFixed(1)}° tilt`;
    return {
      id: type,
      label,
      value: issue ? degText : `Level (${composition.horizonAngleDegrees.toFixed(1)}°)`,
      tone: toneForMetric(metric, issue, acceptableScore),
    };
  }

  if (issue) {
    const shortMap: Record<string, string> = {
      HEADROOM_TOO_TIGHT: "Too tight",
      HEADROOM_EXCESSIVE: "Excess space",
      SUBJECT_TOO_SMALL: "Move closer",
      SUBJECT_TOO_LARGE: "Step back",
      PAN_LEFT: "Pan left",
      PAN_RIGHT: "Pan right",
      TILT_UP: "Tilt up",
      TILT_DOWN: "Tilt down",
      NO_SUBJECT: "No subject",
      OFF_BALANCE: "Off grid",
    };
    const concise = (issue.code && shortMap[issue.code]) || `${metric?.score ?? 0}%`;
    return {
      id: type,
      label,
      value: concise,
      tone: toneForMetric(metric, issue, acceptableScore),
    };
  }

  if (!metric || metric.confidence === 0) {
    return { id: type, label, value: "—", tone: "muted" };
  }

  return {
    id: type,
    label,
    value: metric.score >= acceptableScore ? okText : `${metric.score}%`,
    tone: toneForMetric(metric, undefined, acceptableScore),
  };
}

/**
 * Derives scene-adaptive Framing Assistant check rows matching active profile, template, and quality.
 */
export function deriveAdaptiveChecks(
  composition: CompositionResult | null,
  template: FramingTemplate,
  acceptableScore: number,
): readonly AdaptiveCheckItem[] {
  if (!composition) {
    return [
      { id: "rule", label: "Composition", value: "Waiting", tone: "muted" },
      { id: "horizon", label: "Horizon level", value: "Waiting", tone: "muted" },
      { id: "quality", label: "Frame quality", value: "Waiting", tone: "muted" },
    ];
  }

  const profile: SceneType = composition.profile;
  const rows: AdaptiveCheckItem[] = [];

  if (template !== "NONE") {
    rows.push(
      formatMetricCheck("HEADROOM", "Headroom", composition, acceptableScore, "On target"),
    );
    rows.push(
      formatMetricCheck("SUBJECT_SIZE", "Subject scale", composition, acceptableScore, "On target"),
    );
    const tplIssue = composition.issues.find(
      (i) => i.severity === "HIGH" || i.severity === "MEDIUM",
    );
    rows.push({
      id: "TEMPLATE_FIT",
      label: "Template fit",
      value: tplIssue ? "Adjust framing" : "Aligned",
      tone: tplIssue ? (tplIssue.severity === "HIGH" ? "bad" : "warn") : "good",
    });
  } else if (profile === "LANDSCAPE" || profile === "ARCHITECTURE") {
    rows.push(
      formatMetricCheck("RULE_OF_THIRDS", "Thirds alignment", composition, acceptableScore, "On target"),
    );
    rows.push(
      formatMetricCheck("HORIZON_ALIGNMENT", "Horizon level", composition, acceptableScore, "Level"),
    );
    rows.push(
      formatMetricCheck("SYMMETRY", "Visual balance", composition, acceptableScore, "Balanced"),
    );
  } else if (profile === "GROUP") {
    rows.push(
      formatMetricCheck("HEADROOM", "Headroom", composition, acceptableScore, "On target"),
    );
    rows.push(
      formatMetricCheck("SUBJECT_SIZE", "Group scale", composition, acceptableScore, "All fit"),
    );
    rows.push(
      formatMetricCheck("SUBJECT_POSITION", "Group balance", composition, acceptableScore, "Centered"),
    );
  } else {
    rows.push(
      formatMetricCheck("HEADROOM", "Headroom", composition, acceptableScore, "On target"),
    );
    rows.push(
      formatMetricCheck("SUBJECT_SIZE", "Subject scale", composition, acceptableScore, "On target"),
    );
    rows.push(
      formatMetricCheck("RULE_OF_THIRDS", "Framing alignment", composition, acceptableScore, "On target"),
    );
  }

  const quality = composition.frameQuality;
  if (quality) {
    const qLabelMap: Record<string, string> = {
      OPTIMAL: "Optimal",
      LOW_LIGHT: "Low light",
      OVEREXPOSED: "Overexposed",
      BACKLIT: "Backlit",
      BLURRY: "Soft / blurry",
    };
    rows.push({
      id: "FRAME_QUALITY",
      label: "Frame quality",
      value: qLabelMap[quality.status] ?? quality.status,
      tone: quality.status === "OPTIMAL" ? "good" : quality.status === "BLURRY" ? "bad" : "warn",
    });
  }

  return rows;
}

/**
 * Computes the 3-phase Auto-Shutter card presentation from real runtime state.
 */
export function deriveAutoShutterPhase(params: {
  readonly isAutoCapture: boolean;
  readonly captureDecision: CaptureDecision | null;
  readonly countdownSec: number | null;
  readonly isCooldown: boolean;
  readonly stabilityDurationMs: number;
  readonly autoCaptureDelayMs: number;
  readonly autoCaptureCooldownMs: number;
  readonly totalSegments?: number;
}): AutoShutterPhaseInfo {
  const segments = params.totalSegments ?? 8;
  const delaySecText = (params.autoCaptureDelayMs / 1000).toFixed(1).replace(/\.0$/, "");
  const cooldownSecText = (params.autoCaptureCooldownMs / 1000).toFixed(1).replace(/\.0$/, "");
  const footerHint = `Next: ${delaySecText}s countdown → ${cooldownSecText}s cooldown`;

  const progress = Math.min(1, Math.max(0, params.captureDecision?.stabilityProgress ?? 0));
  const holdMs = Math.round(progress * params.stabilityDurationMs);
  const segmentsLit = Math.min(segments, Math.round(progress * segments));

  if (!params.isAutoCapture) {
    return {
      phaseTag: "MANUAL",
      title: params.captureDecision?.ready ? "Ready for shutter" : "Manual shutter",
      description: params.captureDecision?.ready
        ? "Framing locked — press Capture or Space."
        : "Enable Auto-shutter for hands-free capture.",
      holdMs,
      holdTargetMs: params.stabilityDurationMs,
      segmentsLit,
      footerHint,
    };
  }

  if (params.isCooldown) {
    return {
      phaseTag: "PHASE 03 / 03",
      title: "Cooldown pause",
      description: "Resting before next auto shot can arm.",
      holdMs: 0,
      holdTargetMs: params.stabilityDurationMs,
      segmentsLit: 0,
      footerHint,
    };
  }

  if (params.countdownSec !== null) {
    return {
      phaseTag: "PHASE 02 / 03",
      title: `Capturing in ${params.countdownSec}s`,
      description: "Framing locked — look at camera.",
      holdMs: params.stabilityDurationMs,
      holdTargetMs: params.stabilityDurationMs,
      segmentsLit: segments,
      footerHint,
    };
  }

  if (params.captureDecision?.stability === "STABILIZING" || params.captureDecision?.ready) {
    return {
      phaseTag: "PHASE 01 / 03",
      title: "Stabilizing",
      description: "Holding steady before countdown starts.",
      holdMs,
      holdTargetMs: params.stabilityDurationMs,
      segmentsLit,
      footerHint,
    };
  }

  return {
    phaseTag: "PHASE 01 / 03",
    title: "Waiting for framing",
    description: params.captureDecision?.reason ?? "Align subject and horizon to arm.",
    holdMs: 0,
    holdTargetMs: params.stabilityDurationMs,
    segmentsLit: 0,
    footerHint,
  };
}

/**
 * Appends a bounded telemetry snapshot for expanded sparklines.
 */
export function appendTelemetryHistory(
  prev: readonly TelemetryPoint[],
  sample: DiagnosticSample,
  uiFps: number,
  maxPoints = 16,
): readonly TelemetryPoint[] {
  const nextPoint: TelemetryPoint = {
    timestamp: sample.timestamp,
    cameraFps: sample.cameraFps,
    uiFps,
    processingFps: sample.processingFps,
    endToEndLatencyMs: sample.endToEndLatencyMs,
  };
  const combined = [...prev, nextPoint];
  return combined.length > maxPoints ? combined.slice(combined.length - maxPoints) : combined;
}
