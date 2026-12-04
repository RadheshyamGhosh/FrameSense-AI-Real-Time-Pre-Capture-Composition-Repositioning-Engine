import assert from "node:assert/strict";
import test from "node:test";

import {
  CameraError,
  CameraManager,
  FrameSampler,
  PipelineWorkerBridge,
  SyntheticCameraSource,
  computeAspectCropRect,
  computeNormalizedCropRegion,
} from "../dist/index.js";

// Mock MediaStreamTrack
function createMockTrack(kind = "video", settings = {}) {
  let stopped = false;
  return {
    kind,
    getSettings: () => ({ deviceId: "mock_cam_1", ...settings }),
    stop: () => {
      stopped = true;
    },
    isStopped: () => stopped,
  };
}

// Mock MediaStream
function createMockStream(tracks = [createMockTrack()]) {
  return {
    getTracks: () => tracks,
    getVideoTracks: () => tracks.filter((t) => t.kind === "video"),
    getAudioTracks: () => tracks.filter((t) => t.kind === "audio"),
  };
}

// Mock MediaDevicesProvider
function createMockMediaDevices(overrides = {}) {
  const devices = [
    { deviceId: "cam_front", kind: "videoinput", label: "FaceTime HD Camera", groupId: "grp1" },
    { deviceId: "cam_back", kind: "videoinput", label: "External Webcam", groupId: "grp2" },
    { deviceId: "mic_1", kind: "audioinput", label: "Built-in Mic", groupId: "grp3" },
  ];

  return {
    enumerateDevices: async () => devices,
    getUserMedia: async () => createMockStream(),
    ...overrides,
  };
}

test("SyntheticCameraSource produces deterministic frames", () => {
  const source = new SyntheticCameraSource({ width: 1280, height: 720, fps: 30 });
  const frame = source.createFrame(150000);

  assert.equal(frame.width, 1280);
  assert.equal(frame.height, 720);
  assert.equal(frame.timestamp, 150000);
  assert.equal(frame.source.type, "SYNTHETIC");
  assert.equal(frame.payload.kind, "OPAQUE_REF");
});

test("CameraManager lists video input devices correctly", async () => {
  const mockProvider = createMockMediaDevices();
  const manager = new CameraManager(mockProvider);

  const devices = await manager.listDevices();
  assert.equal(devices.length, 2);
  assert.equal(devices[0].deviceId, "cam_front");
  assert.equal(devices[1].deviceId, "cam_back");
});

test("CameraManager starts, switches, and stops stream cleanly", async () => {
  const track1 = createMockTrack("video", { deviceId: "cam_front" });
  const track2 = createMockTrack("video", { deviceId: "cam_back" });

  let callCount = 0;
  const mockProvider = createMockMediaDevices({
    getUserMedia: async () => {
      callCount++;
      return createMockStream([callCount === 1 ? track1 : track2]);
    },
  });

  const manager = new CameraManager(mockProvider);
  assert.equal(manager.getStatus(), "IDLE");

  // Start stream
  const stream1 = await manager.start({ width: 1280, height: 720 });
  assert.ok(stream1);
  assert.equal(manager.getStatus(), "STREAMING");

  // Switch camera
  const stream2 = await manager.switchCamera("cam_back");
  assert.ok(stream2);
  assert.ok(track1.isStopped(), "Previous track should have been stopped");

  // Stop camera
  manager.stop();
  assert.equal(manager.getStatus(), "IDLE");
  assert.equal(manager.getCurrentStream(), null);
  assert.ok(track2.isStopped(), "Current track should be stopped");
});

test("CameraManager maps DOMExceptions to typed CameraError codes", async () => {
  const permissionDeniedProvider = createMockMediaDevices({
    getUserMedia: async () => {
      const err = new Error("Permission denied");
      err.name = "NotAllowedError";
      throw err;
    },
  });

  const manager = new CameraManager(permissionDeniedProvider);

  await assert.rejects(
    () => manager.start(),
    (err) => err instanceof CameraError && err.code === "PERMISSION_DENIED",
  );
  assert.equal(manager.getStatus(), "ERROR");
});

test("FrameSampler downscales aspect-preserving dimensions and propagates mirrorHorizontal", async () => {
  const sampler = new FrameSampler({ maxWidth: 640, maxHeight: 360, mirrorHorizontal: true });

  // Mock video element
  const mockVideo = {
    videoWidth: 1920,
    videoHeight: 1080,
  };

  const extracted = await sampler.captureFrameFromVideo(mockVideo);
  assert.ok(extracted);
  assert.equal(extracted.cameraFrame.width, 640);
  assert.equal(extracted.cameraFrame.height, 360);
  assert.equal(extracted.cameraFrame.source.type, "WEBCAM");
  assert.equal(extracted.cameraFrame.payload.metadata.mirrored, true);
  // Default timestamp must align with monotonic performance.now() rather than epoch Date.now()
  assert.ok(extracted.cameraFrame.timestamp < 1_000_000_000_000);
});

