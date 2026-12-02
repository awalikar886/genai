import { useEffect, useState, useCallback } from 'react';
import {
  Upload,
  Sparkles,
  Film,
  Box,
  Layers,
  Settings,
  Activity,
  CheckCircle2,
  XCircle,
  RotateCw,
  ArrowLeft,
  ArrowRight,
  Trash2,
  RefreshCw,
  Eye,
  AlertTriangle,
  Archive,
} from 'lucide-react';
import { api, apiUpload } from '../api.js';
import { useStore, ARCHIVE_COLORS } from '../store.jsx';
import Product360Viewer from './Product360Viewer.jsx';

const SECTIONS = [
  { id: 'overview', label: 'Media Overview' },
  { id: 'manual', label: 'Manual Studio Upload' },
  { id: 'ai', label: 'AI Generation' },
  { id: 'library', label: 'Media Library' },
  { id: 'jobs', label: 'Processing Jobs' },
  { id: 'settings', label: 'Product Media Settings' },
];

const FRAME_PRESETS = [12, 24, 36, 48, 72];

export default function MediaStudio({ products = [], initialProductId = '' }) {
  const { token, showToast } = useStore();
  const [section, setSection] = useState(initialProductId ? 'manual' : 'overview');

  // Stats, library & jobs state
  const [stats, setStats] = useState(null);
  const [library, setLibrary] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [cats, setCats] = useState([]);
  const [err, setErr] = useState('');

  // Library filters
  const [libQ, setLibQ] = useState('');
  const [libCat, setLibCat] = useState('');
  const [libStatus, setLibStatus] = useState('');
  const [libSource, setLibSource] = useState('');

  // Studio Settings (default preferences: 36 default, 72 premium)
  const [defaults, setDefaults] = useState(() => {
    try {
      return (
        JSON.parse(localStorage.getItem('archive_media_defaults')) || {
          desiredFrames: 36,
          rotationDirection: 'cw',
          startFrame: 0,
          background: 'transparent',
          quality: 86,
          width: 1200,
          height: 1200,
          startSec: 0,
          endSec: 0,
          coverageDegrees: 360,
          renderPreset: 'auto',
        }
      );
    } catch {
      return {
        desiredFrames: 36,
        rotationDirection: 'cw',
        startFrame: 0,
        background: 'transparent',
        quality: 86,
        width: 1200,
        height: 1200,
        startSec: 0,
        endSec: 0,
        coverageDegrees: 360,
        renderPreset: 'auto',
      };
    }
  });

  // Manual upload form state
  const [selectedProductId, setSelectedProductId] = useState(initialProductId || products[0]?._id || '');
  const [variantId, setVariantId] = useState('default');
  const [inputMode, setInputMode] = useState('images'); // 'images' | 'zip' | 'video' | 'model'
  const [uploadFiles, setUploadFiles] = useState([]);
  const [config, setConfig] = useState(defaults);
  const [customFrameCount, setCustomFrameCount] = useState('');
  const [uploading, setUploading] = useState(false);

  // AI generation form state
  const [aiViews, setAiViews] = useState({ primary: null, front: null, back: null, left: null, right: null });
  const [aiEndpointMode, setAiEndpointMode] = useState('auto');
  const [aiBusy, setAiBusy] = useState(false);

  // Active Job Polling & Preview Modal State
  const [activeJob, setActiveJob] = useState(null);
  const [previewMedia, setPreviewMedia] = useState(null);
  const [reassignProdId, setReassignProdId] = useState('');

  useEffect(() => {
    if (initialProductId) {
      setSelectedProductId(initialProductId);
      setSection('manual');
    } else if (!selectedProductId && products[0]?._id) {
      setSelectedProductId(products[0]._id);
    }
  }, [initialProductId, products, selectedProductId]);

  const loadAll = useCallback(async () => {
    try {
      const qs = new URLSearchParams({
        ...(libQ && { q: libQ }),
        ...(libCat && { category: libCat }),
        ...(libStatus && { status: libStatus }),
        ...(libSource && { sourceType: libSource }),
      });
      const [s, l, j, c] = await Promise.all([
        api('/product-media/stats', { token }),
        api('/product-media/library?' + qs, { token }),
        api('/product-media/jobs', { token }),
        api('/products/categories'),
      ]);
      setStats(s);
      setLibrary(l);
      setJobs(j);
      setCats(c);
      setErr('');
    } catch (e) {
      setErr(e.message);
    }
  }, [token, libQ, libCat, libStatus, libSource]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  // Poll active job progress automatically
  useEffect(() => {
    if (!activeJob || ['completed', 'failed', 'cancelled'].includes(activeJob.status)) return;
    const t = setInterval(async () => {
      try {
        const latest = await api(`/product-media/jobs/${activeJob.jobId}`, { token });
        setActiveJob(latest);
        if (['completed', 'failed', 'cancelled'].includes(latest.status)) {
          loadAll();
          if (latest.status === 'completed' && latest.mediaId) {
            setPreviewMedia(latest.mediaId);
            setReassignProdId(latest.mediaId.productId || '');
            showToast('Studio media sequence ready for review', 'success');
          } else if (latest.status === 'failed') {
            showToast(latest.error || 'Media job failed', 'error');
          }
        }
      } catch {}
    }, 1500);
    return () => clearInterval(t);
  }, [activeJob, token, loadAll, showToast]);

  // Auto-refresh jobs tab while any job is running
  useEffect(() => {
    if (section !== 'jobs' && !(stats?.processingJobs > 0)) return;
    const t = setInterval(loadAll, 3500);
    return () => clearInterval(t);
  }, [section, stats?.processingJobs, loadAll]);

  const handleManualSubmit = async e => {
    e.preventDefault();
    if (!selectedProductId) return setErr('Please select a product');
    if (!uploadFiles.length) return setErr('Please select files to upload');

    setUploading(true);
    setErr('');
    try {
      const fd = new FormData();
      fd.append('productId', selectedProductId);
      fd.append('variantId', variantId);
      fd.append('variantName', variantId === 'default' ? 'Default' : variantId);
      const desiredFrames = customFrameCount ? Number(customFrameCount) : config.desiredFrames;
      fd.append('desiredFrames', String(desiredFrames));
      fd.append('rotationDirection', config.rotationDirection);
      fd.append('startFrame', String(config.startFrame));
      fd.append('background', config.background);
      fd.append('quality', String(config.quality));
      fd.append('width', String(config.width));
      fd.append('height', String(config.height));
      fd.append('renderPreset', config.renderPreset || 'auto');
      fd.append('startSec', String(config.startSec || 0));
      fd.append('endSec', String(config.endSec || 0));
      fd.append('coverageDegrees', String(config.coverageDegrees || 360));
      fd.append('renderPreset', config.renderPreset || 'auto');

      let endpoint = '/product-media/upload';
      if (inputMode === 'images') {
        uploadFiles.forEach(f => fd.append('frames', f));
      } else if (inputMode === 'zip') {
        fd.append('archive', uploadFiles[0]);
      } else if (inputMode === 'video') {
        endpoint = '/product-media/video';
        fd.append('video', uploadFiles[0]);
      } else if (inputMode === 'model') {
        endpoint = '/product-media/model';
        fd.append('model', uploadFiles[0]);
      }

      const res = await apiUpload(endpoint, fd, token);
      setActiveJob(res.job);
      setUploadFiles([]);
      showToast('Upload accepted — processing in background', 'success');
      loadAll();
    } catch (e2) {
      setErr(e2.message);
    } finally {
      setUploading(false);
    }
  };

  const handleAiSubmit = async e => {
    e.preventDefault();
    if (!selectedProductId) return setErr('Please select a product');
    if (!aiViews.primary) return setErr('Primary product photograph is required');

    setAiBusy(true);
    setErr('');
    try {
      const fd = new FormData();
      fd.append('productId', selectedProductId);
      fd.append('variantId', variantId);
      fd.append('variantName', variantId === 'default' ? 'Default' : variantId);
      fd.append('provider', 'meshy');
      fd.append('endpointMode', aiEndpointMode);
      fd.append('desiredFrames', String(config.desiredFrames));
      fd.append('rotationDirection', config.rotationDirection);
      fd.append('background', config.background);
      fd.append('quality', String(config.quality));
      fd.append('width', String(config.width));
      fd.append('height', String(config.height));
      fd.append('renderPreset', config.renderPreset || 'auto');
      fd.append('startSec', String(config.startSec || 0));
      fd.append('endSec', String(config.endSec || 0));
      fd.append('coverageDegrees', String(config.coverageDegrees || 360));
      fd.append('renderPreset', config.renderPreset || 'auto');

      Object.entries(aiViews).forEach(([k, file]) => {
        if (file) fd.append(k, file);
      });

      const res = await apiUpload('/product-media/ai/generate', fd, token);
      setActiveJob(res.job);
      showToast('AI generation job queued', 'success');
      loadAll();
    } catch (e2) {
      setErr(e2.message);
    } finally {
      setAiBusy(false);
    }
  };

  const approveMedia = async mediaId => {
    try {
      const updated = await api(`/product-media/${mediaId}/approve`, { method: 'POST', token });
      if (previewMedia?._id === mediaId) setPreviewMedia(updated);
      showToast('Media approved', 'success');
      loadAll();
    } catch (e) {
      setErr(e.message);
    }
  };

  const publishMedia = async mediaId => {
    try {
      const updated = await api(`/product-media/${mediaId}/publish`, { method: 'POST', token });
      if (previewMedia?._id === mediaId) setPreviewMedia(updated);
      showToast('Published to storefront!', 'success');
      loadAll();
    } catch (e) {
      setErr(e.message);
    }
  };

  const deleteMedia = async (item, force = false) => {
    const msg =
      item.status === 'ready' && !force
        ? 'This media set is currently published. Permanently delete it anyway?'
        : 'Delete this media set and its stored frames?';
    if (!window.confirm(msg)) return;

    try {
      await api(`/product-media/${item._id}?force=${item.status === 'ready' || force ? 'true' : 'false'}`, {
        method: 'DELETE',
        token,
      });
      if (previewMedia?._id === item._id) setPreviewMedia(null);
      showToast('Media set deleted', 'info');
      loadAll();
    } catch (e) {
      setErr(e.message);
    }
  };

  const moveFrame = async (idx, delta) => {
    if (!previewMedia?.frames?.length) return;
    const target = idx + delta;
    if (target < 0 || target >= previewMedia.frames.length) return;

    const order = previewMedia.frames.map(f => f.index);
    [order[idx], order[target]] = [order[target], order[idx]];

    try {
      const updated = await api(`/product-media/${previewMedia._id}`, {
        method: 'PUT',
        body: { frameOrder: order },
        token,
      });
      setPreviewMedia(updated);
      loadAll();
    } catch (e) {
      setErr(e.message);
    }
  };

  const removeFrame = async frameIndex => {
    if (!previewMedia?.frames?.length || previewMedia.frames.length <= 1) {
      return setErr('Cannot remove the last remaining frame');
    }
    try {
      const updated = await api(`/product-media/${previewMedia._id}`, {
        method: 'PUT',
        body: { removeIndices: [frameIndex] },
        token,
      });
      setPreviewMedia(updated);
      showToast('Frame removed', 'info');
      loadAll();
    } catch (e) {
      setErr(e.message);
    }
  };

  const replaceFrame = async (frameIndex, file) => {
    if (!file || !previewMedia) return;
    try {
      const fd = new FormData();
      fd.append('replaceIndex', String(frameIndex));
      fd.append('replacementFrame', file);
      const updated = await apiUpload(`/product-media/${previewMedia._id}`, fd, token, 'PUT');
      setPreviewMedia(updated);
      showToast(`Replaced frame #${frameIndex + 1}`, 'success');
      loadAll();
    } catch (e) {
      setErr(e.message);
    }
  };

  const reassignProduct = async () => {
    if (!previewMedia || !reassignProdId) return;
    try {
      const updated = await api(`/product-media/${previewMedia._id}`, {
        method: 'PUT',
        body: { productId: reassignProdId },
        token,
      });
      setPreviewMedia(updated);
      showToast('Attached media set to selected product', 'success');
      loadAll();
    } catch (e) {
      setErr(e.message);
    }
  };

  const reprocessMedia = async mediaId => {
    try {
      const res = await api(`/product-media/${mediaId}/reprocess`, {
        method: 'POST',
        body: config,
        token,
      });
      setActiveJob(res.job);
      showToast('Reprocessing queued', 'info');
      loadAll();
    } catch (e) {
      setErr(e.message);
    }
  };

  const cancelJob = async jobId => {
    try {
      await api(`/product-media/jobs/${jobId}/cancel`, { method: 'POST', token });
      showToast('Job cancelled', 'info');
      loadAll();
    } catch (e) {
      setErr(e.message);
    }
  };

  const retryJob = async jobId => {
    try {
      const res = await api(`/product-media/jobs/${jobId}/retry`, { method: 'POST', token });
      setActiveJob(res.job);
      showToast('Job retried', 'success');
      loadAll();
    } catch (e) {
      setErr(e.message);
    }
  };

  const saveDefaults = e => {
    e.preventDefault();
    localStorage.setItem('archive_media_defaults', JSON.stringify(config));
    setDefaults(config);
    showToast('Default Product Media settings saved', 'success');
  };

  const selectedProductObj = products.find(p => p._id === selectedProductId);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      {/* Sub-Navigation for Product Media Studio */}
      <div className="glass-card" style={{ padding: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <RotateCw size={18} style={{ color: 'var(--beige)' }} />
            <span style={{ fontFamily: 'var(--font-display)', fontSize: 13, fontWeight: 700, letterSpacing: '0.16em' }}>
              PRODUCT MEDIA STUDIO
            </span>
          </div>

          <div className="archive-chip-row">
            {SECTIONS.map(s => (
              <button
                key={s.id}
                type="button"
                className={`archive-chip ${section === s.id ? 'active' : ''}`}
                onClick={() => setSection(s.id)}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Live Job Progress Banner */}
      {activeJob && (
        <div
          className="glass-card"
          style={{
            padding: 18,
            borderColor: activeJob.status === 'failed' ? 'rgba(224,82,82,0.5)' : 'var(--border-strong)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <div>
              <span className="editorial-eyebrow" style={{ marginBottom: 2 }}>
                Job {activeJob.jobId} · {activeJob.jobType}
              </span>
              <div style={{ fontSize: 14, color: 'var(--cream)' }}>
                Status: <strong>{activeJob.status.toUpperCase()}</strong> ({activeJob.progress || 0}%)
                {activeJob.error && <span style={{ color: 'var(--danger-text)', marginLeft: 10 }}>{activeJob.error}</span>}
              </div>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              {['queued', 'processing'].includes(activeJob.status) && (
                <button type="button" className="archive-chip" onClick={() => cancelJob(activeJob.jobId)}>
                  Cancel Job
                </button>
              )}
              <button type="button" className="archive-chip" onClick={() => setActiveJob(null)}>
                Dismiss
              </button>
            </div>
          </div>
          <div style={{ height: 4, background: 'var(--bg-subtle-hover)', borderRadius: 99, marginTop: 12 }}>
            <div
              style={{
                height: '100%',
                width: `${activeJob.progress || 0}%`,
                background: activeJob.status === 'failed' ? 'var(--danger)' : 'var(--beige)',
                borderRadius: 99,
                transition: 'width 0.3s ease',
              }}
            />
          </div>
        </div>
      )}

      {err && (
        <div
          style={{
            background: 'rgba(224, 82, 82, 0.14)',
            border: '1px solid rgba(224, 82, 82, 0.45)',
            color: 'var(--danger-text)',
            padding: 14,
            borderRadius: 10,
            fontSize: 13,
          }}
        >
          {err}
        </div>
      )}

      {/* 1. MEDIA OVERVIEW */}
      {section === 'overview' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(185px, 1fr))', gap: 14 }}>
            {[
              { label: 'Total Products', val: stats?.totalProducts ?? '—' },
              { label: 'With Studio Media', val: stats?.with360 ?? '—' },
              { label: 'Without Studio Media', val: stats?.without360 ?? '—' },
              { label: 'Processing Jobs', val: stats?.processingJobs ?? '—' },
              { label: 'Successful Jobs', val: stats?.successfulJobs ?? '—' },
              { label: 'Failed Jobs', val: stats?.failedJobs ?? '—' },
            ].map(card => (
              <div key={card.label} className="glass-card" style={{ padding: 20 }}>
                <span className="editorial-eyebrow">{card.label}</span>
                <div style={{ fontFamily: 'var(--font-mono)', fontSize: 30, fontWeight: 600, color: 'var(--cream)' }}>
                  {card.val}
                </div>
              </div>
            ))}
          </div>

          <div className="glass-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 16 }}>
            <div>
              <span className="editorial-eyebrow">Engine Diagnostics</span>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 8 }}>
                <span className="status-badge">Sharp: Active</span>
                <span className="status-badge">
                  FFmpeg: {stats?.capabilities?.ffmpeg ? 'Ready' : 'Not Installed'}
                </span>
                <span className="status-badge">
                  Blender: {stats?.capabilities?.blender ? `Ready (${stats.capabilities.blenderMode})` : 'Not Installed'}
                </span>
                <span className="status-badge">
                  Meshy AI: {stats?.capabilities?.meshyConfigured ? 'Configured' : 'API Key Required'}
                </span>
                <span className="status-badge">
                  Storage: {stats?.capabilities?.storageProvider || 'local'}
                </span>
              </div>
            </div>

            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <button type="button" className="btn-luxury-primary" onClick={() => setSection('manual')}>
                <Upload size={14} /> Manual Studio Upload
              </button>
              <button type="button" className="btn-luxury-outline" onClick={() => setSection('ai')}>
                <Sparkles size={14} /> AI Studio Generation
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 2. MANUAL 360 UPLOAD */}
      {section === 'manual' && (
        <form className="glass-card" onSubmit={handleManualSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
          <div>
            <span className="editorial-eyebrow">Manual Ingestion Pipeline</span>
            <h2 style={{ fontFamily: 'var(--font-editorial)', fontSize: 30, margin: 0 }}>
              Upload Image Sequence, ZIP, Turntable Video, or 3D Model
            </h2>
          </div>

          <div className="checkout-form-grid">
            <div className="field-group">
              <label className="field-label">Target Product</label>
              <select value={selectedProductId} onChange={e => setSelectedProductId(e.target.value)} required>
                {products.map(p => (
                  <option key={p._id} value={p._id}>
                    {p.name} ({p.category})
                  </option>
                ))}
              </select>
            </div>

            <div className="field-group">
              <label className="field-label">Color / Variant Scope</label>
              <select value={variantId} onChange={e => setVariantId(e.target.value)}>
                <option value="default">Default (All Variants)</option>
                {ARCHIVE_COLORS.map(c => (
                  <option key={c.name} value={c.name}>
                    Variant: {c.name}
                  </option>
                ))}
                {(selectedProductObj?.variants || []).map(v => (
                  <option key={v.variantId || v.name} value={v.name || v.variantId}>
                    Variant: {v.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Input Mode Tabs */}
          <div className="archive-chip-row">
            <button type="button" className={`archive-chip ${inputMode === 'images' ? 'active' : ''}`} onClick={() => { setInputMode('images'); setUploadFiles([]); }}>
              <Upload size={13} /> Multi-Images (JPG/PNG/WebP)
            </button>
            <button type="button" className={`archive-chip ${inputMode === 'zip' ? 'active' : ''}`} onClick={() => { setInputMode('zip'); setUploadFiles([]); }}>
              <Archive size={13} /> ZIP Sequence
            </button>
            <button type="button" className={`archive-chip ${inputMode === 'video' ? 'active' : ''}`} onClick={() => { setInputMode('video'); setUploadFiles([]); }}>
              <Film size={13} /> MP4 Turntable Video
            </button>
            <button type="button" className={`archive-chip ${inputMode === 'model' ? 'active' : ''}`} onClick={() => { setInputMode('model'); setUploadFiles([]); }}>
              <Box size={13} /> 3D Model (GLB/GLTF/OBJ/FBX)
            </button>
          </div>

          {/* Drop Zone */}
          <label
            style={{
              border: '1px dashed var(--border-strong)',
              borderRadius: 14,
              padding: 32,
              textAlign: 'center',
              background: 'var(--bg-subtle-surface)',
              cursor: 'pointer',
              display: 'block',
            }}
          >
            <Upload size={26} style={{ color: 'var(--beige)', marginBottom: 8 }} />
            <div style={{ fontSize: 14, color: 'var(--cream)', fontWeight: 500 }}>
              {uploadFiles.length
                ? `${uploadFiles.length} file(s) selected: ${uploadFiles.slice(0, 3).map(f => f.name).join(', ')}${uploadFiles.length > 3 ? '...' : ''}`
                : inputMode === 'images'
                  ? 'Select sequential JPG, PNG, or WebP frames (12, 24, 36, 48, 72, or custom)'
                  : inputMode === 'zip'
                    ? 'Select a .ZIP archive containing sequential frame images'
                    : inputMode === 'video'
                      ? 'Select an .MP4 / .MOV / .WebM turntable video for FFmpeg frame extraction'
                      : 'Select a .GLB / .GLTF / .OBJ / .FBX 3D model for Blender rendering'}
            </div>
            <input
              type="file"
              multiple={inputMode === 'images'}
              accept={
                inputMode === 'images'
                  ? '.jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp'
                  : inputMode === 'zip'
                    ? '.zip,application/zip'
                    : inputMode === 'video'
                      ? '.mp4,.mov,.webm,video/mp4,video/quicktime,video/webm'
                      : '.glb,.gltf,.obj,.fbx'
              }
              onChange={e => setUploadFiles(Array.from(e.target.files || []))}
              style={{ display: 'none' }}
            />
          </label>

          {/* Processing Configuration */}
          <div className="checkout-form-grid">
            <div className="field-group">
              <label className="field-label">Desired Frame Count (Video / 3D / Target)</label>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {FRAME_PRESETS.map(n => (
                  <button
                    key={n}
                    type="button"
                    className={`archive-chip ${!customFrameCount && config.desiredFrames === n ? 'active' : ''}`}
                    onClick={() => {
                      setCustomFrameCount('');
                      setConfig(c => ({ ...c, desiredFrames: n }));
                    }}
                  >
                    {n}
                  </button>
                ))}
                <input
                  type="number"
                  placeholder="Custom"
                  min={8}
                  max={120}
                  value={customFrameCount}
                  onChange={e => setCustomFrameCount(e.target.value)}
                  style={{ width: 96, padding: '6px 10px' }}
                />
              </div>
            </div>

            <div className="field-group">
              <label className="field-label">Rotation Direction &amp; Start Frame</label>
              <div style={{ display: 'flex', gap: 10 }}>
                <select
                  value={config.rotationDirection}
                  onChange={e => setConfig(c => ({ ...c, rotationDirection: e.target.value }))}
                >
                  <option value="cw">Clockwise (CW)</option>
                  <option value="ccw">Counter-Clockwise (CCW)</option>
                </select>
                <input
                  type="number"
                  min={0}
                  value={config.startFrame}
                  onChange={e => setConfig(c => ({ ...c, startFrame: Number(e.target.value) || 0 }))}
                  placeholder="Start #"
                  style={{ width: 100 }}
                />
              </div>
            </div>

            <div className="field-group">
              <label className="field-label">Background Canvas</label>
              <select value={config.background} onChange={e => setConfig(c => ({ ...c, background: e.target.value }))}>
                <option value="transparent">Transparent (Preserve Alpha)</option>
                <option value="#080808">Boutique Charcoal (#080808)</option>
                <option value="#ffffff">Studio White (#FFFFFF)</option>
                <option value="#f3ede3">Warm Cream (#F3EDE3)</option>
              </select>
            </div>

            <div className="field-group">
              <label className="field-label">Output Dimensions &amp; Quality ({config.quality}%)</label>
              <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                <select
                  value={`${config.width}x${config.height}`}
                  onChange={e => {
                    const [w, h] = e.target.value.split('x').map(Number);
                    setConfig(c => ({ ...c, width: w, height: h }));
                  }}
                >
                  <option value="800x800">800 × 800 px</option>
                  <option value="1200x1200">1200 × 1200 px</option>
                  <option value="1600x1600">1600 × 1600 px</option>
                </select>
                <input
                  type="range"
                  min={55}
                  max={96}
                  value={config.quality}
                  onChange={e => setConfig(c => ({ ...c, quality: Number(e.target.value) }))}
                />
              </div>
            </div>

            {inputMode === 'video' && (
              <div className="field-group full" style={{ gridColumn: '1 / -1' }}>
                <label className="field-label">Turntable Video Rotation Segment (Optional Trimming)</label>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10 }}>
                  <input
                    type="number"
                    min={0}
                    step="0.1"
                    placeholder="Start (sec)"
                    value={config.startSec || ''}
                    onChange={e => setConfig(c => ({ ...c, startSec: Number(e.target.value) || 0 }))}
                  />
                  <input
                    type="number"
                    min={0}
                    step="0.1"
                    placeholder="End (sec, 0 = full)"
                    value={config.endSec || ''}
                    onChange={e => setConfig(c => ({ ...c, endSec: Number(e.target.value) || 0 }))}
                  />
                  <input
                    type="number"
                    min={45}
                    max={360}
                    placeholder="Coverage (°)"
                    value={config.coverageDegrees || 360}
                    onChange={e => setConfig(c => ({ ...c, coverageDegrees: Number(e.target.value) || 360 }))}
                  />
                </div>
              </div>
            )}

            {inputMode === 'model' && (
              <div className="field-group">
                <label className="field-label">Blender Category Lighting Preset</label>
                <select
                  value={config.renderPreset || 'auto'}
                  onChange={e => setConfig(c => ({ ...c, renderPreset: e.target.value }))}
                >
                  <option value="auto">Auto (From Product Category)</option>
                  <option value="clothing">Clothing</option>
                  <option value="shoes">Shoes</option>
                  <option value="electronics">Electronics</option>
                  <option value="accessories">Accessories</option>
                  <option value="furniture">Furniture</option>
                  <option value="other">Other</option>
                </select>
              </div>
            )}
          </div>

          <button type="submit" disabled={uploading} className="btn-luxury-primary" style={{ alignSelf: 'flex-start' }}>
            {uploading ? 'Uploading & Queuing...' : 'Process & Generate Studio Preview'}
          </button>
        </form>
      )}

      {/* 3. AI-ASSISTED STUDIO GENERATION */}
      {section === 'ai' && (
        <form className="glass-card" onSubmit={handleAiSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
          <div>
            <span className="editorial-eyebrow">Meshy API + Blender Rendering Pipeline</span>
            <h2 style={{ fontFamily: 'var(--font-editorial)', fontSize: 30, margin: 0 }}>
              AI-Assisted Studio Generation
            </h2>
          </div>

          <div
            style={{
              padding: 14,
              borderRadius: 10,
              background: 'rgba(120, 84, 59, 0.16)',
              border: '1px solid var(--border-strong)',
              display: 'flex',
              gap: 12,
              alignItems: 'flex-start',
              fontSize: 13,
              color: 'var(--cream)',
            }}
          >
            <AlertTriangle size={18} style={{ color: 'var(--beige)', flexShrink: 0, marginTop: 2 }} />
            <div>
              <strong>AI Accuracy Policy:</strong> A single photograph cannot observe the unseen back of a product; upload multi-view angles (front, back, left, right) wherever available. AI-generated media sets are tagged as <code>AI Generated</code> and require administrator review and explicit approval before publishing.
            </div>
          </div>

          {(!stats?.capabilities?.meshyConfigured || !stats?.capabilities?.blender) && (
            <div
              style={{
                padding: 14,
                borderRadius: 10,
                background: 'rgba(224, 82, 82, 0.12)',
                border: '1px solid rgba(224, 82, 82, 0.4)',
                fontSize: 13,
                color: 'var(--danger-text)',
              }}
            >
              Server Prerequisites: {!stats?.capabilities?.meshyConfigured && 'MESHY_API_KEY missing in backend/.env. '}
              {!stats?.capabilities?.blender && 'Blender binary or BLENDER_RENDER_WEBHOOK not configured.'}
            </div>
          )}

          <div className="checkout-form-grid">
            <div className="field-group">
              <label className="field-label">Target Product</label>
              <select value={selectedProductId} onChange={e => setSelectedProductId(e.target.value)} required>
                {products.map(p => (
                  <option key={p._id} value={p._id}>
                    {p.name} ({p.category})
                  </option>
                ))}
              </select>
            </div>

            <div className="field-group">
              <label className="field-label">Variant Scope</label>
              <select value={variantId} onChange={e => setVariantId(e.target.value)}>
                <option value="default">Default</option>
                {ARCHIVE_COLORS.map(c => (
                  <option key={c.name} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="field-group full" style={{ gridColumn: '1 / -1' }}>
              <label className="field-label">Meshy API Endpoint Mode</label>
              <select value={aiEndpointMode} onChange={e => setAiEndpointMode(e.target.value)}>
                <option value="auto">Auto (1 image → /openapi/v1/image-to-3d · 2–4 images → /openapi/v1/multi-image-to-3d)</option>
                <option value="image-to-3d">Single Image Endpoint (https://api.meshy.ai/openapi/v1/image-to-3d)</option>
                <option value="multi-image-to-3d">Multi-Image Endpoint (https://api.meshy.ai/openapi/v1/multi-image-to-3d)</option>
              </select>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: 12 }}>
            {[
              { key: 'primary', label: 'Primary Photo *' },
              { key: 'front', label: 'Front View (Opt)' },
              { key: 'back', label: 'Back View (Opt)' },
              { key: 'left', label: 'Left Side (Opt)' },
              { key: 'right', label: 'Right Side (Opt)' },
            ].map(slot => (
              <label
                key={slot.key}
                style={{
                  border: '1px dashed var(--border-strong)',
                  borderRadius: 10,
                  padding: 16,
                  textAlign: 'center',
                  cursor: 'pointer',
                  background: aiViews[slot.key] ? 'rgba(82, 183, 136, 0.08)' : 'var(--bg-subtle-surface)',
                }}
              >
                <div className="field-label" style={{ marginBottom: 6 }}>{slot.label}</div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)', wordBreak: 'break-word' }}>
                  {aiViews[slot.key] ? aiViews[slot.key].name : 'Choose JPG / PNG / WebP'}
                </div>
                <input
                  type="file"
                  accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                  onChange={e => setAiViews(v => ({ ...v, [slot.key]: e.target.files?.[0] || null }))}
                  style={{ display: 'none' }}
                />
              </label>
            ))}
          </div>

          <button type="submit" disabled={aiBusy} className="btn-luxury-primary" style={{ alignSelf: 'flex-start' }}>
            <Sparkles size={15} /> {aiBusy ? 'Submitting AI Task...' : 'Generate 3D Model & Render Angles'}
          </button>
        </form>
      )}

      {/* 4. MEDIA LIBRARY */}
      {section === 'library' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div className="archive-toolbar" style={{ marginBottom: 0 }}>
            <div className="archive-controls-row" style={{ flexWrap: 'wrap' }}>
              <input
                type="search"
                className="archive-input-sm"
                style={{ width: 210 }}
                placeholder="Search product, SKU, brand..."
                value={libQ}
                onChange={e => setLibQ(e.target.value)}
              />
              <select className="archive-select-sm" value={libCat} onChange={e => setLibCat(e.target.value)}>
                <option value="">All Categories</option>
                {cats.map(c => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
              <select className="archive-select-sm" value={libStatus} onChange={e => setLibStatus(e.target.value)}>
                <option value="">All Statuses</option>
                {['preview_ready', 'approved', 'ready', 'processing', 'queued', 'failed', 'archived'].map(st => (
                  <option key={st} value={st}>{st}</option>
                ))}
              </select>
              <select className="archive-select-sm" value={libSource} onChange={e => setLibSource(e.target.value)}>
                <option value="">All Methods</option>
                <option value="manual_images">Manual Images</option>
                <option value="manual_zip">ZIP Sequence</option>
                <option value="manual_video">Video Extraction</option>
                <option value="model_3d">3D Model Render</option>
                <option value="ai_single">AI Single-View</option>
                <option value="ai_multiview">AI Multi-View</option>
              </select>
            </div>
          </div>

          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Preview</th>
                  <th>Product &amp; Variant</th>
                  <th>Method</th>
                  <th>Frames</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {library.length === 0 ? (
                  <tr>
                    <td colSpan={6} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: 36 }}>
                      No media sets match your current filters.
                    </td>
                  </tr>
                ) : (
                  library.map(item => (
                    <tr key={item._id}>
                      <td>
                        <img
                          src={item.thumbnail || item.productId?.image}
                          alt=""
                          style={{ width: 46, height: 54, borderRadius: 6, objectFit: 'cover', background: 'var(--bg-void)' }}
                        />
                      </td>
                      <td>
                        <div style={{ fontWeight: 600 }}>
                          {item.productId?.name || 'Unlinked Product'} <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--beige)' }}>v{item.version || 1}</span>
                        </div>
                        <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                          {item.productId?.category} · Variant: {item.variantName || item.variantId}
                        </div>
                        {item.errorDetails && (
                          <div style={{ fontSize: 11, color: 'var(--danger-text)', marginTop: 2 }}>{item.errorDetails}</div>
                        )}
                      </td>
                      <td>
                        <div style={{ fontFamily: 'var(--font-mono)', fontSize: 11 }}>{item.sourceType}</div>
                        {item.generationMetadata?.aiGenerated && (
                          <span className="status-badge" style={{ fontSize: 9, padding: '2px 6px', marginTop: 4, display: 'inline-block' }}>
                            AI GENERATED
                          </span>
                        )}
                      </td>
                      <td style={{ fontFamily: 'var(--font-mono)' }}>
                        {item.frameCount || 0}
                        {item.generationMetadata?.duplicateCount > 0 && (
                          <div style={{ fontSize: 10, color: 'var(--warning-text)' }}>
                            {item.generationMetadata.duplicateCount} dup(s)
                          </div>
                        )}
                      </td>
                      <td>
                        <span className={`status-badge ${item.status === 'ready' ? 'Delivered' : item.status === 'failed' ? 'Cancelled' : ''}`}>
                          {item.status}
                        </span>
                      </td>
                      <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                        <button
                          type="button"
                          className="archive-chip"
                          style={{ padding: '5px 10px', marginRight: 6 }}
                          onClick={() => {
                            setPreviewMedia(item);
                            setReassignProdId(item.productId?._id || '');
                          }}
                        >
                          <Eye size={12} /> Review
                        </button>
                        {item.status === 'preview_ready' && (
                          <button
                            type="button"
                            className="archive-chip"
                            style={{ padding: '5px 10px', marginRight: 6 }}
                            onClick={() => approveMedia(item._id)}
                          >
                            Approve
                          </button>
                        )}
                        {(item.status === 'approved' || (item.status === 'preview_ready' && !item.generationMetadata?.aiGenerated)) && (
                          <button
                            type="button"
                            className="archive-chip active"
                            style={{ padding: '5px 10px', marginRight: 6 }}
                            onClick={() => publishMedia(item._id)}
                          >
                            Publish
                          </button>
                        )}
                        <button
                          type="button"
                          className="archive-chip"
                          style={{ padding: '5px 10px', borderColor: 'rgba(224,82,82,0.4)', color: 'var(--danger-text)' }}
                          onClick={() => deleteMedia(item)}
                        >
                          <Trash2 size={12} />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 5. PROCESSING JOBS */}
      {section === 'jobs' && (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Job ID</th>
                <th>Product</th>
                <th>Type</th>
                <th>Status</th>
                <th>Progress</th>
                <th>Error / Notes</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {jobs.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: 36 }}>
                    No background media jobs recorded yet.
                  </td>
                </tr>
              ) : (
                jobs.map(j => (
                  <tr key={j.jobId}>
                    <td style={{ fontFamily: 'var(--font-mono)', fontSize: 11 }}>{j.jobId}</td>
                    <td>{j.productId?.name || '—'}</td>
                    <td style={{ fontFamily: 'var(--font-mono)', fontSize: 11 }}>{j.jobType}</td>
                    <td>
                      <span className={`status-badge ${j.status === 'completed' ? 'Delivered' : j.status === 'failed' ? 'Cancelled' : ''}`}>
                        {j.status}
                      </span>
                    </td>
                    <td style={{ fontFamily: 'var(--font-mono)' }}>{j.progress}%</td>
                    <td style={{ fontSize: 12, color: j.error ? 'var(--danger-text)' : 'var(--text-muted)', maxWidth: 260 }}>
                      {j.error || (j.completedAt ? new Date(j.completedAt).toLocaleTimeString() : 'Active')}
                    </td>
                    <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                      {['queued', 'processing'].includes(j.status) && (
                        <button type="button" className="archive-chip" style={{ padding: '5px 10px' }} onClick={() => cancelJob(j.jobId)}>
                          Cancel
                        </button>
                      )}
                      {j.status === 'failed' && (
                        <button type="button" className="archive-chip" style={{ padding: '5px 10px' }} onClick={() => retryJob(j.jobId)}>
                          <RefreshCw size={12} /> Retry
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* 6. PRODUCT MEDIA SETTINGS */}
      {section === 'settings' && (
        <form className="glass-card" onSubmit={saveDefaults} style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div>
            <span className="editorial-eyebrow">Studio Defaults &amp; Runtime</span>
            <h2 style={{ fontFamily: 'var(--font-editorial)', fontSize: 30, margin: 0 }}>
              Product Media Settings
            </h2>
          </div>

          <div className="checkout-form-grid">
            <div className="field-group">
              <label className="field-label">Default Frame Count</label>
              <input
                type="number"
                min={8}
                max={120}
                value={config.desiredFrames}
                onChange={e => setConfig(c => ({ ...c, desiredFrames: Number(e.target.value) || 24 }))}
              />
            </div>

            <div className="field-group">
              <label className="field-label">Default Rotation Direction</label>
              <select
                value={config.rotationDirection}
                onChange={e => setConfig(c => ({ ...c, rotationDirection: e.target.value }))}
              >
                <option value="cw">Clockwise</option>
                <option value="ccw">Counter-Clockwise</option>
              </select>
            </div>

            <div className="field-group">
              <label className="field-label">Default Output Quality (%)</label>
              <input
                type="number"
                min={50}
                max={98}
                value={config.quality}
                onChange={e => setConfig(c => ({ ...c, quality: Number(e.target.value) || 86 }))}
              />
            </div>

            <div className="field-group">
              <label className="field-label">Default Background</label>
              <select value={config.background} onChange={e => setConfig(c => ({ ...c, background: e.target.value }))}>
                <option value="transparent">Transparent</option>
                <option value="#080808">Boutique Charcoal (#080808)</option>
                <option value="#ffffff">Studio White (#FFFFFF)</option>
              </select>
            </div>
          </div>

          <button type="submit" className="btn-luxury-primary" style={{ alignSelf: 'flex-start' }}>
            <Settings size={14} /> Save Studio Defaults
          </button>
        </form>
      )}

      {/* SPIN PREVIEW & FRAME EDITOR MODAL */}
      {previewMedia && (
        <div
          className="checkout-modal-backdrop"
          onClick={e => {
            if (e.target === e.currentTarget) setPreviewMedia(null);
          }}
        >
          <div className="checkout-modal-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20, flexWrap: 'wrap', gap: 12 }}>
              <div>
                <span className="editorial-eyebrow">
                  {previewMedia.sourceType} · Status: {previewMedia.status}
                  {previewMedia.generationMetadata?.aiGenerated ? ' · AI GENERATED' : ''}
                </span>
                <h2 style={{ fontFamily: 'var(--font-editorial)', fontSize: 30, margin: 0 }}>
                  {previewMedia.productId?.name || 'Studio Media Review'}
                </h2>
              </div>

              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {previewMedia.status !== 'approved' && previewMedia.status !== 'ready' && (
                  <button type="button" className="btn-luxury-outline" onClick={() => approveMedia(previewMedia._id)}>
                    <CheckCircle2 size={14} /> Approve
                  </button>
                )}
                {previewMedia.status !== 'ready' && (
                  <button type="button" className="btn-luxury-primary" onClick={() => publishMedia(previewMedia._id)}>
                    Publish to Storefront
                  </button>
                )}
                <button type="button" className="glass-pill-btn" onClick={() => setPreviewMedia(null)}>
                  Close
                </button>
              </div>
            </div>

            {previewMedia.generationMetadata?.caveat && (
              <div style={{ marginBottom: 16, padding: 12, borderRadius: 8, background: 'rgba(120,84,59,0.2)', fontSize: 12, color: 'var(--beige)' }}>
                {previewMedia.generationMetadata.caveat}
              </div>
            )}

            <div className="checkout-grid">
              <div>
                <Product360Viewer
                  frames={previewMedia.frames || []}
                  direction={previewMedia.config?.rotationDirection || 'cw'}
                  startFrame={previewMedia.config?.startFrame || 0}
                  background={previewMedia.config?.background || 'transparent'}
                  productName={previewMedia.productId?.name || 'Preview'}
                  compact
                />

                {/* Attach / Reprocess Controls */}
                <div style={{ display: 'flex', gap: 8, marginTop: 14, flexWrap: 'wrap', alignItems: 'center' }}>
                  <select
                    value={reassignProdId}
                    onChange={e => setReassignProdId(e.target.value)}
                    style={{ flex: 1, minWidth: 180 }}
                  >
                    {products.map(p => (
                      <option key={p._id} value={p._id}>
                        Attach to: {p.name}
                      </option>
                    ))}
                  </select>
                  <button type="button" className="btn-luxury-outline" onClick={reassignProduct}>
                    Attach
                  </button>
                  <button type="button" className="btn-luxury-outline" onClick={() => reprocessMedia(previewMedia._id)}>
                    <RefreshCw size={13} /> Reprocess
                  </button>
                </div>
              </div>

              {/* Frame Reordering & Replacement Grid */}
              <div>
                <span className="editorial-eyebrow">
                  Frame Sequence ({previewMedia.frames?.length || 0} Frames)
                </span>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fill, minmax(92px, 1fr))',
                    gap: 10,
                    maxHeight: 400,
                    overflowY: 'auto',
                    paddingRight: 4,
                  }}
                >
                  {(previewMedia.frames || []).map((f, i) => (
                    <div
                      key={`${f.index}-${i}`}
                      style={{
                        background: 'var(--bg-charcoal)',
                        border: f.duplicateOf !== null ? '1px solid var(--warning-text)' : '1px solid var(--border-subtle)',
                        borderRadius: 8,
                        padding: 6,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 4,
                      }}
                    >
                      <img
                        src={f.thumbUrl || f.url}
                        alt={`Frame ${i + 1}`}
                        style={{ width: '100%', height: 74, objectFit: 'contain', borderRadius: 4, background: 'var(--bg-void)' }}
                      />
                      <div style={{ fontFamily: 'var(--font-mono)', fontSize: 10, display: 'flex', justifyContent: 'space-between', color: 'var(--beige)' }}>
                        <span>#{i + 1}</span>
                        {f.duplicateOf !== null && <span title={`Similar to frame #${f.duplicateOf + 1}`} style={{ color: 'var(--warning-text)' }}>DUP</span>}
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 2 }}>
                        <button type="button" onClick={() => moveFrame(i, -1)} disabled={i === 0} title="Move Left" style={{ padding: 2 }}>
                          <ArrowLeft size={12} />
                        </button>
                        <label title="Replace Frame" style={{ cursor: 'pointer', padding: 2 }}>
                          <Upload size={12} />
                          <input
                            type="file"
                            accept=".jpg,.jpeg,.png,.webp"
                            style={{ display: 'none' }}
                            onChange={e => replaceFrame(i, e.target.files?.[0])}
                          />
                        </label>
                        <button type="button" onClick={() => removeFrame(i)} title="Remove Frame" style={{ padding: 2, color: 'var(--danger-text)' }}>
                          <XCircle size={12} />
                        </button>
                        <button type="button" onClick={() => moveFrame(i, 1)} disabled={i === previewMedia.frames.length - 1} title="Move Right" style={{ padding: 2 }}>
                          <ArrowRight size={12} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Processing History */}
                {previewMedia.history?.length > 0 && (
                  <div style={{ marginTop: 16 }}>
                    <span className="editorial-eyebrow">Processing History</span>
                    <div style={{ maxHeight: 110, overflowY: 'auto', fontSize: 11, color: 'var(--text-muted)', display: 'flex', flexDirection: 'column', gap: 4 }}>
                      {previewMedia.history.map((h, idx) => (
                        <div key={idx}>
                          <strong style={{ color: 'var(--beige)' }}>{h.action}</strong> — {h.note} ({new Date(h.at).toLocaleString()})
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
