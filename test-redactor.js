'use strict';
// Tests for prompt-redactor. The core engine lives inside index.html
// (single-file tool, simonw style); this harness extracts the
// <script id="redactor-core"> block and exercises it directly.
//
// Run: node test-redactor.js

const fs = require('fs');
const path = require('path');

const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');

// Every script block must at least parse (catches UI syntax errors too).
const blocks = [...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)];
let pass = 0, fail = 0;
function t(name, cond) {
  if (cond) { pass++; console.log('ok   - ' + name); }
  else { fail++; console.log('FAIL - ' + name); }
}
t('found script blocks', blocks.length >= 2);
for (const b of blocks) {
  try { new Function(b[1]); } catch (e) { t('script block parses: ' + e.message, false); }
}

// ---- i18n dictionaries -------------------------------------------------------
const i18nMatch = html.match(/<script id="redactor-i18n">([\s\S]*?)<\/script>/);
t('found i18n block', !!i18nMatch);
const DICT = new Function(i18nMatch[1] + '\n;return REDACTOR_I18N;')();
t('i18n has en + zh', !!DICT.en && !!DICT.zh);
t('i18n top-level key parity',
  JSON.stringify(Object.keys(DICT.en).sort()) === JSON.stringify(Object.keys(DICT.zh).sort()));
t('i18n cats parity',
  JSON.stringify(Object.keys(DICT.en.cats).sort()) === JSON.stringify(Object.keys(DICT.zh.cats).sort()));
t('i18n kinds parity',
  JSON.stringify(Object.keys(DICT.en.kinds).sort()) === JSON.stringify(Object.keys(DICT.zh.kinds).sort()));
t('i18n function entries',
  ['stats', 'mappingNote', 'moreNote'].every(k => typeof DICT.en[k] === 'function' && typeof DICT.zh[k] === 'function'));
t('i18n kind labels non-empty',
  Object.keys(DICT.en.kinds).every(k => DICT.en.kinds[k] && DICT.zh.kinds[k]));
t('i18n cat labels present', Object.keys(DICT.en.cats).every(k => DICT.en.cats[k][0] && DICT.zh.cats[k][0]));
t('i18n functions run', DICT.en.stats(2, 'x') === 'Redacted 2 items — x' && DICT.zh.stats(2, 'x').indexOf('2') !== -1);

const coreMatch = html.match(/<script id="redactor-core">([\s\S]*?)<\/script>/);
if (!coreMatch) { console.error('redactor-core script not found'); process.exit(1); }
const RedactorCore = new Function(coreMatch[1] + '\n;return RedactorCore;')();

const OPENAI = 'sk-proj-9d8f7g6h5j4k3l2m1n0b9v8c7x6z5a4s3d2f1g0h';
const JWT = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiaWF0IjoxNTE2MjM5MDIyfQ.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c';
const AWS_ID = 'AKIAIOSFODNN7EXAMPLE';
const AWS_SECRET = 'wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY';

// ---- known token formats ----------------------------------------------------
let r = RedactorCore.redact('here is my key: ' + OPENAI + ' thanks');
t('openai key redacted', !r.text.includes(OPENAI) && r.text.includes('[OPENAI_KEY_1]'));

r = RedactorCore.redact(OPENAI + ' then again ' + OPENAI);
t('duplicate secret reuses placeholder',
  r.text === '[OPENAI_KEY_1] then again [OPENAI_KEY_1]' && r.detections.length === 2 && r.mapping.length === 1);

r = RedactorCore.redact('Authorization: Bearer ' + JWT);
t('jwt redacted, bearer prefix kept', !r.text.includes(JWT) && r.text.includes('Bearer [JWT_1]'));

// ---- key=value secrets ------------------------------------------------------
r = RedactorCore.redact('password = "hunter2"');
t('kv password: key kept, value masked', r.text === 'password = "[PASSWORD_1]"');

r = RedactorCore.redact('password = "changeme" and token = "your_token_here"');
t('benign placeholder values untouched', r.text.includes('"changeme"') && r.text.includes('"your_token_here"'));

r = RedactorCore.redact('AWS_ACCESS_KEY_ID=' + AWS_ID + '\nAWS_SECRET_ACCESS_KEY=' + AWS_SECRET);
t('aws access key id', r.text.includes('[AWS_ACCESS_KEY_1]'));
t('aws secret via kv', !r.text.includes(AWS_SECRET) && r.text.includes('AWS_SECRET_ACCESS_KEY=[SECRET_1]'));

// ---- URLs, cards, phones -----------------------------------------------------
r = RedactorCore.redact('DB=postgres://admin:Sup3rSecret!@db.internal:5432/app');
t('url credentials', r.text.includes('postgres://[CREDENTIALS_1]@db.internal:5432/app'));

