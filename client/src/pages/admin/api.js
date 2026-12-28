import { useEffect, useState } from 'react';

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
