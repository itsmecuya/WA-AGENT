import {
  buildExternalPluginManifest,
  computeCanonicalPluginDigest,
  CUYARA_CORE_VERSION,
} from './pluginTrust.ts';
import type { OpenPluginHost } from './openPluginHost.ts';
import type { PluginRegistrySnapshot, PluginStoreItem, PluginStoreSnapshot } from './types.ts';

interface CatalogPluginEntry extends Omit<PluginStoreItem, 'installed' | 'installedVersion' | 'enabled' | 'updateAvailable' | 'status'> {
  code: string;
  defaultConfig: Record<string, unknown>;
}

const PLUGIN_SANDBOX_SECURITY_NOTICE =
  'Plugin Store resmi CUYARA diverifikasi memakai SHA-256 manifest & kode katalog resmi sebelum dimuat via native Node ESM import() (atau adapter vm.Script untuk plugin CommonJS legacy). Baik import() maupun vm.Script berjalan di dalam proses Node.js yang sama dan bukan sandbox isolasi OS/V8; plugin pihak ketiga tak terverifikasi diblokir secara fail-closed kecuali disetujui eksplisit oleh Owner.';

const STORE_CATALOG: CatalogPluginEntry[] = [
  {
    id: 'store-vip-greeter',
    name: 'VIP Sapaan Otomatis',
    version: '1.1.0',
    description: 'Menyediakan perintah #sapa untuk menyapa kontak prioritas atau pelanggan dengan template rapi.',
    author: 'CUYARA Official',
    category: 'AUTOMATION',
    changelog: 'v1.1.0: Dukungan konfigurasi teks sapaan dinamis & kompatibilitas Baileys 7.0.2.',
    minCuyaraVersion: '1.0.0',
    dependencies: [],
    permissions: ['command:register', 'log:write'],
    commands: ['sapa'],
    readme: [
      '# VIP Sapaan Otomatis',
      'Plugin resmi dari CUYARA Plugins Store untuk menyapa pelanggan atau kontak VIP.',
      'Perintah: `#sapa [nama]`',
    ].join('\n'),
    defaultConfig: { greeting: 'Halo Kak, ada yang bisa kami bantu hari ini?' },
    code: `export default function initPlugin(api) {
  api.onLoad(() => {
    api.log('INFO', 'VIP Sapaan Otomatis aktif.');
  });

  api.registerCommand('sapa', async (ctx) => {
    const nama = (ctx.argsText || '').trim() || ctx.senderName || 'Kak';
    const greeting = String(api.config?.greeting || 'Halo, ada yang bisa dibantu?');
    return \`Halo \${nama}! \${greeting}\`;
  });
}
`,
  },
  {
    id: 'store-anti-toxic-word',
    name: 'Anti-Kata Kasar Grup',
    version: '1.0.2',
    description: 'Memantau pesan grup terhadap kata terlarang dan mencatat peringatan melalui perintah #cekkata.',
    author: 'CUYARA Moderation Team',
    category: 'MODERATION',
    changelog: 'v1.0.2: Deteksi kata sensitif case-insensitive dan perintah uji #cekkata.',
    minCuyaraVersion: '1.0.0',
    dependencies: [],
    permissions: ['hook:message', 'command:register', 'log:write'],
    commands: ['cekkata'],
    readme: [
      '# Anti-Kata Kasar Grup',
      'Memeriksa pesan masuk terhadap daftar kata terlarang yang bisa disesuaikan via config plugin.',
      'Perintah: `#cekkata <kalimat>`',
    ].join('\n'),
    defaultConfig: { blockedWordsCsv: 'spammer,penipu,phishing' },
    code: `export default function initPlugin(api) {
  const getWords = () =>
    String(api.config?.blockedWordsCsv || 'spammer,penipu,phishing')
      .split(',')
      .map((w) => w.trim().toLowerCase())
      .filter(Boolean);

  api.onMessage((ctx) => {
    const text = String(ctx.text || '').toLowerCase();
    if (!text) return;
    const hit = getWords().find((w) => text.includes(w));
    if (hit) {
      api.log('WARN', \`Kata terlarang "\${hit}" terdeteksi dari \${ctx.senderName || 'Kontak'}.\`);
    }
  });

  api.registerCommand('cekkata', (ctx) => {
    const text = String(ctx.argsText || '').toLowerCase();
    if (!text) return 'Gunakan: #cekkata <teks untuk diuji>';
    const hit = getWords().find((w) => text.includes(w));
    return hit
      ? \`Terdeteksi kata terlarang: "\${hit}".\`
      : 'Bersih: tidak ditemukan kata pada daftar blokir.';
  });
}
`,
  },
  {
    id: 'store-runtime-digest',
    name: 'Ringkasan Status Cepat',
    version: '1.0.0',
    description: 'Menambahkan perintah #ringkasan untuk melihat status koneksi, versi core, dan status bot secara cepat.',
    author: 'CUYARA Core Lab',
    category: 'SYSTEM',
    changelog: 'v1.0.0: Rilis perdana untuk monitoring status ringkas via WhatsApp/Dashboard.',
    minCuyaraVersion: '1.0.0',
    dependencies: [],
    permissions: ['status:read', 'command:register'],
    commands: ['ringkasan'],
    readme: '# Ringkasan Status Cepat\nJalankan `#ringkasan` untuk melihat status bot secara ringkas.',
    defaultConfig: {},
    code: `export default function initPlugin(api) {
  api.registerCommand('ringkasan', () => {
    const status = api.getBotStatus();
    return [
      '=== RINGKASAN PLUGIN CUYARA ===',
      \`Core: v\${status.coreVersion}\`,
      \`Koneksi: \${status.connectionState}\`,
      \`Perangkat: \${status.connectedName || 'Belum tertaut'}\`,
    ].join('\\n');
  });
}
`,
  },
];

