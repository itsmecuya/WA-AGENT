export interface PluginManifestV1 {
  manifestVersion: 1;
  id: string;
  name: string;
  description: string;
  version: string;
  waAgentApiVersion: string;
  provenance: {
    source: string;
    publisher: string;
    sourceVersion: string;
  };
  category: string;
  dependencies: string[];
  permissions: string[];
  entry: string;
  activation: 'enabled' | 'disabled';
}

const PLUGIN_ID = /^[a-z0-9][a-z0-9-_]*$/;
const VERSION = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/;

export function validatePluginManifestV1(value: unknown): string[] {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return ['Manifest harus berupa object JSON.'];
  }
  const manifest = value as Record<string, unknown>;
  const errors: string[] = [];
  const requiredText = (key: string) => {
    if (typeof manifest[key] !== 'string' || !manifest[key].trim()) {
      errors.push(`${key} wajib berupa string non-kosong.`);
    }
  };

  if (manifest.manifestVersion !== 1) errors.push('manifestVersion harus bernilai 1.');
  for (const key of ['id', 'name', 'description', 'version', 'waAgentApiVersion', 'category', 'entry']) {
    requiredText(key);
  }
  if (typeof manifest.id === 'string' && !PLUGIN_ID.test(manifest.id)) {
    errors.push('id harus memakai huruf kecil, angka, tanda hubung, atau garis bawah.');
  }
  for (const key of ['version', 'waAgentApiVersion']) {
    if (typeof manifest[key] === 'string' && !VERSION.test(manifest[key])) {
      errors.push(`${key} harus memakai format versi major.minor.patch.`);
    }
  }
  if (!Array.isArray(manifest.dependencies) || manifest.dependencies.some((id) => typeof id !== 'string' || !PLUGIN_ID.test(id))) {
    errors.push('dependencies harus berupa array ID plugin yang valid.');
  } else if (new Set(manifest.dependencies).size !== manifest.dependencies.length) {
    errors.push('dependencies tidak boleh berisi ID duplikat.');
  }
  if (!Array.isArray(manifest.permissions) || manifest.permissions.some((permission) => typeof permission !== 'string' || !permission.trim())) {
    errors.push('permissions harus berupa array string non-kosong.');
  } else if (new Set(manifest.permissions).size !== manifest.permissions.length) {
    errors.push('permissions tidak boleh berisi nilai duplikat.');
  }
  if (!['enabled', 'disabled'].includes(String(manifest.activation))) {
    errors.push('activation harus bernilai enabled atau disabled.');
  }
  const provenance = manifest.provenance;
  if (!provenance || typeof provenance !== 'object' || Array.isArray(provenance)) {
    errors.push('provenance wajib berupa object.');
  } else {
    for (const key of ['source', 'publisher', 'sourceVersion']) {
      const item = (provenance as Record<string, unknown>)[key];
      if (typeof item !== 'string' || !item.trim()) errors.push(`provenance.${key} wajib berupa string non-kosong.`);
    }
  }
  return errors;
}
