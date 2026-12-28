import { useCallback, useEffect, useRef, useState } from 'react';
import { request } from './request';

function access(user) {
  return user?.role === 'ADMIN' ? 'admin' : 'user';
}

export function useSession() {
  const [status, setStatus] = useState('checking');
  const [nickname, setNickname] = useState('');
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
    if (!['checking', 'admin', 'user'].includes(status)) return;
    const controller = new AbortController();
    const { signal } = controller;
    let pending = false;
    async function check() {
      if (pending) return;
      pending = true;
      try {
        const { user } = await request('auth/session', { signal });
        if (!signal.aborted) {
          setNickname(user.login);
          setStatus(access(user));
        }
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

  async function authenticate(path, credentials) {
    const { user } = await request(path, { body: credentials });
    setNickname(user.login);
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

  const handleAccessError = useCallback(error => {
    if (error.status === 401) setStatus('login');
    if (error.status === 403) setStatus('user');
  }, []);

  return {
    status, nickname, logout, handleAccessError,
    login: body => authenticate('auth/login', body),
    register: body => authenticate('auth/register', body),
    retry: () => setStatus('checking'),
  };
}
