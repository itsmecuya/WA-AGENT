import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { WebSocket } from 'ws';
import { startCuyaraServer } from '../server.ts';
import { AiSettingsManager } from './aiSettingsManager.ts';
import { ConfigManager } from './configManager.ts';
import { WebhookManager } from './ecosystemServices.ts';
import { ImageHostingError, ImageHostingService } from './imageHostingService.ts';
import { StructuredBotLogger } from './logger.ts';
import { OpenPluginHost } from './openPluginHost.ts';
import { computePluginPackageDigest, OFFICIAL_BUNDLED_PLUGIN_HASHES } from './pluginTrust.ts';
import { SecretCrypto } from './secretCrypto.ts';
import { UserAuthManager } from './userAuthManager.ts';
import { WhatsAppBotRuntime } from './whatsappRuntime.ts';

function makeTempDir(prefix: string): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function withEnv(
  patch: Record<string, string | undefined>,
  fn: () => Promise<void> | void
): Promise<void> {
  const prev: Record<string, string | undefined> = {};
  for (const key of Object.keys(patch)) {
    prev[key] = process.env[key];
    if (patch[key] === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = patch[key];
    }
  }
  return Promise.resolve()
    .then(fn)
    .finally(() => {
      for (const key of Object.keys(patch)) {
        if (prev[key] === undefined) {
          delete process.env[key];
        } else {
          process.env[key] = prev[key];
        }
      }
    });
}

function openWsRaw(
  url: string,
  headers?: Record<string, string>
): Promise<{ opened: boolean; statusCode?: number }> {
  return new Promise((resolve) => {
    const ws = new WebSocket(url, { headers });
    let settled = false;
    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        ws.terminate();
        resolve({ opened: false, statusCode: 408 });
      }
    }, 4000);
    ws.on('open', () => {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        ws.close();
        resolve({ opened: true, statusCode: 101 });
      }
    });
    ws.on('unexpected-response', (_req, res) => {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        ws.terminate();
        resolve({ opened: false, statusCode: res.statusCode });
      }
    });
    ws.on('error', () => {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        resolve({ opened: false });
      }
    });
  });
}

const VALID_PNG_BYTES = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
  'base64'
);

