import { evaluateComposition } from "@framesense/composition";
import type { FrameSenseConfig } from "@framesense/config";
import type {
  BoundingBox,
  CameraFrame,
  CompositionContext,
  PerceptionResult,
} from "@framesense/core";
import { createGuidanceEngine } from "@framesense/guidance";
import type {
  PerceptionAdapter,
  PerceptionProcessOptions,
  PipelineExecutionResult,
} from "./types.js";

function projectBoxToCrop(box: BoundingBox, crop: BoundingBox): BoundingBox | null {
  const cw = Math.max(0.01, crop.width);
  const ch = Math.max(0.01, crop.height);
  const x0 = (box.x - crop.x) / cw;
  const y0 = (box.y - crop.y) / ch;
  const x1 = (box.x + box.width - crop.x) / cw;
  const y1 = (box.y + box.height - crop.y) / ch;

  if (x1 <= 0 || x0 >= 1 || y1 <= 0 || y0 >= 1) {
    return null;
  }

  const clampedX0 = Math.max(0, Math.min(1, x0));
  const clampedY0 = Math.max(0, Math.min(1, y0));
  const clampedX1 = Math.max(0, Math.min(1, x1));
  const clampedY1 = Math.max(0, Math.min(1, y1));

  return {
    x: Number(clampedX0.toFixed(3)),
    y: Number(clampedY0.toFixed(3)),
    width: Number(Math.max(0, clampedX1 - clampedX0).toFixed(3)),
    height: Number(Math.max(0, clampedY1 - clampedY0).toFixed(3)),
  };
}

function projectPerceptionToCrop(
  perception: PerceptionResult,
  crop: BoundingBox | undefined,
): PerceptionResult {
  if (
    !crop ||
    (crop.x <= 0.002 && crop.y <= 0.002 && crop.width >= 0.996 && crop.height >= 0.996)
  ) {
    return perception;
  }

  const faces = perception.faces.flatMap((face) => {
    const projected = projectBoxToCrop(face.boundingBox, crop);
    return projected ? [{ ...face, boundingBox: projected }] : [];
  });

  const detections = perception.detections.flatMap((det) => {
    const projected = projectBoxToCrop(det.boundingBox, crop);
    return projected ? [{ ...det, boundingBox: projected }] : [];
  });

  return {
    ...perception,
    faces,
    detections,
  };
}

export interface PipelineProcessorOptions {
  readonly adapter: PerceptionAdapter;
  readonly config: FrameSenseConfig;
}

export class PipelineProcessor {
  private readonly adapter: PerceptionAdapter;
  private readonly config: FrameSenseConfig;
  private readonly guidanceEngine: ReturnType<typeof createGuidanceEngine>;
  private sceneHistory: Array<NonNullable<PerceptionResult["scene"]>["type"]> = [];
  private activeSceneType: NonNullable<PerceptionResult["scene"]>["type"] | null = null;
  private smoothedPrimaryFace: BoundingBox | null = null;
  private smoothedHorizonAngle: number | null = null;

  constructor(options: PipelineProcessorOptions) {
    this.adapter = options.adapter;
    this.config = options.config;
    this.guidanceEngine = createGuidanceEngine({
      config: options.config.guidance,
      acceptableScore: options.config.composition.minimumAcceptableScore,
    });
  }