const OFFICIAL_STORE_CATALOG_DIGESTS: ReadonlyMap<string, string> = new Map(
  STORE_CATALOG.map((item) => {
    const manifestJson = JSON.stringify(
      buildExternalPluginManifest({
        id: item.id,
        name: item.name,
        version: item.version,
        description: item.description,
        commands: item.commands,
        permissions: item.permissions,
        dependencies: item.dependencies,
      }),
      null,
      2
    );
    const digest = computeCanonicalPluginDigest([
      ['manifest.json', manifestJson],
      ['index.js', item.code],
    ]);
    return [item.id, digest];
  })
);

export function isOfficialStoreCatalogDigest(pluginId: string, actualDigest: string): boolean {
  const expected = OFFICIAL_STORE_CATALOG_DIGESTS.get(String(pluginId || '').trim().toLowerCase());
  return Boolean(expected && expected === String(actualDigest || '').trim().toLowerCase());
}

function compareSemver(a: string, b: string): number {
  const pa = a.split('.').map((n) => Number(n) || 0);
  const pb = b.split('.').map((n) => Number(n) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i += 1) {
    const va = pa[i] ?? 0;
    const vb = pb[i] ?? 0;
    if (va > vb) return 1;
    if (va < vb) return -1;
  }
  return 0;
}

export class PluginStoreManager {
  getCatalogSnapshot(host: OpenPluginHost): PluginStoreSnapshot {
    const registry = host.getSnapshot();
    const byId = new Map(registry.plugins.map((p) => [p.id, p]));

    const items: PluginStoreItem[] = STORE_CATALOG.map((item) => {
      const existing = byId.get(item.id);
      const installed = Boolean(existing);
      const installedVersion = existing?.version ?? null;
      const updateAvailable = Boolean(
        installedVersion && compareSemver(item.version, installedVersion) > 0
      );
      return {
        id: item.id,
        name: item.name,
        version: item.version,
        description: item.description,
        author: item.author,
        category: item.category,
        changelog: item.changelog,
        minCuyaraVersion: item.minCuyaraVersion,
        dependencies: [...item.dependencies],
        permissions: [...item.permissions],
        commands: [...item.commands],
        readme: item.readme,
        installed,
        installedVersion,
        enabled: existing?.enabled ?? false,
        updateAvailable,
        status: existing?.status ?? null,
      };
    });

    return {
      coreVersion: CUYARA_CORE_VERSION,
      securityNotice: PLUGIN_SANDBOX_SECURITY_NOTICE,
      items,
    };
  }

  async installOrUpdate(
    host: OpenPluginHost,
    pluginId: string
  ): Promise<{ registry: PluginRegistrySnapshot; store: PluginStoreSnapshot }> {
    const cleanId = String(pluginId ?? '').trim();
    const entry = STORE_CATALOG.find((item) => item.id === cleanId);
    if (!entry) {
      throw new Error(`Plugin "${cleanId}" tidak ditemukan di CUYARA Plugins Store.`);
    }

    const registry = await host.installVerifiedStorePlugin({
      id: entry.id,
      name: entry.name,
      version: entry.version,
      description: entry.description,
      commands: entry.commands,
      code: entry.code,
      config: entry.defaultConfig,
      permissions: entry.permissions,
      dependencies: entry.dependencies,
    });

    return {
      registry,
      store: this.getCatalogSnapshot(host),
    };
  }

  async uninstall(
    host: OpenPluginHost,
    pluginId: string
  ): Promise<{ registry: PluginRegistrySnapshot; store: PluginStoreSnapshot }> {
    const cleanId = String(pluginId ?? '').trim();
    const registry = await host.removeCustomPlugin(cleanId);
    return {
      registry,
      store: this.getCatalogSnapshot(host),
    };
  }

  async toggle(
    host: OpenPluginHost,
    pluginId: string,
    enabled: boolean
  ): Promise<{ registry: PluginRegistrySnapshot; store: PluginStoreSnapshot }> {
    const cleanId = String(pluginId ?? '').trim();
    const registry = await host.setPluginEnabled(cleanId, enabled);
    return {
      registry,
      store: this.getCatalogSnapshot(host),
    };
  }
}
