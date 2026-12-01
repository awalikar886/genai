const fs = require('fs');
const path = require('path');
const { execFile } = require('child_process');
const { promisify } = require('util');
const { createTempDir, cleanupTempDir } = require('./storage');
const { naturalSortFrames } = require('./imageProcessor');

const execFileAsync = promisify(execFile);

function resolveBinary(envVar, defaultName) {
  if (process.env[envVar] && fs.existsSync(process.env[envVar])) {
    return process.env[envVar];
  }
  return defaultName;
}

async function checkFfmpegAvailable() {
  const ffmpeg = resolveBinary('FFMPEG_PATH', 'ffmpeg');
  const ffprobe = resolveBinary('FFPROBE_PATH', 'ffprobe');
  try {
    await execFileAsync(ffmpeg, ['-version'], { timeout: 4000 });
    await execFileAsync(ffprobe, ['-version'], { timeout: 4000 });
    return { available: true, ffmpeg, ffprobe };
  } catch {
    return { available: false, ffmpeg: null, ffprobe: null };
  }
}

async function probeVideo(videoPath) {
  const ffprobe = resolveBinary('FFPROBE_PATH', 'ffprobe');
  const { stdout } = await execFileAsync(
    ffprobe,
    ['-v', 'quiet', '-print_format', 'json', '-show_streams', '-show_format', videoPath],
    { timeout: 15000 }
  );
  const info = JSON.parse(stdout || '{}');
  const videoStream = (info.streams || []).find(s => s.codec_type === 'video');
  if (!videoStream) {
    throw new Error('Uploaded file does not contain a valid video stream');
  }
  const duration = parseFloat(info.format?.duration || videoStream.duration || '0');
  if (!duration || duration <= 0) {
    throw new Error('Could not determine video duration');
  }
  return {
    duration,
    width: videoStream.width,
    height: videoStream.height,
    codec: videoStream.codec_name,
  };
}

/**
 * Extracts `desiredFrames` evenly distributed PNG frames from a configured turntable segment
 * (`startSec`..`endSec`) of an MP4/MOV/WebM video.
 */
async function extractFramesFromVideo(videoBuffer, desiredFrames = 36, segment = {}) {
  const check = await checkFfmpegAvailable();
  if (!check.available) {
    throw new Error('FFmpeg is not installed on the server (set FFMPEG_PATH or install ffmpeg)');
  }

  const count = Math.min(120, Math.max(8, Number(desiredFrames) || 36));
  const workDir = createTempDir('ffmpeg');
  const videoPath = path.join(workDir, 'input_video.mp4');
  const framesDir = path.join(workDir, 'frames');
  fs.mkdirSync(framesDir, { recursive: true });

  try {
    await fs.promises.writeFile(videoPath, videoBuffer);
    const meta = await probeVideo(videoPath);

    const startSec = Math.max(0, Number(segment.startSec) || 0);
    const rawEnd = Number(segment.endSec) || 0;
    const endSec = rawEnd > startSec ? Math.min(meta.duration, rawEnd) : meta.duration;
    const segmentDuration = Math.max(0.25, endSec - startSec);

    const fps = count / segmentDuration;
    const outPattern = path.join(framesDir, 'frame_%04d.png');

    const args = ['-y'];
    if (startSec > 0) args.push('-ss', String(startSec));
    args.push('-i', videoPath);
    if (rawEnd > startSec) args.push('-t', String(segmentDuration));
    args.push('-vf', `fps=${fps.toFixed(6)}`, '-frames:v', String(count), outPattern);

    await execFileAsync(check.ffmpeg, args, { timeout: 120000 });

    const names = (await fs.promises.readdir(framesDir)).filter(n => n.endsWith('.png'));
    if (!names.length) {
      throw new Error('FFmpeg extracted 0 frames from the configured video segment');
    }

    const sortedNames = naturalSortFrames(names);
    const frames = [];
    for (const name of sortedNames) {
      frames.push({
        filename: name,
        buffer: await fs.promises.readFile(path.join(framesDir, name)),
      });
    }

    return {
      frames,
      videoMeta: { ...meta, segmentStartSec: startSec, segmentEndSec: endSec },
    };
  } finally {
    await cleanupTempDir(workDir);
  }
}

module.exports = {
  checkFfmpegAvailable,
  probeVideo,
  extractFramesFromVideo,
};
