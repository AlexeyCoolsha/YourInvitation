export const mobileLayoutQuery = '(max-width: 830px)';
export const siteScrollportId = 'site-scrollport';

export function getSiteScrollport() {
  return globalThis.matchMedia?.(mobileLayoutQuery).matches
    ? document.getElementById(siteScrollportId)
    : null;
}
