import { useCallback, useEffect, useRef, useState } from "react";
import type { AspectRatioPreset } from "@framesense/camera";
import type { FramingTemplate } from "@framesense/core";
import type { MockPerceptionPreset } from "@framesense/perception";
import "./App.css";
import { CameraControlsPopover } from "./components/CameraControlsPopover.js";
import { DiagnosticsBar } from "./components/DiagnosticsBar.js";
import { FramingAssistantPanel } from "./components/FramingAssistantPanel.js";
import {
  ApertureIcon,
  CameraIcon,
  ChimeIcon,
  DirectionIcon,
  GalleryIcon,
  GridIcon,
  HapticsIcon,
  SettingsIcon,
  SimIcon,
  VoiceOffIcon,
  VoiceOnIcon,
} from "./components/Icons.js";
import { PhotoReviewModal } from "./components/PhotoReviewModal.js";
import { SettingsModal, type SceneModeSelection } from "./components/SettingsModal.js";
import { Viewfinder } from "./components/Viewfinder.js";
import { useCameraPipeline } from "./hooks/useCameraPipeline.js";
import { DEMO_PRESET_CATALOG } from "./utils/studioViewModel.js";

const SCENE_OPTIONS: { value: SceneModeSelection; label: string }[] = [
  { value: "AUTO", label: "Auto" },
  { value: "PORTRAIT", label: "Portrait" },
  { value: "GROUP", label: "Group" },
  { value: "LANDSCAPE", label: "Landscape" },
  { value: "ARCHITECTURE", label: "Architecture" },
  { value: "FOOD", label: "Food" },
];

const ASPECT_OPTIONS: { value: AspectRatioPreset; label: string }[] = [
  { value: "VIEWPORT", label: "Full" },
  { value: "16:9", label: "16:9" },
  { value: "4:3", label: "4:3" },
  { value: "1:1", label: "1:1" },
  { value: "9:16", label: "9:16" },
];

const TEMPLATE_OPTIONS: { value: FramingTemplate; label: string }[] = [
  { value: "NONE", label: "Template: Off" },
  { value: "PASSPORT_ID", label: "Template: ID Oval" },
  { value: "HEADSHOT_PRO", label: "Template: Headshot" },
  { value: "CREATOR_TALKING_HEAD", label: "Template: Creator" },
];

const TEMPLATE_CYCLE_ORDER: FramingTemplate[] = [
  "NONE",
  "PASSPORT_ID",
  "HEADSHOT_PRO",
  "CREATOR_TALKING_HEAD",
];

