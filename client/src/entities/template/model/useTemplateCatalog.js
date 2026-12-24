import { useEffect, useState } from 'react';
import { fetchCatalog } from './catalog';
import { templateCategories } from './categories';
import { templates } from './templates';

const legacy = import.meta.env.VITE_TEMPLATE_CATALOG === 'legacy';

export function useTemplateCatalog() {
  const [catalog, setCatalog] = useState(legacy ? { categories: templateCategories, templates } : null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (legacy) return;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);
    let active = true;
    fetchCatalog(controller.signal)
      .then((data) => { if (active) setCatalog(data); })
      .catch(() => { if (active) setCatalog({ error: true }); })
      .finally(() => clearTimeout(timeout));
    return () => {
      active = false;
      clearTimeout(timeout);
      controller.abort();
    };
  }, [attempt]);

  function retry() {
    setCatalog(null);
    setAttempt((value) => value + 1);
  }
  return { catalog, retry };
}
