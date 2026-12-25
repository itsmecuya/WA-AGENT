import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { ConfigManager } from './configManager.ts';
import { StructuredBotLogger } from './logger.ts';
import { OpenPluginHost } from './openPluginHost.ts';
import { validatePluginManifestV1 } from './pluginManifest.ts';

const pilotDir = path.resolve('plugins/pilot-greeter-v1');

function createHostFixture(): { root: string; pluginsDir: string; host: OpenPluginHost } {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'wa-plugin-pilot-'));
  const pluginsDir = path.join(root, 'plugins');
  fs.mkdirSync(pluginsDir, { recursive: true });
  fs.cpSync(pilotDir, path.join(pluginsDir, 'pilot-greeter-v1'), { recursive: true });
  const host = new OpenPluginHost(
    path.join(root, 'state'),
    new ConfigManager(path.join(root, 'config')),
    new StructuredBotLogger(),
    pluginsDir
  );
  return { root, pluginsDir, host };
}

function writePlugin(pluginsDir: string, id: string, manifest: Record<string, unknown>, source: string): void {
  const pluginDir = path.join(pluginsDir, id);
  fs.mkdirSync(pluginDir, { recursive: true });
  fs.writeFileSync(path.join(pluginDir, 'manifest.json'), JSON.stringify({
    manifestVersion: 1,
    id,
    name: id,
    description: 'Isolated pilot test fixture.',
    version: '1.0.0',
    waAgentApiVersion: '1.0.0',
    provenance: { source: 'local-test', publisher: 'test', sourceVersion: '1.0.0' },
    category: 'CUSTOM',
    dependencies: [],
    permissions: ['commands:register'],
    entry: 'index.js',
    activation: 'disabled',
    ...manifest,
  }));
  fs.writeFileSync(path.join(pluginDir, 'index.js'), source);
}

test('pilot manifest validates, stays disabled by default, and runs only after isolated approval', async () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(pilotDir, 'manifest.json'), 'utf8')) as unknown;
  assert.deepEqual(validatePluginManifestV1(manifest), []);
  const { root, host } = createHostFixture();
  try {
    await host.initializeAll();
    const disabled = host.getSnapshot().plugins.find((plugin) => plugin.id === 'pilot-greeter-v1');
    assert.equal(disabled?.status, 'ERROR');
    assert.equal(disabled?.enabled, false);
    assert.equal(disabled?.trustLevel, 'UNTRUSTED');
    assert.equal(host.hasRegisteredCommand('pilothello'), false);

    await host.approvePluginForOwner('pilot-greeter-v1', { acceptUntrustedRisk: true });
    assert.equal(host.hasRegisteredCommand('pilothello'), true);
    assert.deepEqual(await host.executeExternalCommand('pilothello', {
      argsText: '',
      senderName: 'Owner',
      remoteJid: 'pilot-owner@local',
      source: 'DASHBOARD',
      isOwner: true,
    }), {
      handled: true,
      ok: true,
      output: 'Halo dari pilot internal WA-AGENT!',
    });

    await host.shutdown();
    assert.equal(host.hasRegisteredCommand('pilothello'), false);
  } finally {
    await host.shutdown();
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('pilot host blocks command registration when permission is absent', async () => {
  const { root, pluginsDir, host } = createHostFixture();
  try {
    writePlugin(pluginsDir, 'pilot-no-command-permission', { permissions: [] },
      'export default function initPlugin(api) { api.registerCommand("must-not-run", () => "bad"); }');
    await host.initializeAll();
    await host.approvePluginForOwner('pilot-no-command-permission', { acceptUntrustedRisk: true });
    const record = host.getSnapshot().plugins.find((plugin) => plugin.id === 'pilot-no-command-permission');
    assert.equal(record?.status, 'ERROR');
    assert.equal(host.hasRegisteredCommand('must-not-run'), false);
  } finally {
    await host.shutdown();
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('pilot lifecycle initialization failure is isolated and removes partial command registration', async () => {
  const { root, pluginsDir, host } = createHostFixture();
  try {
    writePlugin(pluginsDir, 'pilot-init-failure', {},
      'export default function initPlugin(api) { api.registerCommand("partial-pilot", () => "bad"); throw new Error("pilot init failure"); }');
    await host.initializeAll();
    await host.approvePluginForOwner('pilot-init-failure', { acceptUntrustedRisk: true });
    const record = host.getSnapshot().plugins.find((plugin) => plugin.id === 'pilot-init-failure');
    assert.equal(record?.status, 'ERROR');
    assert.equal(host.hasRegisteredCommand('partial-pilot'), false);
  } finally {
    await host.shutdown();
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('pilot manifest validation rejects a different host API major', async () => {
  const { root, pluginsDir, host } = createHostFixture();
  try {
    writePlugin(pluginsDir, 'pilot-api-mismatch', { waAgentApiVersion: '2.0.0', activation: 'enabled' },
      'export default function initPlugin(api) { api.registerCommand("wrong-api", () => "bad"); }');
    await host.initializeAll();
    const record = host.getSnapshot().plugins.find((plugin) => plugin.id === 'pilot-api-mismatch');
    assert.equal(record?.status, 'ERROR');
    assert.match(record?.lastError ?? '', /WA-AGENT API major 2 tidak cocok dengan 1/);
    assert.equal(record?.enabled, false);
    assert.equal(host.hasRegisteredCommand('wrong-api'), false);
    assert.equal(host.hasRegisteredCommand('wrong-api'), false);
  } finally {
    await host.shutdown();
    fs.rmSync(root, { recursive: true, force: true });
  }
});
