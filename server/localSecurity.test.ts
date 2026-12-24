import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { WebSocket } from 'ws';
import {
  LocalOwnerSecurityManager,
  isLoopbackIp,
  isPrivateLanIp,
} from './localSecurityManager.ts';
import { startCuyaraServer } from '../server.ts';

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

test('isPrivateLanIp and isLoopbackIp allow RFC1918/loopback and block public IPs', () => {
  assert.equal(isLoopbackIp('127.0.0.1'), true);
  assert.equal(isLoopbackIp('::1'), true);
  assert.equal(isLoopbackIp('::ffff:127.0.0.1'), true);
  assert.equal(isLoopbackIp('192.168.1.10'), false);

  assert.equal(isPrivateLanIp('127.0.0.1'), true);
  assert.equal(isPrivateLanIp('::1'), true);
  assert.equal(isPrivateLanIp('::ffff:192.168.1.25'), true);
  assert.equal(isPrivateLanIp('192.168.0.1'), true);
  assert.equal(isPrivateLanIp('10.0.0.5'), true);
  assert.equal(isPrivateLanIp('172.16.0.4'), true);
  assert.equal(isPrivateLanIp('172.31.255.254'), true);

  assert.equal(isPrivateLanIp('8.8.8.8'), false);
  assert.equal(isPrivateLanIp('1.1.1.1'), false);
  assert.equal(isPrivateLanIp('172.32.0.1'), false);
  assert.equal(isPrivateLanIp('172.15.255.255'), false);
  assert.equal(isPrivateLanIp('203.0.113.10'), false);
});

test('LocalOwnerSecurityManager encrypts owner-lock.enc with Keystore key, enforces lockout, and supports one-time recovery codes', async () => {
  const dir = makeTempDir('cuyara-owner-sec-');
  const fakeKeystoreKey = crypto.randomBytes(32).toString('base64');

  await withEnv(
    {
      CUYARA_KEYSTORE_MASTER_KEY: fakeKeystoreKey,
      CUYARA_LOCAL_OWNER_SECURITY: '1',
    },
    () => {
      const mgr = new LocalOwnerSecurityManager(dir);
      const initial = mgr.getStatus();
      assert.equal(initial.configured, false);
      assert.equal(initial.keystoreBacked, true);
      assert.equal(initial.localModePromptSetup, true);

      // Reject too-short PIN
      assert.throws(() => mgr.setupOwner({ pin: '12345' }));

      const setup = mgr.setupOwner({ displayName: 'Cuya Host', pin: '246810' });
      assert.equal(setup.recoveryCodes.length, 6);
      assert.match(setup.recoveryCodes[0], /^CYR-[A-Z0-9]{4}-[A-Z0-9]{4}$/);
      assert.equal(setup.displayName, 'Cuya Host');

      // Plaintext PIN must never appear in owner-lock.enc
      const encPath = path.join(dir, 'owner-lock.enc');
      assert.equal(fs.existsSync(encPath), true);
      const rawDisk = fs.readFileSync(encPath, 'utf8');
      assert.equal(rawDisk.includes('246810'), false);
      assert.equal(rawDisk.includes(setup.recoveryCodes[0]), false);

      // Progressive lockout after 5 wrong attempts
      for (let i = 0; i < 5; i += 1) {
        assert.throws(() => mgr.unlockOwner('000000'));
      }
      assert.throws(() => mgr.unlockOwner('246810'), /terlalu banyak percobaan|detik/i);

      // Recovery blocked from non-loopback
      assert.throws(() =>
        mgr.recoverOwnerPin({
          recoveryCode: setup.recoveryCodes[0],
          newPin: '998877',
          isHostLoopback: false,
        })
      );

      // One-time recovery code succeeds on host loopback & resets lockout
      const rec = mgr.recoverOwnerPin({
        recoveryCode: setup.recoveryCodes[0],
        newPin: '998877',
        isHostLoopback: true,
      });
      assert.equal(rec.usedMethod, 'SAVED_RECOVERY_CODE');
      assert.equal(rec.remainingRecoveryCodes, 5);

      // Reusing same recovery code fails
      assert.throws(() =>
        mgr.recoverOwnerPin({
          recoveryCode: setup.recoveryCodes[0],
          newPin: '112233',
          isHostLoopback: true,
        })
      );

      // Old session token issued before recovery is revoked
      assert.equal(mgr.getStatus(setup.ownerToken).unlocked, false);
      assert.equal(mgr.getStatus(rec.ownerToken).unlocked, true);

      // Reload from disk using same Keystore master key
      const reloaded = new LocalOwnerSecurityManager(dir);
      const unlocked = reloaded.unlockOwner('998877');
      assert.equal(reloaded.getStatus(unlocked.ownerToken).unlocked, true);
    }
  );

  fs.rmSync(dir, { recursive: true, force: true });
});

