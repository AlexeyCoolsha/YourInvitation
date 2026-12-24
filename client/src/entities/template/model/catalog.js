function previewLinks({ id, version, previewUrl, coverUrl }, siteOrigin) {
  const preview = new URL(previewUrl);
  const cover = new URL(coverUrl);
  const path = `/preview/${id}/${version}/`;
  if (!['http:', 'https:'].includes(preview.protocol) || preview.origin === siteOrigin ||
      preview.href !== preview.origin + path || !cover.href.startsWith(preview.href)) {
    throw new Error('Invalid template preview URL');
  }
  // In dev the API runs on loopback, while the browser may be on another device.
  if (preview.protocol === 'http:' && preview.hostname === '127.0.0.1' && siteOrigin) {
    const site = new URL(siteOrigin);
    if (site.protocol === 'http:') {
      preview.hostname = cover.hostname = site.hostname;
      if (preview.origin === site.origin) throw new Error('Invalid template preview URL');
    }
  }
  return { demoUrl: preview.href, src: cover.href };
}

export function adaptCatalog(categories, templates, siteOrigin) {
  return {
    categories: categories.map(({ slug, name }) => ({
      id: slug, label: name, kind: slug === 'printed' ? 'print' : undefined,
    })),
    templates: templates.map((row) => {
      const { id, name, category, priceMinor } = row;
      const { demoUrl, src } = previewLinks(row, siteOrigin);
      return {
        id, name, categoryId: category, price: priceMinor / 100, demoUrl,
        preview: { src, width: 375, height: 805, alt: `Обложка «${name}»`, objectPosition: 'center top' },
      };
    }),
  };
}

export async function fetchCatalog(signal) {
  async function get(path) {
    const response = await fetch(path, { signal });
    if (!response.ok) throw new Error('Catalog request failed');
    return response.json();
  }
  const [{ categories }, { templates }] = await Promise.all([
    get('/api/template-categories'), get('/api/templates'),
  ]);
  return adaptCatalog(categories, templates, window.location.origin);
}