test("PipelineWorkerBridge handles message round-trip, busy throttling, and error dispatch", () => {
  const sentMessages = [];
  const listeners = new Map();

  const mockWorker = {
    postMessage: (msg, transfer) => {
      sentMessages.push({ msg, transfer });
    },
    addEventListener: (type, fn) => {
      listeners.set(type, fn);
    },
    removeEventListener: (type) => {
      listeners.delete(type);
    },
    terminate: () => {},
  };

  const bridge = new PipelineWorkerBridge(mockWorker);

  // 1. Initialization
  bridge.initialize({
    composition: {},
    guidance: {},
    inference: {},
    performance: {},
  });
  assert.equal(sentMessages.length, 1);
  assert.equal(sentMessages[0].msg.type, "INIT");

  // 2. Dispatch frame
  const frame = {
    cameraFrame: {
      frameId: "f_1",
      timestamp: 1000,
      width: 640,
      height: 360,
      orientation: "LANDSCAPE",
      source: { type: "WEBCAM" },
      payload: { kind: "OPAQUE_REF", refId: "f_1" },
    },
  };

  const accepted = bridge.dispatchFrame(frame);
  assert.equal(accepted, true);
  assert.equal(bridge.getIsBusy(), true);

  // Second frame dispatched while busy should be rejected
  const dropped = bridge.dispatchFrame(frame);
  assert.equal(dropped, false);

  // 3. Worker completes processing
  let receivedResult = null;
  bridge.onResult((res) => {
    receivedResult = res;
  });

  const messageHandler = listeners.get("message");
  messageHandler({
    data: {
      type: "FRAME_PROCESSED",
      frameId: "f_1",
      timestamp: 1000,
      processingTimeMs: 12,
      composition: { overallScore: 85, issues: [], metrics: [] },
      guidance: { action: "HOLD" },
      capture: { ready: false },
    },
  });

  assert.ok(receivedResult);
  assert.equal(receivedResult.frameId, "f_1");
  assert.equal(bridge.getIsBusy(), false);

  // 4. Error dispatch
  let receivedError = null;
  bridge.onError((err) => {
    receivedError = err;
  });

  messageHandler({
    data: {
      type: "ERROR",
      error: "Worker inference failure",
    },
  });
  assert.equal(receivedError, "Worker inference failure");
});

test("computeAspectCropRect crops centered regions accurately for 1:1, 9:16, and viewport cover", () => {
  // 1280x720 into 1:1 square -> 720x720 centered at x = (1280-720)/2 = 280
  const square = computeAspectCropRect(1280, 720, "1:1");
  assert.deepEqual(square, { sx: 280, sy: 0, sw: 720, sh: 720 });

  // 1280x720 into 9:16 vertical -> 405x720 centered
  const portrait = computeAspectCropRect(1280, 720, "9:16");
  assert.deepEqual(portrait, { sx: 438, sy: 0, sw: 405, sh: 720 });

  // VIEWPORT match for tall container (e.g. 600x800 -> ratio 0.75) crops 1280x720 to 540x720
  const viewportCrop = computeAspectCropRect(1280, 720, "VIEWPORT", 600, 800);
  assert.deepEqual(viewportCrop, { sx: 370, sy: 0, sw: 540, sh: 720 });

  // 2.0x digital zoom on 1280x720 16:9 -> 640x360 centered at (320, 180)
  const zoomed = computeAspectCropRect(1280, 720, "16:9", undefined, undefined, 2);
  assert.deepEqual(zoomed, { sx: 320, sy: 180, sw: 640, sh: 360 });

  const normCrop = computeNormalizedCropRegion(1280, 720, "16:9", undefined, undefined, 2);
  assert.deepEqual(normCrop, { x: 0.25, y: 0.25, width: 0.5, height: 0.5 });

  // Narrow portrait viewport (400x800) with 16:9 preset must crop within the covered center strip (360x203), not unclipped 1280x720
  const mobileWidescreen = computeAspectCropRect(1280, 720, "16:9", 400, 800, 1);
  assert.equal(mobileWidescreen.sw, 360);
  assert.equal(mobileWidescreen.sh, 203);
});

