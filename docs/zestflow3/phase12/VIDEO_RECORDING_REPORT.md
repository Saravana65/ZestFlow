# Video Recording & QA Report — Phase 12C

## 1. Exported Video Deliverables (Local Storage Only)
Saved under `ZestFlow-3/video_deliverables/` (excluded from Git via `.gitignore`):
- **Full Before-vs-After Video:** `video_deliverables/out/ZestFlow_3_Before_vs_After.mp4`
  - Resolution & FPS: `1920 x 1080`, `30 FPS` (`libx264` H.264 + `aac` 48 kHz stereo)
  - Duration: `243.29 s` (`4m 03s`) | Size: `12,813,808` bytes (`12.22 MB`)
  - Scenes: 8 storyboard scenes covering Introduction, Original Hackathon (Vercel), ZestFlow 3.0 Customer + Fleet Command Centre, AI & Optimization Engines, Simulation Lab, Backend/PostgreSQL/PostGIS/DevOps, Side-by-Side Split-Screen Comparison, and Credits.
- **Short Portfolio Showcase Video:** `video_deliverables/out/ZestFlow_3_Portfolio_Showcase.mp4`
  - Resolution & FPS: `1920 x 1080`, `30 FPS` (`libx264` H.264 + `aac`)
  - Duration: `29.30 s` | Size: `1,209,658` bytes (`1.15 MB`)
- **Supporting Assets:**
  - `video_deliverables/out/subtitles.srt` (`4,031` bytes)
  - `video_deliverables/out/narration_script.txt` (`3,855` bytes)
  - `video_deliverables/raw/`: `orig_dashboard.webm`, `orig_customer.webm`, `zf3_customer.webm`, `zf3_command_centre.webm`, `zf3_devops.webm`

## 2. Quality Assurance Verification
- Verified `ffprobe` stream codecs (`h264`, `1920x1080`, `30/1`, `aac`).
- Inspected extracted QA frames (`qa_scene2.png`, `qa_scene4.png`, `qa_scene7_split.png`) confirming legible text, synchronized lower-third chapter labels, clean side-by-side split-screen layout, and zero exposed secrets.
- Honest limitation: Total narration runtime of the 8-scene full cut is `4m 03s` (concise narration without artificial padding) rather than 8–10 minutes.
