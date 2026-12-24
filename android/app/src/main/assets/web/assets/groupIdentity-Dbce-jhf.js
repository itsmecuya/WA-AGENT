// src/core/groupIdentity.ts
var MODERN_GROUP_KEY_WITH_DOMAIN_RE = /^\d{3,24}$/;
var LEGACY_GROUP_KEY_RE = /^\d{5,20}-\d{6,16}$/;
var BARE_MODERN_GROUP_KEY_RE = /^120363\d{6,20}$/;
function stripDeviceSuffix(localPart) {
	const colonIdx = localPart.indexOf(":");
	return (colonIdx >= 0 ? localPart.slice(0, colonIdx) : localPart).trim();
}
function validateExplicitGroupKey(rawKey) {
	const cleanKey = stripDeviceSuffix(rawKey).replace(/\s+/g, "");
	if (!cleanKey) return null;
	if (LEGACY_GROUP_KEY_RE.test(cleanKey)) return {
		groupId: `group:${cleanKey}`,
		groupKey: cleanKey,
		isLegacyFormat: true
	};
	if (MODERN_GROUP_KEY_WITH_DOMAIN_RE.test(cleanKey)) return {
		groupId: `group:${cleanKey}`,
		groupKey: cleanKey,
		isLegacyFormat: false
	};
	return null;
}
/**
* Strictly parses a WhatsApp group reference into CUYARA Core's canonical
* internal group identity (`group:<groupKey>`).
*
* Accepted forms:
* - Canonical internal ID: `group:120363042123456789` (or `group:628123-1612345678`)
* - Baileys transport JID: `120363042123456789@g.us`, `120363042123456789:2@G.US`
* - Bare modern group key: `120363042123456789`
* - Bare legacy hyphenated group key: `628123456789-1612345678`
*
* Explicitly rejects personal numbers, arbitrary labels, `@s.whatsapp.net`,
* `@lid`, `@newsletter`, and `status@broadcast`.
*/
function parseGroupIdentity(raw) {
	const trimmed = String(raw ?? "").trim();
	if (!trimmed) return null;
	const lower = trimmed.toLowerCase();
	if (lower === "status@broadcast" || lower.endsWith("@broadcast") || lower.endsWith("@newsletter") || lower.endsWith("@s.whatsapp.net") || lower.endsWith("@c.us") || lower.endsWith("@lid")) return null;
	if (lower.startsWith("group:")) {
		const afterPrefix = trimmed.slice(6).trim();
		return validateExplicitGroupKey(afterPrefix.toLowerCase().endsWith("@g.us") ? afterPrefix.slice(0, afterPrefix.length - 5) : afterPrefix);
	}
	const atIdx = trimmed.indexOf("@");
	if (atIdx >= 0) {
		if (trimmed.slice(atIdx + 1).toLowerCase() !== "g.us") return null;
		return validateExplicitGroupKey(trimmed.slice(0, atIdx));
	}
	const bareNoDevice = stripDeviceSuffix(trimmed);
	if (LEGACY_GROUP_KEY_RE.test(bareNoDevice)) return {
		groupId: `group:${bareNoDevice}`,
		groupKey: bareNoDevice,
		isLegacyFormat: true
	};
	if (BARE_MODERN_GROUP_KEY_RE.test(bareNoDevice)) return {
		groupId: `group:${bareNoDevice}`,
		groupKey: bareNoDevice,
		isLegacyFormat: false
	};
	return null;
}
/**
* Dedicated Baileys transport boundary conversion (`<groupKey>@g.us`).
* Keep protocol-required JID formatting isolated through this helper.
*/
function toBaileysGroupJid(rawOrIdentity) {
	if (!rawOrIdentity) return null;
	const parsed = typeof rawOrIdentity === "string" ? parseGroupIdentity(rawOrIdentity) : rawOrIdentity;
	if (!parsed || !parsed.groupKey) return null;
	return `${parsed.groupKey}@g.us`;
}
function areSameGroupIdentity(a, b) {
	const pa = parseGroupIdentity(a);
	const pb = parseGroupIdentity(b);
	if (pa && pb) return pa.groupId === pb.groupId;
	const na = normalizeIncomingGroupEventKey(a);
	const nb = normalizeIncomingGroupEventKey(b);
	return Boolean(na) && na === nb;
}
/**
* Normalizes an incoming runtime group JID into a stable internal map key.
* For valid WhatsApp group IDs, returns canonical `group:<groupKey>`.
* Also preserves safe normalization for synthetic unit-test mocks like `g@g.us`.
*/
function normalizeIncomingGroupEventKey(rawGroupJid) {
	const parsed = parseGroupIdentity(rawGroupJid);
	if (parsed) return parsed.groupId;
	const trimmed = String(rawGroupJid ?? "").trim();
	const atIdx = trimmed.indexOf("@");
	if (atIdx > 0 && trimmed.slice(atIdx + 1).toLowerCase() === "g.us") {
		const localPart = stripDeviceSuffix(trimmed.slice(0, atIdx)).toLowerCase();
		return localPart ? `group:${localPart}` : "";
	}
	return "";
}
export { parseGroupIdentity as n, toBaileysGroupJid as r, areSameGroupIdentity as t };
