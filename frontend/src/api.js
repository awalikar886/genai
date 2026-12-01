export async function api(path, { method = 'GET', body, token } = {}) {
  const r = await fetch('/api' + path, {
    method,
    body: body ? JSON.stringify(body) : undefined,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: 'Bearer ' + token } : {}),
    },
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.message || 'Request failed');
  return d;
}

export async function apiUpload(path, formData, token, method = 'POST') {
  const r = await fetch('/api' + path, {
    method,
    body: formData,
    headers: {
      ...(token ? { Authorization: 'Bearer ' + token } : {}),
    },
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.message || 'Upload failed');
  return d;
}

export const inr = n => '₹' + Number(n || 0).toLocaleString('en-IN');

export function getProductDiscount(product) {
  if (!product) return { mrp: 0, discountPercent: 0 };
  const idStr = String(product._id || product.name || '0');
  let hash = 0;
  for (let i = 0; i < idStr.length; i++) {
    hash = (hash << 5) - hash + idStr.charCodeAt(i);
    hash |= 0;
  }
  const discounts = [18, 25, 32, 40, 48, 55, 62];
  const pct = discounts[Math.abs(hash) % discounts.length];
  const mrp = Math.round((product.price / (1 - pct / 100)) / 50) * 50;
  return { mrp, discountPercent: pct };
}
