import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { resolveSafeSubpath } from './configManager.ts';
import type { PluginTrustLevel } from './types.ts';

export const CUYARA_CORE_VERSION = '1.0.0';

/**
 * Canonical SHA-256 digests of the official repository-bundled external plugins
 * (`plugins/example-greeter`), computed over
 * sorted `[relativePath, fileUtf8]` pairs (`manifest.json`, `index.js`, and `lib/*.{js,mjs,cjs}`).
 * Mutable `config.json` and `README.md` are excluded so users can customize config
 * without breaking package code integrity verification.
 */
export const OFFICIAL_BUNDLED_PLUGIN_HASHES: Readonly<Record<string, string>> = Object.freeze({
  'example-greeter': 'a0078406c6e2b56faa36a6a994d3b8500def4897a433bdf6eb8b083002609a48',
});

export function computeCanonicalPluginDigest(files: Array<[string, string]>): string {
  const sorted = [...files].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  const h = crypto.createHash('sha256');
  for (const [relPath, content] of sorted) {
    h.update(`${relPath}\0${content}\0`);
  }
  return h.digest('hex');
}

export function buildExternalPluginManifest(input: {
  id: string;
  name: string;
  version?: string;
  description?: string;
  commands?: string[];
  permissions?: string[];
  dependencies?: string[];
}): Record<string, unknown> {
  const cleanCommands = Array.isArray(input.commands)
    ? input.commands.map((c) => String(c).trim().toLowerCase().replace(/^[.#!/]+/, '')).filter(Boolean)
    : [];
  return {
    id: input.id,
    name: String(input.name || input.id).trim(),
    version: String(input.version || '1.0.0').trim(),
    description: String(input.description || 'Plugin kustom WA AGENT').trim(),
    developer: 'Custom Developer',
    category: 'CUSTOM',
    icon: 'Puzzle',
    minCuyaraVersion: '1.0.0',
    dependencies: Array.isArray(input.dependencies) ? input.dependencies : [],
    commands: cleanCommands,
    permissions:
      Array.isArray(input.permissions) && input.permissions.length > 0
        ? input.permissions
        : ['commands:register', 'logs:write', 'storage:plugin'],
    entry: 'index.js',
    requiresRestart: false,
  };
}

export function listPluginHelperCodeFiles(
  pluginDir: string,
  excludeRelPaths: Set<string> = new Set()
): string[] {
  const results: string[] = [];
  const walk = (dir: string, relPrefix: string) => {
    const entries = fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
    for (const d of entries) {
      if (d.name === 'node_modules' || d.name === 'data' || d.name.startsWith('.')) continue;
      const rel = relPrefix ? `${relPrefix}/${d.name}` : d.name;
      const abs = path.join(dir, d.name);
      if (d.isDirectory()) {
        walk(abs, rel);
      } else if (d.isFile() && /\.(?:js|mjs|cjs)$/i.test(d.name) && !excludeRelPaths.has(rel)) {
        results.push(rel);
      }
    }
  };
  if (fs.existsSync(pluginDir) && fs.statSync(pluginDir).isDirectory()) {
    walk(pluginDir, '');
  }
  return results;
}

export function computePluginPackageDigest(params: {
  sourceType: 'DIRECTORY' | 'SINGLE_FILE';
  pluginDir: string;
  entryFileName: string;
}): string | null {
  try {
    const entryAbs = resolveSafeSubpath(params.pluginDir, params.entryFileName);
    if (!fs.existsSync(entryAbs) || !fs.statSync(entryAbs).isFile()) {
      return null;
    }

    if (params.sourceType === 'SINGLE_FILE') {
      const source = fs.readFileSync(entryAbs, 'utf8');
      return computeCanonicalPluginDigest([[path.basename(entryAbs), source]]);
    }

    const files: Array<[string, string]> = [];
    const included = new Set<string>();
    const manifestAbs = path.join(params.pluginDir, 'manifest.json');
    if (fs.existsSync(manifestAbs) && fs.statSync(manifestAbs).isFile()) {
      files.push(['manifest.json', fs.readFileSync(manifestAbs, 'utf8')]);
      included.add('manifest.json');
    }
    const entryRel = params.entryFileName.replace(/\\/g, '/').replace(/^\.\//, '');
    files.push([entryRel, fs.readFileSync(entryAbs, 'utf8')]);
    included.add(entryRel);

    const extraHelpers = listPluginHelperCodeFiles(params.pluginDir, included);
    for (const rel of extraHelpers) {
      const abs = resolveSafeSubpath(params.pluginDir, rel);
      files.push([rel, fs.readFileSync(abs, 'utf8')]);
    }
    return computeCanonicalPluginDigest(files);
  } catch {
    return null;
  }
}

/**
 * Pure static JS-object-literal parser for single-file `export const manifest = { ... }`.
 * Strips comments and converts single-quoted strings / unquoted keys to strict JSON
 * without ever calling `vm.Script`, `eval`, or `new Function`.
 */
export function parseStaticManifestObjectLiteral(sourceBlock: string): Record<string, unknown> | null {
  const src = String(sourceBlock || '').trim();
  if (!src.startsWith('{') || !src.endsWith('}')) return null;

  let out = '';
  let i = 0;
  const len = src.length;

  while (i < len) {
    const ch = src[i];
    const next = src[i + 1];

    // Line comment
    if (ch === '/' && next === '/') {
      i += 2;
      while (i < len && src[i] !== '\n') i += 1;
      continue;
    }

    // Block comment
    if (ch === '/' && next === '*') {
      i += 2;
      while (i < len && !(src[i] === '*' && src[i + 1] === '/')) i += 1;
      i += 2;
      continue;
    }

    // Double-quoted or single-quoted string literal
    if (ch === '"' || ch === "'") {
      const quote = ch;
      i += 1;
      let val = '';
      let closed = false;
      while (i < len) {
        const sc = src[i];
        if (sc === '\\') {
          const esc = src[i + 1];
          if (esc === undefined) return null;
          if (esc === 'n') val += '\n';
          else if (esc === 'r') val += '\r';
          else if (esc === 't') val += '\t';
          else if (esc === '\\' || esc === "'" || esc === '"' || esc === '/') val += esc;
          else val += `\\${esc}`;
          i += 2;
          continue;
        }
        if (sc === quote) {
          closed = true;
          i += 1;
          break;
        }
        val += sc;
        i += 1;
      }
      if (!closed) return null;
      out += JSON.stringify(val);
      continue;
    }

    // Unquoted identifier key at object-property boundary
    if (/[A-Za-z_$]/.test(ch)) {
      let j = i + 1;
      while (j < len && /[A-Za-z0-9_$-]/.test(src[j])) j += 1;
      const ident = src.slice(i, j);
      let k = j;
      while (k < len && /\s/.test(src[k])) k += 1;
      if (src[k] === ':') {
        out += JSON.stringify(ident);
        i = j;
        continue;
      }
      if (ident === 'true' || ident === 'false' || ident === 'null') {
        out += ident;
        i = j;
        continue;
      }
      // Reject non-literal identifiers (code/expressions) safely
      return null;
    }

    out += ch;
    i += 1;
  }

  // Strip trailing commas before closing brace/bracket
  const strictJson = out.replace(/,\s*([}\]])/g, '$1');
  try {
    const parsed = JSON.parse(strictJson) as unknown;
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

interface ApprovedPluginRecord {
  pluginId: string;
  digest: string;
  approvedAtMs: number;
  hmac: string;
}

interface PersistedTrustFile {
  version: 1;
  approvals: Record<string, ApprovedPluginRecord>;
}

export class PluginTrustStore {
  private readonly trustPath: string;
  private readonly keyPath: string;
  private readonly hmacKey: Buffer;
  private approvals: Record<string, ApprovedPluginRecord> = {};

  constructor(storageRootDir: string) {
    const resolvedRoot = path.resolve(storageRootDir);
    fs.mkdirSync(resolvedRoot, { recursive: true });
    this.trustPath = resolveSafeSubpath(resolvedRoot, 'plugins-trust.json');
    this.keyPath = resolveSafeSubpath(resolvedRoot, '.cuyara_plugin_trust.key');
    this.hmacKey = this.loadOrCreateHmacKey();
    this.loadApprovals();
  }

  private loadOrCreateHmacKey(): Buffer {
    if (fs.existsSync(this.keyPath)) {
      try {
        const raw = fs.readFileSync(this.keyPath, 'utf8').trim();
        const decoded = Buffer.from(raw, 'base64');
        if (decoded.length === 32) {
          return decoded;
        }
      } catch {
        // Regenerate if unreadable
      }
    }
    const key = crypto.randomBytes(32);
    const tmp = `${this.keyPath}.tmp`;
    fs.writeFileSync(tmp, key.toString('base64'), { encoding: 'utf8', mode: 0o600 });
    fs.renameSync(tmp, this.keyPath);
    try {
      fs.chmodSync(this.keyPath, 0o600);
    } catch {
      // Ignore chmod limitation on non-POSIX filesystems
    }
    return key;
  }

  private sign(pluginId: string, digest: string): string {
    return crypto
      .createHmac('sha256', this.hmacKey)
      .update(`${pluginId}:${digest}`)
      .digest('hex');
  }

  private verifyRecord(rec: ApprovedPluginRecord | undefined, pluginId: string, digest: string): boolean {
    if (!rec || rec.pluginId !== pluginId || rec.digest !== digest || typeof rec.hmac !== 'string') {
      return false;
    }
    const expected = this.sign(pluginId, digest);
    const a = Buffer.from(rec.hmac, 'hex');
    const b = Buffer.from(expected, 'hex');
    if (a.length !== b.length || a.length === 0) return false;
    return crypto.timingSafeEqual(a, b);
  }

  private loadApprovals(): void {
    if (!fs.existsSync(this.trustPath)) {
      this.approvals = {};
      return;
    }
    try {
      const parsed = JSON.parse(fs.readFileSync(this.trustPath, 'utf8')) as Partial<PersistedTrustFile>;
      if (parsed && parsed.approvals && typeof parsed.approvals === 'object') {
        this.approvals = parsed.approvals;
      } else {
        this.approvals = {};
      }
    } catch {
      this.approvals = {};
    }
  }

  private saveApprovals(): void {
    const tmp = `${this.trustPath}.tmp`;
    const payload: PersistedTrustFile = {
      version: 1,
      approvals: this.approvals,
    };
    fs.writeFileSync(tmp, JSON.stringify(payload, null, 2), 'utf8');
    fs.renameSync(tmp, this.trustPath);
  }

  approveOwnerPlugin(pluginId: string, digest: string): void {
    const cleanId = String(pluginId || '').trim().toLowerCase();
    const cleanDigest = String(digest || '').trim().toLowerCase();
    if (!cleanId || !/^[0-9a-f]{64}$/.test(cleanDigest)) {
      throw new Error('Digest SHA-256 plugin tidak valid untuk persetujuan Owner.');
    }
    this.approvals[cleanId] = {
      pluginId: cleanId,
      digest: cleanDigest,
      approvedAtMs: Date.now(),
      hmac: this.sign(cleanId, cleanDigest),
    };
    this.saveApprovals();
  }

  revokeApproval(pluginId: string): void {
    const cleanId = String(pluginId || '').trim().toLowerCase();
    if (cleanId && this.approvals[cleanId]) {
      delete this.approvals[cleanId];
      this.saveApprovals();
    }
  }

  isOwnerApproved(pluginId: string, actualDigest: string): boolean {
    const cleanId = String(pluginId || '').trim().toLowerCase();
    const cleanDigest = String(actualDigest || '').trim().toLowerCase();
    if (!cleanId || !/^[0-9a-f]{64}$/.test(cleanDigest)) return false;
    return this.verifyRecord(this.approvals[cleanId], cleanId, cleanDigest);
  }

  evaluateTrust(params: {
    pluginId: string;
    actualDigest: string | null;
    isStoreCatalogMatch: (id: string, digest: string) => boolean;
  }): PluginTrustLevel {
    const cleanId = String(params.pluginId || '').trim().toLowerCase();
    const digest = String(params.actualDigest || '').trim().toLowerCase();
    if (!cleanId || !digest || !/^[0-9a-f]{64}$/.test(digest)) {
      return 'UNTRUSTED';
    }
    const bundledExpected = OFFICIAL_BUNDLED_PLUGIN_HASHES[cleanId];
    if (bundledExpected && bundledExpected === digest) {
      return 'BUNDLED_VERIFIED';
    }
    if (params.isStoreCatalogMatch(cleanId, digest)) {
      return 'STORE_CATALOG_VERIFIED';
    }
    if (this.isOwnerApproved(cleanId, digest)) {
      return 'OWNER_APPROVED';
    }
    return 'UNTRUSTED';
  }
}