r = RedactorCore.redact('card 4111 1111 1111 1111 exp 12/28');
t('luhn-valid card redacted', r.text.includes('[CARD_NUMBER_1]') && !r.text.includes('4111'));
r = RedactorCore.redact('number 4111 1111 1111 1112 done');
t('luhn-invalid number kept', r.text.includes('4111 1111 1111 1112'));

const PH = 'call +1 (415) 555-0132 me';
r = RedactorCore.redact(PH);
t('phone off by default', r.text === PH);
r = RedactorCore.redact(PH, { enabled: { phone: true } });
t('phone on demand', r.text.includes('[PHONE_NUMBER_1]'));
r = RedactorCore.redact('on 2024-01-15 we met', { enabled: { phone: true } });
t('dates not flagged as phones', r.text === 'on 2024-01-15 we met');

// ---- entropy scan -------------------------------------------------------------
const ENT = 'k9Xv2mQp7Lw4Rt8Yz3Nb6Jc5Fh1Gd0As';
r = RedactorCore.redact('nonce ' + ENT);
t('high-entropy string flagged', r.text.includes('[POSSIBLE_SECRET_1]'));
r = RedactorCore.redact('nonce ' + ENT, { enabled: { entropy: false } });
t('entropy scan can be disabled', r.text.includes(ENT));

// ---- PEM, custom, exclusions ---------------------------------------------------
const PEM = '-----BEGIN OPENSSH PRIVATE KEY-----\nb3BlbnNzaC1rZXktdjEAAAAABG5vbmUAAAAEbm9uZQAAAAAAAAAB\n-----END OPENSSH PRIVATE KEY-----';
r = RedactorCore.redact('here\n' + PEM + '\nend');
t('private key block redacted', !r.text.includes('b3BlbnNzaC1rZXktdjE') && r.text.includes('[PRIVATE_KEY_1]'));

r = RedactorCore.redact('deploy Project Nightshade to prod, mention Project Nightshade twice', { custom: ['Project Nightshade'] });
t('custom string redacted everywhere', r.text === 'deploy [CUSTOM_1] to prod, mention [CUSTOM_1] twice');

r = RedactorCore.redact('mail jane.doe@example.com', { excluded: new Set(['[EMAIL_1]']) });
t('excluded detection kept in output', r.text === 'mail jane.doe@example.com' && r.detections.length === 1);

r = RedactorCore.redact('tell me a joke about ducks');
t('plain english untouched', r.text === 'tell me a joke about ducks');

// ---- full sample: coverage, idempotence, roundtrip ------------------------------
const SAMPLE = [
  'Help me debug this Python script — it worked yesterday from 10.20.30.40 but now returns 401:',
  '',
  'import requests',
  'from openai import OpenAI',
  '',
  'DB_URL = "postgres://admin:Sup3rSecret!@db.staging.internal:5432/app"',
  'headers = {"Authorization": "Bearer ' + JWT + '"}',
  'client = OpenAI(api_key="' + OPENAI + '")',
  '',
  'For S3 access I temporarily used:',
  'AWS_ACCESS_KEY_ID=' + AWS_ID,
  'AWS_SECRET_ACCESS_KEY=' + AWS_SECRET,
  '',
  'db password = "hunter2"',
  '',
  'If you need to reproduce, ask jane.doe@example.com or call her +1 (415) 555-0132.',
  'The corporate card on the billing account is 4111 1111 1111 1111, exp 12/28.',
  ''
].join('\n');

r = RedactorCore.redact(SAMPLE);
const kinds = r.detections.map(d => d.kind);
for (const k of ['CREDENTIALS', 'JWT', 'OPENAI_KEY', 'AWS_ACCESS_KEY', 'SECRET', 'PASSWORD', 'EMAIL', 'CARD_NUMBER', 'IP_ADDRESS']) {
  t('sample detects ' + k, kinds.includes(k));
}
const leaked = ['Sup3rSecret!', OPENAI, JWT, AWS_ID, AWS_SECRET, 'jane.doe@example.com', '4111 1111 1111 1111', '10.20.30.40', 'hunter2']
  .filter(s => r.text.includes(s));
t('sample leaks nothing', leaked.length === 0);
t('sample keeps url shape', r.text.includes('postgres://[CREDENTIALS_1]@db.staging.internal:5432/app'));
t('sample keeps kv shape', r.text.includes('db password = "[PASSWORD_1]"'));
t('sample keeps bearer shape', r.text.includes('"Authorization": "Bearer [JWT_1]"'));
t('phone survives by default', r.text.includes('555-0132'));

const again = RedactorCore.redact(r.text);
t('output is idempotent', again.detections.length === 0);

t('restore roundtrip', RedactorCore.restore(r.text, r.mapping) === SAMPLE);

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