test("CameraManager probes track capabilities and applies zoom/EV/resolution constraints", async () => {
  const applied = [];
  const mockTrack = {
    kind: "video",
    getCapabilities: () => ({
      zoom: { min: 1, max: 3, step: 0.2 },
      exposureCompensation: { min: -2, max: 2, step: 0.5 },
      width: { min: 640, max: 3840 },
      height: { min: 480, max: 2160 },
    }),
    getSettings: () => ({ deviceId: "pro_cam", width: 1920, height: 1080, zoom: 1.4, exposureCompensation: 0 }),
    applyConstraints: async (c) => { applied.push(c); },
    stop: () => {},
  };

  let requestedConstraints = null;
  const manager = new CameraManager({
    enumerateDevices: async () => [],
    getUserMedia: async (c) => {
      requestedConstraints = c;
      return createMockStream([mockTrack]);
    },
  });

  await manager.start({ width: 1920, height: 1080 });
  const caps = manager.getCapabilities();
  assert.equal(caps.zoom?.max, 3);
  assert.equal(caps.zoom?.current, 1.4);
  assert.equal(caps.exposureCompensation?.min, -2);
  assert.deepEqual(caps.supportedResolutions, ["720p", "1080p", "4K"]);

  assert.equal(await manager.applyZoom(2.0), true);
  assert.equal(await manager.applyExposureCompensation(-0.5), true);
  assert.equal(applied.length, 2);

  await manager.setResolution("4K");
  assert.equal(requestedConstraints.video.width.ideal, 3840);
  assert.equal(requestedConstraints.video.height.ideal, 2160);

  // Switching by explicit deviceId must not force facingMode: "user" (prevents OverconstrainedError on rear cams)
  await manager.switchCamera("cam_rear_id");
  assert.equal(requestedConstraints.video.deviceId?.exact, "cam_rear_id");
  assert.equal(requestedConstraints.video.facingMode, undefined);
});

test("CameraManager.setResolution preserves deviceId on failure for recovery and detects rear facingMode", async () => {
  const rearTrack = {
    kind: "video",
    label: "Back Triple Camera",
    getCapabilities: () => ({ width: { min: 640, max: 1920 }, height: { min: 480, max: 1080 } }),
    getSettings: () => ({ deviceId: "cam_rear_phone", width: 1280, height: 720, facingMode: "environment" }),
    stop: () => {},
  };

  const requests = [];
  const manager = new CameraManager({
    enumerateDevices: async () => [],
    getUserMedia: async (c) => {
      requests.push(c);
      if (c.video.width?.ideal === 3840) {
        const err = new Error("4K unsupported");
        err.name = "OverconstrainedError";
        throw err;
      }
      return createMockStream([rearTrack]);
    },
  });

  await manager.switchCamera("cam_rear_phone");
  assert.equal(manager.getCapabilities().facingMode, "environment");

  await assert.rejects(() => manager.setResolution("4K"));
  // Recovery call to previous preset must still target cam_rear_phone, not revert to facingMode: "user"
  await manager.setResolution("720p");
  assert.equal(requests[2].video.deviceId?.exact, "cam_rear_phone");
  assert.equal(requests[2].video.facingMode, undefined);

  const sampler = new FrameSampler({ maxWidth: 640, maxHeight: 360, mirrorHorizontal: true });
  sampler.setMirrorHorizontal(false);
  const frame = await sampler.captureFrameFromVideo({ videoWidth: 1280, videoHeight: 720 });
  assert.ok(frame);
  assert.equal(frame.cameraFrame.payload.metadata.mirrored, false);

  // Unready 0x0 video must return null rather than dispatching synthetic black frames
  const unready = await sampler.captureFrameFromVideo({ videoWidth: 0, videoHeight: 0 });
  assert.equal(unready, null);
});

test("PipelineWorkerBridge ignores stale FRAME_PROCESSED messages completed after reset", () => {
  const listeners = new Map();
  const mockWorker = {
    postMessage: () => {},
    addEventListener: (type, fn) => listeners.set(type, fn),
    removeEventListener: (type) => listeners.delete(type),
    terminate: () => {},
  };

  const bridge = new PipelineWorkerBridge(mockWorker);
  const received = [];
  bridge.onResult((res) => received.push(res));

  bridge.dispatchFrame({
    cameraFrame: {
      frameId: "stale_1",
      timestamp: 1000,
      width: 640,
      height: 360,
      orientation: "LANDSCAPE",
      source: { type: "WEBCAM" },
      payload: { kind: "OPAQUE_REF", refId: "stale_1" },
    },
  });

  bridge.reset();

  const onMessage = listeners.get("message");
  onMessage({
    data: {
      type: "FRAME_PROCESSED",
      frameId: "stale_1",
      timestamp: 1000,
      processingTimeMs: 10,
      composition: { overallScore: 50, issues: [], metrics: [] },
      guidance: { action: "HOLD" },
      capture: { ready: false },
    },
  });

  assert.equal(received.length, 0);
});
