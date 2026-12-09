import { useEffect, useRef, useState } from 'react';
import { connectionApi } from '../connectionApi';

const key = 'pam.connections.retryAt';
const read = () => { try { return Number(sessionStorage.getItem(key)) || 0; } catch { return 0; } };
export function useConsoleRetry(accessToken) {
  const deadline = useRef(read());
  const [retrySeconds, setRetrySeconds] = useState(() => Math.max(0, Math.ceil((deadline.current - Date.now()) / 1000)));
  useEffect(() => {
    const timer = setInterval(() => {
      deadline.current = Math.max(deadline.current, read());
      setRetrySeconds(Math.max(0, Math.ceil((deadline.current - Date.now()) / 1000)));
    }, 1000);
    return () => clearInterval(timer);
  }, []);
  async function request(path = '', method = 'GET', body) {
    const remaining = Math.max(deadline.current, read()) - Date.now();
    if (remaining > 0) throw Object.assign(new Error('Rate limit reached. Wait for the countdown.'), { status: 429, retryAfterSeconds: Math.ceil(remaining / 1000) });
    try { return await connectionApi(accessToken, path, method, body); }
    catch (error) {
      if (error.status === 429) {
        deadline.current = Date.now() + error.retryAfterSeconds * 1000;
        try { sessionStorage.setItem(key, String(deadline.current)); } catch { /* Storage may be disabled. */ }
        setRetrySeconds(error.retryAfterSeconds);
      }
      throw error;
    }
  }
  return { request, retrySeconds };
}
