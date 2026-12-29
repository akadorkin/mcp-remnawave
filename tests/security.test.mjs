import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

import { loadConfig } from '../.test-dist/config.js';
import { Output, REDACTED } from '../.test-dist/core/output.js';
import { StateStore, resolveConfinedPath } from '../.test-dist/core/state.js';
import { xraySafetyBlockers, assertSafeApiPath, encodePathSegment } from '../.test-dist/core/validate.js';
import { createServer } from '../.test-dist/server.js';

function makeTestConfig(stateDir, overrides = {}) {
    return {
        baseUrl: 'https://panel.example.invalid',
        apiToken: 'super-secret-panel-token-xyz',
        apiKey: 'super-secret-api-key-abc',
        cfAccessClientSecret: 'super-secret-cf-123',
        readonly: false,
        stateDir,
        maxOutputChars: 40000,
        scratchKeepDays: 14,
        redactKeys: loadConfig ? undefined : [],
        requestTimeoutMs: 5000,
        subBaseUrl: 'https://panel.example.invalid/api/sub',
        ...overrides,
    };
}

test('resolveConfinedPath and StateStore.readBackup block path traversal', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mcp-rw-sec-'));
    try {
        const outsideFile = path.join(tmp, 'secret.json');
        fs.writeFileSync(outsideFile, JSON.stringify({ kind: 'host', uuid: 'u1', data: { leak: true } }));
        const stateDir = path.join(tmp, 'state');
        const store = new StateStore(makeTestConfig(stateDir, { redactKeys: [] }));
        const saved = store.backup('host', '11111111-1111-4111-8111-111111111111', 'demo', 'test', { ok: true });

        // Legitimate backup inside backupDir succeeds
        const rec = store.readBackup(saved);
        assert.equal(rec.uuid, '11111111-1111-4111-8111-111111111111');

        // Traversal via relative .. or absolute path outside backupDir MUST throw
        assert.throws(() => store.readBackup(outsideFile), /outside|confined|escape/i);
        assert.throws(() => store.readBackup('../../secret.json'), /outside|confined|escape/i);
        assert.throws(() => resolveConfinedPath(store.backupDir, '/etc/passwd'), /outside|confined|escape/i);
    } finally {
        fs.rmSync(tmp, { recursive: true, force: true });
    }
});

test('DEFAULT_REDACT masks passwords, tokens, decryption, secretKey, and Output.error scrubs config tokens', () => {
    const prevUrl = process.env.REMNAWAVE_BASE_URL;
    const prevTok = process.env.REMNAWAVE_API_TOKEN;
    const prevRedact = process.env.REMNAWAVE_REDACT_KEYS;
    try {
        process.env.REMNAWAVE_BASE_URL = 'https://panel.example.invalid';
        process.env.REMNAWAVE_API_TOKEN = 'tok-live-secret-99999';
        delete process.env.REMNAWAVE_REDACT_KEYS;
        const cfg = loadConfig();
        const out = new Output(cfg);

        const redacted = out.redact({
            privateKey: 'priv1',
            secretKey: 'sec1',
            preSharedKey: 'psk1',
            decryption: 'mlkem768-secret',
            password: 'pw1',
            pass: 'pw2',
            token: 'tok1',
            apiToken: 'tok2',
            trojanPassword: 'tpw',
            ssPassword: 'spw',
            publicKey: 'pub-is-safe',
        });
        for (const k of ['privateKey', 'secretKey', 'preSharedKey', 'decryption', 'password', 'pass', 'token', 'apiToken', 'trojanPassword', 'ssPassword']) {
            assert.equal(redacted[k], REDACTED, `expected ${k} to be redacted`);
        }
        assert.equal(redacted.publicKey, 'pub-is-safe');

        const errResp = out.error(new Error('Upstream echoed Bearer tok-live-secret-99999 in error'));
        assert.equal(errResp.isError, true);
        assert.doesNotMatch(errResp.content[0].text, /tok-live-secret-99999/);
    } finally {
        if (prevUrl === undefined) delete process.env.REMNAWAVE_BASE_URL; else process.env.REMNAWAVE_BASE_URL = prevUrl;
        if (prevTok === undefined) delete process.env.REMNAWAVE_API_TOKEN; else process.env.REMNAWAVE_API_TOKEN = prevTok;
        if (prevRedact === undefined) delete process.env.REMNAWAVE_REDACT_KEYS; else process.env.REMNAWAVE_REDACT_KEYS = prevRedact;
    }
});

test('xraySafetyBlockers rejects ::ffff: IPv4-mapped IPv6 CIDRs and tcp-frag dialerProxy', () => {
    const badProfile = {
        routing: {
            rules: [
                { type: 'field', ip: ['100.64.0.0/10', '::ffff:0:0/96'], outboundTag: 'block' },
            ],
        },
    };
    const profileErrors = xraySafetyBlockers(badProfile, 'config-profile');
    assert.ok(profileErrors.some((e) => e.includes('::ffff:0:0/96')), `expected ::ffff: blocker, got ${profileErrors}`);

    const badTemplate = {
        outbounds: [{ tag: 'direct', streamSettings: { sockopt: { dialerProxy: 'tcp-frag' } } }],
    };
    const tplErrors = xraySafetyBlockers(badTemplate, 'sub-template');
    assert.ok(tplErrors.some((e) => e.includes('tcp-frag')), `expected tcp-frag blocker, got ${tplErrors}`);

    const cleanProfile = {
        routing: {
            rules: [{ type: 'field', ip: ['100.64.0.0/10', 'fd7a:115c:a1e0::/48', 'geoip:private'], outboundTag: 'block' }],
        },
    };
    assert.deepEqual(xraySafetyBlockers(cleanProfile, 'config-profile'), []);
});

test('assertSafeApiPath and encodePathSegment prevent API path traversal', () => {
    assert.equal(assertSafeApiPath('/api/nodes/1234'), '/api/nodes/1234');
    assert.throws(() => assertSafeApiPath('/api/../admin'), /invalid|traversal/i);
    assert.throws(() => assertSafeApiPath('/api/nodes?foo=bar'), /invalid|query/i);
    assert.throws(() => assertSafeApiPath('/api/nodes#frag'), /invalid|fragment/i);
    assert.throws(() => encodePathSegment('../nodes'), /invalid|segment/i);
    assert.equal(encodePathSegment('user_name-1'), 'user_name-1');
});

test('readonly mode does not expose keygen_get', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mcp-rw-ro-'));
    try {
        const srv = createServer(makeTestConfig(tmp, { readonly: true, redactKeys: [] }));
        const registeredTools = srv._registeredTools ?? {};
        assert.equal('keygen_get' in registeredTools, false, 'keygen_get must not be registered in readonly mode');
    } finally {
        fs.rmSync(tmp, { recursive: true, force: true });
    }
});