  /**
   * Executes the full pipeline for a camera frame:
   * CameraFrame -> Perception -> Composition -> Guidance -> Capture Decision
   */
  public async processFrame(
    frame: CameraFrame,
    options?: PerceptionProcessOptions,
  ): Promise<PipelineExecutionResult> {
    const startTime = performance.now();

    // 1. Perception & active crop/zoom projection
    const infCfg = this.config.inference;
    const rawPerception = await this.adapter.processFrame(frame, {
      ...options,
      horizonContrastThresholdDefault:
        options?.horizonContrastThresholdDefault ?? infCfg.horizonContrastThresholdDefault,
      horizonContrastThresholdWithFaces:
        options?.horizonContrastThresholdWithFaces ?? infCfg.horizonContrastThresholdWithFaces,
      qualityThresholds: options?.qualityThresholds ?? {
        lowLightThreshold: infCfg.lowLightThreshold,
        overexposedThreshold: infCfg.overexposedThreshold,
        clippedHighlightRatio: infCfg.clippedHighlightRatio,
        backlitSubjectThreshold: infCfg.backlitSubjectThreshold,
        backlitDeltaThreshold: infCfg.backlitDeltaThreshold,
        blurSharpnessThreshold: infCfg.blurSharpnessThreshold,
        blurMaxEdgeThreshold: infCfg.blurMaxEdgeThreshold,
      },
    });
    const croppedPerception = projectPerceptionToCrop(rawPerception, options?.cropRegion);
    const perception = this.stabilizePerception(croppedPerception);
    const inferenceLatencyMs = Number((performance.now() - startTime).toFixed(2));

    // 2. Composition
    const compositionContext: CompositionContext = {
      frameId: frame.frameId,
      timestamp: frame.timestamp,
      frame: {
        width: frame.width,
        height: frame.height,
      },
      perception,
      scene: perception.scene?.type,
      template: options?.template,
    };

    const guidanceStart = performance.now();
    const composition = evaluateComposition(compositionContext, {
      config: this.config.composition,
      profileOverride: options?.profileOverride ?? perception.scene?.type,
      template: options?.template,
    });

    // 3. Guidance & Capture Decision
    const guidanceOutput = this.guidanceEngine.update(composition);
    const guidanceLatencyMs = Number((performance.now() - guidanceStart).toFixed(2));

    const processingTimeMs = Number((performance.now() - startTime).toFixed(2));

    return {
      frameId: frame.frameId,
      timestamp: frame.timestamp,
      perception,
      composition,
      guidance: guidanceOutput.guidance,
      capture: guidanceOutput.capture,
      processingTimeMs,
      inferenceLatencyMs,
      guidanceLatencyMs,
    };
  }

  public reset(): void {
    this.guidanceEngine.reset();
    this.sceneHistory = [];
    this.activeSceneType = null;
    this.smoothedPrimaryFace = null;
    this.smoothedHorizonAngle = null;
  }

  /**
   * Applies short-window scene consensus and light EMA smoothing on live streams
   * so minor frame noise does not auto-flip scene modes or flicker reticles.
   */
  private stabilizePerception(perception: PerceptionResult): PerceptionResult {
    const rawType = perception.scene?.type ?? "UNKNOWN";
    this.sceneHistory.push(rawType);
    if (this.sceneHistory.length > 5) {
      this.sceneHistory.shift();
    }

    if (this.activeSceneType === null) {
      this.activeSceneType = rawType;
    } else if (rawType !== this.activeSceneType) {
      const candidateVotes = this.sceneHistory.filter((t) => t === rawType).length;
      if (candidateVotes >= 3) {
        this.activeSceneType = rawType;
        this.smoothedPrimaryFace = null;
      }
    }

    let faces = perception.faces;
    if (faces.length === 1) {
      const box = faces[0].boundingBox;
      if (this.smoothedPrimaryFace) {
        const dx = Math.abs(box.x - this.smoothedPrimaryFace.x);
        const dy = Math.abs(box.y - this.smoothedPrimaryFace.y);
        if (dx < 0.15 && dy < 0.15) {
          const alpha = 0.45;
          const lerp = (prev: number, next: number) => Number((prev + (next - prev) * alpha).toFixed(3));
          const smoothedBox: BoundingBox = {
            x: lerp(this.smoothedPrimaryFace.x, box.x),
            y: lerp(this.smoothedPrimaryFace.y, box.y),
            width: lerp(this.smoothedPrimaryFace.width, box.width),
            height: lerp(this.smoothedPrimaryFace.height, box.height),
          };
          this.smoothedPrimaryFace = smoothedBox;
          faces = [{ ...faces[0], boundingBox: smoothedBox }];
        } else {
          this.smoothedPrimaryFace = box;
        }
      } else {
        this.smoothedPrimaryFace = box;
      }
    } else {
      this.smoothedPrimaryFace = null;
    }

    let horizon = perception.horizon;
    if (horizon?.detected && horizon.angleDegrees !== undefined) {
      if (
        this.smoothedHorizonAngle !== null &&
        Math.abs(horizon.angleDegrees - this.smoothedHorizonAngle) < 12
      ) {
        const smoothedAngle = Number(
          (this.smoothedHorizonAngle + (horizon.angleDegrees - this.smoothedHorizonAngle) * 0.4).toFixed(2),
        );
        this.smoothedHorizonAngle = smoothedAngle;
        horizon = { ...horizon, angleDegrees: smoothedAngle };
      } else {
        this.smoothedHorizonAngle = horizon.angleDegrees;
      }
    } else {
      this.smoothedHorizonAngle = null;
    }

    const stabilizedScene =
      perception.scene && this.activeSceneType
        ? { ...perception.scene, type: this.activeSceneType }
        : perception.scene;

    return {
      ...perception,
      faces,
      horizon,
      scene: stabilizedScene,
    };
  }
}
