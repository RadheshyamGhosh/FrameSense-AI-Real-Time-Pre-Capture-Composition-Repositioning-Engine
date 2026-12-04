import type { CameraCapabilities, CameraDeviceInfo, ResolutionPreset } from "@framesense/camera";
import { CloseIcon } from "./Icons.js";

export interface CameraControlsPopoverProps {
  readonly capabilities: CameraCapabilities | null;
  readonly availableDevices: readonly CameraDeviceInfo[];
  readonly activeDeviceId: string | null;
  readonly resolution: ResolutionPreset;
  readonly zoomLevel: number;
  readonly exposureEv: number;
  readonly mirrorSavedPhoto: boolean;
  readonly isFrontCamera: boolean;
  readonly useSynthetic: boolean;
  readonly onSelectDevice: (deviceId: string) => void;
  readonly onChangeZoom: (zoom: number) => void;
  readonly onChangeExposure: (ev: number) => void;
  readonly onChangeResolution: (res: ResolutionPreset) => void;
  readonly onToggleMirrorSavedPhoto: (mirror: boolean) => void;
  readonly onClose: () => void;
}

const ALL_RESOLUTIONS: ResolutionPreset[] = ["720p", "1080p", "4K"];

export function CameraControlsPopover({
  capabilities,
  availableDevices,
  activeDeviceId,
  resolution,
  zoomLevel,
  exposureEv,
  mirrorSavedPhoto,
  isFrontCamera,
  useSynthetic,
  onSelectDevice,
  onChangeZoom,
  onChangeExposure,
  onChangeResolution,
  onToggleMirrorSavedPhoto,
  onClose,
}: CameraControlsPopoverProps) {
  const hwZoom = capabilities?.zoom ?? null;
  const hwEv = capabilities?.exposureCompensation ?? null;
  const supported = capabilities?.supportedResolutions ?? ["720p", "1080p"];

  const zoomMin = hwZoom ? hwZoom.min : 1.0;
  const zoomMax = hwZoom ? hwZoom.max : 2.5;
  const zoomStep = hwZoom ? hwZoom.step : 0.1;

  return (
    <aside className="camera-controls-popover" aria-label="Webcam hardware controls">
      <header className="diag-header">
        <div>
          <h4>Lens &amp; hardware</h4>
          <span className="lens-subtitle">Webcam hardware controls</span>
        </div>
        <button type="button" className="close-mini-btn" onClick={onClose} aria-label="Close lens controls">
          <CloseIcon size={14} />
        </button>
      </header>

      <div className="lens-control-group">
        <div className="lens-control-head">
          <label htmlFor="lens-device-select">Camera device</label>
          <span className="lens-mode-tag">{useSynthetic ? "Demo" : isFrontCamera ? "Front" : "Rear"}</span>
        </div>
        <select
          id="lens-device-select"
          className="lens-select"
          disabled={useSynthetic || availableDevices.length === 0}
          value={activeDeviceId ?? ""}
          onChange={(e) => onSelectDevice(e.target.value)}
        >
          {availableDevices.length === 0 ? (
            <option value="">{useSynthetic ? "Simulated camera" : "Default camera"}</option>
          ) : (
            availableDevices.map((d) => (
              <option key={d.deviceId} value={d.deviceId}>
                {d.label}
              </option>
            ))
          )}
        </select>
      </div>

      <div className="lens-control-group">
        <div className="lens-control-head">
          <label htmlFor="zoom-slider">
            Zoom <span className="lens-mode-tag">{hwZoom ? "Optical" : "Digital"}</span>
          </label>
          <strong className="tabular-val">{zoomLevel.toFixed(1)}x</strong>
        </div>
        <input
          id="zoom-slider"
          type="range"
          min={zoomMin}
          max={zoomMax}
          step={zoomStep}
          value={zoomLevel}
          onChange={(e) => onChangeZoom(Number(e.target.value))}
          className="studio-slider"
        />
      </div>

      <div className="lens-control-group">
        <div className="lens-control-head">
          <label htmlFor="ev-slider">
            Exposure (EV){" "}
            <span className="lens-mode-tag">{hwEv ? "HW" : "Auto"}</span>
          </label>
          <strong className="tabular-val">
            {hwEv ? `${exposureEv >= 0 ? "+" : ""}${exposureEv.toFixed(1)}` : "Auto"}
          </strong>
        </div>
        <input
          id="ev-slider"
          type="range"
          min={hwEv ? hwEv.min : -2}
          max={hwEv ? hwEv.max : 2}
          step={hwEv ? hwEv.step : 0.5}
          value={exposureEv}
          disabled={!hwEv || useSynthetic}
          onChange={(e) => onChangeExposure(Number(e.target.value))}
          className="studio-slider"
        />
      </div>

      <div className="lens-control-group">
        <div className="lens-control-head">
          <span>Resolution</span>
          {capabilities?.activeWidth && capabilities?.activeHeight && (
            <span className="lens-mode-tag">
              {capabilities.activeWidth}×{capabilities.activeHeight}
            </span>
          )}
        </div>
        <div className="res-chip-row" role="group" aria-label="Resolution presets">
          {ALL_RESOLUTIONS.map((res) => {
            const isAvailable = supported.includes(res);
            return (
              <button
                key={res}
                type="button"
                className={`res-chip ${resolution === res ? "active" : ""}`}
                disabled={useSynthetic || !isAvailable}
                onClick={() => onChangeResolution(res)}
                title={isAvailable ? `Switch to ${res}` : `${res} not supported by camera`}
              >
                {res}
              </button>
            );
          })}
        </div>
      </div>

      <div className="lens-mirror-row">
        <span>Mirror selfie</span>
        {!isFrontCamera && !useSynthetic ? (
          <span className="lens-mode-tag">Rear off</span>
        ) : (
          <button
            type="button"
            role="switch"
            aria-checked={mirrorSavedPhoto}
            aria-label="Toggle Mirror selfie"
            className={`studio-switch ${mirrorSavedPhoto ? "on" : ""}`}
            onClick={() => onToggleMirrorSavedPhoto(!mirrorSavedPhoto)}
          >
            <span className="studio-switch-thumb" />
          </button>
        )}
      </div>
    </aside>
  );
}
