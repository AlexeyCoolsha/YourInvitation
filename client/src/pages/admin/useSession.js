import { useCallback, useEffect, useRef, useState } from 'react';
import { request } from './api';

function access(user) {
  return user?.role === 'ADMIN' ? 'admin' : 'denied';
}

export function useSession() {
  const [status, setStatus] = useState('checking');
  const channel = useRef(null);

  useEffect(() => {
    if (!window.BroadcastChannel) return;
    const events = new BroadcastChannel('admin-session');
    channel.current = events;
    events.onmessage = () => setStatus('checking');
    return () => {
      events.close();
      channel.current = null;
    };
  }, []);

  useEffect(() => {
    if (!['checking', 'admin', 'denied'].includes(status)) return;
    const controller = new AbortController();
    const { signal } = controller;
    let pending = false;
    async function check() {
      if (pending) return;
      pending = true;
      try {
        const { user } = await request('auth/session', { signal });
        if (!signal.aborted) setStatus(access(user));
      } catch (error) {
        if (!signal.aborted) setStatus(error.status === 401 ? 'login' : 'offline');
      } finally {
        pending = false;
      }
    }
    if (status === 'checking') check();
    const timer = setInterval(check, 30000);
    window.addEventListener('focus', check);
    window.addEventListener('pageshow', check);
    return () => {
      controller.abort();
      clearInterval(timer);
      window.removeEventListener('focus', check);
      window.removeEventListener('pageshow', check);
    };
  }, [status]);

  const api = useCallback(async (path, options) => {
    try {
      return await request(path, options);
    } catch (error) {
      if (error.status === 401) setStatus('login');
      if (error.status === 403) setStatus('denied');
      throw error;
    }
  }, []);

  async function login(credentials) {
    const { user } = await request('auth/login', { body: credentials });
    setStatus(access(user));
    channel.current?.postMessage('changed');
  }

  async function logout() {
    setStatus('leaving');
    try {
      await request('auth/logout', { body: {} });
      setStatus('login');
      channel.current?.postMessage('changed');
    } catch {
      setStatus('logoutFailed');
    }
  }

  return { status, login, logout, api, retry: () => setStatus('checking') };
}
