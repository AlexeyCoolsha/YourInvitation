const prefix = 'your-invitation:scroll:';
const valid = (value) => value && Number.isFinite(value.left) && value.left >= 0 && Number.isFinite(value.top) && value.top >= 0;

// Only numeric viewport coordinates are persisted, never form values or URLs.
export function saveRoutePosition(key, position, storage) {
  if (!valid(position)) return;
  try { (storage ?? globalThis.sessionStorage)?.setItem(prefix + key, JSON.stringify({ left: position.left, top: position.top })); } catch { /* Storage is optional. */ }
}

export function readRoutePosition(key, storage) {
  try {
    const value = JSON.parse((storage ?? globalThis.sessionStorage)?.getItem(prefix + key) ?? 'null');
    return valid(value) ? { left: value.left, top: value.top } : null;
  } catch { return null; }
}
