import type { CompositionConfig } from "@framesense/config";
import type { SceneType } from "@framesense/core";
import type { MetricEvaluationResult, PrimarySubject } from "../types.js";

/**
 * Evaluates subject positioning and horizontal symmetry balance.
 */
export function evaluateSymmetryAndPosition(
  subject: PrimarySubject,
  scene: SceneType,
  config: CompositionConfig,
): { position: MetricEvaluationResult; symmetry: MetricEvaluationResult } {
  if (subject.source === "FRAME_CENTER" && subject.confidence === 0) {
    return {
      position: {
        metric: {
          type: "SUBJECT_POSITION",
          score: 50,
          confidence: 0,
          explanation: "No subject detected to evaluate position.",
        },
      },
      symmetry: {
        metric: {
          type: "SYMMETRY",
          score: 50,
          confidence: 0,
          explanation: "No subject detected to evaluate symmetry.",
        },
      },
    };
  }

  const { x, width } = subject.boundingBox;
  const centerX = x + width / 2;
  const centerOffset = Math.abs(centerX - 0.5);

  // Symmetry scoring
  // Distance from center line: 0 is perfect symmetry, > 0.25 is asymmetric
  const symmetryPenalty = Math.min(1, centerOffset / 0.25);
  const symmetryScore = Math.max(0, Math.round(100 * (1 - symmetryPenalty)));

  // Position scoring depends on scene profile without discontinuous mid-frame cliffs:
  // Centered profiles (Architecture, Group) peak at x = 0.5;
  // Portraits allow centered OR vertical thirds (1/3, 0.5, 2/3) smoothly matching Rule of Thirds.
  let positionScore: number;
  let positionIssue;

  if (scene === "ARCHITECTURE" || scene === "GROUP") {
    positionScore = symmetryScore;
    if (positionScore < config.minimumAcceptableScore) {
      positionIssue = {
        code: (centerX < 0.5 ? "PAN_LEFT" : "PAN_RIGHT") as "PAN_LEFT" | "PAN_RIGHT",
        metricType: "SUBJECT_POSITION" as const,
        severity: "LOW" as const,
        message:
          centerX < 0.5
            ? "Subject is too far left of center. Pan camera left."
            : "Subject is too far right of center. Pan camera right.",
      };
    }
  } else {
    const anchors = scene === "PORTRAIT" ? [1 / 3, 0.5, 2 / 3] : [1 / 3, 2 / 3];
    const distToAnchor = Math.min(...anchors.map((target) => Math.abs(centerX - target)));
    const anchorSpan = scene === "PORTRAIT" ? 0.25 : 0.2;
    const anchorPenalty = Math.min(1, distToAnchor / anchorSpan);
    positionScore = Math.max(0, Math.round(100 * (1 - anchorPenalty)));
    if (positionScore < config.minimumAcceptableScore) {
      positionIssue = {
        code: (centerX < 0.5 ? "PAN_LEFT" : "PAN_RIGHT") as "PAN_LEFT" | "PAN_RIGHT",
        metricType: "SUBJECT_POSITION" as const,
        severity: (centerOffset > 0.3 ? "MEDIUM" : "LOW") as "MEDIUM" | "LOW",
        message:
          centerX < 0.5
            ? "Subject sits too far left. Pan camera left toward a grid line."
            : "Subject sits too far right. Pan camera right toward a grid line.",
      };
    }
  }

  return {
    position: {
      metric: {
        type: "SUBJECT_POSITION",
        score: positionScore,
        confidence: subject.confidence,
        errorMagnitude: centerOffset,
        explanation: `Subject center is ${(centerX * 100).toFixed(1)}% across frame.`,
      },
      issue: positionIssue,
    },
    symmetry: {
      metric: {
        type: "SYMMETRY",
        score: symmetryScore,
        confidence: subject.confidence,
        errorMagnitude: centerOffset,
        explanation:
          symmetryScore >= config.excellentScore
            ? "Frame exhibits strong visual balance."
            : `Horizontal symmetry offset is ${(centerOffset * 100).toFixed(1)}%.`,
      },
    },
  };
}
