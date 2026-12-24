import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { startCuyaraServer } from '../server.ts';
import { LocalOwnerSecurityManager } from './localSecurityManager.ts';
import { SecretCrypto } from './secretCrypto.ts';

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

test('Owner account + local PIN persist across server restarts without redirecting back to registration', async () => {
  const dir = makeTempDir('cuyara-auth-restart-');
  const keystoreKey = crypto.randomBytes(32).toString('base64');
  const localToken = 'test_local_rpc_auth_restart';

  // Seed dummy Baileys creds.json inside bots/default/auth_info_baileys to verify it is NEVER deleted
  const authDir = path.join(dir, 'bots', 'default', 'auth_info_baileys');
  fs.mkdirSync(authDir, { recursive: true });
  const credsPath = path.join(authDir, 'creds.json');
  const sampleCreds = JSON.stringify({ me: { id: '628111222333:1@s.whatsapp.net', name: 'OwnerBot' } });
  fs.writeFileSync(credsPath, sampleCreds, 'utf8');

  try {
    await withEnv(
      {
        CUYARA_ANDROID_LOCAL_RUNTIME: '1',
        CUYARA_LOCAL_OWNER_SECURITY: '1',
        CUYARA_REQUIRE_AUTH: 'false',
        CUYARA_LOCAL_RPC_TOKEN: localToken,
        CUYARA_KEYSTORE_MASTER_KEY: keystoreKey,
      },
      async () => {
        // --- Boot 1: Fresh setup -> Owner creates Account + Local PIN ---
        const server1 = await startCuyaraServer({
          port: 0,
          host: '127.0.0.1',
          storageDir: dir,
          skipViteMiddleware: true,
        });
        const base1 = `http://127.0.0.1:${server1.port}`;
        const headers = {
          'Content-Type': 'application/json',
          'x-cuyara-local-token': localToken,
        };

        let recoveryCodes: string[] = [];
        try {
          const statusBefore = (await (await fetch(`${base1}/api/auth/status`, { headers })).json()) as {
            authEnforced: boolean;
            hasUsers: boolean;
            localOwnerConfigured: boolean;
            localModePromptSetup: boolean;
          };
          assert.equal(statusBefore.hasUsers, false);
          assert.equal(statusBefore.localOwnerConfigured, false);
          assert.equal(statusBefore.localModePromptSetup, true);

          const bootRes = await fetch(`${base1}/api/auth/bootstrap-admin`, {
            method: 'POST',
            headers,
            body: JSON.stringify({
              username: 'surya_owner',
              displayName: 'Surya Owner',
              password: 'StrongPassword#2026',
              pin: '778899',
            }),
          });
          assert.equal(bootRes.status, 200);
          const bootBody = (await bootRes.json()) as {
            user: { username: string; role: string };
            token: string;
            ownerToken?: string;
            recoveryCodes?: string[];
          };
          assert.equal(bootBody.user.username, 'surya_owner');
          assert.equal(bootBody.user.role, 'ADMIN');
          assert.ok(bootBody.token);
          assert.ok(bootBody.ownerToken);
          assert.equal(bootBody.recoveryCodes?.length, 6);
          recoveryCodes = bootBody.recoveryCodes!;
        } finally {
          await server1.close();
        }

        // --- Boot 2: Restart server -> MUST enforce login, MUST NOT prompt registration ---
        const server2 = await startCuyaraServer({
          port: 0,
          host: '127.0.0.1',
          storageDir: dir,
          skipViteMiddleware: true,
        });
        const base2 = `http://127.0.0.1:${server2.port}`;

        try {
          const statusAfter = (await (await fetch(`${base2}/api/auth/status`, { headers })).json()) as {
            authEnforced: boolean;
            hasUsers: boolean;
            hasPrimaryOwner: boolean;
            localOwnerConfigured: boolean;
            localModePromptSetup: boolean;
            user: unknown;
          };
          assert.equal(statusAfter.hasUsers, true);
          assert.equal(statusAfter.hasPrimaryOwner, true);
          assert.equal(statusAfter.authEnforced, true);
          assert.equal(statusAfter.localOwnerConfigured, true);
          assert.equal(statusAfter.localModePromptSetup, false);
          assert.equal(statusAfter.user, null);

          // Re-bootstrap attempt MUST fail (no silent overwrite!)
          const reBootRes = await fetch(`${base2}/api/auth/bootstrap-admin`, {
            method: 'POST',
            headers,
            body: JSON.stringify({
              username: 'attacker',
              password: 'AttackerPassword123',
            }),
          });
          assert.equal(reBootRes.status, 400);

          // Protected route blocked before login
          const unauthBots = await fetch(`${base2}/api/bots`, { headers });
          assert.equal(unauthBots.status, 401);

          // Wrong PIN fails clearly and MUST NOT delete account, PIN, or Baileys creds.json
          const wrongPinRes = await fetch(`${base2}/api/auth/login-pin`, {
            method: 'POST',
            headers,
            body: JSON.stringify({ pin: '000000' }),
          });
          assert.equal(wrongPinRes.status, 401);
          assert.equal(fs.readFileSync(credsPath, 'utf8'), sampleCreds);

          // Login via Local Owner PIN succeeds & returns both ownerToken and Admin session token
          const pinLoginRes = await fetch(`${base2}/api/auth/login-pin`, {
            method: 'POST',
            headers,
            body: JSON.stringify({ pin: '778899' }),
          });
          assert.equal(pinLoginRes.status, 200);
          const pinLoginBody = (await pinLoginRes.json()) as {
            ok: boolean;
            ownerToken: string;
            token?: string;
            user?: { username: string };
          };
          assert.equal(pinLoginBody.ok, true);
          assert.equal(pinLoginBody.user?.username, 'surya_owner');
          assert.ok(pinLoginBody.token);
          assert.ok(pinLoginBody.ownerToken);

          // Login via Username & Password also succeeds & unlocks Owner session
          const pwLoginRes = await fetch(`${base2}/api/auth/login`, {
            method: 'POST',
            headers,
            body: JSON.stringify({
              username: 'surya_owner',
              password: 'StrongPassword#2026',
            }),
          });
          assert.equal(pwLoginRes.status, 200);
          const pwLoginBody = (await pwLoginRes.json()) as {
            user: { username: string };
            token: string;
            ownerToken?: string;
          };
          assert.equal(pwLoginBody.user.username, 'surya_owner');
          assert.ok(pwLoginBody.token);
          assert.ok(pwLoginBody.ownerToken);

          // Verified access to /api/bots succeeds
          const authedBots = await fetch(`${base2}/api/bots`, {
            headers: {
              ...headers,
              Authorization: `Bearer ${pwLoginBody.token}`,
              'x-cuyara-owner-token': pwLoginBody.ownerToken!,
            },
          });
          assert.equal(authedBots.status, 200);

          // Forgot password without valid recovery credential MUST fail
          const badRecover = await fetch(`${base2}/api/auth/recover-password`, {
            method: 'POST',
            headers,
            body: JSON.stringify({
              recoveryCode: 'CYR-0000-0000',
              newPassword: 'UpdatedPassword#999',
            }),
          });
          assert.equal(badRecover.status, 400);

          // Forgot password using genuine one-time recovery code succeeds & logs in
          const okRecover = await fetch(`${base2}/api/auth/recover-password`, {
            method: 'POST',
            headers,
            body: JSON.stringify({
              recoveryCode: recoveryCodes[0],
              newPassword: 'UpdatedPassword#999',
            }),
          });
          assert.equal(okRecover.status, 200);
          const recBody = (await okRecover.json()) as {
            ok: boolean;
            usedMethod: string;
            remainingRecoveryCodes: number;
            token: string;
          };
          assert.equal(recBody.ok, true);
          assert.equal(recBody.usedMethod, 'SAVED_RECOVERY_CODE');
          assert.equal(recBody.remainingRecoveryCodes, 5);

          // New password works, old password fails
          const oldPwTry = await fetch(`${base2}/api/auth/login`, {
            method: 'POST',
            headers,
            body: JSON.stringify({ username: 'surya_owner', password: 'StrongPassword#2026' }),
          });
          assert.equal(oldPwTry.status, 401);

          const newPwTry = await fetch(`${base2}/api/auth/login`, {
            method: 'POST',
            headers,
            body: JSON.stringify({ username: 'surya_owner', password: 'UpdatedPassword#999' }),
          });
          assert.equal(newPwTry.status, 200);

          // Baileys session still untouched
          assert.equal(fs.readFileSync(credsPath, 'utf8'), sampleCreds);
        } finally {
          await server2.close();
        }
      }
    );
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('#pinreset OTP is owner-only, persists across runtime restarts, and unreadable owner-lock.enc never triggers re-registration', async () => {
  const dir = makeTempDir('cuyara-pinreset-persist-');
  const keyA = crypto.randomBytes(32).toString('base64');
  const keyB = crypto.randomBytes(32).toString('base64');
  const localToken = 'test_local_rpc_pinreset';

  try {
    let issuedOtp = '';
    await withEnv(
      {
        CUYARA_ANDROID_LOCAL_RUNTIME: '1',
        CUYARA_LOCAL_OWNER_SECURITY: '1',
        CUYARA_REQUIRE_AUTH: 'false',
        CUYARA_LOCAL_RPC_TOKEN: localToken,
        CUYARA_KEYSTORE_MASTER_KEY: keyA,
      },
      async () => {
        const s1 = await startCuyaraServer({
          port: 0,
          host: '127.0.0.1',
          storageDir: dir,
          skipViteMiddleware: true,
        });
        try {
          s1.multiBotManager.getLocalOwnerSecurity().setupOwner({
            displayName: 'Host Owner',
            pin: '445566',
          });

          // Non-owner #pinreset MUST be rejected
          const nonOwnerRes = await s1.runtime.executeCommand('#pinreset', 'WHATSAPP', false);
          assert.equal(nonOwnerRes.ok, false);
          assert.equal(
            s1.multiBotManager.getLocalOwnerSecurity().getStatus().whatsappRecoveryPending,
            false
          );

          // Owner #pinreset issues persistent 5-minute OTP
          const ownerRes = await s1.runtime.executeCommand('#pinreset', 'WHATSAPP', true);
          assert.equal(ownerRes.ok, true);
          const match = String(ownerRes.output).match(/\*([A-Z0-9-]+)\*/g);
          assert.ok(match);
          const otpMatch = String(ownerRes.output).match(/Kode:\s*\*([A-Z0-9-]+)\*/);
          assert.ok(otpMatch, `Expected OTP in #pinreset output: ${ownerRes.output}`);
          issuedOtp = otpMatch[1];
        } finally {
          await s1.close();
        }
      }
    );

    // Restart with same Keystore key -> #pinreset OTP MUST survive restart and reset PIN cleanly
    await withEnv(
      {
        CUYARA_ANDROID_LOCAL_RUNTIME: '1',
        CUYARA_LOCAL_OWNER_SECURITY: '1',
        CUYARA_REQUIRE_AUTH: 'false',
        CUYARA_LOCAL_RPC_TOKEN: localToken,
        CUYARA_KEYSTORE_MASTER_KEY: keyA,
      },
      async () => {
        const mgr2 = new LocalOwnerSecurityManager(dir);
        assert.equal(mgr2.getStatus().configured, true);
        assert.equal(mgr2.getStatus().whatsappRecoveryPending, true);

        const rec = mgr2.recoverOwnerPin({
          recoveryCode: issuedOtp,
          newPin: '112233',
          isHostLoopback: true,
        });
        assert.equal(rec.usedMethod, 'WHATSAPP_OWNER_OTP');
        assert.equal(mgr2.unlockOwner('112233').displayName, 'Host Owner');
      }
    );

    // Simulate unreadable owner-lock.enc (different Keystore key, no fallback key):
    // MUST NOT silently flip back to localModePromptSetup=true!
    await withEnv(
      {
        CUYARA_KEYSTORE_MASTER_KEY: keyB,
        CUYARA_LOCAL_OWNER_SECURITY: '1',
      },
      () => {
        const mgrBroken = new LocalOwnerSecurityManager(dir);
        const st = mgrBroken.getStatus();
        assert.equal(st.lockFileUnreadable, true);
        assert.equal(st.localModePromptSetup, false);
        assert.equal(mgrBroken.shouldPromptFirstRunSetup(), false);
        assert.throws(() => mgrBroken.setupOwner({ pin: '999999' }));
      }
    );

    // Also verify SecretCrypto fallback migration if file was encrypted with .cuyara_master.key
    const fallbackDir = makeTempDir('cuyara-fallback-key-');
    try {
      await withEnv({ CUYARA_KEYSTORE_MASTER_KEY: undefined }, () => {
        const mgrFallback = new LocalOwnerSecurityManager(fallbackDir);
        mgrFallback.setupOwner({ displayName: 'Fallback Owner', pin: '654321' });
        assert.equal(fs.existsSync(path.join(fallbackDir, '.cuyara_master.key')), true);
      });
      await withEnv({ CUYARA_KEYSTORE_MASTER_KEY: keyA }, () => {
        const mgrMigrated = new LocalOwnerSecurityManager(fallbackDir);
        assert.equal(mgrMigrated.getStatus().configured, true);
        assert.equal(mgrMigrated.unlockOwner('654321').displayName, 'Fallback Owner');
      });
    } finally {
      fs.rmSync(fallbackDir, { recursive: true, force: true });
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('UserAuthManager fails closed when users.json exists but is corrupt (no auth bypass or overwrite)', async () => {
  const dir = makeTempDir('cuyara-corrupt-users-');
  const localToken = 'test_local_rpc_corrupt_users';
  try {
    fs.writeFileSync(path.join(dir, 'users.json'), '{corrupt-json', 'utf8');
    await withEnv(
      {
        CUYARA_ANDROID_LOCAL_RUNTIME: '1',
        CUYARA_REQUIRE_AUTH: 'false',
        CUYARA_LOCAL_RPC_TOKEN: localToken,
      },
      async () => {
        const srv = await startCuyaraServer({
          port: 0,
          host: '127.0.0.1',
          storageDir: dir,
          skipViteMiddleware: true,
        });
        const base = `http://127.0.0.1:${srv.port}`;
        const headers = {
          'Content-Type': 'application/json',
          'x-cuyara-local-token': localToken,
        };
        try {
          const authStatus = (await (await fetch(`${base}/api/auth/status`, { headers })).json()) as {
            authEnforced: boolean;
          };
          assert.equal(authStatus.authEnforced, true);

          const protectedBots = await fetch(`${base}/api/bots`, { headers });
          assert.equal(protectedBots.status, 401);

          const reboot = await fetch(`${base}/api/auth/bootstrap-admin`, {
            method: 'POST',
            headers,
            body: JSON.stringify({
              username: 'attacker',
              password: 'AttackerPassword#1',
            }),
          });
          assert.equal(reboot.status, 400);
          assert.equal(fs.readFileSync(path.join(dir, 'users.json'), 'utf8'), '{corrupt-json');
        } finally {
          await srv.close();
        }
      }
    );
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

