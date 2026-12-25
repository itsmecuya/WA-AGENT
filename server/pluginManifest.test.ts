import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { ConfigManager } from './configManager.ts';
import { StructuredBotLogger } from './logger.ts';
import { OpenPluginHost } from './openPluginHost.ts';
import { validatePluginManifestV1 } from './pluginManifest.ts';

const validManifest = {
  manifestVersion: 1,
  id: 'sample-plugin',
  name: 'Sample',
  description: 'A test plugin.',
  version: '1.0.0',
  waAgentApiVersion: '1.0.0',
  provenance: { source: 'local-test', publisher: 'test', sourceVersion: '1.0.0' },
  category: 'CUSTOM',
  dependencies: [],
  permissions: ['commands:register'],
  entry: 'index.js',
  activation: 'disabled',
};

test('plugin manifest v1 accepts a complete manifest and rejects malformed fields', () => {
  assert.deepEqual(validatePluginManifestV1(validManifest), []);
  assert.match(validatePluginManifestV1({ ...validManifest, dependencies: ['bad id'] }).join(' '), /dependencies/);
  assert.match(validatePluginManifestV1({ ...validManifest, permissions: ['commands:register', 'commands:register'] }).join(' '), /duplikat/);
  assert.match(validatePluginManifestV1({ ...validManifest, provenance: null }).join(' '), /provenance/);
});

test('OpenPluginHost does not activate a malformed v1 manifest', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'wa-plugin-manifest-'));
  const pluginsDir = path.join(root, 'plugins');
  const pluginDir = path.join(pluginsDir, 'invalid-v1-plugin');
  fs.mkdirSync(pluginDir, { recursive: true });
  fs.writeFileSync(path.join(pluginDir, 'manifest.json'), JSON.stringify({
    ...validManifest,
    id: 'invalid-v1-plugin',
    permissions: 'commands:register',
    activation: 'enabled',
    commands: ['must-not-register'],
  }));
  fs.writeFileSync(path.join(pluginDir, 'index.js'), 'export default function initPlugin(api) { api.registerCommand("must-not-register", () => "bad"); }');

  try {
    const host = new OpenPluginHost(path.join(root, 'state'), new ConfigManager(path.join(root, 'config')), new StructuredBotLogger(), pluginsDir);
    await host.initializeAll();
    const record = host.getSnapshot().plugins.find((plugin) => plugin.id === 'invalid-v1-plugin');
    assert.equal(record?.status, 'ERROR');
    assert.equal(record?.enabled, false);
    assert.equal(host.hasRegisteredCommand('must-not-register'), false);
    await host.shutdown();
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
