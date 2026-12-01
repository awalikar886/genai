const MESHY_BASE = 'https://api.meshy.ai/openapi/v1';

const getSingleEndpoint = () =>
  (process.env.MESHY_IMAGE_TO_3D_URL || `${MESHY_BASE}/image-to-3d`).replace(/\/+$/, '');

const getMultiEndpoint = () =>
  (process.env.MESHY_MULTI_IMAGE_TO_3D_URL || `${MESHY_BASE}/multi-image-to-3d`).replace(/\/+$/, '');

function isAllowedAssetUrl(rawUrl) {
  try {
    const u = new URL(rawUrl);
    if (u.protocol !== 'https:') return false;
    const host = u.hostname.toLowerCase();
    const extra = (process.env.AI_ALLOWED_ASSET_HOSTS || '')
      .split(',')
      .map(s => s.trim().toLowerCase())
      .filter(Boolean);
    return host === 'meshy.ai' || host.endsWith('.meshy.ai') || extra.includes(host);
  } catch {
    return false;
  }
}

async function fetchWithRateLimitRetry(url, init = {}, maxRetries = 3) {
  let attempt = 0;
  while (true) {
    const res = await fetch(url, init);
    if ((res.status === 429 || res.status >= 500) && attempt < maxRetries) {
      const retryAfter = parseInt(res.headers.get('retry-after') || '0', 10);
      const waitMs = retryAfter > 0 ? retryAfter * 1000 : Math.min(12000, 1500 * Math.pow(2, attempt));
      await new Promise(r => setTimeout(r, waitMs));
      attempt++;
      continue;
    }
    return res;
  }
}

/**
 * Provider-independent AI 3D Generation Adapter interface.
 */
class AI3DProvider {
  constructor(name) {
    this.name = name;
  }
  isConfigured() {
    return false;
  }
  async generateFromImages(views, options = {}) {
    throw new Error('generateFromImages() not implemented');
  }
  async getTaskStatus(taskId, mode) {
    throw new Error('getTaskStatus() not implemented');
  }
  async downloadModel(modelUrl) {
    throw new Error('downloadModel() not implemented');
  }
  async cancelTask(taskId, mode) {
    throw new Error('cancelTask() not implemented');
  }
}

class MeshyProvider extends AI3DProvider {
  constructor() {
    super('meshy');
  }

  isConfigured() {
    return Boolean(process.env.MESHY_API_KEY && process.env.MESHY_API_KEY.trim().length > 8);
  }

  _headers(json = true) {
    return {
      Authorization: `Bearer ${process.env.MESHY_API_KEY.trim()}`,
      ...(json ? { 'Content-Type': 'application/json' } : {}),
    };
  }

  /**
   * Accepts 1 to 4 reference photographs and initiates a Meshy task requesting GLB output.
   * Uses multi-image-to-3d whenever multiple views are provided (or when forceMultiView is set).
   */
  async generateFromImages(views = [], options = {}) {
    if (!this.isConfigured()) {
      throw new Error(
        'MESHY_API_KEY is not configured on the server. Add MESHY_API_KEY to backend/.env to enable AI 3D generation.'
      );
    }
    if (!Array.isArray(views) || !views.length) {
      throw new Error('At least one product reference photograph is required for AI 3D generation');
    }

    const cappedViews = views.slice(0, 4);
    const dataUris = cappedViews.map(v => {
      const mime = v.mimeType && v.mimeType.startsWith('image/') ? v.mimeType : 'image/jpeg';
      return `data:${mime};base64,${v.buffer.toString('base64')}`;
    });

    const endpointMode = options.endpointMode || 'auto';
    const useMulti =
      endpointMode === 'multi-image-to-3d'
        ? true
        : endpointMode === 'image-to-3d'
          ? false
          : dataUris.length > 1;
    const endpoint = useMulti ? getMultiEndpoint() : getSingleEndpoint();
    const aiModel = options.aiModel || process.env.MESHY_MODEL || 'meshy-4';

    const body = useMulti
      ? {
          image_urls: dataUris,
          ai_model: aiModel,
          should_remesh: true,
          should_texture: true,
        }
      : {
          image_url: dataUris[0],
          ai_model: aiModel,
          enable_pbr: true,
          should_remesh: true,
          should_texture: true,
        };

    const res = await fetchWithRateLimitRetry(endpoint, {
      method: 'POST',
      headers: this._headers(true),
      body: JSON.stringify(body),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.message || data.error || `Meshy API returned HTTP ${res.status}`);
    }

    const taskId = data.result || data.id;
    if (!taskId) {
      throw new Error('Meshy API did not return a task ID');
    }

    return {
      provider: this.name,
      providerTaskId: taskId,
      mode: useMulti ? 'ai_multiview' : 'ai_single',
      aiModel,
      endpoint,
    };
  }