export function App() {
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const [showSettings, setShowSettings] = useState(false);
  const [showDiagnostics, setShowDiagnostics] = useState(false);
  const [showCameraControls, setShowCameraControls] = useState(false);
  const [showGrid, setShowGrid] = useState(true);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [hapticsEnabled, setHapticsEnabled] = useState(true);

  const {
    cameraStatus,
    cameraError,
    activeDeviceId,
    availableDevices,
    useSynthetic,
    syntheticPreset,
    sceneProfile,
    template,
    aspectRatio,
    mirrorSavedPhoto,
    isFrontCamera,
    resolutionPreset,
    cameraCapabilities,
    zoomLevel,
    exposureEv,
    composition,
    guidance,
    captureDecision,
    diagnostics,
    diagnosticsCompliance,
    telemetryHistory,
    uiFps,
    isAutoCapture,
    autoCaptureCountdownSec,
    isAutoCaptureCooldown,
    capturedPhoto,
    capturedHistory,
    bestShotId,
    isShutterFlashing,
    setUseSynthetic,
    setSyntheticPreset,
    setSceneProfile,
    setTemplate,
    setAspectRatio,
    setMirrorSavedPhoto,
    setIsAutoCapture,
    changeZoom,
    changeExposure,
    changeResolution,
    clearCapturedPhoto,
    openHistoryPhoto,
    deleteHistoryPhoto,
    startCamera,
    stopCamera,
    switchCamera,
    takePhoto,
    updateFeedbackSettings,
    reportUiFrame,
  } = useCameraPipeline(videoRef);

  const handleToggleVoice = useCallback(
    (enabled: boolean) => {
      setVoiceEnabled(enabled);
      updateFeedbackSettings({ voiceEnabled: enabled });
    },
    [updateFeedbackSettings],
  );

  const handleToggleSound = (enabled: boolean) => {
    setSoundEnabled(enabled);
    updateFeedbackSettings({ soundEnabled: enabled });
  };

  const handleToggleHaptics = (enabled: boolean) => {
    setHapticsEnabled(enabled);
    updateFeedbackSettings({ hapticsEnabled: enabled });
  };

  const cycleTemplate = useCallback(() => {
    const idx = TEMPLATE_CYCLE_ORDER.indexOf(template);
    const next = TEMPLATE_CYCLE_ORDER[(idx + 1) % TEMPLATE_CYCLE_ORDER.length] ?? "NONE";
    setTemplate(next);
  }, [setTemplate, template]);

  // Keyboard shortcuts during camera session & modal dismissal
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "SELECT" ||
          target.tagName === "TEXTAREA")
      ) {
        return;
      }

      if (e.key === "Escape") {
        if (capturedPhoto) {
          clearCapturedPhoto();
          return;
        }
        if (showSettings) {
          setShowSettings(false);
          return;
        }
        if (showCameraControls) {
          setShowCameraControls(false);
          return;
        }
        if (showDiagnostics) {
          setShowDiagnostics(false);
        }
        return;
      }

      if (cameraStatus !== "STREAMING" || showSettings) {
        return;
      }

      // Always allow disarming/toggling Auto-Shutter via 'A', even while Photo Review is open
      if (e.key.toLowerCase() === "a") {
        setIsAutoCapture((prev) => !prev);
        return;
      }

      if (capturedPhoto) {
        return;
      }

      if (e.code === "Space") {
        e.preventDefault();
        if (target && target.tagName === "BUTTON") {
          target.blur();
        }
        takePhoto();
      } else if (e.key.toLowerCase() === "g") {
        setShowGrid((prev) => !prev);
      } else if (e.key.toLowerCase() === "m") {
        handleToggleVoice(!voiceEnabled);
      } else if (e.key.toLowerCase() === "t") {
        cycleTemplate();
      } else if (e.key.toLowerCase() === "i") {
        setShowDiagnostics((prev) => !prev);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === "Space" && cameraStatus === "STREAMING" && !showSettings && !capturedPhoto) {
        e.preventDefault();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, [
    cameraStatus,
    capturedPhoto,
    clearCapturedPhoto,
    cycleTemplate,
    handleToggleVoice,
    setIsAutoCapture,
    showCameraControls,
    showDiagnostics,
    showSettings,
    takePhoto,
    voiceEnabled,
  ]);

  let guidanceMessage = guidance?.message || "Aligning camera feed...";
  if (guidance?.action === "CAPTURE_READY") {
    if (!isAutoCapture) {
      guidanceMessage = "Optimal! Press Shutter to Capture";
    } else if (autoCaptureCountdownSec !== null) {
      guidanceMessage = `Capturing in ${autoCaptureCountdownSec}s`;
    } else {
      guidanceMessage = "Ready — hold steady...";
    }
  }

  const activePresetMeta =
    DEMO_PRESET_CATALOG.find((p) => p.value === syntheticPreset) ?? DEMO_PRESET_CATALOG[0];
  const isStreaming = cameraStatus === "STREAMING";
  const qualityWarning = composition?.frameQuality?.warning;

  return (
    <div className="capture-studio-shell">
      {/* Compact Top Studio Header */}
      <header className="studio-top-header">
        <div className="studio-brand-cluster">
          <span className="studio-logo-badge" aria-hidden="true">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3">
              <path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2" />
              <circle cx="12" cy="12" r="3" />
            </svg>
          </span>
          <strong className="studio-brand-name">FrameSense AI</strong>
          <span className="studio-brand-sep" aria-hidden="true">
            ·
          </span>
          <span className="studio-brand-sub">Capture studio</span>
        </div>

        <div className="studio-status-cluster">
          <span className="studio-status-pill">On-device processing</span>
          <span className={`studio-analysis-pill ${isStreaming ? "active" : ""}`}>
            <span className="status-dot" aria-hidden="true" />
            {isStreaming ? "Analysis active" : cameraStatus === "INITIALIZING" ? "Starting…" : "Standby"}
          </span>
        </div>
      </header>

      {/* Main Two-Column Capture Workspace */}
      <main className="studio-workspace-grid">
        {/* Left Main Card: Toolbar + Viewfinder + Action Bar */}
        <section className="studio-main-card" aria-label="Capture workspace">
          {/* Top Viewfinder Control Bar */}
          <div className="studio-topbar">
            <div className="topbar-left">
              <div className="source-segmented" role="group" aria-label="Camera source mode">
                <button
                  type="button"
                  className={`source-seg-btn ${!useSynthetic && cameraStatus !== "IDLE" ? "active" : ""}`}
                  aria-pressed={!useSynthetic && cameraStatus !== "IDLE"}
                  onClick={() => {
                    if (!useSynthetic && isStreaming) return;
                    setUseSynthetic(false);
                    startCamera(undefined, false);
                  }}
                >
                  <CameraIcon size={13} />
                  <span>Webcam</span>
                </button>
                <button
                  type="button"
                  className={`source-seg-btn ${useSynthetic && cameraStatus !== "IDLE" ? "active" : ""}`}
                  aria-pressed={useSynthetic && cameraStatus !== "IDLE"}
                  onClick={() => {
                    if (useSynthetic && isStreaming) return;
                    setUseSynthetic(true);
                    startCamera(undefined, true);
                  }}
                >
                  <SimIcon size={13} />
                  <span>Demo</span>
                </button>
              </div>

              {useSynthetic && (
                <select
                  aria-label="Simulated scenario preset"
                  className="topbar-select preset-select"
                  value={syntheticPreset}
                  onChange={(e) => setSyntheticPreset(e.target.value as MockPerceptionPreset)}
                >
                  {DEMO_PRESET_CATALOG.map((p) => (
                    <option key={p.value} value={p.value}>
                      {p.indexLabel} · {p.label}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div className="topbar-right">
              <select
                aria-label="Framing template"
                className={`topbar-select ${template !== "NONE" ? "pinned" : ""}`}
                value={template}
                onChange={(e) => setTemplate(e.target.value as FramingTemplate)}
                title="Framing Template (T)"
              >
                {TEMPLATE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>

              <select
                aria-label="Capture aspect ratio"
                className="topbar-select"
                value={aspectRatio}
                onChange={(e) => setAspectRatio(e.target.value as AspectRatioPreset)}
                title="Capture Aspect Ratio"
              >
                {ASPECT_OPTIONS.map((ar) => (
                  <option key={ar.value} value={ar.value}>
                    {ar.label}
                  </option>
                ))}
              </select>

              <button
                type="button"
                className={`topbar-chip-btn ${showCameraControls ? "active" : ""}`}
                onClick={() => setShowCameraControls((prev) => !prev)}
                aria-expanded={showCameraControls}
                aria-pressed={showCameraControls}
                title="Camera & Lens Controls"
              >
                <ApertureIcon size={13} />
                <span>Lens</span>
              </button>
            </div>
          </div>

          {/* Central Live / Demo Viewfinder Canvas */}
          <div className="studio-viewfinder-wrap">
            {isShutterFlashing && <div className="shutter-flash" />}

            <Viewfinder
              videoRef={videoRef}
              composition={composition}
              showGrid={showGrid}
              aspectRatio={aspectRatio}
              template={template}
              digitalZoom={cameraCapabilities?.zoom ? 1 : zoomLevel}
              mirrorPreview={isFrontCamera}
              useSynthetic={useSynthetic}
              onRenderFrame={reportUiFrame}
            />

            {/* Corner Source & Grid Toggle Overlays */}
            {isStreaming && (
              <>
                <span className="vf-corner-badge top-left">
                  <span className={`feed-dot ${useSynthetic ? "demo" : "live"}`} aria-hidden="true" />
                  {useSynthetic ? "DEMO FEED" : "LIVE FEED"}
                </span>

                <button
                  type="button"
                  className={`vf-corner-btn top-right ${showGrid ? "active" : ""}`}
                  onClick={() => setShowGrid((prev) => !prev)}
                  aria-pressed={showGrid}
                  title="Toggle Rule of Thirds Grid (G)"
                >
                  <GridIcon size={12} />
                  <span>THIRDS GRID</span>
                </button>

                <span className="vf-corner-badge bottom-left">
                  {composition?.profile ?? "AUTO"} /{" "}
                  {useSynthetic ? `DEMO ${activePresetMeta.indexLabel}` : resolutionPreset}
                </span>

                <div className="vf-guidance-stack">
                  {qualityWarning && (
                    <div className="quality-warning-pill" role="status">
                      {qualityWarning}
                    </div>
                  )}
                  <div className="guidance-pill" role="status" aria-live="polite">
                    <span className="guidance-icon" aria-hidden="true">
                      <DirectionIcon direction={guidance?.direction} />
                    </span>
                    <span className="guidance-text">{guidanceMessage}</span>
                  </div>
                </div>
              </>
            )}

            {/* Idle Studio Welcome Overlay inside Viewfinder */}
            {cameraStatus === "IDLE" && (
              <div className="vf-state-overlay" aria-labelledby="studio-ready-title">
                <div className="vf-welcome-card">
                  <span className="brand-tag">Pre-Capture Vision Studio</span>
                  <h1 id="studio-ready-title">Get the framing right before you take the shot.</h1>
                  <p>
                    Real-time Web Worker composition scoring, horizon leveling, portrait templates,
                    and timed hands-free auto-shutter.
                  </p>
                  <div className="cta-group">
                    <button
                      type="button"
                      className="btn-primary"
                      onClick={() => {
                        setUseSynthetic(false);
                        startCamera(undefined, false);
                      }}
                    >
                      <CameraIcon size={17} />
                      <span>Start Live Camera</span>
                    </button>
                    <button
                      type="button"
                      className="btn-secondary"
                      onClick={() => {
                        setUseSynthetic(true);
                        startCamera(undefined, true);
                      }}
                    >
                      <SimIcon size={17} />
                      <span>Try Simulation Mode</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {cameraStatus === "INITIALIZING" && (
              <div className="camera-initializing-overlay">
                <div className="camera-spinner" />
                <p>Starting camera stream…</p>
              </div>
            )}

            {cameraStatus === "ERROR" && (
              <div className="camera-error-overlay" role="alert">
                <h2>Camera Unavailable</h2>
                <p className="camera-error-message">
                  {cameraError ??
                    "Unable to access camera. Check browser permissions or device availability."}
                </p>
                <div className="cta-group">
                  <button
                    type="button"
                    className="btn-primary"
                    onClick={() => startCamera(undefined, false)}
                  >
                    Retry Camera
                  </button>
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => {
                      setUseSynthetic(true);
                      startCamera(undefined, true);
                    }}
                  >
                    Try Demo Mode
                  </button>
                  <button type="button" className="btn-secondary" onClick={stopCamera}>
                    Standby
                  </button>
                </div>
              </div>
            )}

            {showCameraControls && (
              <CameraControlsPopover
                capabilities={cameraCapabilities}
                availableDevices={availableDevices}
                activeDeviceId={activeDeviceId}
                resolution={resolutionPreset}
                zoomLevel={zoomLevel}
                exposureEv={exposureEv}
                mirrorSavedPhoto={mirrorSavedPhoto}
                isFrontCamera={isFrontCamera}
                useSynthetic={useSynthetic}
                onSelectDevice={switchCamera}
                onChangeZoom={changeZoom}
                onChangeExposure={changeExposure}
                onChangeResolution={changeResolution}
                onToggleMirrorSavedPhoto={setMirrorSavedPhoto}
                onClose={() => setShowCameraControls(false)}
              />
            )}
          </div>

          {/* Bottom Viewfinder Action Bar */}
          <div className="studio-actionbar">
            <div className="actionbar-left">
              <button
                type="button"
                className={`feedback-chip-btn ${voiceEnabled ? "active" : ""}`}
                onClick={() => handleToggleVoice(!voiceEnabled)}
                aria-pressed={voiceEnabled}
                title="Toggle Voice Guidance (M)"
              >
                {voiceEnabled ? <VoiceOnIcon size={14} /> : <VoiceOffIcon size={14} />}
                <span>Voice {voiceEnabled ? "on" : "off"}</span>
              </button>

              <button
                type="button"
                className={`feedback-chip-btn ${hapticsEnabled ? "active" : ""}`}
                onClick={() => handleToggleHaptics(!hapticsEnabled)}
                aria-pressed={hapticsEnabled}
                title="Toggle Haptic Feedback"
              >
                <HapticsIcon size={14} />
                <span>Haptics {hapticsEnabled ? "on" : "off"}</span>
              </button>

              <button
                type="button"
                className={`feedback-chip-btn ${soundEnabled ? "active" : ""}`}
                onClick={() => handleToggleSound(!soundEnabled)}
                aria-pressed={soundEnabled}
                title="Toggle Chime & Shutter Audio"
              >
                <ChimeIcon size={14} />
                <span>Chime {soundEnabled ? "on" : "off"}</span>
              </button>

              <button
                type="button"
                className="feedback-icon-btn"
                onClick={() => setShowSettings(true)}
                aria-label="Open settings"
                title="Studio Settings & Shortcuts"
              >
                <SettingsIcon size={15} />
              </button>
            </div>

            <div className="actionbar-center">
              <button
                type="button"
                className={`capture-cta-btn ${captureDecision?.ready ? "ready" : ""}`}
                onClick={takePhoto}
                disabled={!isStreaming}
                title="Capture photo (Space)"
                aria-label="Capture photo"
              >
                <span className="capture-cta-dot" aria-hidden="true" />
                <span>
                  {autoCaptureCountdownSec !== null ? `Capture (${autoCaptureCountdownSec}s)` : "Capture"}
                </span>
              </button>

              <button
                type="button"
                className="inline-gallery-btn"
                onClick={() => {
                  if (capturedHistory[0]) {
                    openHistoryPhoto(capturedHistory[0]);
                  }
                }}
                disabled={capturedHistory.length === 0}
                aria-label={`Session gallery (${capturedHistory.length} photos)`}
                title={
                  capturedHistory.length > 0
                    ? `Open Session Gallery (${capturedHistory.length})`
                    : "No photos captured yet"
                }
              >
                {capturedHistory[0] ? (
                  <img src={capturedHistory[0].dataUrl} alt="" className="inline-gallery-thumb" />
                ) : (
                  <GalleryIcon size={15} />
                )}
                <span className="inline-gallery-count">{capturedHistory.length}</span>
              </button>
            </div>

            <div className="actionbar-right">
              <label htmlFor="action-scene-select" className="scene-select-label">
                SCENE PROFILE
              </label>
              <select
                id="action-scene-select"
                className={`topbar-select ${sceneProfile !== "AUTO" ? "pinned" : ""}`}
                value={sceneProfile}
                onChange={(e) => setSceneProfile(e.target.value as SceneModeSelection)}
              >
                {SCENE_OPTIONS.map((sp) => (
                  <option key={sp.value} value={sp.value}>
                    {sp.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </section>

        {/* Right Framing Assistant Sidebar */}
        <FramingAssistantPanel
          composition={composition}
          template={template}
          isAutoCapture={isAutoCapture}
          captureDecision={captureDecision}
          autoCaptureCountdownSec={autoCaptureCountdownSec}
          isAutoCaptureCooldown={isAutoCaptureCooldown}
          onToggleAutoCapture={() => setIsAutoCapture((prev) => !prev)}
        />
      </main>

      {/* Bottom Collapsible Live Diagnostics Bar */}
      <DiagnosticsBar
        sample={diagnostics}
        compliance={diagnosticsCompliance}
        history={telemetryHistory}
        uiFps={uiFps}
        isStreaming={isStreaming}
        expanded={showDiagnostics}
        onToggleExpanded={() => setShowDiagnostics((prev) => !prev)}
      />

      {/* Session Gallery & Photo Review Modal */}
      <PhotoReviewModal
        photo={capturedPhoto}
        history={capturedHistory}
        bestShotId={bestShotId}
        onSelectPhoto={openHistoryPhoto}
        onDeletePhoto={deleteHistoryPhoto}
        onClose={clearCapturedPhoto}
      />

      {/* Studio Settings & Shortcuts Modal */}
      {showSettings && (
        <SettingsModal
          availableDevices={availableDevices}
          activeDeviceId={activeDeviceId}
          useSynthetic={useSynthetic}
          syntheticPreset={syntheticPreset}
          sceneProfile={sceneProfile}
          aspectRatio={aspectRatio}
          template={template}
          mirrorSavedPhoto={mirrorSavedPhoto}
          showGrid={showGrid}
          voiceEnabled={voiceEnabled}
          soundEnabled={soundEnabled}
          hapticsEnabled={hapticsEnabled}
          onClose={() => setShowSettings(false)}
          onSelectDevice={switchCamera}
          onToggleSynthetic={(syn) => {
            setUseSynthetic(syn);
            setShowSettings(false);
            startCamera(undefined, syn);
          }}
          onSelectPreset={setSyntheticPreset}
          onSelectSceneProfile={setSceneProfile}
          onSelectAspectRatio={setAspectRatio}
          onSelectTemplate={setTemplate}
          onToggleMirrorSavedPhoto={setMirrorSavedPhoto}
          onToggleGrid={setShowGrid}
          onToggleVoice={handleToggleVoice}
          onToggleSound={handleToggleSound}
          onToggleHaptics={handleToggleHaptics}
        />
      )}
    </div>
  );
}
