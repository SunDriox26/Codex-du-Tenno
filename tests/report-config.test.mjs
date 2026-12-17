import { test } from 'node:test';
import assert from 'node:assert/strict';
import reportConfig from '../api/report-config.js';

const names = ['REPORT_SERVICE_URL', 'REPORT_FORM_URL'];
function call(method, vars) {
  const prior = names.map(name => process.env[name]);
  for (const name of names) {
    if (vars[name]) process.env[name] = vars[name];
    else delete process.env[name];
  }
  const result = { headers: {} };
  const res = {
    setHeader(name, value) { result.headers[name] = value; },
    status(code) { result.status = code; return this; },
    json(value) { result.body = value; },
  };
  try { reportConfig({ method }, res); }
  finally {
    names.forEach((name, i) => {
      if (prior[i] === undefined) delete process.env[name];
      else process.env[name] = prior[i];
    });
  }
  return result;
}

test('expose seulement les URL publiques configurées', () => {
  const result = call('GET', {
    REPORT_SERVICE_URL: 'https://bot.example.com/api/report',
    REPORT_FORM_URL: 'https://codex.example.com/signalement',
  });
  assert.equal(result.status, 200);
  assert.equal(result.headers['Cache-Control'], 'no-store');
  assert.deepEqual(result.body, {
    endpoint: 'https://bot.example.com/api/report',
    form: 'https://codex.example.com/signalement',
  });
});

test('refuse les destinations mal configurées et les méthodes d’écriture', () => {
  const result = call('GET', {
    REPORT_SERVICE_URL: 'http://bot.example.com/api/report',
    REPORT_FORM_URL: 'https://codex.example.com/signalement?confidentiel=1',
  });
  assert.deepEqual(result.body, { endpoint: null, form: null });
  assert.equal(call('POST', {}).status, 405);
});
