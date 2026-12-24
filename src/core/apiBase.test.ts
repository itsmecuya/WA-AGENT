import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildAuthenticatedMediaUrl,
  getApiUrl,
  getAuthHeaders,
  getBackendBaseUrl,
  getLocalEmbeddedUnavailableError,
  getLocalRuntimeStatus,
  getRemoteBasePathPrefix,
  getWsUrl,
  isLocalEmbeddedAndroidMode,
  isLocalEmbeddedRuntimeReady,
  isRemoteBrowserClient,
  isRemoteRelayUrlPath,
  setBackendBaseUrl,
  setRemoteToken,
} from './apiBase';

function withMockWindow(
  bridge: {
    getLocalRuntimeUrl?: () => string;
    getLocalAuthToken?: () => string;
    getLocalRuntimeStatusJson?: () => string;
    getBackendUrl?: () => string;
    setBackendUrl?: (url: string) => void;
  } | null,
  origin: string,
  fn: () => void
): void {
  const g = globalThis as unknown as { window?: Record<string, unknown> };
  const previousWindow = g.window;
  try {
    setBackendBaseUrl('');
    const parsed = new URL(origin);
    g.window = {
      location: {
        origin: parsed.origin,
        protocol: parsed.protocol,
        hostname: parsed.hostname,
        host: parsed.host,
        href: parsed.href,
        pathname: parsed.pathname,
        search: parsed.search,
        hash: parsed.hash,
      },
      history: {
        replaceState: () => {},
      },
      __CuyaraCoreSystemBridge: bridge ?? undefined,
    };
    fn();
  } finally {
    setBackendBaseUrl('');
    if (previousWindow === undefined) {
      delete g.window;
    } else {
      g.window = previousWindow;
    }
  }
}

test('embedded Android mode detects unavailable runtime when bound port is 0 and surfaces lastError', () => {
  withMockWindow(
    {
      getLocalAuthToken: () => 'local-rpc-secret-123',
      getLocalRuntimeUrl: () => '',
      getLocalRuntimeStatusJson: () =>
        JSON.stringify({
          state: 'ERROR',
          port: 0,
          localUrl: '',
          lastError: 'TypeError: $util.Long.fromBits is not a function',
          runtimeEngine: 'javet-node-android',
        }),
    },
    'https://appassets.androidplatform.net/assets/web/index.html',
    () => {
      assert.equal(isLocalEmbeddedAndroidMode(), true);
      assert.equal(isLocalEmbeddedRuntimeReady(), false);
      assert.equal(getBackendBaseUrl(), '');
      assert.equal(getLocalRuntimeStatus()?.state, 'ERROR');
      const err = getLocalEmbeddedUnavailableError();
      assert.match(err.message, /\$util\.Long\.fromBits is not a function/);
    }
  );
});

test('embedded Android mode resolves 127.0.0.1 HTTP and WS URLs with local token once listening', () => {
  withMockWindow(
    {
      getLocalAuthToken: () => 'local-rpc-secret-123',
      getLocalRuntimeUrl: () => 'http://127.0.0.1:41923',
      getLocalRuntimeStatusJson: () =>
        JSON.stringify({
          state: 'LISTENING',
          port: 41923,
          localUrl: 'http://127.0.0.1:41923',
          lastError: null,
          runtimeEngine: 'javet-node-android',
        }),
    },
    'https://appassets.androidplatform.net/assets/web/index.html',
    () => {
      assert.equal(isLocalEmbeddedAndroidMode(), true);
      assert.equal(isLocalEmbeddedRuntimeReady(), true);
      assert.equal(getBackendBaseUrl(), 'http://127.0.0.1:41923');
      assert.equal(getApiUrl('/api/bot/qr/request'), 'http://127.0.0.1:41923/api/bot/qr/request');
      assert.equal(getAuthHeaders()['x-cuyara-local-token'], 'local-rpc-secret-123');
      assert.equal(
        getWsUrl('/ws/bot?botId=default'),
        'ws://127.0.0.1:41923/ws/bot?botId=default&lt=local-rpc-secret-123'
      );
    }
  );
});

test('browser preview mode without Android system bridge stays ready using same-origin API and WS', () => {
  withMockWindow(null, 'http://localhost:3000/', () => {
    assert.equal(isLocalEmbeddedAndroidMode(), false);
    assert.equal(isLocalEmbeddedRuntimeReady(), true);
    assert.equal(getBackendBaseUrl(), '');
    assert.equal(getApiUrl('/api/bot/pairing-code'), '/api/bot/pairing-code');
    assert.equal(getAuthHeaders()['x-cuyara-local-token'], undefined);
    assert.equal(getWsUrl('/ws/bot?botId=default'), 'ws://localhost:3000/ws/bot?botId=default');
  });
});

