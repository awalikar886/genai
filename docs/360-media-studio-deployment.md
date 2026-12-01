# 360° Product Media Studio — Architecture & Deployment Guide

## 1. Environment Variables (`backend/.env`)

```env
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/ecom_ai
JWT_SECRET=<strong-random-secret>

# Storage Abstraction ('local' | 'r2' | 'r2_fallback')
STORAGE_PROVIDER=local

# Cloudflare R2 (S3-Compatible Object Storage)
# R2_ACCOUNT_ID=<cloudflare_account_id>
# R2_BUCKET=<bucket_name>
# R2_REGION=auto
# R2_ENDPOINT=https://<cloudflare_account_id>.r2.cloudflarestorage.com
# R2_ACCESS_KEY_ID=<r2_access_key>
# R2_SECRET_ACCESS_KEY=<r2_secret_key>
# R2_PUBLIC_BASE_URL=https://media.yourdomain.com

# AI 3D Model Generation Provider (Server-Side Only — never expose to browser)
MESHY_API_KEY=
MESHY_MODEL=meshy-4
AI_ALLOWED_ASSET_HOSTS=

# FFmpeg & Isolated Blender Worker Binaries
FFMPEG_PATH=
FFPROBE_PATH=
BLENDER_PATH=
BLENDER_TIMEOUT_MS=240000
BLENDER_RENDER_WEBHOOK=
BLENDER_WEBHOOK_SECRET=
```

## 2. Cloudflare R2 Bucket & CORS Setup

When using `STORAGE_PROVIDER=r2` (or `r2_fallback`):
1. Create a Cloudflare R2 bucket and generate an R2 API Token (Object Read & Write).
2. Configure bucket CORS rules in the Cloudflare Dashboard so storefront browsers can fetch WebP/AVIF frames cleanly:
```json
[
  {
    "AllowedOrigins": ["https://your-storefront-domain.com", "http://localhost:5173"],
    "AllowedMethods": ["GET", "HEAD"],
    "AllowedHeaders": ["*"],
    "MaxAgeSeconds": 86400
  }
]
```
3. Store object keys in MongoDB (`ProductMedia.frames[].objectKey`, `modelAsset.objectKey`); generate signed URLs server-side via `GET /api/product-media/:mediaId/signed-urls` if using a private R2 bucket, or map `R2_PUBLIC_BASE_URL` to your Cloudflare custom CDN domain for immutable edge caching (`public, max-age=31536000, immutable`).

## 3. Installing FFmpeg (Turntable Video Extraction)

- **Windows:** `winget install Gyan.FFmpeg`
- **Ubuntu/Debian:** `sudo apt update && sudo apt install -y ffmpeg`
- **macOS:** `brew install ffmpeg`

Verify with `ffmpeg -version` and `ffprobe -version`.

## 4. Installing & Deploying the Isolated Blender Worker

Blender executes `backend/scripts/render_360.py` inside an isolated worker process (`backend/workers/blenderWorker.js`) with category framing presets (`clothing`, `shoes`, `electronics`, `accessories`, `furniture`, `other`).

- **Local / VM Install:**
  - Windows: `winget install BlenderFoundation.Blender` (set `BLENDER_PATH` if not in `PATH`).
  - Linux: `sudo apt install -y blender` or use `linuxserver/blender` Docker image.
- **Dedicated Remote Worker (if your Node host lacks Blender):**
  Deploy a standalone Docker/VM rendering service running Blender 4.x and configure:
  ```env
  BLENDER_RENDER_WEBHOOK=https://blender-worker.internal/render
  BLENDER_WEBHOOK_SECRET=<shared-secret>
  ```
  The backend posts `multipart/form-data` (`model`, `frames`, `width`, `height`, `direction`, `background`, `preset`) with `x-render-secret` and expects `{ "frames": ["<base64_png>", ...], "boundingBox": {...} }`.

## 5. AI Provider Configuration (Meshy Multi-Image-to-3D)

1. Generate an API key at Meshy (`https://www.meshy.ai`).
2. Add `MESHY_API_KEY=msy_...` inside `backend/.env` (server-side only).
3. AI tasks run asynchronously (`MediaJob`), render 36 or 72 frames via Blender, pass the 10-step quality gate (`validateMediaQuality`), and atomically publish (`publishMediaAtomically`) without touching existing live media if validation fails.

## 6. Database Migration & Indexes

Run the idempotent index & schema migration script:
```bash
npm --prefix backend run migrate
```

## 7. Local Development, Testing & Production Build

- **Run Automated Pipeline & API Tests:**
  ```bash
  npm --prefix backend test
  ```
- **Production Frontend Build:**
  ```bash
  npm --prefix frontend run build
  ```
- **Local Full-Stack Development:**
  ```bash
  npm start
  ```
