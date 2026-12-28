import { useEffect, useState } from 'react';

export async function request(path, { body, signal } = {}) {
  const response = await fetch('/api/' + path, {
    credentials: 'same-origin',
    cache: 'no-store',
    redirect: 'error',
    signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(30000)]) : AbortSignal.timeout(30000),
    ...(body && {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Invitation-Request': '1' },
      body: JSON.stringify(body),
    }),
  });
  const result = await response.json();
  if (!response.ok) throw Object.assign(new Error(result.error), { status: response.status });
  return result;
}

// Key the consuming component by path to discard the previous page immediately.
export function useResource(api, path, keepData = false) {
  const [state, setState] = useState({});
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    api(path, { signal }).then(
      data => { if (!signal.aborted) setState({ data }); },
      () => { if (!signal.aborted) setState(old => ({ ...old, failed: true })); },
    );
    return () => controller.abort();
  }, [api, path, attempt]);

  function reload() {
    if (!keepData) setState({});
    setAttempt(value => value + 1);
  }
  return { ...state, reload };
}
