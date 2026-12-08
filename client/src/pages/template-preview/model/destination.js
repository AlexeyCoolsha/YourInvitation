/** Compatibility redirect only: invitation code is never imported by the site. */
export function resolveTemplateDestination(demoUrl, currentUrl) {
  if (!demoUrl) return null;
  try {
    const destination = new URL(demoUrl, currentUrl);
    if (!['http:', 'https:'].includes(destination.protocol)) return null;
    return destination.href === currentUrl ? null : destination.href;
  } catch {
    return null;
  }
}
