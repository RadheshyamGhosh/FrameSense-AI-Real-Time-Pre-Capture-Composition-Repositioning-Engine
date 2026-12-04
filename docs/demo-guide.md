# Live Demo & Presentation Guide

This guide provides a step-by-step walkthrough for demonstrating **FrameSense AI Capture Studio** cleanly on stage or in browser reviews.

---

## 1. Pre-Flight Checklist

```sh
npm run dev
```

Open **[http://localhost:5173](http://localhost:5173)** in Chrome or Edge (`localhost` is treated as a secure origin for `getUserMedia`).

- **Single Camera Owner:** Close external video apps (Zoom, Teams, extra browser tabs) before switching to **Webcam** so the device lock succeeds immediately.
- **Audio Ready:** Keep system sound unmuted if demonstrating **Voice** coaching and the synthesized lock/shutter **Chime**.

---

## 2. Suggested 3-Minute Demo Script

1. **Privacy & Architecture Intro (Viewfinder Live):**
   - Point out **On-device processing** and open **Live Diagnostics** (`I` key) to show `Camera capture FPS`, `Viewfinder UI (~60 FPS)`, `Analysis FPS (~15 FPS)`, and sub-millisecond `Web Worker` inference latency.
2. **Real-Time Repositioning (`Webcam` or `Demo` Mode):**
   - Start in **Demo** (`02 / 09 · Headroom Cutoff` or `06 / 09 · Tilted Horizon`) or move slightly out of frame on **Webcam**.
   - Show the **Framing Assistant** scorecard dropping cleanly with color-coded `ADJUSTING` / `GOOD` / `OPTIMAL` tags and spoken corrective guidance.
3. **Framing Templates & Aspect Ratios:**
   - Press `T` to cycle **Template: ID Oval** (`PASSPORT_ID`), **Headshot** (`HEADSHOT_PRO`), and **Creator** (`CREATOR_TALKING_HEAD`).
   - Switch between `Full`, `16:9`, `4:3`, `1:1`, and `9:16` in the top toolbar to show synchronized viewfinder overlay + capture crop projection.
4. **3-Phase Intelligent Auto-Shutter & Session Gallery:**
   - Arm **Auto-shutter** (`A` key), switch to `01 / 09 · Solo Portrait (Optimal)` (or center yourself cleanly on **Webcam**), and watch the `750 ms` stability hold → `2500 ms` countdown → automatic capture → `4000 ms` cooldown.
   - Open the **Session Gallery** in **Photo Review** to inspect **Best Take** selection and one-click JPEG download.

---

## 3. Quick Keyboard Controls During Demo

| Key     | Action                                                       |
| :------ | :----------------------------------------------------------- |
| `Space` | Manual Shutter Capture                                       |
| `A`     | Arm / Disarm Auto-Shutter                                    |
| `G`     | Toggle Rule of Thirds Grid                                   |
| `M`     | Toggle Voice Announcements                                   |
| `T`     | Cycle Framing Templates                                      |
| `I`     | Expand / Collapse Live Diagnostics Bar                       |
| `Esc`   | Dismiss Photo Review, Settings, Lens Popover, or Diagnostics |

---

## 4. Fallback Tips

- **No Webcam / Projector Permission Issues:** Click **Demo** in the top source bar (`Webcam | Demo`) for 9 deterministic presets (`01 / 09` – `09 / 09`) covering optimal portraits, headroom cutoff, distance, horizon tilt, group shots, coastal landscape, and empty frame handling.
- **Indoor Clutter or Backlighting:** If webcam lighting is harsh, open **Lens** in the top toolbar to adjust digital/hardware **Zoom**, **Exposure EV**, or **Mirror selfie** alignment live.