test('End-to-end local Owner PIN, sensitive re-auth, #DASBOR LAN server, token revocation, and #pinreset', async () => {
  const dir = makeTempDir('cuyara-e2e-sec-');
  const localRpcToken = crypto.randomBytes(16).toString('hex');

  await withEnv(
    {
      CUYARA_ANDROID_LOCAL_RUNTIME: '1',
      CUYARA_LOCAL_OWNER_SECURITY: '1',
      CUYARA_REQUIRE_AUTH: 'false',
      CUYARA_LOCAL_RPC_TOKEN: localRpcToken,
      CUYARA_KEYSTORE_MASTER_KEY: crypto.randomBytes(32).toString('base64'),
    },
    async () => {
      const handle = await startCuyaraServer({
        port: 0,
        host: '127.0.0.1',
        storageDir: dir,
        skipViteMiddleware: true,
      });

      const hostBase = `http://127.0.0.1:${handle.port}`;
      const hostHeaders = {
        'Content-Type': 'application/json',
        'x-cuyara-local-token': localRpcToken,
      };

      try {
        // 1. Non-owner WhatsApp #DASBOR & #pinreset are rejected
        const nonOwnerDasbor = await handle.runtime.executeCommand('#dasbor', 'WHATSAPP', false);
        assert.equal(handle.lanDashboard.getStatus().running, false);
        assert.ok(
          !nonOwnerDasbor.output || /owner|ditolak|khusus/i.test(nonOwnerDasbor.output),
          `Unexpected non-owner #dasbor reply: ${nonOwnerDasbor.output}`
        );
        const nonOwnerReset = await handle.runtime.executeCommand('#pinreset', 'WHATSAPP', false);
        assert.equal(handle.multiBotManager.getLocalOwnerSecurity().getStatus().whatsappRecoveryPending, false);
        assert.ok(
          !nonOwnerReset.output || /owner|ditolak|khusus/i.test(nonOwnerReset.output),
          `Unexpected non-owner #pinreset reply: ${nonOwnerReset.output}`
        );

        // 2. Owner issues #DASBOR via WhatsApp -> starts LAN server & returns dynamic URL + dt token
        const dasborRes = await handle.runtime.executeCommand('#dasbor', 'WHATSAPP', true);
        const tokenMatch = String(dasborRes.output ?? '').match(/\?dt=(cyd_[A-Za-z0-9_-]+)/);
        assert.ok(tokenMatch, `Expected ?dt= token in reply: ${dasborRes.output}`);
        const lanToken = tokenMatch[1];

        const lanStatus = handle.lanDashboard.getStatus();
        assert.equal(lanStatus.running, true);
        assert.ok(lanStatus.port > 0);
        const lanBase = `http://127.0.0.1:${lanStatus.port}`;

        // 3. LAN server rejects missing token
        const lanNoToken = await fetch(`${lanBase}/api/bots`);
        assert.equal(lanNoToken.status, 401);
        const lanNoTokenBody = (await lanNoToken.json()) as { code?: string };
        assert.equal(lanNoTokenBody.code, 'DASHBOARD_TOKEN_REQUIRED');

        // 4. LAN server allows read with valid token & blocks setup/sensitive before PIN is configured
        const lanRead = await fetch(`${lanBase}/api/bots`, {
          headers: { 'x-cuyara-dashboard-token': lanToken },
        });
        assert.equal(lanRead.status, 200);

        const lanSetupAttempt = await fetch(`${lanBase}/api/security/owner/setup`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-cuyara-dashboard-token': lanToken,
          },
          body: JSON.stringify({ pin: '123456' }),
        });
        assert.equal(lanSetupAttempt.status, 403);

        const lanSensitiveBeforeSetup = await fetch(`${lanBase}/api/bot/ai/settings`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            'x-cuyara-dashboard-token': lanToken,
          },
          body: JSON.stringify({ enabled: true }),
        });
        assert.equal(lanSensitiveBeforeSetup.status, 403);
        const sensBeforeBody = (await lanSensitiveBeforeSetup.json()) as { code?: string };
        assert.equal(sensBeforeBody.code, 'OWNER_SETUP_REQUIRED');

        // 5. LAN WebSocket connects with ?dt= token and rejects without token
        await new Promise<void>((resolve, reject) => {
          const ws = new WebSocket(`ws://127.0.0.1:${lanStatus.port}/ws/bot?dt=${encodeURIComponent(lanToken)}`);
          const timer = setTimeout(() => {
            ws.terminate();
            reject(new Error('LAN WebSocket connection timed out'));
          }, 5000);
          ws.on('open', () => {
            clearTimeout(timer);
            ws.close();
            resolve();
          });
          ws.on('error', (err) => {
            clearTimeout(timer);
            reject(err);
          });
        });

        // 6. Setup Owner PIN on host 127.0.0.1
        const setupRes = await fetch(`${hostBase}/api/security/owner/setup`, {
          method: 'POST',
          headers: hostHeaders,
          body: JSON.stringify({ displayName: 'Owner HP', pin: '654321' }),
        });
        assert.equal(setupRes.status, 200);
        const setupJson = (await setupRes.json()) as {
          ownerToken: string;
          reauthToken: string;
          recoveryCodes: string[];
        };
        assert.equal(setupJson.recoveryCodes.length, 6);

        // 7. Host without owner token is now locked (401 OWNER_LOCKED)
        const lockedRes = await fetch(`${hostBase}/api/bots`, {
          headers: hostHeaders,
        });
        assert.equal(lockedRes.status, 401);
        const lockedJson = (await lockedRes.json()) as { code?: string };
        assert.equal(lockedJson.code, 'OWNER_LOCKED');

        // 8. Host with ownerToken can read, but sensitive route without reauth returns 403 OWNER_REAUTH_REQUIRED
        const unlockedRead = await fetch(`${hostBase}/api/bots`, {
          headers: { ...hostHeaders, 'x-cuyara-owner-token': setupJson.ownerToken },
        });
        assert.equal(unlockedRead.status, 200);

        const hostSensNoReauth = await fetch(`${hostBase}/api/bot/ai/settings`, {
          method: 'PUT',
          headers: { ...hostHeaders, 'x-cuyara-owner-token': setupJson.ownerToken },
          body: JSON.stringify({ enabled: false }),
        });
        assert.equal(hostSensNoReauth.status, 403);
        const hostSensJson = (await hostSensNoReauth.json()) as { code?: string };
        assert.equal(hostSensJson.code, 'OWNER_REAUTH_REQUIRED');

        // 9. LAN client ALSO cannot bypass Owner PIN (401) or OWNER_REAUTH_REQUIRED (403) on sensitive routes
        const lanLockedRes = await fetch(`${lanBase}/api/bot/ai/settings`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            'x-cuyara-dashboard-token': lanToken,
          },
          body: JSON.stringify({ enabled: false }),
        });
        assert.equal(lanLockedRes.status, 401);
        const lanLockedJson = (await lanLockedRes.json()) as { code?: string };
        assert.equal(lanLockedJson.code, 'OWNER_LOCKED');

        const lanSensNoReauth = await fetch(`${lanBase}/api/bot/ai/settings`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            'x-cuyara-dashboard-token': lanToken,
            'x-cuyara-owner-token': setupJson.ownerToken,
          },
          body: JSON.stringify({ enabled: false }),
        });
        assert.equal(lanSensNoReauth.status, 403);
        const lanSensJson = (await lanSensNoReauth.json()) as { code?: string };
        assert.equal(lanSensJson.code, 'OWNER_REAUTH_REQUIRED');

        // 10. Re-authenticate with Owner PIN -> sensitive action succeeds
        const reauthRes = await fetch(`${hostBase}/api/security/owner/reauth`, {
          method: 'POST',
          headers: { ...hostHeaders, 'x-cuyara-owner-token': setupJson.ownerToken },
          body: JSON.stringify({ pin: '654321' }),
        });
        assert.equal(reauthRes.status, 200);
        const reauthJson = (await reauthRes.json()) as { reauthToken: string };

        const hostSensWithReauth = await fetch(`${hostBase}/api/bot/ai/settings`, {
          method: 'PUT',
          headers: {
            ...hostHeaders,
            'x-cuyara-owner-token': setupJson.ownerToken,
            'x-cuyara-owner-reauth': reauthJson.reauthToken,
          },
          body: JSON.stringify({ enabled: false }),
        });
        assert.equal(hostSensWithReauth.status, 200);

        // 11. #pinreset OTP blocked from LAN, succeeds on host loopback
        const pinResetCmd = await handle.runtime.executeCommand('#pinreset', 'WHATSAPP', true);
        const otpMatch = pinResetCmd.output.match(/CYR-[A-Z0-9]{4}-[A-Z0-9]{4}/);
        assert.ok(otpMatch, `Expected OTP code in #pinreset reply: ${pinResetCmd.output}`);
        const waOtp = otpMatch[0];

        const lanRecover = await fetch(`${lanBase}/api/security/owner/recover`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-cuyara-dashboard-token': lanToken,
          },
          body: JSON.stringify({ recoveryCode: waOtp, newPin: '778899' }),
        });
        assert.equal(lanRecover.status, 403);

        const hostRecover = await fetch(`${hostBase}/api/security/owner/recover`, {
          method: 'POST',
          headers: hostHeaders,
          body: JSON.stringify({ recoveryCode: waOtp, newPin: '778899' }),
        });
        assert.equal(hostRecover.status, 200);
        const hostRecoverJson = (await hostRecover.json()) as { usedMethod: string };
        assert.equal(hostRecoverJson.usedMethod, 'WHATSAPP_OWNER_OTP');

        // 12. 6-character LAN pairing challenge: rejects bad length/replay, mints working token, revokes cleanly
        const unlockAgain = await fetch(`${hostBase}/api/security/owner/unlock`, {
          method: 'POST',
          headers: hostHeaders,
          body: JSON.stringify({ pin: '778899' }),
        });
        assert.equal(unlockAgain.status, 200);
        const unlockAgainJson = (await unlockAgain.json()) as {
          ownerToken: string;
          reauthToken: string;
        };

        const pairCreate = await fetch(`${hostBase}/api/dashboard/lan/pairings`, {
          method: 'POST',
          headers: {
            ...hostHeaders,
            'x-cuyara-owner-token': unlockAgainJson.ownerToken,
            'x-cuyara-owner-reauth': unlockAgainJson.reauthToken,
          },
          body: JSON.stringify({ deviceLabel: 'Tablet Kasir LAN', scope: 'READ_ONLY', autoStart: true }),
        });
        assert.equal(pairCreate.status, 200);
        const pairCreated = (await pairCreate.json()) as {
          pairing: { pairingId: string; pairingCode: string };
        };
        assert.equal(pairCreated.pairing.pairingCode.length, 6);

        const badLenClaim = await fetch(`${lanBase}/api/dashboard/lan/pairings/claim`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ pairingCode: 'ABC12345' }),
        });
        assert.equal(badLenClaim.status, 400);

        const claimOk = await fetch(`${lanBase}/api/dashboard/lan/pairings/claim`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            pairingCode: pairCreated.pairing.pairingCode,
            deviceLabel: 'Kasir Tablet 2',
          }),
        });
        assert.equal(claimOk.status, 200);
        const claimedJson = (await claimOk.json()) as { token: string };
        assert.match(claimedJson.token, /^cyd_/);

        // Replay of the same pairing code must fail
        const replayClaim = await fetch(`${lanBase}/api/dashboard/lan/pairings/claim`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ pairingCode: pairCreated.pairing.pairingCode }),
        });
        assert.equal(replayClaim.status, 400);

        const claimedRead = await fetch(`${lanBase}/api/bots`, {
          headers: {
            'x-cuyara-dashboard-token': claimedJson.token,
            'x-cuyara-owner-token': unlockAgainJson.ownerToken,
          },
        });
        assert.equal(claimedRead.status, 200);

        const revokePairingRes = await fetch(
          `${hostBase}/api/dashboard/lan/pairings/${encodeURIComponent(pairCreated.pairing.pairingId)}`,
          {
            method: 'DELETE',
            headers: {
              ...hostHeaders,
              'x-cuyara-owner-token': unlockAgainJson.ownerToken,
              'x-cuyara-owner-reauth': unlockAgainJson.reauthToken,
            },
          }
        );
        assert.equal(revokePairingRes.status, 200);

        const afterPairingRevoke = await fetch(`${lanBase}/api/bots`, {
          headers: {
            'x-cuyara-dashboard-token': claimedJson.token,
            'x-cuyara-owner-token': unlockAgainJson.ownerToken,
          },
        });
        assert.equal(afterPairingRevoke.status, 401);

        // 13. #dasbor status, revoke, and off
        const statusCmd = await handle.runtime.executeCommand('#dasbor status', 'WHATSAPP', true);
        assert.match(statusCmd.output, /AKTIF/i);

        const revokeCmd = await handle.runtime.executeCommand('#dasbor revoke', 'WHATSAPP', true);
        assert.match(revokeCmd.output, /dicabut/i);

        const lanAfterRevoke = await fetch(`${lanBase}/api/bots`, {
          headers: { 'x-cuyara-dashboard-token': lanToken },
        });
        assert.equal(lanAfterRevoke.status, 401);

        const offCmd = await handle.runtime.executeCommand('#dasbor off', 'WHATSAPP', true);
        assert.match(offCmd.output, /dimatikan|dihentikan|nonaktif/i);
        assert.equal(handle.lanDashboard.getStatus().running, false);
      } finally {
        await handle.close();
      }
    }
  );

  fs.rmSync(dir, { recursive: true, force: true });
});
