FROM node:20-bookworm-slim

# Install FFmpeg (for 360° video extraction) and libcurl4 (MongoMemoryServer fallback compatibility)
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg libcurl4 ca-certificates && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Install & build frontend
COPY frontend/package*.json ./frontend/
RUN npm --prefix frontend install --no-audit --no-fund
COPY frontend ./frontend
RUN npm --prefix frontend run build

# Install backend production dependencies
COPY backend/package*.json ./backend/
RUN npm --prefix backend install --omit=dev --no-audit --no-fund
COPY backend ./backend

ENV NODE_ENV=production
EXPOSE 5000

CMD ["node", "backend/server.js"]
