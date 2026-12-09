import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { retryAfterSeconds } from '../src/features/connections/retryAfter.mjs';

test('Retry-After handles seconds, HTTP dates and absent/invalid values', () => {
  assert.equal(retryAfterSeconds('27'), 27);
  assert.equal(retryAfterSeconds('0'), 1);
  assert.equal(retryAfterSeconds('-1'), 60);
  const now = Date.parse('2026-11-12T10:00:00Z');
  assert.equal(retryAfterSeconds('Thu, 12 Nov 2026 10:01:30 GMT', now), 90);
  for (const value of [null, '', 'invalid']) assert.equal(retryAfterSeconds(value), 60);
});

test('Connection requests preserve rate-limit timing for JSON and plain text errors', async () => {
  const path = new URL('../src/features/connections/connectionApi.js', import.meta.url);
  const source = (await readFile(path, 'utf8'))
    .replace("import { apiBaseUrl } from '../../shared/config/environment';", "const apiBaseUrl = '';")
    .replace("'./retryAfter.mjs'", JSON.stringify(new URL('./retryAfter.mjs', path).href));
  const { connectionApi } = await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'));
  const original = globalThis.fetch;
  try {
    for (const body of ['Too many requests, please try again later.', JSON.stringify({ message: 'Rate limited' })]) {
      globalThis.fetch = async () => new Response(body, { status: 429, headers: { 'Retry-After': '42' } });
      await assert.rejects(connectionApi('test', '/mysql/sessions'), error => error.status === 429 && error.retryAfterSeconds === 42);
    }
    globalThis.fetch = async () => new Response('Too many requests', { status: 429 });
    await assert.rejects(connectionApi('test', '/mongodb/sessions'), error => error.status === 429 && error.retryAfterSeconds === 60);
    globalThis.fetch = async () => new Response(JSON.stringify({ message: 'Session expired' }), { status: 401 });
    await assert.rejects(connectionApi('test'), error => error.status === 401 && error.message === 'Session expired');
  } finally { globalThis.fetch = original; }
});
