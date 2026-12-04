# FrameSense AI — System Architecture

This document outlines the layered workspace structure, off-main-thread Web Worker dataflow, and module boundaries enforced across FrameSense AI (see [AGENTS.md](../AGENTS.md) and [Configuration Reference](./configuration.md)).

---

## 1. Layered Monorepo Design

```mermaid
flowchart BT
    Core["@framesense/core\nShared types, contracts, normalized geometry"]
    Config["@framesense/config\nValidated runtime schemas & defaults"]
    Perception["@framesense/perception\nRealPerceptionAdapter, MockPerceptionAdapter,\nhorizon estimator, temporal stabilizer"]
    Composition["@framesense/composition\nRule of Thirds, headroom, scale, tilt,\nsymmetry, templates & scene profiles"]
    Guidance["@framesense/guidance\nHysteresis, persistence, repetition cap,\n3-phase auto-shutter stability tracker"]
    Feedback["@framesense/feedback\nVoiceAnnouncer, SoundController,\nHapticController, DiagnosticsCollector"]
    Camera["@framesense/camera\nCameraManager, FrameSampler,\nSyntheticCameraSource, PipelineWorkerBridge"]
    Web["@framesense/web\nReact Capture Studio UI, AR Viewfinder,\nWeb Worker entry, hooks"]

    Config --> Core
    Perception --> Core
    Composition --> Core
    Composition --> Config
    Guidance --> Core
    Guidance --> Config
    Feedback --> Core
    Camera --> Core
    Web --> Camera
    Web --> Composition
    Web --> Config
    Web --> Core
    Web --> Feedback
    Web --> Guidance
    Web --> Perception
```

### Architectural Invariants

- **UI / Domain Separation:** React components (`Viewfinder`, `FramingAssistantPanel`, `CameraControlsPopover`, `DiagnosticsBar`, `PhotoReviewModal`) consume typed view models and state hooks without embedding composition or perception math.
- **Adapter Isolation:** Vision detection (`RealPerceptionAdapter` for real camera pixels and `MockPerceptionAdapter` for deterministic preset scenes) emits normalized `PerceptionFrame` objects consumed identically by downstream evaluators.
- **Main-Thread Protection:** Frame downsampling (`FrameSampler`) transfers zero-copy `ImageBitmap` buffers into `apps/web/src/pipeline.worker.ts` via `PipelineWorkerBridge`, keeping the React viewfinder responsive at `60 FPS` while analysis paces around `15 FPS`.

---

## 2. End-to-End Frame Lifecycle

1. **Ingestion & Crop Projection (`@framesense/camera`)**
   - `CameraManager` manages `getUserMedia` tracks, device selection, front vs. rear mirroring flags, resolution fallback/recovery (`720p`, `1080p`, `4K`), and hardware constraints (`zoom`, `exposureCompensation`).
   - `FrameSampler` computes the synchronized viewport/aspect-ratio cover crop (`computeAspectCropRect`) combined with digital zoom, emitting transferable `ImageBitmap` frames at target processing FPS while dropping `0x0` unready frames.
   - `PipelineWorkerBridge` tags requests with a monotonically increasing generation ID (`resetGeneration`) so stale frames in flight during a source switch or reset are discarded safely.

2. **Off-Thread Processing (`@framesense/perception` → `@framesense/composition` → `@framesense/guidance`)**
   - **Perception (`PipelineProcessor`):**
     - Runs skin/subject cluster detection (`detectFaceClusters` with proximity merging and relative area filtering `>= 0.35 * primaryArea`), portrait-excluded collinear horizon regression (`detectHorizonFromPixels`), and brightness/blur quality checks (`evaluateFrameQuality`).
     - Stabilizes live webcam jitter via `3-of-5` frame temporal scene voting plus EMA smoothing on single-face bounds and horizon tilt angles.
     - Projects detections cleanly into active aspect-ratio and digital-zoom crop coordinates (`projectPerceptionToCrop`).
   - **Composition (`evaluateComposition`):** Evaluates Rule of Thirds, headroom, subject size/scale, horizon tilt, subject position/symmetry, negative space, and active framing templates (`PASSPORT_ID`, `HEADSHOT_PRO`, `CREATOR_TALKING_HEAD`) weighted by scene profile.
   - **Guidance & Auto-Shutter (`DynamicGuidanceEngine`):** Applies confidence filtering (`minimumGuidanceConfidence`), cooldowns, persistence windows, and `3`-phase Auto-Shutter timing (`750 ms` stability hold → `2500 ms` delay countdown → `4000 ms` post-capture cooldown).

3. **UI Rendering & Multimodal Feedback (`@framesense/web`, `@framesense/feedback`)**
   - `useCameraPipeline` synchronizes rendered AR canvas guides, scorecards, **Session Gallery** takes (marking **Best Take**), and `FeedbackDispatcher` (`VoiceAnnouncer`, `SoundController` Web Audio chime, `HapticController`).
   - `DiagnosticsCollector` tracks rolling camera/UI/worker FPS and P95/P99 latency compliance in the expandable `DiagnosticsBar`.
