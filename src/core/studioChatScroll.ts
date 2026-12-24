import type { StudioMessageRecord } from './autoReadStoryTypes';

export const DEFAULT_NEAR_BOTTOM_THRESHOLD_PX = 120;

export interface ScrollMetrics {
  scrollTop: number;
  scrollHeight: number;
  clientHeight: number;
}

export function compareStudioMessages(
  a: Pick<StudioMessageRecord, 'timestampMs' | 'archivedAtMs' | 'messageId' | 'id'>,
  b: Pick<StudioMessageRecord, 'timestampMs' | 'archivedAtMs' | 'messageId' | 'id'>
): number {
  if (a.timestampMs !== b.timestampMs) return a.timestampMs - b.timestampMs;
  const aArchived = typeof a.archivedAtMs === 'number' && Number.isFinite(a.archivedAtMs) ? a.archivedAtMs : 0;
  const bArchived = typeof b.archivedAtMs === 'number' && Number.isFinite(b.archivedAtMs) ? b.archivedAtMs : 0;
  if (aArchived !== bArchived) return aArchived - bArchived;
  const byMsgId = String(a.messageId ?? '').localeCompare(String(b.messageId ?? ''));
  if (byMsgId !== 0) return byMsgId;
  return String(a.id ?? '').localeCompare(String(b.id ?? ''));
}

function getFallbackDedupKey(msg: StudioMessageRecord): string {
  return `${msg.chatId}::${msg.messageId}`;
}

function pickPreferredMessage(
  existing: StudioMessageRecord,
  incoming: StudioMessageRecord
): StudioMessageRecord {
  const existingUpdated = Math.max(
    existing.editedAtMs ?? 0,
    existing.revokedAtMs ?? 0,
    existing.archivedAtMs ?? 0
  );
  const incomingUpdated = Math.max(
    incoming.editedAtMs ?? 0,
    incoming.revokedAtMs ?? 0,
    incoming.archivedAtMs ?? 0
  );

  if (incomingUpdated > existingUpdated) return incoming;
  if (existing.mediaAvailability !== 'AVAILABLE' && incoming.mediaAvailability === 'AVAILABLE') {
    return incoming;
  }
  if ((incoming.reactions?.length ?? 0) !== (existing.reactions?.length ?? 0)) {
    return incoming;
  }
  if (
    incoming.mediaDownloadStatus !== existing.mediaDownloadStatus ||
    incoming.mediaUnavailableReason !== existing.mediaUnavailableReason ||
    incoming.textContent !== existing.textContent ||
    incoming.caption !== existing.caption
  ) {
    return incoming;
  }
  return existing;
}

/**
 * Merges paginated and live Studio messages deterministically:
 * - Deduplicates by primary `id` and fallback `(chatId, messageId)`.
 * - Keeps fresher/more complete metadata when an incoming snapshot updates an existing record.
 * - Preserves strict chronological ordering (oldest first, newest last).
 */
export function mergeStudioMessages(
  existing: StudioMessageRecord[],
  incoming: StudioMessageRecord[]
): StudioMessageRecord[] {
  if (existing.length === 0 && incoming.length === 0) return [];

  const byId = new Map<string, StudioMessageRecord>();
  const idByFallback = new Map<string, string>();

  const upsert = (msg: StudioMessageRecord) => {
    const fallback = getFallbackDedupKey(msg);
    const existingId = byId.has(msg.id) ? msg.id : idByFallback.get(fallback);
    if (existingId && byId.has(existingId)) {
      const prev = byId.get(existingId)!;
      const chosen = pickPreferredMessage(prev, msg);
      if (chosen.id !== existingId) {
        byId.delete(existingId);
      }
      byId.set(chosen.id, chosen);
      idByFallback.set(fallback, chosen.id);
      return;
    }
    byId.set(msg.id, msg);
    idByFallback.set(fallback, msg.id);
  };

  for (const item of existing) upsert(item);
  for (const item of incoming) upsert(item);

  return Array.from(byId.values()).sort(compareStudioMessages);
}

/**
 * Returns true if the message list reference contents are identical in ordering
 * and rendered fields, avoiding redundant React state commits during polling.
 */
export function areStudioMessageListsEqual(
  a: StudioMessageRecord[],
  b: StudioMessageRecord[]
): boolean {
  if (a === b) return true;
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    const x = a[i];
    const y = b[i];
    if (
      x.id !== y.id ||
      x.messageId !== y.messageId ||
      x.timestampMs !== y.timestampMs ||
      x.textContent !== y.textContent ||
      x.caption !== y.caption ||
      x.editedAtMs !== y.editedAtMs ||
      x.revokedAtMs !== y.revokedAtMs ||
      x.mediaAvailability !== y.mediaAvailability ||
      x.mediaDownloadStatus !== y.mediaDownloadStatus ||
      x.mediaUnavailableReason !== y.mediaUnavailableReason ||
      x.rvoLinkedMediaId !== y.rvoLinkedMediaId ||
      (x.reactions?.length ?? 0) !== (y.reactions?.length ?? 0)
    ) {
      return false;
    }
  }
  return true;
}

export function isNearScrollBottom(
  metrics: ScrollMetrics,
  thresholdPx: number = DEFAULT_NEAR_BOTTOM_THRESHOLD_PX
): boolean {
  const safeHeight = Number.isFinite(metrics.scrollHeight) ? metrics.scrollHeight : 0;
  const safeClient = Number.isFinite(metrics.clientHeight) ? metrics.clientHeight : 0;
  const safeTop = Number.isFinite(metrics.scrollTop) ? metrics.scrollTop : 0;
  if (safeHeight <= safeClient) return true;
  const distanceFromBottom = safeHeight - safeTop - safeClient;
  return distanceFromBottom <= Math.max(0, thresholdPx);
}

export function computePrependedScrollTop(params: {
  prevScrollTop: number;
  prevScrollHeight: number;
  nextScrollHeight: number;
}): number {
  const delta = Math.max(0, params.nextScrollHeight - params.prevScrollHeight);
  return Math.max(0, params.prevScrollTop + delta);
}

/**
 * Counts unique messages in `incoming` that are chronologically newer than the
 * latest message already present in `existing`. Prepended older messages are
 * intentionally ignored so pagination never increments the unread badge.
 */
export function countNewTrailingMessages(
  existing: StudioMessageRecord[],
  incoming: StudioMessageRecord[]
): number {
  if (existing.length === 0 || incoming.length === 0) return 0;

  const existingIds = new Set(existing.map((m) => m.id));
  const existingFallbacks = new Set(existing.map(getFallbackDedupKey));

  let latest = existing[0];
  for (let i = 1; i < existing.length; i += 1) {
    if (compareStudioMessages(existing[i], latest) > 0) {
      latest = existing[i];
    }
  }

  let count = 0;
  const counted = new Set<string>();
  for (const msg of incoming) {
    const fallback = getFallbackDedupKey(msg);
    if (existingIds.has(msg.id) || existingFallbacks.has(fallback)) continue;
    if (counted.has(msg.id) || counted.has(fallback)) continue;
    if (compareStudioMessages(msg, latest) > 0) {
      counted.add(msg.id);
      counted.add(fallback);
      count += 1;
    }
  }
  return count;
}
