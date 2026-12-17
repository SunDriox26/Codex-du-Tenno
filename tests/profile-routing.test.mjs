import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EQUIPMENT_KEYS } from '../lib/equipment.mjs';

const origin = 'https://codex-test.example';
const host = new URL(origin).host;
// Test-only values, never sent to any provider.
Object.assign(process.env, {
  CODEX_ORIGIN: origin,
  DISCORD_REDIRECT_URI: origin + '/api/discord-callback',
  DISCORD_CLIENT_ID: '100000000000000000',
  DISCORD_CLIENT_SECRET: 'test-fixture',
  PROFILE_SESSION_SECRET: '0'.repeat(64),
  PROFILE_STORAGE_KEY: '1'.repeat(64),
  BLOB_READ_WRITE_TOKEN: 'test-fixture',
});
const login = (await import('../api/discord-login.js')).default;
const callback = (await import('../api/discord-callback.js')).default;
const { createHandler } = await import('../api/profile.js');
const { SESSION, seal } = await import('../lib/security.mjs');

async function invoke(fn, { method = 'GET', url = '/', headers = {}, body } = {}) {
  const result = { headers: {} };
  const res = {
    setHeader(name, value) { result.headers[name.toLowerCase()] = value; },
    set statusCode(code) { result.status = code; },
    end(data) { result.body = data && JSON.parse(data); },
  };
  await fn({ method, url, headers: { host, ...headers }, body }, res);
  return result;
}

test('la connexion Discord utilise le domaine de test et PKCE', async () => {
  const result = await invoke(login, { url: '/api/discord-login' });
  assert.equal(result.status, 303);
  const target = new URL(result.headers.location);
  assert.equal(target.origin, 'https://discord.com');
  assert.equal(target.searchParams.get('redirect_uri'), origin + '/api/discord-callback');
  assert.equal(target.searchParams.get('scope'), 'identify');
  assert.equal(target.searchParams.get('code_challenge_method'), 'S256');
  assert.match(result.headers['set-cookie'], /HttpOnly; SameSite=Lax/);
  assert.equal((await invoke(login, { headers: { host: 'autre.example', 'x-forwarded-host': host } })).status, 403);
});

test('callback annulé ou sans état : aucune connexion', async () => {
  for (const [query, expected] of [['error=access_denied','annulee'], ['','indisponible']]) {
    const result = await invoke(callback, { url: '/api/discord-callback?' + query });
    assert.equal(result.status, 303);
    assert.equal(result.headers.location, '/profil.html?connexion=' + expected);
    assert.match(result.headers['set-cookie'], /Max-Age=0/);
  }
});

test('profil : session privée, sauvegarde simulée et écriture transversale refusée', async () => {
  const user = '100000000000000000';
  const generation = 'A'.repeat(43);
  const record = { version: 1, generation, mastered: [], goals: {}, favorites: [] };
  let saves = 0;
  const handler = createHandler({
    async authenticated(id, gen) { assert.equal(id, user); assert.equal(gen, generation); return { data: record }; },
    async save(id, gen) { assert.equal(id, user); assert.equal(gen, generation); saves++; return record; },
  });
  const guest = await invoke(handler, { url: '/api/profile?mode=session' });
  assert.deepEqual(guest.body, { ok: true, authenticated: false, loginAvailable: true });
  assert.match(guest.headers['cache-control'], /no-store/);
  const token = await seal({ sub: user, generation, name: 'Tenno Test' },'session','10m');
  const cookie = SESSION + '=' + token;
  const profile = await invoke(handler, { url: '/api/profile', headers: { cookie } });
  assert.equal(profile.body.name, 'Tenno Test');
  const data = { method: 'POST', url: '/api/profile', body: { action: 'save', changes: [{ key: EQUIPMENT_KEYS.values().next().value, mastered: true }] } };
  const invalid = await invoke(handler, { ...data, headers: { cookie, origin: 'https://autre.example', 'content-type': 'application/json' } });
  assert.equal(invalid.status, 403);
  const saved = await invoke(handler, { ...data, headers: { cookie, origin, 'content-type': 'application/json' } });
  assert.equal(saved.status, 200);
  assert.equal(saves, 1);
});
