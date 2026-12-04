import type { BoundingBox, Point2D } from "../geometry";
import type { FrameQualityMetrics, PerceptionResult, SceneType } from "../perception";

export type FramingTemplate =
  | "NONE"
  | "PASSPORT_ID"
  | "HEADSHOT_PRO"
  | "CREATOR_TALKING_HEAD";

export interface FrameDimensions {
  readonly width: number;
  readonly height: number;
}

export interface CompositionContext {
  readonly frameId: string;
  readonly timestamp: number;
  readonly frame: FrameDimensions;
  readonly perception: PerceptionResult;
  readonly scene?: SceneType;
  readonly template?: FramingTemplate;
}

export type CompositionMetricType =
  | "RULE_OF_THIRDS"
  | "HEADROOM"
  | "SUBJECT_POSITION"
  | "SUBJECT_SIZE"
  | "HORIZON_ALIGNMENT"
  | "SYMMETRY"
  | "NEGATIVE_SPACE";

export interface CompositionMetric {
  readonly type: CompositionMetricType;
  readonly score: number;
  readonly confidence: number;
  readonly errorMagnitude?: number;
  readonly explanation?: string;
}

export type CompositionIssueCode =
  | "HEADROOM_TOO_TIGHT"
  | "HEADROOM_EXCESSIVE"
  | "SUBJECT_TOO_SMALL"
  | "SUBJECT_TOO_LARGE"
  | "HORIZON_TILT_CW"
  | "HORIZON_TILT_CCW"
  | "NO_SUBJECT"
  | "PAN_LEFT"
  | "PAN_RIGHT"
  | "TILT_UP"
  | "TILT_DOWN"
  | "OFF_BALANCE";

export interface CompositionIssue {
  readonly code?: CompositionIssueCode;
  readonly metricType: CompositionMetricType;
  readonly severity: "LOW" | "MEDIUM" | "HIGH";
  readonly message: string;
}

export interface CompositionResult {
  readonly frameId: string;
  readonly timestamp: number;
  readonly overallScore: number;
  readonly metrics: readonly CompositionMetric[];
  readonly issues: readonly CompositionIssue[];
  readonly profile: SceneType;
  /** Active studio/biometric template when selected. */
  readonly template?: FramingTemplate;
  /** Primary tracked subject box in normalized 0..1 coordinates (when detected). */
  readonly primarySubjectBounds?: BoundingBox;
  /** Individual subject bounds when multiple subjects (e.g. GROUP) are detected. */
  readonly subjectBoxes?: readonly BoundingBox[];
  /** Visual focal point (e.g. eye-line) in normalized 0..1 coordinates (when detected). */
  readonly primaryFocalPoint?: Point2D;
  /** Signed horizon tilt angle in degrees (when detected). */
  readonly horizonAngleDegrees?: number;
  /** Deterministic lighting, exposure, and motion-blur assessment. */
  readonly frameQuality?: FrameQualityMetrics;
}