  async getTaskStatus(taskId, mode = 'ai_single') {
    if (!this.isConfigured()) {
      throw new Error('MESHY_API_KEY is not configured');
    }
    const base = mode === 'ai_multiview' ? getMultiEndpoint() : getSingleEndpoint();
    const res = await fetchWithRateLimitRetry(`${base}/${encodeURIComponent(taskId)}`, {
      headers: this._headers(false),
    });
    const task = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(task.message || `Meshy status check failed (${res.status})`);
    }
    return {
      id: task.id || taskId,
      status: task.status,
      progress: typeof task.progress === 'number' ? task.progress : 0,
      modelUrl: task.model_urls?.glb || task.model_url || null,
      thumbnailUrl: task.thumbnail_url || null,
      error: task.task_error?.message || null,
      costMetadata: {
        creditCost: task.credit_cost ?? null,
        polycount: task.polycount ?? null,
        aiModel: task.ai_model || process.env.MESHY_MODEL || 'meshy-4',
      },
    };
  }

  async downloadModel(modelUrl) {
    if (!modelUrl || !isAllowedAssetUrl(modelUrl)) {
      throw new Error('Generated model URL failed HTTPS / Meshy domain allowlist validation');
    }
    const dl = await fetchWithRateLimitRetry(modelUrl, {});
    if (!dl.ok) {
      throw new Error(`Failed to download generated GLB asset (HTTP ${dl.status})`);
    }
    return Buffer.from(await dl.arrayBuffer());
  }

  async cancelTask(taskId, mode = 'ai_single') {
    if (!this.isConfigured() || !taskId) return { ok: false };
    const base = mode === 'ai_multiview' ? getMultiEndpoint() : getSingleEndpoint();
    try {
      const res = await fetch(`${base}/${encodeURIComponent(taskId)}`, {
        method: 'DELETE',
        headers: this._headers(false),
      });
      return { ok: res.ok };
    } catch {
      return { ok: false };
    }
  }

  async pollUntilComplete(taskId, mode = 'ai_single', { onProgress, isCancelled } = {}) {
    const maxPolls = 96; // ~8 minutes at 5s interval
    for (let i = 0; i < maxPolls; i++) {
      if (typeof isCancelled === 'function' && (await isCancelled())) {
        await this.cancelTask(taskId, mode);
        throw new Error('Job cancelled by administrator');
      }

      const task = await this.getTaskStatus(taskId, mode);
      const mappedPct = Math.min(70, Math.max(10, Math.round(task.progress * 0.65)));
      if (typeof onProgress === 'function') {
        await onProgress(mappedPct);
      }

      if (task.status === 'SUCCEEDED') {
        const glbBuffer = await this.downloadModel(task.modelUrl);
        return {
          glbBuffer,
          thumbnailUrl: task.thumbnailUrl,
          rawTask: {
            id: task.id,
            status: task.status,
            ...task.costMetadata,
          },
        };
      }

      if (task.status === 'FAILED' || task.status === 'EXPIRED' || task.status === 'CANCELED') {
        throw new Error(task.error || `Meshy generation ${String(task.status).toLowerCase()}`);
      }

      await new Promise(r => setTimeout(r, 5000));
    }

    throw new Error('Meshy AI generation timed out before completion');
  }
}

const PROVIDERS = {
  meshy: new MeshyProvider(),
};

function getProvider(name = 'meshy') {
  const provider = PROVIDERS[String(name || 'meshy').toLowerCase()];
  if (!provider) {
    throw new Error(`Unsupported AI 3D provider: ${name}`);
  }
  return provider;
}

module.exports = {
  AI3DProvider,
  MeshyProvider,
  getProvider,
  isAllowedAssetUrl,
};