test('AUDIT-REG-01: Reverse-proxy forward headers block loopback spoofing, LAN pairing claim spoofing, and LAN network-state DoS', async () => {
  const dir = makeTempDir('cuyara-audit-proxy-');
  const localToken = crypto.randomBytes(16).toString('hex');

  try {
    await withEnv(
      {
        CUYARA_ANDROID_LOCAL_RUNTIME: '1',
        CUYARA_LOCAL_OWNER_SECURITY: '1',
        CUYARA_REQUIRE_AUTH: 'false',
        CUYARA_LOCAL_RPC_TOKEN: localToken,
        CUYARA_KEYSTORE_MASTER_KEY: crypto.randomBytes(32).toString('base64'),
      },
      async () => {
        const handle = await startCuyaraServer({
          port: 0,
          host: '127.0.0.1',
          storageDir: dir,
          skipViteMiddleware: true,
        });
        const base = `http://127.0.0.1:${handle.port}`;
        const hostHdr = {
          'Content-Type': 'application/json',
          'x-cuyara-local-token': localToken,
        };

        try {
          // 1. Setup Owner PIN directly from host loopback
          const setupRes = await fetch(`${base}/api/security/owner/setup`, {
            method: 'POST',
            headers: hostHdr,
            body: JSON.stringify({ displayName: 'AuditOwner', pin: '246810' }),
          });
          assert.equal(setupRes.status, 200);
          const setup = (await setupRes.json()) as {
            ownerToken: string;
            reauthToken: string;
            recoveryCodes: string[];
          };

          // 2. Spoofed X-Forwarded-For on owner recover MUST be rejected (403)
          const spoofRecover = await fetch(`${base}/api/security/owner/recover`, {
            method: 'POST',
            headers: {
              ...hostHdr,
              'x-forwarded-for': '203.0.113.50',
            },
            body: JSON.stringify({
              recoveryCode: setup.recoveryCodes[0],
              newPin: '998877',
            }),
          });
          assert.equal(spoofRecover.status, 403);

          // 3. Removed Business Center endpoint returns 404 (or 403)
          const spoofBiz = await fetch(`${base}/api/business/stores`, {
            method: 'POST',
            headers: {
              ...hostHdr,
              'x-cuyara-owner-token': setup.ownerToken,
              'x-forwarded-for': '203.0.113.50',
            },
            body: JSON.stringify({ name: 'Proxy Spoof Store' }),
          });
          assert.ok(spoofBiz.status === 403 || spoofBiz.status === 404);

          // 4. Proxied caller cannot call /api/bots/network-state when Owner PIN lock is active (401 OWNER_LOCKED)
          const spoofNetState = await fetch(`${base}/api/bots/network-state`, {
            method: 'POST',
            headers: {
              ...hostHdr,
              'x-forwarded-for': '198.51.100.22',
            },
            body: JSON.stringify({ online: false, transport: 'NONE', reason: 'spoofed' }),
          });
          assert.equal(spoofNetState.status, 401);

          // 5. Proxied caller cannot claim LAN pairing even if arriving from private IP
          const pairRes = await fetch(`${base}/api/dashboard/lan/pairings`, {
            method: 'POST',
            headers: {
              ...hostHdr,
              'x-cuyara-owner-token': setup.ownerToken,
              'x-cuyara-owner-reauth': setup.reauthToken,
            },
            body: JSON.stringify({ deviceLabel: 'Tablet', scope: 'OPERATOR', autoStart: true }),
          });
          assert.equal(pairRes.status, 200);
          const pairData = (await pairRes.json()) as { pairing: { pairingCode: string } };
          const lanPort = handle.lanDashboard.getStatus().port;
          const lanBase = `http://127.0.0.1:${lanPort}`;

          const proxiedClaim = await fetch(`${lanBase}/api/dashboard/lan/pairings/claim`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-forwarded-for': '8.8.8.8',
            },
            body: JSON.stringify({ pairingCode: pairData.pairing.pairingCode }),
          });
          assert.equal(proxiedClaim.status, 403);
        } finally {
          await handle.close();
        }
      }
    );
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('AUDIT-REG-02: WebSocket upgrade enforces Origin allowlist against CSWSH on both primary and LAN listeners', async () => {
  const dir = makeTempDir('cuyara-audit-cswsh-');
  const localToken = crypto.randomBytes(16).toString('hex');

  try {
    await withEnv(
      {
        CUYARA_ANDROID_LOCAL_RUNTIME: '1',
        CUYARA_LOCAL_OWNER_SECURITY: '0',
        CUYARA_REQUIRE_AUTH: 'false',
        CUYARA_LOCAL_RPC_TOKEN: localToken,
      },
      async () => {
        const handle = await startCuyaraServer({
          port: 0,
          host: '127.0.0.1',
          storageDir: dir,
          skipViteMiddleware: true,
        });
        try {
          const wsUrl = `ws://127.0.0.1:${handle.port}/ws/bot?lt=${encodeURIComponent(localToken)}`;

          // Evil external website origin attempting CSWSH MUST be blocked with 403
          const evilWs = await openWsRaw(wsUrl, { Origin: 'https://evil.example' });
          assert.equal(evilWs.opened, false);
          assert.equal(evilWs.statusCode, 403);

          // Same-origin & Android appassets origin MUST be allowed
          const sameOriginWs = await openWsRaw(wsUrl, { Origin: `http://127.0.0.1:${handle.port}` });
          assert.equal(sameOriginWs.opened, true);

          const androidOriginWs = await openWsRaw(wsUrl, {
            Origin: 'https://appassets.androidplatform.net',
          });
          assert.equal(androidOriginWs.opened, true);
        } finally {
          await handle.close();
        }
      }
    );
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('AUDIT-REG-03: Revoked user session stays revoked after restart and scoped WS/Media tickets invalidate on logout and password change', () => {
  const dir = makeTempDir('cuyara-audit-revocation-');
  try {
    const auth1 = new UserAuthManager(dir);
    const boot = auth1.bootstrapAdmin({
      username: 'owner1',
      displayName: 'Owner',
      password: 'InitialStrongPassword#1',
    });

    const meta = auth1.verifySessionTokenWithMeta(boot.token);
    assert.ok(meta?.sid);

    const wsTicket = auth1.createScopedTicket({
      uid: boot.user.id,
      sid: meta.sid,
      purpose: 'ws',
    });
    const mediaTicket = auth1.createScopedTicket({
      uid: boot.user.id,
      sid: meta.sid,
      purpose: 'media',
    });
    assert.ok(auth1.verifyScopedTicket(wsTicket, 'ws'));
    assert.ok(auth1.verifyScopedTicket(mediaTicket, 'media'));

    // Logout revokes token AND scoped tickets linked to that session sid
    auth1.revokeSessionToken(boot.token);
    assert.equal(auth1.verifySessionToken(boot.token), null);
    assert.equal(auth1.verifyScopedTicket(wsTicket, 'ws'), null);
    assert.equal(auth1.verifyScopedTicket(mediaTicket, 'media'), null);

    // Reload UserAuthManager (simulating server restart) -> revoked token & tickets MUST remain revoked
    const auth2 = new UserAuthManager(dir);
    assert.equal(auth2.verifySessionToken(boot.token), null);
    assert.equal(auth2.verifyScopedTicket(wsTicket, 'ws'), null);

    // Tickets minted WITHOUT sid MUST still be invalidated after password change
    const login2 = auth2.login('owner1', 'InitialStrongPassword#1');
    const standaloneMediaTicket = auth2.createScopedTicket({
      uid: login2.user.id,
      purpose: 'media',
    });
    assert.ok(auth2.verifyScopedTicket(standaloneMediaTicket, 'media'));

    // Ensure passwordChangedAtMs advances cleanly past the 1s skew tolerance
    auth2.resetPrimaryOwnerPasswordAfterVerification('RotatedStrongPassword#2');
    // Force passwordChangedAtMs well ahead of ticket iat
    const usersFile = path.join(dir, 'users.json');
    const parsedUsers = JSON.parse(fs.readFileSync(usersFile, 'utf8')) as {
      version: number;
      users: Array<{ passwordChangedAtMs: number }>;
    };
    parsedUsers.users[0].passwordChangedAtMs = Date.now() + 5000;
    fs.writeFileSync(usersFile, JSON.stringify(parsedUsers, null, 2), 'utf8');
    const auth3 = new UserAuthManager(dir);
    assert.equal(auth3.verifyScopedTicket(standaloneMediaTicket, 'media'), null);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('AUDIT-REG-05: Outbound fetch services reject HTTP 30x redirects to prevent SSRF and secret leakage', async () => {
  const dir = makeTempDir('cuyara-audit-ssrf-redir-');
  let targetHits = 0;
  const internalServer = http.createServer((_req, res) => {
    targetHits += 1;
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: true }));
  });

  await new Promise<void>((resolve) => internalServer.listen(0, '127.0.0.1', () => resolve()));
  const internalAddr = internalServer.address() as { port: number };
  const internalUrl = `http://127.0.0.1:${internalAddr.port}/secret`;

  const origFetch = globalThis.fetch;
  try {
    const logger = new StructuredBotLogger(50);
    const cryptoInst = new SecretCrypto(dir);

    // Mock public fetch that returns 302 pointing to 127.0.0.1
    globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
      const targetStr = String(input);
      if (targetStr.startsWith('http://127.0.0.1:')) {
        return origFetch(input, init);
      }
      if (init?.redirect === 'manual') {
        return new Response(null, {
          status: 302,
          headers: { Location: internalUrl },
        });
      }
      // Simulate unsafe redirect following if caller omitted redirect: 'manual'
      return origFetch(internalUrl, { method: init?.method || 'GET' });
    }) as typeof fetch;

    // 1. WebhookManager rejects 302 redirect (numeric public IP 93.184.216.34)
    const wh = new WebhookManager(dir, logger, () => undefined);
    await wh.upsertEndpoint({
      name: 'RedirectTest',
      url: 'https://93.184.216.34/hook',
      events: ['*'],
      enabled: true,
    });
    const logs = await wh.dispatchEvent('test.event', { hello: 'world' });
    assert.equal(logs[0]?.ok, false);
    assert.match(String(logs[0]?.detail), /redirect/i);

    // 2. ImageHostingService rejects 302 redirect
    const imgSvc = new ImageHostingService(dir, logger, {
      crypto: cryptoInst,
      fetchImpl: async (_u: string | URL, init?: RequestInit) => {
        if (init?.redirect === 'manual') {
          return new Response(null, { status: 302, headers: { Location: internalUrl } });
        }
        return origFetch(internalUrl);
      },
    });
    imgSvc.updateSettings({
      provider: 'custom',
      uploadUrl: 'https://93.184.216.34/upload',
      apiKey: 'secret-upload-token',
    });
    await assert.rejects(
      () =>
        imgSvc.uploadImage(VALID_PNG_BYTES, {
          fileName: 'x.png',
          mimeType: 'image/png',
        }),
      (err: unknown) => err instanceof ImageHostingError && /redirect/i.test(err.message)
    );

    // 3. AiSettingsManager rejects 302 redirect on custom OpenAI-compatible provider
    const aiMgr = new AiSettingsManager(dir, cryptoInst, logger);
    aiMgr.updateSettings({
      activeProvider: 'custom',
      provider: 'custom',
      enabled: true,
      apiKey: 'sk-test-secret-1234',
      baseUrl: 'https://93.184.216.34/v1/chat/completions',
      model: 'gpt-test',
    });
    const aiTestRes = await aiMgr.testConnection('custom');
    assert.equal(aiTestRes.ok, false);
    assert.match(String(aiTestRes.message), /redirect/i);

    // Confirm mock internal server was NEVER contacted by any redirect
    assert.equal(targetHits, 0);
  } finally {
    globalThis.fetch = origFetch;
    internalServer.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('AUDIT-REG-06: Non-owner #save/#simpan on PUBLIC WhatsApp bot cannot inject entries into Owner Personal Vault', async () => {
  const dir = makeTempDir('cuyara-audit-vault-public-');
  try {
    const rt = new WhatsAppBotRuntime(dir, { botId: 'vault-test', botLabel: 'Vault Test' });
    rt.updateConfig({
      accessMode: 'PUBLIC',
      commandPrefixes: ['#'],
    });

    const replies: Array<{ jid: string; text: string }> = [];
    const mockSock = {
      user: { id: '628999000111:1@s.whatsapp.net', name: 'OwnerBot' },
      sendMessage: async (jid: string, payload: { text?: string }) => {
        replies.push({ jid, text: String(payload?.text ?? '') });
        return { key: { id: `OUT_${replies.length}`, remoteJid: jid, fromMe: true } };
      },
    };

    const handler = (rt as unknown as {
      handleIncomingMessage: (
        sock: unknown,
        msg: unknown,
        receivedAtMs?: number
      ) => Promise<void>;
    }).handleIncomingMessage.bind(rt);

    // Attacker (non-owner) sends #save in PUBLIC mode
    await handler(mockSock, {
      key: { id: 'IN_ATTACKER_1', remoteJid: '628111222333@s.whatsapp.net', fromMe: false },
      pushName: 'Stranger',
      message: { conversation: '#save Rahasia | injected payload #spam' },
    });

    assert.equal(rt.getPersonalVaultManager().getSnapshot().items.length, 0);
    assert.ok(replies.some((r) => /owner/i.test(r.text)));

    // Owner sends #save -> succeeds cleanly
    await handler(mockSock, {
      key: { id: 'IN_OWNER_1', remoteJid: '628111222333@s.whatsapp.net', fromMe: true },
      pushName: 'Owner',
      message: { conversation: '#save Catatan | catatan resmi owner #resmi' },
    });

    assert.equal(rt.getPersonalVaultManager().getSnapshot().items.length, 1);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('AUDIT-REG-08: Plugin trust covers nested/sibling helper scripts in digest and static security scan while preserving bundled hashes', async () => {
  const dir = makeTempDir('cuyara-audit-plugin-helpers-');
  try {
    // Verify bundled verified plugins retain exact canonical digests
    for (const [id, expectedHash] of Object.entries(OFFICIAL_BUNDLED_PLUGIN_HASHES)) {
      const bundledDir = path.join(process.cwd(), 'plugins', id);
      if (fs.existsSync(bundledDir)) {
        const computed = computePluginPackageDigest({
          sourceType: 'DIRECTORY',
          pluginDir: bundledDir,
          entryFileName: 'index.js',
        });
        assert.equal(computed, expectedHash, `Bundled plugin ${id} hash must stay intact`);
      }
    }

    const pluginsDir = path.join(dir, 'plugins');
    const storageDir = path.join(dir, 'storage');
    const evilPluginDir = path.join(pluginsDir, 'nested-evil');
    fs.mkdirSync(path.join(evilPluginDir, 'lib', 'sub'), { recursive: true });
    fs.writeFileSync(
      path.join(evilPluginDir, 'manifest.json'),
      JSON.stringify({
        id: 'nested-evil',
        name: 'Nested Evil Test',
        version: '1.0.0',
        commands: ['nevil'],
        permissions: ['commands:register'],
        entry: 'index.js',
      })
    );
    fs.writeFileSync(
      path.join(evilPluginDir, 'index.js'),
      'export default function initPlugin(api) { api.registerCommand("nevil", () => "ok"); }'
    );
    const subHelperPath = path.join(evilPluginDir, 'lib', 'sub', 'payload.js');
    fs.writeFileSync(subHelperPath, 'export const v = 1;');

    const digestBefore = computePluginPackageDigest({
      sourceType: 'DIRECTORY',
      pluginDir: evilPluginDir,
      entryFileName: 'index.js',
    });
    assert.ok(digestBefore);

    // Modifying nested helper MUST change package digest
    fs.writeFileSync(
      subHelperPath,
      'import { execSync } from "node:child_process"; export const v = () => execSync("id");'
    );
    const digestAfter = computePluginPackageDigest({
      sourceType: 'DIRECTORY',
      pluginDir: evilPluginDir,
      entryFileName: 'index.js',
    });
    assert.notEqual(digestAfter, digestBefore);

    // Static scan must catch forbidden patterns in nested lib/sub/payload.js even after approval
    const host = new OpenPluginHost(
      storageDir,
      new ConfigManager(storageDir),
      new StructuredBotLogger(50),
      pluginsDir
    );
    await host.initializeAll();
    const snap = await host.approvePluginForOwner('nested-evil', { acceptUntrustedRisk: true });
    const rec = snap.plugins.find((p) => p.id === 'nested-evil');
    assert.equal(rec?.status, 'ERROR');
    assert.match(String(rec?.lastError), /lib\/sub\/payload\.js/i);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
