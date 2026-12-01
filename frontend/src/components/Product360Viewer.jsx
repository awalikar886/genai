import { useEffect, useRef, useState, useCallback } from 'react';
import {
  RotateCw,
  RotateCcw,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Minimize2,
  Play,
  Pause,
  RefreshCw,
} from 'lucide-react';

function pickFrameUrl(frame) {
  if (!frame) return '';
  return frame.url || frame.mediumUrl || frame.originalUrl || '';
}

/**
 * Universal sequential-image 360° product viewer for any ecommerce category.
 * Supports mouse drag, wheel zoom, touch swipe, pinch zoom, keyboard controls,
 * fullscreen, auto-rotation, progressive frame caching, and error fallback.
 */
export default function Product360Viewer({
  frames = [],
  direction = 'cw',
  startFrame = 0,
  productName = 'Product',
  background = 'transparent',
  fallbackImage = '',
  compact = false,
}) {
  const wrapRef = useRef(null);
  const stageRef = useRef(null);
  const cacheRef = useRef(new Map());
  const gestureRef = useRef({
    dragging: false,
    startX: 0,
    accumX: 0,
    pinchStartDist: 0,
    pinchStartZoom: 1,
    panning: false,
    panStartX: 0,
    panStartY: 0,
  });

  const total = frames.length;
  const safeStart = total ? Math.max(0, Math.min(total - 1, Number(startFrame) || 0)) : 0;

  const [frameIdx, setFrameIdx] = useState(safeStart);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [autoRotate, setAutoRotate] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [loadedSet, setLoadedSet] = useState(() => new Set());
  const [brokenFrames, setBrokenFrames] = useState(() => new Set());
  const [hasInteracted, setHasInteracted] = useState(false);
  const [draggingUi, setDraggingUi] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false
  );

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return undefined;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = e => {
      setReducedMotion(e.matches);
      if (e.matches) setAutoRotate(false);
    };
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  useEffect(() => {
    setFrameIdx(safeStart);
    setZoom(1);
    setPan({ x: 0, y: 0 });
    cacheRef.current.clear();
    setLoadedSet(new Set());
    setBrokenFrames(new Set());
  }, [frames, safeStart]);

  const preloadSingle = useCallback(
    idx => {
      if (!total) return;
      const wrapped = ((idx % total) + total) % total;
      const url = pickFrameUrl(frames[wrapped]);
      if (!url || cacheRef.current.has(url)) return;

      const img = new Image();
      img.onload = () => {
        cacheRef.current.set(url, img);
        setLoadedSet(prev => {
          if (prev.has(wrapped)) return prev;
          const next = new Set(prev);
          next.add(wrapped);
          return next;
        });
      };
      img.onerror = () => {
        setBrokenFrames(prev => {
          const next = new Set(prev);
          next.add(wrapped);
          return next;
        });
      };
      img.src = url;
      cacheRef.current.set(url, img);
    },
    [frames, total]
  );

  // Progressive preloading: first frame, nearby frames, then lazy-load remainder
  useEffect(() => {
    if (!total) return;
    preloadSingle(frameIdx);
    for (let offset = 1; offset <= 3; offset++) {
      preloadSingle(frameIdx + offset);
      preloadSingle(frameIdx - offset);
    }

    const timer = setTimeout(() => {
      for (let i = 0; i < total; i++) {
        preloadSingle(i);
      }
    }, 350);

    return () => clearTimeout(timer);
  }, [frameIdx, total, preloadSingle]);

  // Optional auto-rotation
  useEffect(() => {
    if (!autoRotate || total <= 1) return;
    const stepDir = direction === 'ccw' ? -1 : 1;
    const interval = setInterval(() => {
      setFrameIdx(prev => (prev + stepDir + total) % total);
    }, 95);
    return () => clearInterval(interval);
  }, [autoRotate, direction, total]);

  // Fullscreen change listener
  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  const stepFrame = useCallback(
    delta => {
      if (total <= 1) return;
      const dirSign = direction === 'ccw' ? -1 : 1;
      setFrameIdx(prev => (prev + delta * dirSign + total * 10) % total);
    },
    [direction, total]
  );

  const resetView = () => {
    setFrameIdx(safeStart);
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setAutoRotate(false);
  };

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement && wrapRef.current?.requestFullscreen) {
        await wrapRef.current.requestFullscreen();
      } else if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        setIsFullscreen(f => !f);
      }
    } catch {
      setIsFullscreen(f => !f);
    }
  };

  // Mouse drag handlers
  const handleMouseDown = e => {
    if (e.button !== 0) return;
    e.preventDefault();
    setAutoRotate(false);
    setHasInteracted(true);
    setDraggingUi(true);

    if (zoom > 1.05 && e.shiftKey) {
      gestureRef.current.panning = true;
      gestureRef.current.panStartX = e.clientX - pan.x;
      gestureRef.current.panStartY = e.clientY - pan.y;
    } else {
      gestureRef.current.dragging = true;
      gestureRef.current.startX = e.clientX;
      gestureRef.current.accumX = 0;
    }
  };

  useEffect(() => {
    const onMouseMove = e => {
      const g = gestureRef.current;
      if (g.panning) {
        setPan({
          x: Math.max(-180, Math.min(180, e.clientX - g.panStartX)),
          y: Math.max(-180, Math.min(180, e.clientY - g.panStartY)),
        });
        return;
      }
      if (!g.dragging || total <= 1) return;
      const dx = e.clientX - g.startX;
      g.startX = e.clientX;
      g.accumX += dx;
      const pxPerFrame = Math.max(8, Math.round(280 / Math.max(12, total)));
      const steps = Math.trunc(g.accumX / pxPerFrame);
      if (steps !== 0) {
        g.accumX -= steps * pxPerFrame;
        stepFrame(steps);
      }
    };

    const onMouseUp = () => {
      gestureRef.current.dragging = false;
      gestureRef.current.panning = false;
      setDraggingUi(false);
    };

    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    return () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };
  }, [total, stepFrame]);

  // Mobile touch swipe + pinch-to-zoom (prevents accidental page scrolling during rotation)
  const handleTouchStart = e => {
    setAutoRotate(false);
    setHasInteracted(true);
    if (e.touches.length === 2) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      gestureRef.current.pinchStartDist = Math.hypot(dx, dy);
      gestureRef.current.pinchStartZoom = zoom;
      gestureRef.current.dragging = false;
    } else if (e.touches.length === 1) {
      gestureRef.current.dragging = true;
      gestureRef.current.startX = e.touches[0].clientX;
      gestureRef.current.accumX = 0;
      setDraggingUi(true);
    }
  };

  const handleTouchMove = e => {
    if (e.touches.length === 2 && gestureRef.current.pinchStartDist > 0) {
      e.preventDefault();
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const dist = Math.hypot(dx, dy);
      const nextZoom = Math.max(1, Math.min(2.8, gestureRef.current.pinchStartZoom * (dist / gestureRef.current.pinchStartDist)));
      setZoom(nextZoom);
      return;
    }

    if (e.touches.length === 1 && gestureRef.current.dragging && total > 1) {
      e.preventDefault();
      const cx = e.touches[0].clientX;
      const dx = cx - gestureRef.current.startX;
      gestureRef.current.startX = cx;
      gestureRef.current.accumX += dx;
      const pxPerFrame = Math.max(7, Math.round(240 / Math.max(12, total)));
      const steps = Math.trunc(gestureRef.current.accumX / pxPerFrame);
      if (steps !== 0) {
        gestureRef.current.accumX -= steps * pxPerFrame;
        stepFrame(steps);
      }
    }
  };

  const handleTouchEnd = () => {
    gestureRef.current.dragging = false;
    gestureRef.current.pinchStartDist = 0;
    setDraggingUi(false);
  };

  const handleWheel = e => {
    e.preventDefault();
    setZoom(z => Math.max(1, Math.min(2.8, +(z - e.deltaY * 0.0015).toFixed(2))));
  };

  const handleKeyDown = e => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      stepFrame(-1);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      stepFrame(1);
    } else if (e.key === '+' || e.key === '=') {
      e.preventDefault();
      setZoom(z => Math.min(2.8, +(z + 0.25).toFixed(2)));
    } else if (e.key === '-') {
      e.preventDefault();
      setZoom(z => Math.max(1, +(z - 0.25).toFixed(2)));
    } else if (e.key === ' ') {
      e.preventDefault();
      setAutoRotate(a => !a);
    } else if (e.key.toLowerCase() === 'r') {
      e.preventDefault();
      resetView();
    }
  };

  const currentFrame = frames[frameIdx];
  const isBroken = brokenFrames.has(frameIdx);
  const currentUrl = !isBroken ? pickFrameUrl(currentFrame) : fallbackImage;
  const loadPct = total ? Math.round((loadedSet.size / total) * 100) : 0;

  const stageBg =
    background && background !== 'transparent'
      ? background
      : 'radial-gradient(circle at 50% 35%, #231a14 0%, #111111 70%, #090807 100%)';

  return (
    <div
      ref={wrapRef}
      className={`pdp-viewer-stage ${isFullscreen ? 'viewer-fullscreen-modal' : ''}`}
      role="region"
      aria-label={`Interactive 360 degree viewer for ${productName}`}
      tabIndex={0}
      onKeyDown={handleKeyDown}
      style={
        isFullscreen && !document.fullscreenElement
          ? { position: 'fixed', inset: 16, zIndex: 1200, maxHeight: 'calc(100dvh - 32px)' }
          : undefined
      }
    >
      {/* Interactive Frame Stage */}
      <div
        ref={stageRef}
        className={`pdp-canvas-box ${draggingUi ? 'dragging' : ''}`}
        style={{
          height: compact ? 340 : undefined,
          background: stageBg,
          touchAction: 'none',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          overflow: 'hidden',
        }}
        onMouseDown={handleMouseDown}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onWheel={handleWheel}
      >
        {/* Top HUD */}
        <div className="pdp-viewer-hud-top">
          <span className="pdp-hud-badge">
            <RotateCw size={12} />
            360° · Frame {total ? frameIdx + 1 : 0}/{total}
          </span>

          <div style={{ display: 'flex', gap: 8 }}>
            {loadPct < 100 && total > 0 && (
              <span className="pdp-hud-badge">Loading {loadPct}%</span>
            )}
            <button
              type="button"
              className="pdp-hud-badge"
              onClick={() => setAutoRotate(a => !a)}
              aria-label={autoRotate ? 'Pause auto rotation' : 'Start auto rotation'}
            >
              {autoRotate ? <Pause size={12} /> : <Play size={12} />}
              <span>{autoRotate ? 'Spinning' : 'Auto'}</span>
            </button>
          </div>
        </div>

        {/* Rendered Frame Image */}
        {currentUrl ? (
          <img
            src={currentUrl}
            alt={`${productName} 360 degree frame ${frameIdx + 1}`}
            draggable={false}
            onError={() => {
              setBrokenFrames(prev => {
                const next = new Set(prev);
                next.add(frameIdx);
                return next;
              });
            }}
            style={{
              maxWidth: '90%',
              maxHeight: '88%',
              objectFit: 'contain',
              transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
              transition: draggingUi || reducedMotion ? 'none' : 'transform 0.16s ease-out',
              userSelect: 'none',
              pointerEvents: 'none',
            }}
          />
        ) : (
          <div style={{ color: 'var(--text-muted)', fontSize: 13 }}>No 360° frames available</div>
        )}

        {/* Swipe Instruction Overlay */}
        {!hasInteracted && total > 1 && (
          <div
            style={{
              position: 'absolute',
              bottom: 16,
              left: '50%',
              transform: 'translateX(-50%)',
              padding: '6px 14px',
              borderRadius: 9999,
              background: 'rgba(8, 8, 8, 0.72)',
              border: '1px solid var(--border-subtle)',
              fontFamily: 'var(--font-mono)',
              fontSize: 10,
              letterSpacing: '0.16em',
              textTransform: 'uppercase',
              color: 'var(--beige)',
              pointerEvents: 'none',
            }}
          >
            ← Drag or Swipe to Rotate 360° →
          </div>
        )}
      </div>

      {/* Frame Load Progress Bar */}
      {total > 1 && loadPct < 100 && (
        <div style={{ height: 2, background: 'rgba(255,255,255,0.06)' }}>
          <div
            style={{
              height: '100%',
              width: `${loadPct}%`,
              background: 'var(--beige)',
              transition: 'width 0.25s ease',
            }}
          />
        </div>
      )}

      {/* Accessible Controls Bar */}
      <div className="pdp-viewer-controls">
        <div className="pdp-angle-pills">
          <button
            type="button"
            className="pdp-angle-btn"
            onClick={() => stepFrame(-1)}
            aria-label="Rotate left"
            title="Rotate Left"
          >
            <RotateCcw size={13} />
          </button>
          <button
            type="button"
            className="pdp-angle-btn"
            onClick={() => stepFrame(1)}
            aria-label="Rotate right"
            title="Rotate Right"
          >
            <RotateCw size={13} />
          </button>
          <button
            type="button"
            className={`pdp-angle-btn ${autoRotate ? 'active' : ''}`}
            onClick={() => setAutoRotate(a => !a)}
          >
            {autoRotate ? 'Pause Spin' : 'Auto Spin'}
          </button>
          <button
            type="button"
            className="pdp-angle-btn"
            onClick={resetView}
            title="Reset Angle & Zoom"
          >
            <RefreshCw size={13} /> Reset
          </button>
        </div>

        <div className="pdp-zoom-group">
          <button
            type="button"
            className="pdp-angle-btn"
            onClick={() => setZoom(z => Math.min(2.8, +(z + 0.3).toFixed(2)))}
            aria-label="Zoom In"
            title="Zoom In"
          >
            <ZoomIn size={14} />
          </button>
          <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--beige)', minWidth: 38, textAlign: 'center' }}>
            {zoom.toFixed(1)}x
          </span>
          <button
            type="button"
            className="pdp-angle-btn"
            onClick={() => setZoom(z => Math.max(1, +(z - 0.3).toFixed(2)))}
            aria-label="Zoom Out"
            title="Zoom Out"
          >
            <ZoomOut size={14} />
          </button>
          <button
            type="button"
            className="pdp-angle-btn"
            onClick={toggleFullscreen}
            aria-label={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
            title="Fullscreen"
          >
            {isFullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
          </button>
        </div>
      </div>
    </div>
  );
}
