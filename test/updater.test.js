'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const axios = require('axios');

test('uma resposta inválida preserva o último PRICETAB válido', async (t) => {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pricetab-test-'));
  process.env.DATA_DIR = dataDir;
  process.env.PRICETAB_URL = 'https://example.invalid/pricetab';
  const { update, PRICETAB_PATH } = require('../src/updater');

  t.after(() => {
    fs.rmSync(PRICETAB_PATH, { force: true });
    fs.rmdirSync(dataDir);
  });

  const table = Buffer.from('0012345678905|PRODUTO|1.900,00||||\r\n');
  let response = { status: 200, headers: { 'content-type': 'text/plain' }, data: table };
  t.mock.method(axios, 'get', async () => response);

  assert.equal((await update()).updated, true);

  for (const [type, body] of [
    ['text/html', '<html><form><input type="password"></form></html>'],
    ['text/plain', ''],
    ['text/plain', '0012345678905|PRODUTO|'],
  ]) {
    response = { status: 200, headers: { 'content-type': type }, data: Buffer.from(body) };
    await assert.rejects(update(), /PRICETAB\.TXT inválido/);
    assert.deepEqual(fs.readFileSync(PRICETAB_PATH), table);
  }

  const newTable = Buffer.from('0012345678905|PRODUTO|35,00\n');
  response = { status: 200, headers: { 'content-type': 'application/octet-stream' }, data: newTable };
  assert.equal((await update()).updated, true);
  assert.deepEqual(fs.readFileSync(PRICETAB_PATH), newTable);
  assert.equal((await update()).updated, false);
});
