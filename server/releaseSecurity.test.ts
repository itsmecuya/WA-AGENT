import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, describe, it } from 'node:test';
import { WebSocket } from 'ws';
import { startCuyaraServer, type CuyaraServerHandle } from '../server.ts';

function getBaseHttpUrl(handle: CuyaraServerHandle): string {
  const addr = handle.server.address();
  if (!addr || typeof addr === 'string') {
    throw new Error('Unexpected server address');
  }
  return `http://127.0.0.1:${addr.port}`;
}

async function apiReq(
  baseUrl: string,
  route: string,
  options?: {
    method?: string;
    token?: string;
    botId?: string;
    body?: unknown;
    headers?: Record<string, string>;
  }
): Promise<{ status: number; json: Record<string, unknown>; headers: Headers }> {
  const headers: Record<string, string> = {
    ...(options?.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    ...(options?.token ? { Authorization: `Bearer ${options.token}` } : {}),
    ...(options?.botId ? { 'x-bot-id': options.botId } : {}),
    ...(options?.headers ?? {}),
  };
  const res = await fetch(`${baseUrl}${route}`, {
    method: options?.method ?? 'GET',
    headers,
    body: options?.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
  let json: Record<string, unknown> = {};
  const text = await res.text();
  try {
    json = text ? (JSON.parse(text) as Record<string, unknown>) : {};
  } catch {
    json = { raw: text };
  }
  return { status: res.status, json, headers: res.headers };
}

function openWs(url: string): Promise<{ status: 'open'; ws: WebSocket } | { status: 'error'; code?: number }> {
  return new Promise((resolve) => {
    const ws = new WebSocket(url);
    let settled = false;
    ws.once('open', () => {
      settled = true;
      resolve({ status: 'open', ws });
    });
    ws.once('unexpected-response', (_req, res) => {
      if (!settled) {
        settled = true;
        resolve({ status: 'error', code: res.statusCode });
      }
      ws.terminate();
    });
    ws.once('error', () => {
      if (!settled) {
        settled = true;
        resolve({ status: 'error' });
      }
    });
  });
}

describe('CUYARA CORE Release Multi-User Auth & Tenant Isolation', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cuyara-release-sec-'));
  const prevRequireAuth = process.env.CUYARA_REQUIRE_AUTH;
  let handle: CuyaraServerHandle | null = null;

  after(async () => {
    if (handle) {
      await handle.close();
      handle = null;
    }
    if (prevRequireAuth === undefined) {
      delete process.env.CUYARA_REQUIRE_AUTH;
    } else {
      process.env.CUYARA_REQUIRE_AUTH = prevRequireAuth;
    }
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('enforces auth, isolates bots/WS/media/AI/store per user, blocks privilege escalation, and checks CORS', async () => {
    process.env.CUYARA_REQUIRE_AUTH = 'true';
    handle = await startCuyaraServer({
      port: 0,
      storageDir: tmpDir,
      skipViteMiddleware: true,
    });
    const baseUrl = getBaseHttpUrl(handle);
    const wsBase = baseUrl.replace(/^http/, 'ws');

    // 1. Health & auth/status accessible before login
    const healthRes = await apiReq(baseUrl, '/api/health');
    assert.equal(healthRes.status, 200);
    assert.equal(healthRes.json.ok, true);
    assert.equal(healthRes.json.authEnforced, true);

    const statusBefore = await apiReq(baseUrl, '/api/auth/status');
    assert.equal(statusBefore.status, 200);
    assert.equal(statusBefore.json.authEnforced, true);
    assert.equal(statusBefore.json.hasUsers, false);

    // 2. Unauthenticated API and WebSocket rejected
    const unauthBots = await apiReq(baseUrl, '/api/bots');
    assert.equal(unauthBots.status, 401);

    const unauthWs = await openWs(`${wsBase}/ws/bot`);
    assert.equal(unauthWs.status, 'error');
    assert.equal(unauthWs.code, 401);

    // 3. First-run Admin bootstrap succeeds once, second attempt rejected
    const bootRes = await apiReq(baseUrl, '/api/auth/bootstrap-admin', {
      method: 'POST',
      body: { username: 'owner.cuya', displayName: 'Owner', password: 'OwnerPass123!' },
    });
    assert.equal(bootRes.status, 200);
    const adminToken = String(bootRes.json.token || '');
    assert.ok(adminToken.startsWith('cuy1.'));

    const secondBoot = await apiReq(baseUrl, '/api/auth/bootstrap-admin', {
      method: 'POST',
      body: { username: 'hacker', password: 'Password123!' },
    });
    assert.equal(secondBoot.status, 400);

    // 4. Invite-only blocks self-registration unless enabled or admin creates users
    const blockedReg = await apiReq(baseUrl, '/api/auth/register', {
      method: 'POST',
      body: { username: 'stranger', password: 'Password123!' },
    });
    assert.equal(blockedReg.status, 403);

    const createBudi = await apiReq(baseUrl, '/api/auth/users', {
      method: 'POST',
      token: adminToken,
      body: { username: 'budi', displayName: 'Budi', password: 'BudiPass123!', maxBots: 1 },
    });
    assert.equal(createBudi.status, 200);
    const budiId = String(createBudi.json.id);

    const createSiti = await apiReq(baseUrl, '/api/auth/users', {
      method: 'POST',
      token: adminToken,
      body: { username: 'siti', displayName: 'Siti', password: 'SitiPass123!', maxBots: 3 },
    });
    assert.equal(createSiti.status, 200);
    const sitiId = String(createSiti.json.id);

    const loginBudi = await apiReq(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { username: 'budi', password: 'BudiPass123!' },
    });
    assert.equal(loginBudi.status, 200);
    const budiToken = String(loginBudi.json.token || '');

    const loginSiti = await apiReq(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { username: 'siti', password: 'SitiPass123!' },
    });
    assert.equal(loginSiti.status, 200);
    const sitiToken = String(loginSiti.json.token || '');

    // 5. Multi-user bot isolation & quota enforcement
    const budiBotsBefore = await apiReq(baseUrl, '/api/bots', { token: budiToken });
    assert.equal(budiBotsBefore.status, 200);
    assert.equal((budiBotsBefore.json.bots as unknown[]).length, 0);

    const budiCreateBot1 = await apiReq(baseUrl, '/api/bots', {
      method: 'POST',
      token: budiToken,
      body: { label: 'Bot Budi 1' },
    });
    assert.equal(budiCreateBot1.status, 200);
    const budiBotId = String((budiCreateBot1.json.bot as { id?: string } | undefined)?.id || '');
    assert.ok(budiBotId);

    // Budi quota = 1 -> second bot blocked
    const budiCreateBot2 = await apiReq(baseUrl, '/api/bots', {
      method: 'POST',
      token: budiToken,
      body: { label: 'Bot Budi 2' },
    });
    assert.equal(budiCreateBot2.status, 400);

    const sitiCreateBot = await apiReq(baseUrl, '/api/bots', {
      method: 'POST',
      token: sitiToken,
      body: { label: 'Bot Siti 1' },
    });
    assert.equal(sitiCreateBot.status, 200);
    const sitiBotId = String((sitiCreateBot.json.bot as { id?: string } | undefined)?.id || '');
    assert.ok(sitiBotId);

    // List bots returns only owned bots
    const budiBotsAfter = await apiReq(baseUrl, '/api/bots', { token: budiToken });
    const budiBotIds = (budiBotsAfter.json.bots as Array<{ id: string }>).map((b) => b.id);
    assert.deepEqual(budiBotIds, [budiBotId]);

    const sitiBotsAfter = await apiReq(baseUrl, '/api/bots', { token: sitiToken });
    const sitiBotIds = (sitiBotsAfter.json.bots as Array<{ id: string }>).map((b) => b.id);
    assert.deepEqual(sitiBotIds, [sitiBotId]);

    // Cross-user bot access blocked (HTTP 403)
    const crossInfo = await apiReq(baseUrl, `/api/bot/info?botId=${encodeURIComponent(sitiBotId)}`, {
      token: budiToken,
    });
    assert.equal(crossInfo.status, 403);

    const crossStart = await apiReq(baseUrl, `/api/bots/${encodeURIComponent(sitiBotId)}/start`, {
      method: 'POST',
      token: budiToken,
    });
    assert.equal(crossStart.status, 403);

    const crossDelete = await apiReq(baseUrl, `/api/bots/${encodeURIComponent(sitiBotId)}`, {
      method: 'DELETE',
      token: budiToken,
    });
    assert.equal(crossDelete.status, 403);

    // WebSocket isolation: Budi can connect with own ticket to own bot, rejected for Siti's bot
    const budiWsTicket = await apiReq(baseUrl, '/api/auth/ws-ticket', {
      method: 'POST',
      token: budiToken,
      body: { botId: budiBotId },
    });
    assert.equal(budiWsTicket.status, 200);
    const wsTicket = String(budiWsTicket.json.ticket || '');
    assert.ok(wsTicket.startsWith('tkt1.'));

    const crossWsTicket = await apiReq(baseUrl, '/api/auth/ws-ticket', {
      method: 'POST',
      token: budiToken,
      body: { botId: sitiBotId },
    });
    assert.equal(crossWsTicket.status, 403);

    const crossWsDirect = await openWs(
      `${wsBase}/ws/bot?botId=${encodeURIComponent(sitiBotId)}&ticket=${encodeURIComponent(wsTicket)}`
    );
    assert.equal(crossWsDirect.status, 'error');
    assert.equal(crossWsDirect.code, 403);

    const ownWs = await openWs(
      `${wsBase}/ws/bot?botId=${encodeURIComponent(budiBotId)}&ticket=${encodeURIComponent(wsTicket)}`
    );
    assert.equal(ownWs.status, 'open');
    ownWs.ws.close();

    // Removed legacy Business Store & Business endpoints must stay unmounted (HTTP 404 for authenticated users)
    const removedStoreUpdate = await apiReq(baseUrl, '/api/bot/store/profile', {
      method: 'PUT',
      token: budiToken,
      body: { storeName: 'Warung Rahasia Budi' },
    });
    assert.equal(removedStoreUpdate.status, 404);

    const removedStoreRead = await apiReq(baseUrl, '/api/bot/store', { token: sitiToken });
    assert.equal(removedStoreRead.status, 404);

    const removedBusinessRead = await apiReq(baseUrl, '/api/business/snapshot', { token: sitiToken });
    assert.equal(removedBusinessRead.status, 404);

    // Cross-tenant Studio conversation access blocked (HTTP 403) while own bot succeeds (HTTP 200)
    const crossStudioRead = await apiReq(
      baseUrl,
      `/api/bot/studio/conversations?botId=${encodeURIComponent(sitiBotId)}`,
      { token: budiToken }
    );
    assert.equal(crossStudioRead.status, 403);

    const ownStudioRead = await apiReq(
      baseUrl,
      `/api/bot/studio/conversations?botId=${encodeURIComponent(budiBotId)}`,
      { token: budiToken }
    );
    assert.equal(ownStudioRead.status, 200);

    const budiAiUpdate = await apiReq(baseUrl, '/api/bot/ai/settings', {
      method: 'PUT',
      token: budiToken,
      body: { systemPrompt: 'Prompt Khusus Budi' },
    });
    assert.equal(budiAiUpdate.status, 200);

    const sitiAiRead = await apiReq(baseUrl, '/api/bot/ai/settings', { token: sitiToken });
    assert.equal(sitiAiRead.status, 200);
    assert.notEqual(sitiAiRead.json.systemPrompt, 'Prompt Khusus Budi');

    // Scoped media ticket isolation
    const budiQr = await apiReq(baseUrl, '/api/bot/qr/generate', {
      method: 'POST',
      token: budiToken,
      botId: budiBotId,
      body: { content: 'https://cuyara.example/budi' },
    });
    assert.equal(budiQr.status, 200);
    const qrId = String(budiQr.json.id || '');
    assert.ok(qrId);

    const unauthQrRes = await fetch(`${baseUrl}/api/bot/qr/${encodeURIComponent(qrId)}/file?botId=${encodeURIComponent(budiBotId)}`);
    assert.equal(unauthQrRes.status, 401);

    const mediaTicketRes = await apiReq(baseUrl, '/api/auth/media-ticket', {
      method: 'POST',
      token: budiToken,
      botId: budiBotId,
      body: { botId: budiBotId },
    });
    assert.equal(mediaTicketRes.status, 200);
    const mt = String(mediaTicketRes.json.ticket || '');

    const validQrRes = await fetch(
      `${baseUrl}/api/bot/qr/${encodeURIComponent(qrId)}/file?botId=${encodeURIComponent(budiBotId)}&mt=${encodeURIComponent(mt)}`
    );
    assert.equal(validQrRes.status, 200);

    const mismatchBotQrRes = await fetch(
      `${baseUrl}/api/bot/qr/${encodeURIComponent(qrId)}/file?botId=${encodeURIComponent(sitiBotId)}&mt=${encodeURIComponent(mt)}`
    );
    assert.equal(mismatchBotQrRes.status, 403);

    // 6. Admin-only privilege boundaries
    const userGlobalCfg = await apiReq(baseUrl, '/api/bots/global-config', {
      method: 'PUT',
      token: budiToken,
      body: { applyToExistingBots: false },
    });
    assert.equal(userGlobalCfg.status, 403);

    const userDeviceCtx = await apiReq(baseUrl, '/api/system/device-context', {
      method: 'PUT',
      token: budiToken,
      body: { locationLabel: 'Jakarta' },
    });
    assert.equal(userDeviceCtx.status, 403);

    const userPluginInstall = await apiReq(baseUrl, '/api/bot/plugins/store/example-greeter/install', {
      method: 'POST',
      token: budiToken,
    });
    assert.equal(userPluginInstall.status, 403);

    const userAdminUsersList = await apiReq(baseUrl, '/api/auth/users', { token: budiToken });
    assert.equal(userAdminUsersList.status, 403);

    // 7. Disabled account & logout token revocation
    const disableSiti = await apiReq(baseUrl, `/api/auth/users/${encodeURIComponent(sitiId)}`, {
      method: 'PUT',
      token: adminToken,
      body: { disabled: true },
    });
    assert.equal(disableSiti.status, 200);

    const sitiAfterDisable = await apiReq(baseUrl, '/api/bots', { token: sitiToken });
    assert.equal(sitiAfterDisable.status, 401);

    const sitiLoginDisabled = await apiReq(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { username: 'siti', password: 'SitiPass123!' },
    });
    assert.equal(sitiLoginDisabled.status, 401);

    const budiLogout = await apiReq(baseUrl, '/api/auth/logout', {
      method: 'POST',
      token: budiToken,
    });
    assert.equal(budiLogout.status, 200);

    const budiAfterLogout = await apiReq(baseUrl, '/api/bots', { token: budiToken });
    assert.equal(budiAfterLogout.status, 401);

    // 8. Origin-validated CORS check
    const evilPreflight = await fetch(`${baseUrl}/api/health`, {
      method: 'OPTIONS',
      headers: { Origin: 'https://evil.example' },
    });
    assert.equal(evilPreflight.status, 403);
    assert.equal(evilPreflight.headers.get('access-control-allow-origin'), null);

    const androidPreflight = await fetch(`${baseUrl}/api/health`, {
      method: 'OPTIONS',
      headers: { Origin: 'https://appassets.androidplatform.net' },
    });
    assert.equal(androidPreflight.status, 204);
    assert.equal(
      androidPreflight.headers.get('access-control-allow-origin'),
      'https://appassets.androidplatform.net'
    );

    // Re-check admin user list still tracks users properly
    const adminUsers = await apiReq(baseUrl, '/api/auth/users', { token: adminToken });
    assert.equal(adminUsers.status, 200);
    const listedIds = (adminUsers.json.users as Array<{ id: string }>).map((u) => u.id);
    assert.ok(listedIds.includes(budiId));
    assert.ok(listedIds.includes(sitiId));
  });
});
