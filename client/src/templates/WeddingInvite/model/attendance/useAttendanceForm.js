import { useEffect, useRef, useState } from 'react';
import { validateAttendance } from './validation.js';

/** Ephemeral React state only. Delivery is injected by the composition layer.
 * No backend adapter is provided until server validation/receipts are implemented.
 */
export function useAttendanceForm(fields = [], adapter) {
  const [values, setValues] = useState({});
  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState('idle');
  const busy = useRef(false);
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  function change(id, value) {
    setValues((current) => ({ ...current, [id]: value }));
    setErrors((current) => ({ ...current, [id]: undefined }));
    setStatus('idle');
  }

  async function submit(event) {
    event?.preventDefault();
    if (busy.current) return;
    const result = validateAttendance(fields, values);
    setErrors(result.errors);
    if (!result.isValid) {
      setStatus('invalid');
      return;
    }
    if (!adapter?.submit) {
      setStatus('unavailable');
      return;
    }
    busy.current = true;
    setStatus('submitting');
    try {
      // Preview does not even receive the validated personal data.
      const response = await (adapter.mode === 'preview' ? adapter.submit() : adapter.submit(result.data));
      if (mounted.current) setStatus(response?.status === 'demo' ? 'demo' : 'unavailable');
    } catch {
      if (mounted.current) setStatus('error');
    } finally {
      busy.current = false;
    }
  }

  return { values, errors, status, change, submit };
}
