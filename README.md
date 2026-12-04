<div align="center">

# FrameSense AI

### Real-Time Pre-Capture Composition & Repositioning Engine

[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](./package.json)
[![React + Vite](https://img.shields.io/badge/React_%2B_Vite-Capture_Studio-61DAFB?style=for-the-badge&logo=react&logoColor=111)](./apps/web)
[![Runtime](https://img.shields.io/badge/Processing-100%25_On--Device-a3e635?style=for-the-badge)](#pipeline-architecture)
[![Node](https://img.shields.io/badge/Node.js-%E2%89%A520.19-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)](#requirements)
[![Tests](https://img.shields.io/badge/Tests-70%2F70_Passing-22c55e?style=for-the-badge)](#quality-gates--verification)
[![Real-Pixel P95](https://img.shields.io/badge/Real--Pixel_P95-0.856_ms-22c55e?style=for-the-badge)](#performance-targets--empirical-benchmarks)

<p>
  <a href="#capture-studio-features">Studio Features</a> •
  <a href="#interactive-guides--presets">Interactive Guides</a> •
  <a href="#pipeline-architecture">Pipeline</a> •
  <a href="#monorepo-architecture">Workspace</a> •
  <a href="#getting-started">Quick Start</a> •
  <a href="#performance-targets--empirical-benchmarks">Benchmarks</a>
</p>

</div>

**FrameSense AI** is a laptop-first, real-time photographic composition assistant running **100% on-device** inside the browser. It evaluates live webcam or synthetic demo feeds _before_ you press the shutter—delivering an interactive AR viewfinder, scene-adaptive scorecards, spoken voice coaching, synthesized audio chimes, haptic cues, hardware/digital lens controls, and a phased auto-shutter controller.

> [!NOTE]
> **Privacy & Determinism First:** Zero camera frames leave your device. Real-pixel perception, horizon estimation, composition scoring, and anti-flicker guidance run off the main thread in a dedicated Web Worker using zero-copy transferable `ImageBitmap` buffers.

---

## Capture Studio Features

- **Dark-First Capture Studio UI (`60 FPS` UI / `15 FPS` Worker Analysis):** Split viewfinder + sticky **Framing Assistant** sidebar with live `0–100` Composition Score (`STANDBY`, `ADJUSTING`, `GOOD`, `OPTIMAL`), top source/framing toolbar, bottom capture dock, and an expandable **Live Diagnostics** footer drawer.
- **Off-Main-Thread Worker Pipeline:** [`FrameSampler`](./packages/camera/src/sampler.ts) captures viewport-cropped frames into transferable `ImageBitmap` buffers handled by [`PipelineWorkerBridge`](./packages/camera/src/worker-bridge.ts) with generation-guarded `reset()` handling.
- **Stabilized Real-Pixel Perception:** [`RealPerceptionAdapter`](./packages/perception/src/real-adapter.ts) + [`PipelineProcessor`](./packages/perception/src/pipeline.ts) combine proximity-merged face/subject cluster detection, portrait-excluded collinear horizon regression (`detectHorizonFromPixels`), brightness/blur quality checks, `3-of-5` frame temporal scene hysteresis, and EMA coordinate/angle smoothing.
- **Context-Adaptive Composition Engine:** Evaluates Rule of Thirds, headroom, subject scale, horizon tilt, subject position, visual symmetry, and negative space across `PORTRAIT`, `GROUP`, `LANDSCAPE`, `ARCHITECTURE`, `FOOD`, and `AUTO` scene profiles.
- **3-Phase Intelligent Auto-Shutter:** Configured via [`configs/guidance/default.json`](./configs/guidance/default.json) — tracks stability hold (`750 ms` dwell) → countdown (`2500 ms` delay) → post-capture cooldown (`4000 ms`) with an 8-segment live progress bar so captures wait cleanly for level, unblurred, well-framed moments.
- **Hardware & Digital Lens Controls:** Device switcher, smart front-camera vs. rear/external-camera mirroring, resolution switching (`720p`, `1080p`, `4K`) with recovery, zoom (`1.0x+` hardware or digital fallback synchronized across preview, perception crops, and final JPEG export), and exposure compensation (`EV`).
- **Dual Input Sources + 9 Demo Scenarios:** Instant toggle between live `getUserMedia` **Webcam** feeds and the deterministic **Demo** generator with 9 interactive presets (`01 / 09` – `09 / 09`) for offline development and regression testing.
- **Multimodal Coaching & Session Gallery:** Web Speech API voice announcements, synthesized confirmation chime, `navigator.vibrate` haptics, **Best Take** session history review, and one-click JPEG downloads.

---

## Interactive Guides & Presets

Expand any panel below to inspect the built-in presets, framing templates, controls, and package map directly on GitHub:

<details>
<summary><strong>1. Demo Mode Scenarios (01 / 09 through 09 / 09)</strong> — Click to expand</summary>

| Index     | Preset ID           | Studio Label                    | Primary Coaching Scenario                        |
| :-------- | :------------------ | :------------------------------ | :----------------------------------------------- |
| `01 / 09` | `PERFECT_PORTRAIT`  | Solo Portrait (Optimal)         | Balanced solo portrait hitting optimal framing   |
| `02 / 09` | `CUTOFF_HEADROOM`   | Headroom Cutoff (Tilt Up)       | Subject head clipped near upper frame edge       |
| `03 / 09` | `EXCESS_HEADROOM`   | Excess Headroom (Tilt Down)     | Too much empty space above subject               |
| `04 / 09` | `SUBJECT_TOO_SMALL` | Subject Too Small (Move Closer) | Under-filled frame requiring closer distance     |
| `05 / 09` | `SUBJECT_TOO_LARGE` | Subject Too Large (Step Back)   | Over-filled frame requiring step back            |
| `06 / 09` | `TILTED_HORIZON`    | Tilted Horizon (Level Camera)   | Horizon roll tilt requiring camera leveling      |
| `07 / 09` | `GROUP_PHOTO`       | Group Photo (Dual Subjects)     | Two-subject horizontal framing balance           |
| `08 / 09` | `LANDSCAPE`         | Coastal Landscape               | Horizon alignment + negative space evaluation    |
| `09 / 09` | `EMPTY`             | Empty Frame (No Subject)        | Fallback cue when no primary subject is detected |

</details>

<details>
<summary><strong>2. Framing Templates, Scene Profiles & Aspect Ratios</strong> — Click to expand</summary>

- **Framing Templates (`T` to cycle):**
  - `NONE` (`Template: Off`) — Standard AR viewfinder
  - `PASSPORT_ID` (`Template: ID Oval`) — Biometric / passport oval head alignment guide
  - `HEADSHOT_PRO` (`Template: Headshot`) — Studio portrait / profile headshot bounds
  - `CREATOR_TALKING_HEAD` (`Template: Creator`) — Desk talking-head framing zone
- **Scene Profiles:** `Auto`, `Portrait`, `Group`, `Landscape`, `Architecture`, `Food`
- **Aspect Ratio Crops:** `Full` (`VIEWPORT`), `16:9`, `4:3`, `1:1`, `9:16`

</details>

<details>
<summary><strong>3. Keyboard Shortcuts & Studio Controls</strong> — Click to expand</summary>

| Key     | Action                                                  | Scope                                           |
| :------ | :------------------------------------------------------ | :---------------------------------------------- |
| `Space` | Trigger manual photo capture                            | Active viewfinder stream                        |
| `A`     | Arm / disarm **Auto-Shutter**                           | Active stream (even while Photo Review is open) |
| `G`     | Toggle Rule of Thirds overlay grid                      | Active viewfinder stream                        |
| `M`     | Mute / unmute Voice Coaching                            | Active viewfinder stream                        |
| `T`     | Cycle **Framing Templates**                             | Active viewfinder stream                        |
| `I`     | Open / collapse **Live Diagnostics** drawer             | Active viewfinder stream                        |
| `Esc`   | Close active modal, lens popover, or diagnostics drawer | Global                                          |

</details>

<details>
<summary><strong>4. Monorepo Workspace Explorer</strong> — Click to expand</summary>

| Workspace / Directory     | Responsibility                                                                      | Path                                                                         |
| :------------------------ | :---------------------------------------------------------------------------------- | :--------------------------------------------------------------------------- |
| `@framesense/web`         | React + TypeScript + Vite Capture Studio & AR Viewfinder                            | [`apps/web`](./apps/web)                                                     |
| `@framesense/camera`      | `CameraManager`, `FrameSampler`, `SyntheticCameraSource`, `PipelineWorkerBridge`    | [`packages/camera`](./packages/camera)                                       |
| `@framesense/composition` | Rule of Thirds, headroom, tilt, symmetry scoring & scene profiles                   | [`packages/composition`](./packages/composition)                             |
| `@framesense/config`      | Typed runtime configuration schemas and loader                                      | [`packages/config`](./packages/config)                                       |
| `@framesense/core`        | Domain contracts, normalized geometry math & crop projection                        | [`packages/core`](./packages/core)                                           |
| `@framesense/feedback`    | Web Speech announcer, synthesized audio chime, haptics & diagnostics                | [`packages/feedback`](./packages/feedback)                                   |
| `@framesense/guidance`    | Anti-flicker state machine, hysteresis & 3-phase auto-shutter tracker               | [`packages/guidance`](./packages/guidance)                                   |
| `@framesense/perception`  | `RealPerceptionAdapter`, horizon gradient regression, temporal stabilizer & presets | [`packages/perception`](./packages/perception)                               |
| **Configs & Docs**        | Tunable JSON configs (`composition`, `guidance`, `inference`, `performance`)        | [`configs/`](./configs) • [`docs/configuration.md`](./docs/configuration.md) |
| **Benchmarks & Rules**    | Latency/throughput benchmark suite & architectural engineering rules                | [`benchmarks/`](./benchmarks) • [`AGENTS.md`](./AGENTS.md)                   |

</details>

---

## Pipeline Architecture

```mermaid
flowchart TD
    Source["Camera Stream (getUserMedia) / SyntheticCameraSource (9 Presets)"] --> Sampler["FrameSampler (Zero-Copy ImageBitmap + Aspect/Zoom Crop)"]
    Sampler -->|"Transferable ImageBitmap + Generation Guard"| Worker["Dedicated Web Worker Runtime"]

    subgraph Worker["Web Worker Runtime (Off Main Thread)"]
        direction TB
        P1["1. Perception Adapter\nRealPerceptionAdapter / MockPerceptionAdapter\n(Cluster Merging + Portrait-Excluded Horizon + 3-of-5 Scene Smoothing)"]
        P2["2. Composition Engine\n(Rule of Thirds, Headroom, Scale, Horizon Tilt, Symmetry, Templates)"]
        P3["3. Guidance State Machine\n(Anti-Flicker Hysteresis, Repetition Cap, 750ms Stability Hold)"]
        P1 --> P2 --> P3
    end

    Worker -->|"PipelineResult"| UI["React Capture Studio UI"]
    UI --> Viewfinder["Viewfinder AR Canvas\n(Thirds Grid, Horizon Bar, Headroom / Template Guides)"]
    UI --> Assistant["Framing Assistant Sidebar\n(0-100 Score, Scene-Adaptive Checks, 3-Phase Auto-Shutter)"]
    UI --> Feedback["Multimodal Feedback\n(Web Speech Voice, Audio Chime, Haptics)"]
    UI --> Review["Photo Review Modal & Session Gallery\n(Best Take Badge, History, JPEG Download)"]
```

---

## Monorepo Architecture

Organized into strict layered packages governed by [`AGENTS.md`](./AGENTS.md):

```text
apps/
  web/                  React + TypeScript + Vite Capture Studio application
packages/
  camera/               Webcam manager, frame sampler, synthetic source, worker bridge
  composition/          Rule of Thirds, headroom, horizon tilt, symmetry & templates
  config/               Typed JSON configuration schemas and loader
  core/                 Shared domain contracts, coordinate math & crop projection
  feedback/             Voice announcer, Web Audio chime, haptics & diagnostics telemetry
  guidance/             Actionable guidance resolver, stability & auto-shutter FSM
  perception/           Real-pixel skin/cluster detector, horizon estimator & temporal stabilizer
benchmarks/             Latency (P50/P95/P99) and throughput verification suite
configs/                Production JSON configs (composition, guidance, inference, performance)
docs/                   Configuration and system documentation
```

---

## Requirements

- **Node.js**: `20.19.0` or newer
- **npm**: `10.0.0` or newer
- Modern evergreen browser supporting `Canvas`, `Web Workers`, and `getUserMedia` (Chrome, Edge, Firefox, Safari)

---

## Getting Started

### 1. Install Dependencies

```sh
npm install
```

### 2. Run the Development Server

```sh
npm run dev
```

Open **[http://localhost:5173](http://localhost:5173)** in your browser to launch the Capture Studio.

> [!TIP]
> No webcam attached or testing headlessly? Click **Demo** in the top source bar (or open Settings) to cycle through all **9 interactive Demo Presets** with real AR overlays, voice coaching, and Auto-Shutter simulation.

### 3. Build for Production

```sh
npm run build
```

---

## Quality Gates & Verification

FrameSense AI enforces strict TypeScript compilation, ESLint rules, zero-skip unit tests (`70/70` passing across all workspaces), and performance budget verification:

```sh
npm run typecheck   # Strict TypeScript check across all 8 workspaces
npm run lint        # ESLint zero-error/zero-warning gate across all workspaces
npm run test        # Run all 70 unit tests (web, camera, composition, config, feedback, guidance, perception)
npm run benchmark   # Run logic + real-pixel latency & throughput benchmark suite
```

---

## Performance Targets & Empirical Benchmarks

Measured via `npm run benchmark` ([`benchmarks/pipeline.benchmark.mjs`](./benchmarks/pipeline.benchmark.mjs)) against [`configs/performance/default.json`](./configs/performance/default.json) budgets:

| Stage / Metric                                                   | Target Budget   | Measured Observed                   | Throughput               | Status   |
| :--------------------------------------------------------------- | :-------------- | :---------------------------------- | :----------------------- | :------- |
| **Camera Feed Budget**                                           | `30 FPS`        | `30 FPS`                            | —                        | **PASS** |
| **Worker Processing Budget**                                     | `15 FPS`        | `15 FPS`                            | —                        | **PASS** |
| **Composition Engine** (`@framesense/composition`)               | —               | `0.005 ms` Mean \| `0.006 ms` P95   | `~200,000 evals/sec`     | **PASS** |
| **Guidance State Machine** (`@framesense/guidance`)              | —               | `0.001 ms` Mean \| `0.001 ms` P95   | `~1,000,000 updates/sec` | **PASS** |
| **Horizon Tilt Estimator** (`@framesense/perception`)            | —               | `0.03 ms` Mean \| `0.156 ms` P95    | `~33,333 frames/sec`     | **PASS** |
| **Logic Pipeline** (`MockPerceptionAdapter`)                     | `<= 75 ms`      | `0.01 ms` Mean \| `0.009 ms` P95    | `~100,000 FPS`           | **PASS** |
| **Real-Pixel Inference** (`RealPerceptionAdapter 240x160`)       | `<= 75 ms` P95  | **`0.856 ms` P95** (`0.65 ms` Mean) | `~1,538 FPS`             | **PASS** |
| **Real-Pixel End-to-End** (`240x160` -> Composition -> Guidance) | `<= 150 ms` P99 | **`4.734 ms` P99**                  | `~1,538 FPS`             | **PASS** |

---

## License

`UNLICENSED` — see [`LICENSE`](./LICENSE) placeholder until final license selection.