test('Regression: remote browser on Vercel /remote/{hostId}/ routes HTTP, media & WSS through Vercel proxy and never workers.dev', () => {
  withMockWindow(null, 'https://itsmecuya.vercel.app/remote/hp-pixel-01/', () => {
    try {
      setRemoteToken('cyr_remote_test_token_123456');
      assert.equal(isRemoteRelayUrlPath(), true);
      assert.equal(isRemoteBrowserClient(), true);
      assert.equal(getRemoteBasePathPrefix(), '/remote/hp-pixel-01');
      assert.equal(getBackendBaseUrl(), '');

      const apiUrl = getApiUrl('/api/remote/pairings/claim');
      assert.equal(apiUrl, '/remote/hp-pixel-01/api/remote/pairings/claim');
      assert.equal(apiUrl.includes('workers.dev'), false);

      const mediaUrl = buildAuthenticatedMediaUrl('/api/bot/media/item-1', { botId: 'default' });
      assert.ok(mediaUrl.startsWith('/remote/hp-pixel-01/api/bot/media/item-1?'));
      assert.equal(mediaUrl.includes('workers.dev'), false);

      const wsUrl = getWsUrl('/ws/bot?botId=default');
      assert.equal(
        wsUrl,
        'wss://itsmecuya.vercel.app/remote/hp-pixel-01/ws/bot?botId=default&rt=cyr_remote_test_token_123456'
      );
      assert.equal(wsUrl.includes('workers.dev'), false);

      const headers = getAuthHeaders();
      assert.equal(headers['x-cuyara-remote-token'], 'cyr_remote_test_token_123456');
      assert.equal(headers['x-cuyara-remote-transport'], 'REMOTE_TUNNEL');

      assert.throws(
        () => setBackendBaseUrl('https://cuyara-remote-relay.kontakcuya.workers.dev'),
        /workers\.dev/
      );
      assert.equal(getBackendBaseUrl(), '');
    } finally {
      setRemoteToken(null);
    }
  });
});

test('Security regression: x-cuyara-local-token & ?lt= are strictly restricted to validated loopback origins and never leak externally', () => {
  withMockWindow(
    {
      getLocalAuthToken: () => 'local-rpc-secret-xyz',
      getLocalRuntimeUrl: () => 'http://127.0.0.1:41923',
      getLocalRuntimeStatusJson: () =>
        JSON.stringify({ state: 'LISTENING', port: 41923, localUrl: 'http://127.0.0.1:41923' }),
    },
    'https://appassets.androidplatform.net/assets/web/index.html',
    () => {
      // Relative path and matching loopback origin receive local token
      assert.equal(getAuthHeaders('/api/bot/info')['x-cuyara-local-token'], 'local-rpc-secret-xyz');
      assert.equal(
        getAuthHeaders('http://127.0.0.1:41923/api/bot/info')['x-cuyara-local-token'],
        'local-rpc-secret-xyz'
      );
      assert.ok(
        buildAuthenticatedMediaUrl('/api/bot/assets/CUYARA_MENU_BANNER_URL/local').includes('lt=local-rpc-secret-xyz')
      );

      // Matching localhost / IPv6 loopback runtime origins are supported when active backend matches
      withMockWindow(
        {
          getLocalAuthToken: () => 'local-rpc-secret-xyz',
          getLocalRuntimeUrl: () => 'http://localhost:41923',
        },
        'https://appassets.androidplatform.net/assets/web/index.html',
        () => {
          assert.equal(
            getAuthHeaders('http://localhost:41923/api/bot/info')['x-cuyara-local-token'],
            'local-rpc-secret-xyz'
          );
          assert.equal(
            getAuthHeaders('http://127.0.0.1:9999/api/bot/info')['x-cuyara-local-token'],
            undefined
          );
        }
      );
      withMockWindow(
        {
          getLocalAuthToken: () => 'local-rpc-secret-xyz',
          getLocalRuntimeUrl: () => 'http://[::1]:41923',
        },
        'https://appassets.androidplatform.net/assets/web/index.html',
        () => {
          assert.equal(
            getAuthHeaders('http://[::1]:41923/api/bot/info')['x-cuyara-local-token'],
            'local-rpc-secret-xyz'
          );
        }
      );

      // External HTTPS, Vercel, LAN, different port, protocol-relative //, and @ userinfo spoofing MUST NEVER receive local token
      for (const untrustedTarget of [
        'http://127.0.0.1:9999/api/bot/info',
        'https://itsmecuya.vercel.app/api/bot/info',
        'https://attacker.example.com/steal',
        'http://192.168.1.55:3000/api/bot/info',
        '//attacker.example.com/api/bot/info',
        'http://127.0.0.1@attacker.example.com/api/bot/info',
        'http://evil.com\\@127.0.0.1/api/bot/info',
      ]) {
        const hdrs = getAuthHeaders(untrustedTarget);
        assert.equal(hdrs['x-cuyara-local-token'], undefined, `Must block header leak to ${untrustedTarget}`);
        const media = buildAuthenticatedMediaUrl(untrustedTarget);
        assert.equal(media.includes('lt='), false, `Must block ?lt= leak to ${untrustedTarget}`);
      }

      // Userinfo manipulation in setBackendBaseUrl must be rejected
      assert.throws(
        () => setBackendBaseUrl('http://127.0.0.1@attacker.example.com'),
        /kredensial/
      );
      assert.equal(getBackendBaseUrl(), 'http://127.0.0.1:41923');
    }
  );

  // External Vercel browser origin even if local runtime shim somehow existed
  withMockWindow(
    {
      getLocalAuthToken: () => 'local-rpc-secret-xyz',
      getLocalRuntimeUrl: () => '',
    },
    'https://itsmecuya.vercel.app/remote/hp-01/',
    () => {
      assert.equal(getAuthHeaders('/api/bot/info')['x-cuyara-local-token'], undefined);
      assert.equal(getWsUrl('/ws/bot?botId=default').includes('lt='), false);
      assert.equal(
        buildAuthenticatedMediaUrl('/api/bot/assets/CUYARA_MENU_BANNER_URL/local').includes('lt='),
        false
      );

      setBackendBaseUrl('https://external-backend.example.com');
      assert.equal(getAuthHeaders()['x-cuyara-local-token'], undefined);
      assert.equal(getWsUrl('/ws/bot?botId=default').includes('lt='), false);
    }
  );
});

