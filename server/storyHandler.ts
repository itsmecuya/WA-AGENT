import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import pino from 'pino';
import {
  areJidsSameUser,
  downloadMediaMessage,
  extractMessageContent,
  getContentType,
  jidNormalizedUser,
  type AnyMessageContent,
  type WACallEvent,
  type WAMessage,
  type WASocket,
} from '@whiskeysockets/baileys';
import { resolveSafeSubpath, type ConfigManager } from './configManager.ts';
import type { ContactManager } from './contactManager.ts';
import {
  canonicalizeGroupParticipantId,
  isGroupTransportJid,
  resolveGroupMetadataSafe,
  toBaileysGroupJid,
} from './groupIdentity.ts';
import { maskPhoneNumber, normalizePhoneDigits, sanitizeLogText, type StructuredBotLogger } from './logger.ts';
import {
  extractJidDigits,
  isLidJid,
  isPhoneNumberJid,
  resolveForwardDestinationJid,
  resolveKeyIdentity,
  resolveOwnerPrivateChatJid,
  unwrapMessageContainers,
} from './messageMonitor.ts';
import {
  withScopedBaileysTempWorkspace,
} from './tempDirectoryManager.ts';
import {
  extractEventTimestampMs,
  formatIndonesianDateTime,
} from './timeFormat.ts';
import { getActiveJobTraceContext } from './incidentDiagnostics.ts';
import {
  BoundedTaskQueue,
  type BoundedEnqueueOptions,
  type BoundedQueueTaskMeta,
  type TaskQueueStats,
} from './runtimePerformance.ts';
import type {
  BotActivityStats,
  CapturedStatusMedia,
  MediaFilterKind,
  MediaFilterSource,
  PaginatedMediaQuery,
  PaginatedMediaResponse,
  PostStoryPayload,
  PostStoryResult,
} from './types.ts';

const MAX_MEDIA_INDEX_ITEMS = 5000;
const MEDIA_KIND_ORDER = ['IMAGE', 'VIDEO', 'AUDIO', 'DOCUMENT', 'OTHER'] as const;
const VALID_MEDIA_FILTER_KINDS = new Set<string>([
  'ALL',
  'IMAGE',
  'VIDEO',
  'AUDIO',
  'DOCUMENT',
  'OTHER',
]);
const VALID_MEDIA_FILTER_SOURCES = new Set<string>(['ALL', 'STATUS_STORY', 'VIEW_ONCE']);

function sanitizeStoredMediaItem(raw: unknown): CapturedStatusMedia | null {
  if (!raw || typeof raw !== 'object') return null;
  const rec = raw as Record<string, unknown>;
  const id = typeof rec.id === 'string' ? rec.id.trim() : '';
  if (!id) return null;

  const mimeType =
    typeof rec.mimeType === 'string' && rec.mimeType.trim()
      ? rec.mimeType.trim()
      : 'application/octet-stream';
  const rawKind = typeof rec.kind === 'string' ? rec.kind.trim().toUpperCase() : '';
  let kind: CapturedStatusMedia['kind'] = 'IMAGE';
  if (rawKind === 'VIDEO' || (!rawKind && mimeType.toLowerCase().startsWith('video/'))) {
    kind = 'VIDEO';
  } else if (rawKind === 'AUDIO' || (!rawKind && mimeType.toLowerCase().startsWith('audio/'))) {
    kind = 'AUDIO';
  } else if (rawKind === 'IMAGE' || mimeType.toLowerCase().startsWith('image/')) {
    kind = 'IMAGE';
  } else if (rawKind === 'DOCUMENT' || rawKind === 'OTHER') {
    kind = rawKind as CapturedStatusMedia['kind'];
  }

  const rawSource = typeof rec.source === 'string' ? rec.source.trim().toUpperCase() : '';
  const source: CapturedStatusMedia['source'] =
    rawSource === 'VIEW_ONCE' ? 'VIEW_ONCE' : 'STATUS_STORY';
  const senderJid = typeof rec.senderJid === 'string' ? rec.senderJid.trim() : '';
  const senderName =
    typeof rec.senderName === 'string' && rec.senderName.trim()
      ? rec.senderName.trim()
      : normalizePhoneDigits((senderJid.split('@')[0] ?? '').split(':')[0] ?? '') || 'Unknown';
  const fileName =
    typeof rec.fileName === 'string' && rec.fileName.trim() ? rec.fileName.trim() : `${id}.bin`;
  const sizeLabel =
    typeof rec.sizeLabel === 'string' && rec.sizeLabel.trim() ? rec.sizeLabel.trim() : '—';
  const caption =
    typeof rec.caption === 'string' && rec.caption.trim() ? rec.caption.trim() : undefined;
  const capturedAtMs =
    typeof rec.capturedAtMs === 'number' && Number.isFinite(rec.capturedAtMs) && rec.capturedAtMs > 0
      ? rec.capturedAtMs
      : 0;
  const originalTimestampMs =
    typeof rec.originalTimestampMs === 'number' &&
    Number.isFinite(rec.originalTimestampMs) &&
    rec.originalTimestampMs > 0
      ? rec.originalTimestampMs
      : null;
  const localRelativePath =
    typeof rec.localRelativePath === 'string' ? rec.localRelativePath : '';

  return {
    id,
    senderJid,
    senderName,
    kind,
    source,
    fileName,
    mimeType,
    sizeLabel,
    caption,
    capturedAtMs,
    originalTimestampMs,
    localRelativePath,
    forwardedToOwner: Boolean(rec.forwardedToOwner),
  };
}

interface CachedMediaIndex {
  sorted: CapturedStatusMedia[];
  kindCounts: Record<string, number>;
  availableKinds: string[];
  sourceCounts: Record<string, number>;
}

export { resolveOwnerPrivateChatJid };

function formatReadableStoryTime(timestampMs: number | null | undefined): string {
  return formatIndonesianDateTime(timestampMs, { fallback: 'Waktu tidak tersedia' });
}

function sanitizeDisplayName(raw: string | null | undefined): string {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return '';
  if (/@(lid|s\.whatsapp\.net|g\.us|broadcast|newsletter|hosted(?:\.lid)?)$/i.test(trimmed)) {
    return '';
  }
  return trimmed;
}

function formatBytes(byteLength: number): string {
  if (byteLength < 1024) return `${byteLength} B`;
  if (byteLength < 1024 * 1024) return `${(byteLength / 1024).toFixed(1)} KB`;
  return `${(byteLength / (1024 * 1024)).toFixed(2)} MB`;
}

function getExtensionFromMime(mimeType: string, fallbackKind: 'IMAGE' | 'VIDEO' | 'AUDIO'): string {
  const lower = mimeType.toLowerCase();
  if (lower.includes('png')) return 'png';
  if (lower.includes('webp')) return 'webp';
  if (lower.includes('jpeg') || lower.includes('jpg')) return 'jpg';
  if (lower.includes('mp4')) return 'mp4';
  if (lower.includes('m4a')) return 'm4a';
  if (lower.includes('aac')) return 'aac';
  if (lower.includes('mpeg') || lower.includes('mp3')) return 'mp3';
  if (lower.includes('ogg') || lower.includes('opus')) return 'ogg';
  if (fallbackKind === 'IMAGE') return 'jpg';
  if (fallbackKind === 'VIDEO') return 'mp4';
  return 'ogg';
}

function safeSenderLabel(pushName: string | null | undefined): string {
  const raw = (pushName ?? '').trim();
  if (!raw) return 'Kontak';
  // Strip any long phone-like digit sequence from log display
  return raw.replace(/\d{6,}/g, '[redacted]') || 'Kontak';
}

export type StoryLifecycleState =
  | 'RECEIVED'
  | 'ELIGIBLE'
  | 'PROCESSING'
  | 'DOWNLOADED'
  | 'SENDING'
  | 'SENT'
  | 'RETRYABLE_FAILURE'
  | 'PERMANENT_FAILURE';

export type StoryPriorityClassification = 'priority' | 'non_priority' | 'unknown';

export type StoryObservabilityEvent =
  | 'STORY_EVENT_RECEIVED'
  | 'STORY_DECRYPTION_PENDING'
  | 'STORY_DECRYPTION_READY'
  | 'STORY_ID_NORMALIZED'
  | 'STORY_ELIGIBILITY_ALLOWED'
  | 'STORY_ELIGIBILITY_REJECTED'
  | 'STORY_QUEUE_ADMITTED'
  | 'STORY_QUEUE_REJECTED'
  | 'STORY_PROCESS_STARTED'
  | 'STORY_DOWNLOAD_SUCCESS'
  | 'STORY_DOWNLOAD_FAILED'
  | 'STORY_FORWARD_LOCK_ACQUIRED'
  | 'STORY_FORWARD_DUPLICATE_BLOCKED'
  | 'STORY_FORWARD_STARTED'
  | 'STORY_FORWARD_SUCCESS'
  | 'STORY_FORWARD_FAILED'
  | 'STORY_FORWARD_AMBIGUOUS'
  | 'STORY_RETRY_SCHEDULED';

export interface StoryAlreadyForwardedMediaPayload {
  kind: 'IMAGE' | 'VIDEO' | 'AUDIO';
  caption?: string;
  fileName: string;
  buffer?: Buffer;
  mimeType?: string;
  gifPlayback?: boolean;
  ptt?: boolean;
  forwardedDestJids?: string[];
  traceId?: string;
  canonicalStoryKey?: string;
  safeStoryKey?: string;
  outcomeState?: StoryLifecycleState;
  ambiguous?: boolean;
  downloadMediaEnabled?: boolean;
}

export interface StoryForwardDispatchContext {
  traceId: string;
  botId: string;
  canonicalStoryKey: string;
  safeStoryKey: string;
  source: string;
  downloadMediaEnabled: boolean;
  forwardedDestJids: string[];
  outcomeState: StoryLifecycleState;
  ambiguous: boolean;
}

interface PersistedStoryLifecycleEntry {
  canonicalKey: string;
  msgId: string;
  botId: string;
  senderType: 'pn' | 'lid' | 'unknown';
  senderHash: string;
  state: StoryLifecycleState;
  forwardedDestinations: string[];
  ambiguousSend: boolean;
  lastReason?: string;
  updatedAtMs: number;
}

interface StoryLifecycleRecord extends PersistedStoryLifecycleEntry {
  traceId: string;
  knownLidJids: string[];
  knownPnDigits: string;
  ambiguousDestinations: Set<string>;
}

export interface DownloadedMediaOutcome {
  item: CapturedStatusMedia;
  buffer: Buffer;
  ptt?: boolean;
  gifPlayback?: boolean;
}

/**
 * Detects whether a WhatsApp message (including messages wrapped inside
 * ephemeralMessage / editedMessage / viewOnceMessage*) carries a View Once marker.
 */
export function hasViewOnceContainerOrFlag(
  rawMsg: WAMessage['message'] | null | undefined
): boolean {
  let current: Record<string, unknown> | null | undefined =
    rawMsg && typeof rawMsg === 'object' ? (rawMsg as Record<string, unknown>) : null;
  for (let depth = 0; depth < 10 && current; depth += 1) {
    if (
      current.viewOnceMessage ||
      current.viewOnceMessageV2 ||
      current.viewOnceMessageV2Extension ||
      (current.imageMessage as { viewOnce?: boolean } | undefined)?.viewOnce ||
      (current.videoMessage as { viewOnce?: boolean } | undefined)?.viewOnce ||
      (current.ptvMessage as { viewOnce?: boolean } | undefined)?.viewOnce ||
      (current.audioMessage as { viewOnce?: boolean } | undefined)?.viewOnce
    ) {
      return true;
    }
    const nextWrapper: Record<string, unknown> | null =
      (current.ephemeralMessage as { message?: Record<string, unknown> } | undefined)?.message ??
      (current.editedMessage as { message?: Record<string, unknown> } | undefined)?.message ??
      (current.documentWithCaptionMessage as { message?: Record<string, unknown> } | undefined)?.message ??
      (current.deviceSentMessage as { message?: Record<string, unknown> } | undefined)?.message ??
      null;
    if (!nextWrapper || typeof nextWrapper !== 'object') {
      break;
    }
    current = nextWrapper;
  }
  return false;
}

interface DeferredStoryEntry {
  canonicalKey: string;
  msgId: string;
  traceId: string;
  sock: WASocket;
  msg: WAMessage;
  unwrapped: NonNullable<ReturnType<typeof extractMessageContent>>;
  contentType: string;
  participantJid: string;
  senderInfo: { displayName: string; phoneLabel: string; pnDigits: string; allLidJids: string[] };
  resolvedFilterDigits: string[];
  senderLabel: string;
  uploadedAtMs: number | null;
  receivedAtMs: number;
  source: string;
  attempts: number;
  maxAttempts: number;
  deferredAtMs: number;
  nextAttemptAtMs: number;
  lastReason: string;
}

interface PersistedDeferredStoryEntry {
  canonicalKey: string;
  msgId: string;
  traceId: string;
  msg: unknown;
  unwrapped: unknown;
  contentType: string;
  participantJid: string;
  senderInfo: { displayName: string; phoneLabel: string; pnDigits: string; allLidJids: string[] };
  resolvedFilterDigits: string[];
  senderLabel: string;
  uploadedAtMs: number | null;
  receivedAtMs: number;
  source: string;
  attempts: number;
  maxAttempts: number;
  deferredAtMs: number;
  nextAttemptAtMs: number;
  lastReason: string;
}

const MAX_DEFERRED_STORIES = 250;
const MAX_DEFERRED_STORY_AGE_MS = 24 * 60 * 60 * 1000;
const MAX_LIFECYCLE_RECORDS = 5000;

function encodeDeferredQueueValue(val: unknown, depth = 0): unknown {
  if (val === null || val === undefined || depth > 14) return val;
  if (Buffer.isBuffer(val) || val instanceof Uint8Array) {
    return { __cuyaraBytesB64: Buffer.from(val).toString('base64') };
  }
  if (typeof val === 'bigint') {
    return Number(val);
  }
  if (Array.isArray(val)) {
    return val.map((item) => encodeDeferredQueueValue(item, depth + 1));
  }
  if (typeof val === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      if (v === undefined || typeof v === 'function') continue;
      out[k] = encodeDeferredQueueValue(v, depth + 1);
    }
    return out;
  }
  return val;
}

function decodeDeferredQueueValue(val: unknown, depth = 0): unknown {
  if (val === null || val === undefined || depth > 14) return val;
  if (Array.isArray(val)) {
    return val.map((item) => decodeDeferredQueueValue(item, depth + 1));
  }
  if (typeof val === 'object') {
    const rec = val as Record<string, unknown>;
    if (
      typeof rec.__cuyaraBytesB64 === 'string' &&
      Object.keys(rec).length === 1
    ) {
      return Buffer.from(rec.__cuyaraBytesB64, 'base64');
    }
    if (
      rec.type === 'Buffer' &&
      Array.isArray(rec.data) &&
      Object.keys(rec).length === 2
    ) {
      return Buffer.from(rec.data as number[]);
    }
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(rec)) {
      out[k] = decodeDeferredQueueValue(v, depth + 1);
    }
    return out;
  }
  return val;
}

export function createStoryTraceId(): string {
  return `st_${crypto.randomBytes(4).toString('hex')}`;
}

export function sanitizeSafeBotId(botId: string | null | undefined): string {
  const clean = String(botId || 'default').trim() || 'default';
  const masked = clean.replace(/\d{6,}/g, (digits) => maskPhoneNumber(digits, true));
  return masked.replace(/[^a-zA-Z0-9_.*-]/g, '_').slice(0, 48) || 'default';
}

export function normalizeStoryMessageId(msgId: string | null | undefined): string {
  const raw = String(msgId ?? '').trim();
  if (!raw) return 'unknown';
  return raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 96) || 'unknown';
}

export function hashStorySenderIdentity(raw: string | null | undefined): string {
  const clean = String(raw ?? '').trim().toLowerCase();
  if (!clean) return 'unknown';
  return crypto.createHash('sha256').update(clean).digest('hex').slice(0, 8);
}

export function buildCanonicalStoryKey(
  botId: string | null | undefined,
  msgId: string | null | undefined
): string {
  const safeBot = (String(botId || 'default').trim() || 'default').replace(/[^a-zA-Z0-9_-]/g, '_');
  const normId = normalizeStoryMessageId(msgId);
  return `${safeBot}:${normId}`;
}

export function buildSafeStoryKey(
  botId: string | null | undefined,
  msgId: string | null | undefined,
  senderIdentityHint?: string | null
): string {
  const safeBot = sanitizeSafeBotId(botId);
  const normId = normalizeStoryMessageId(msgId);
  const suffix = senderIdentityHint ? `:${hashStorySenderIdentity(senderIdentityHint)}` : '';
  return `stkey:${safeBot}:${normId}${suffix}`;
}

export function normalizeStoryDestJid(destJid: string | null | undefined): string {
  if (!destJid || typeof destJid !== 'string') return '';
  const trimmed = destJid.trim();
  if (!trimmed || !trimmed.includes('@')) return '';
  try {
    return jidNormalizedUser(trimmed).toLowerCase();
  } catch {
    return trimmed.toLowerCase();
  }
}

export function sanitizeStoryLogReason(raw: unknown): string {
  const cleaned = sanitizeLogText(String(raw ?? 'none'))
    .replace(/\d{6,}/g, (m) => maskPhoneNumber(m, true))
    .replace(/[\r\n()]+/g, ' ')
    .trim();
  return cleaned.slice(0, 180) || 'none';
}

export function formatStoryTraceLog(params: {
  event: StoryObservabilityEvent;
  detail: string;
  traceId: string;
  botId: string;
  storyKey: string;
  msgId: string;
  source: string;
  priority: boolean | StoryPriorityClassification;
  state: StoryLifecycleState;
  reason: string;
  extraTags?: string[];
  extraFields?: Record<string, string | number | boolean | undefined>;
}): string {
  const safeBot = sanitizeSafeBotId(params.botId);
  const safeKey = params.storyKey.replace(/\d{8,}/g, (m) => maskPhoneNumber(m, true));
  const safeMsgId = normalizeStoryMessageId(params.msgId);
  const priorityClass: StoryPriorityClassification =
    typeof params.priority === 'boolean'
      ? params.priority
        ? 'priority'
        : 'non_priority'
      : params.priority;
  const priorityBool = priorityClass === 'priority' ? 'true' : priorityClass === 'non_priority' ? 'false' : 'unknown';
  const safeSource = sanitizeStoryLogReason(params.source).replace(/\s+/g, '_');
  const safeReason = sanitizeStoryLogReason(params.reason);
  const safeDetail = sanitizeStoryLogReason(params.detail);
  const compatPrefix =
    params.extraTags && params.extraTags.length > 0
      ? `${params.extraTags.map((t) => `[${t}]`).join(' ')} `
      : '';
  const extraParts: string[] = [];
  if (params.extraFields) {
    for (const [k, v] of Object.entries(params.extraFields)) {
      if (v === undefined) continue;
      extraParts.push(`${k}=${sanitizeStoryLogReason(String(v))}`);
    }
  }
  const extraSuffix = extraParts.length > 0 ? `, ${extraParts.join(', ')}` : '';
  return `[${params.event}] ${compatPrefix}${safeDetail} (traceId=${params.traceId}, botId=${safeBot}, storyKey=${safeKey}, msgId=${safeMsgId}, source=${safeSource}, priority=${priorityBool}, priorityClass=${priorityClass}, state=${params.state}, reason=${safeReason}${extraSuffix}).`;
}

function formatStoryErrorDetails(err: unknown): { code: string; cause: string } {
  const rec = (err && typeof err === 'object' ? err : {}) as {
    code?: unknown;
    statusCode?: unknown;
    errno?: unknown;
    name?: unknown;
    message?: unknown;
    output?: { statusCode?: unknown };
  };
  const rawCode =
    rec.code ??
    rec.output?.statusCode ??
    rec.statusCode ??
    rec.errno ??
    (err instanceof Error && err.name && err.name !== 'Error' ? err.name : undefined) ??
    'UNKNOWN_ERROR';
  const code = String(rawCode).trim() || 'UNKNOWN_ERROR';
  const rawCause = err instanceof Error ? err.message : String(err ?? 'Unknown error');
  const cause = sanitizeLogText(rawCause || 'Unknown error');
  return { code, cause };
}

export function isTransientMediaDownloadError(err: unknown): boolean {
  const msg = (err instanceof Error ? err.message : String(err ?? '')).toLowerCase();
  if (!msg) return true;
  if (
    msg.includes('401') ||
    msg.includes('403') ||
    msg.includes('unauthorized') ||
    msg.includes('forbidden') ||
    msg.includes('unsupported media') ||
    msg.includes('invalid media key')
  ) {
    return false;
  }
  return true;
}

export function isPermanentStorySendError(err: unknown): boolean {
  const rec = (err && typeof err === 'object' ? err : {}) as {
    statusCode?: unknown;
    output?: { statusCode?: unknown };
  };
  const code = Number(rec.output?.statusCode ?? rec.statusCode ?? NaN);
  if (code === 400 || code === 401 || code === 403 || code === 404 || code === 410) {
    return true;
  }
  const msg = (err instanceof Error ? err.message : String(err ?? '')).toLowerCase();
  if (!msg) return false;
  return (
    msg.includes('400') ||
    msg.includes('401') ||
    msg.includes('403') ||
    msg.includes('404') ||
    msg.includes('forbidden') ||
    msg.includes('unauthorized') ||
    msg.includes('not-acceptable') ||
    msg.includes('not registered') ||
    msg.includes('invalid jid') ||
    msg.includes('blocked')
  );
}

/**
 * Errors indicating the encrypted message may already have left the client socket
 * and been accepted by WhatsApp server while the ACK/response was lost.
 * Retrying blindly here would cause duplicate story delivery.
 */
export function isAmbiguousStorySendError(err: unknown): boolean {
  if (isPermanentStorySendError(err)) return false;
  const rec = (err && typeof err === 'object' ? err : {}) as {
    code?: unknown;
    statusCode?: unknown;
    ambiguous?: unknown;
    output?: { statusCode?: unknown };
  };
  if (rec.ambiguous === true) return true;
  const codeStr = String(rec.code ?? '').toUpperCase();
  const statusNum = Number(rec.output?.statusCode ?? rec.statusCode ?? NaN);
  if (
    codeStr === 'ETIMEDOUT' ||
    codeStr === 'ESOCKETTIMEDOUT' ||
    codeStr === 'ERR_ACK_TIMEOUT' ||
    codeStr === 'UND_ERR_BODY_TIMEOUT' ||
    statusNum === 408
  ) {
    return true;
  }
  const msg = (err instanceof Error ? err.message : String(err ?? '')).toLowerCase();
  return (
    msg.includes('etimedout') ||
    msg.includes('timed out') ||
    msg.includes('ack timeout') ||
    msg.includes('ack_timeout') ||
    msg.includes('response lost') ||
    msg.includes('receipt timeout') ||
    msg.includes('ambiguous') ||
    msg.includes('socket closed after write') ||
    msg.includes('stream ended after send')
  );
}

export class StoryPriorityQueue {
  private readonly inner: BoundedTaskQueue;

  constructor(
    concurrency = 2,
    options?: {
      maxQueueSize?: number;
      defaultTimeoutMs?: number;
      maxConsecutivePriority?: number;
      backlogThreshold?: number;
    }
  ) {
    this.inner = new BoundedTaskQueue({
      name: 'story',
      concurrency: Math.max(1, Math.floor(concurrency)),
      maxQueueSize: options?.maxQueueSize ?? 120,
      yieldBeforeStart: false,
      defaultTimeoutMs: options?.defaultTimeoutMs ?? 60_000,
      maxConsecutivePriority: options?.maxConsecutivePriority ?? 4,
      backlogThreshold: options?.backlogThreshold ?? 8,
    });
  }

  setConcurrency(nextConcurrency: number): void {
    this.inner.setConcurrency(nextConcurrency);
  }

  getConcurrency(): number {
    return this.inner.getConcurrency();
  }

  getPendingCount(): { priority: number; normal: number; active: number } {
    const stats = this.inner.getStats();
    return {
      priority: stats.priorityPending,
      normal: stats.normalPending,
      active: stats.active,
    };
  }

  hasInFlightJob(jobKey: string | undefined | null): boolean {
    return this.inner.hasInFlightJob(jobKey);
  }

  getStats(): TaskQueueStats {
    return this.inner.getStats();
  }

  cancelPending(reason = 'Story pending queue cleared'): number {
    return this.inner.cancelPending(reason);
  }

  cancelAll(reason = 'Story queue cancelled'): { cancelledPending: number; abortedActive: number } {
    return this.inner.cancelAll(reason);
  }

  async drain(
    timeoutMs = 3000,
    options?: { cancelRemainingOnTimeout?: boolean; cancelReason?: string }
  ): Promise<void> {
    await this.inner.drain(timeoutMs, options);
  }

  enqueue<T>(
    task: (meta: BoundedQueueTaskMeta) => Promise<T>,
    isPriority: boolean,
    options?: Omit<BoundedEnqueueOptions, 'priority'>
  ): Promise<T> {
    return this.inner
      .enqueue(task, {
        ...options,
        priority: isPriority,
        dropWhenFull: options?.dropWhenFull ?? false,
      })
      .then((val) => val as T);
  }
}

export interface StoryHandlerCallbacks {
  botId?: string;
  botLabel?: string;
  sharedForwardedDedup?: Set<string>;
  getStats: () => BotActivityStats;
  patchStats: (updater: (prev: BotActivityStats) => BotActivityStats) => void;
  rememberSentId: (id: string | undefined | null) => void;
  downloadMediaFn?: (msg: WAMessage, sock: WASocket) => Promise<Buffer>;
  shouldDeferStoryMedia?: (ctx: { isPriority: boolean; senderDigits: string }) => {
    defer: boolean;
    reason?: string;
  };
  onStoryMediaDeferred?: () => void;
  isSocketActive?: (sock: WASocket) => boolean;
  getActiveSocket?: () => WASocket | null;
  isRuntimeStoppedOrDisposed?: () => boolean;
  enqueueDeferredResume?: (
    msgId: string,
    task: (signal: AbortSignal) => Promise<void>
  ) => Promise<void>;
  deferredRetryDelayMs?: number;
  maxDeferredRetries?: number;
  forwardRetryDelayMs?: number;
  maxForwardAttempts?: number;
  resolveDestination?: (
    sock: WASocket,
    ctx: { pluginId: string; contactDigits?: string; category: string }
  ) => string | null;
  onPriorityStory?: (
    sock: WASocket,
    msg: WAMessage,
    alreadyForwardedMedia: StoryAlreadyForwardedMediaPayload | null,
    dispatchContext?: StoryForwardDispatchContext
  ) => Promise<{ duplicateBlockedSameDest?: boolean; forwarded?: boolean } | void>;
}

export class StoryAndMediaHandler {
  private readonly botId: string;
  private readonly mediaIndexPath: string;
  private readonly storyStatePath: string;
  private readonly deferredQueuePath: string;
  private readonly configManager: ConfigManager;
  private readonly contactManager: ContactManager;
  private readonly logger: StructuredBotLogger;
  private readonly callbacks: StoryHandlerCallbacks;
  private readonly baileysSilentLogger = pino({ level: 'silent' });
  private capturedMedia: CapturedStatusMedia[] = [];
  private mediaByIdMap = new Map<string, CapturedStatusMedia>();
  private mediaIndexCache: CachedMediaIndex | null = null;
  private readonly seenStatusIds = new Set<string>();
  private readonly inFlightStatusIds = new Set<string>();
  private readonly lifecycleRecords = new Map<string, StoryLifecycleRecord>();
  private readonly activeProcessingLocks = new Map<string, string>();
  private readonly activeForwardLocks = new Map<string, string>();
  private readonly seenCallIds = new Set<string>();
  private readonly deferredStories = new Map<string, DeferredStoryEntry>();
  private deferredFlushTimer: ReturnType<typeof setTimeout> | null = null;
  private deferredFlushInFlight = false;
  private pendingImmediateResumeTrigger: string | null = null;
  private disposed = false;
  private readonly deferredRetryDelayMs: number;
  private maxDeferredRetries: number;
  private readonly forwardRetryDelayMs: number;
  private readonly maxForwardAttempts: number;

  constructor(
    storageRootDir: string,
    configManager: ConfigManager,
    contactManager: ContactManager,
    logger: StructuredBotLogger,
    callbacks: StoryHandlerCallbacks
  ) {
    const resolvedRoot = path.resolve(storageRootDir);
    fs.mkdirSync(resolvedRoot, { recursive: true });
    this.botId = (callbacks.botId || 'default').replace(/[^a-zA-Z0-9_-]/g, '_') || 'default';
    this.mediaIndexPath = resolveSafeSubpath(resolvedRoot, 'media_index.json');
    this.storyStatePath = resolveSafeSubpath(resolvedRoot, 'story-forward-state.json');
    this.deferredQueuePath = resolveSafeSubpath(resolvedRoot, 'story-deferred-queue.json');
    this.configManager = configManager;
    this.contactManager = contactManager;
    this.logger = logger;
    this.callbacks = callbacks;
    this.deferredRetryDelayMs = Math.max(20, Math.floor(callbacks.deferredRetryDelayMs ?? 3000));
    this.maxDeferredRetries = Math.max(1, Math.floor(callbacks.maxDeferredRetries ?? 24));
    this.forwardRetryDelayMs = Math.max(10, Math.floor(callbacks.forwardRetryDelayMs ?? 200));
    this.maxForwardAttempts = Math.max(1, Math.min(5, Math.floor(callbacks.maxForwardAttempts ?? 3)));
    this.loadStoryLifecycleState();
    this.loadMediaIndex();
    this.loadDeferredStoriesQueue();
  }

  private rebuildMediaLookup(): void {
    this.mediaByIdMap.clear();
    for (const item of this.capturedMedia) {
      this.mediaByIdMap.set(item.id, item);
    }
    this.mediaIndexCache = null;
  }

  private getOrBuildMediaIndex(): CachedMediaIndex {
    if (this.mediaIndexCache) {
      return this.mediaIndexCache;
    }
    const sorted = [...this.capturedMedia].sort((a, b) => {
      if (b.capturedAtMs !== a.capturedAtMs) return b.capturedAtMs - a.capturedAtMs;
      return a.id.localeCompare(b.id);
    });
    const kindCounts: Record<string, number> = {};
    const sourceCounts: Record<string, number> = {};
    for (const item of sorted) {
      const k = String(item.kind || 'OTHER').toUpperCase();
      kindCounts[k] = (kindCounts[k] ?? 0) + 1;
      const s = item.source === 'VIEW_ONCE' ? 'VIEW_ONCE' : 'STATUS_STORY';
      sourceCounts[s] = (sourceCounts[s] ?? 0) + 1;
    }
    const availableKinds: string[] = [];
    for (const k of MEDIA_KIND_ORDER) {
      if ((kindCounts[k] ?? 0) > 0) availableKinds.push(k);
    }
    for (const k of Object.keys(kindCounts)) {
      if (!availableKinds.includes(k) && kindCounts[k] > 0) {
        availableKinds.push(k);
      }
    }
    this.mediaIndexCache = {
      sorted,
      kindCounts,
      availableKinds,
      sourceCounts,
    };
    return this.mediaIndexCache;
  }

  private loadStoryLifecycleState(): void {
    if (!fs.existsSync(this.storyStatePath)) return;
    try {
      const parsed = JSON.parse(fs.readFileSync(this.storyStatePath, 'utf8')) as unknown[];
      if (!Array.isArray(parsed)) return;
      for (const raw of parsed) {
        if (!raw || typeof raw !== 'object') continue;
        const rec = raw as Partial<PersistedStoryLifecycleEntry>;
        const msgId = typeof rec.msgId === 'string' ? normalizeStoryMessageId(rec.msgId) : '';
        if (!msgId || msgId === 'unknown') continue;
        const canonicalKey = buildCanonicalStoryKey(this.botId, msgId);
        const forwardedDestinations = Array.isArray(rec.forwardedDestinations)
          ? rec.forwardedDestinations.map((d) => normalizeStoryDestJid(d)).filter(Boolean)
          : [];
        const ambiguousSend = Boolean(rec.ambiguousSend);
        const state: StoryLifecycleState =
          rec.state === 'SENT'
            ? 'SENT'
            : rec.state === 'PERMANENT_FAILURE'
              ? 'PERMANENT_FAILURE'
              : rec.state === 'RETRYABLE_FAILURE'
                ? 'RETRYABLE_FAILURE'
                : 'RECEIVED';
        // Never treat transient non-SENT states as completed on restart unless ambiguousSend blocks blind retry
        if (state === 'SENT') {
          this.seenStatusIds.add(msgId);
        }
        this.lifecycleRecords.set(canonicalKey, {
          canonicalKey,
          msgId,
          botId: this.botId,
          senderType: rec.senderType === 'pn' || rec.senderType === 'lid' ? rec.senderType : 'unknown',
          senderHash: typeof rec.senderHash === 'string' ? rec.senderHash : 'unknown',
          state,
          forwardedDestinations,
          ambiguousSend,
          lastReason: typeof rec.lastReason === 'string' ? rec.lastReason : undefined,
          updatedAtMs: typeof rec.updatedAtMs === 'number' ? rec.updatedAtMs : Date.now(),
          traceId: createStoryTraceId(),
          knownLidJids: [],
          knownPnDigits: '',
          ambiguousDestinations: ambiguousSend ? new Set(forwardedDestinations) : new Set(),
        });
      }
    } catch {
      // Non-fatal persisted state load fallback
    }
  }

  private saveStoryLifecycleState(): void {
    try {
      const entries: PersistedStoryLifecycleEntry[] = [];
      for (const rec of this.lifecycleRecords.values()) {
        if (
          rec.state === 'SENT' ||
          rec.state === 'PERMANENT_FAILURE' ||
          rec.state === 'RETRYABLE_FAILURE' ||
          rec.ambiguousSend
        ) {
          entries.push({
            canonicalKey: rec.canonicalKey,
            msgId: rec.msgId,
            botId: this.botId,
            senderType: rec.senderType,
            senderHash: rec.senderHash,
            state: rec.state,
            forwardedDestinations: [...rec.forwardedDestinations],
            ambiguousSend: rec.ambiguousSend,
            ...(rec.lastReason ? { lastReason: rec.lastReason } : {}),
            updatedAtMs: rec.updatedAtMs,
          });
        }
      }
      const trimmed = entries.sort((a, b) => b.updatedAtMs - a.updatedAtMs).slice(0, MAX_LIFECYCLE_RECORDS);
      const tmpPath = `${this.storyStatePath}.${process.pid}.${Date.now()}.tmp`;
      fs.writeFileSync(tmpPath, JSON.stringify(trimmed, null, 2), 'utf8');
      fs.renameSync(tmpPath, this.storyStatePath);
    } catch {
      // Non-fatal state write safeguard
    }
  }

  private loadMediaIndex(): void {
    if (!fs.existsSync(this.mediaIndexPath)) return;
    try {
      const parsed = JSON.parse(
        fs.readFileSync(this.mediaIndexPath, 'utf8')
      ) as unknown[];
      if (Array.isArray(parsed)) {
        const cleaned: CapturedStatusMedia[] = [];
        const seen = new Set<string>();
        for (const raw of parsed) {
          if (cleaned.length >= MAX_MEDIA_INDEX_ITEMS) break;
          const item = sanitizeStoredMediaItem(raw);
          if (item && !seen.has(item.id)) {
            seen.add(item.id);
            cleaned.push(item);
            if (item.forwardedToOwner) {
              this.seenStatusIds.add(item.id);
              const cKey = buildCanonicalStoryKey(this.botId, item.id);
              const existingRec = this.lifecycleRecords.get(cKey);
              if (!existingRec || existingRec.state !== 'SENT') {
                this.lifecycleRecords.set(cKey, {
                  canonicalKey: cKey,
                  msgId: normalizeStoryMessageId(item.id),
                  botId: this.botId,
                  senderType: isPhoneNumberJid(item.senderJid) ? 'pn' : isLidJid(item.senderJid) ? 'lid' : 'unknown',
                  senderHash: hashStorySenderIdentity(item.senderJid),
                  state: 'SENT',
                  forwardedDestinations: existingRec?.forwardedDestinations ?? [],
                  ambiguousSend: false,
                  lastReason: 'restored_from_media_index',
                  updatedAtMs: item.capturedAtMs || Date.now(),
                  traceId: existingRec?.traceId || createStoryTraceId(),
                  knownLidJids: existingRec?.knownLidJids ?? [],
                  knownPnDigits: existingRec?.knownPnDigits ?? '',
                  ambiguousDestinations: existingRec?.ambiguousDestinations ?? new Set(),
                });
              }
            }
          }
        }
        this.capturedMedia = cleaned;
        this.rebuildMediaLookup();
      }
    } catch {
      this.capturedMedia = [];
      this.rebuildMediaLookup();
    }
  }

  private saveMediaIndex(): void {
    const tmpPath = `${this.mediaIndexPath}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(
      tmpPath,
      JSON.stringify(this.capturedMedia.slice(0, MAX_MEDIA_INDEX_ITEMS), null, 2),
      'utf8'
    );
    fs.renameSync(tmpPath, this.mediaIndexPath);
  }

  getCapturedMediaCount(): number {
    return this.capturedMedia.length;
  }

  getCapturedMedia(): CapturedStatusMedia[] {
    return [...this.getOrBuildMediaIndex().sorted];
  }

  getCapturedMediaById(id: string): CapturedStatusMedia | null {
    const direct = this.mediaByIdMap.get(id);
    if (direct) return direct;
    const sanitized = String(id ?? '').replace(/[^a-zA-Z0-9_-]/g, '_');
    return sanitized ? (this.mediaByIdMap.get(sanitized) ?? null) : null;
  }

  readCapturedMediaBufferById(
    rawMsgId: string
  ): { item: CapturedStatusMedia; buffer: Buffer } | null {
    const item = this.getCapturedMediaById(rawMsgId);
    if (!item || !item.localRelativePath) return null;
    try {
      const existingAbs = resolveSafeSubpath(
        this.configManager.getDownloadsBaseDir(),
        item.localRelativePath
      );
      if (!fs.existsSync(existingAbs)) return null;
      const buf = fs.readFileSync(existingAbs);
      if (!Buffer.isBuffer(buf) || buf.length === 0) return null;
      return { item, buffer: buf };
    } catch {
      return null;
    }
  }

  async downloadViewOnceMediaForRvo(
    sock: WASocket,
    msg: WAMessage,
    unwrapped: NonNullable<ReturnType<typeof extractMessageContent>>,
    contentType: string,
    senderJid: string,
    senderLabel: string
  ): Promise<{
    outcome: DownloadedMediaOutcome | null;
    transientFailure: boolean;
    nonMedia?: boolean;
    fromCache?: boolean;
  }> {
    return this.tryDownloadMedia(
      sock,
      msg,
      unwrapped,
      contentType,
      senderJid,
      senderLabel,
      'VIEW_ONCE'
    );
  }

  queryCapturedMediaPaginated(options: PaginatedMediaQuery = {}): PaginatedMediaResponse {
    const rawLimit = Number(options.limit);
    const limit = Number.isFinite(rawLimit) ? Math.min(100, Math.max(1, Math.floor(rawLimit))) : 30;
    const rawOffset = Number(options.offset);
    const offset = Number.isFinite(rawOffset) ? Math.max(0, Math.floor(rawOffset)) : 0;
    const q = String(options.q ?? '').trim().toLowerCase().slice(0, 120);
    const candidateKind = String(options.kind ?? 'ALL').trim().toUpperCase();
    const kind: MediaFilterKind = VALID_MEDIA_FILTER_KINDS.has(candidateKind)
      ? (candidateKind as MediaFilterKind)
      : 'ALL';
    const candidateSource = String(options.source ?? 'ALL').trim().toUpperCase();
    const source: MediaFilterSource = VALID_MEDIA_FILTER_SOURCES.has(candidateSource)
      ? (candidateSource as MediaFilterSource)
      : 'ALL';

    const index = this.getOrBuildMediaIndex();
    const needsFilter = Boolean(q) || kind !== 'ALL' || source !== 'ALL';
    const filtered = needsFilter
      ? index.sorted.filter((item) => {
          const itemKind = String(item.kind || 'OTHER').toUpperCase();
          if (kind !== 'ALL' && itemKind !== kind) return false;
          if (source !== 'ALL' && item.source !== source) return false;
          if (q) {
            const hit =
              item.fileName.toLowerCase().includes(q) ||
              item.senderName.toLowerCase().includes(q) ||
              item.senderJid.toLowerCase().includes(q) ||
              item.mimeType.toLowerCase().includes(q) ||
              itemKind.toLowerCase().includes(q) ||
              item.source.toLowerCase().includes(q) ||
              (typeof item.caption === 'string' && item.caption.toLowerCase().includes(q));
            if (!hit) return false;
          }
          return true;
        })
      : index.sorted;

    const items = filtered.slice(offset, offset + limit);
    const nextOffset = offset + items.length < filtered.length ? offset + items.length : null;

    return {
      items,
      total: index.sorted.length,
      filteredTotal: filtered.length,
      limit,
      offset,
      hasMore: nextOffset !== null,
      nextOffset,
      kindCounts: { ...index.kindCounts },
      availableKinds: [...index.availableKinds],
      sourceCounts: { ...index.sourceCounts },
    };
  }

  clearCapturedMedia(): void {
    this.capturedMedia = [];
    this.rebuildMediaLookup();
    this.seenStatusIds.clear();
    this.lifecycleRecords.clear();
    this.activeProcessingLocks.clear();
    this.activeForwardLocks.clear();
    if (fs.existsSync(this.mediaIndexPath)) {
      fs.unlinkSync(this.mediaIndexPath);
    }
    if (fs.existsSync(this.storyStatePath)) {
      fs.unlinkSync(this.storyStatePath);
    }
  }

  private isAllowedByFilter(candidateDigits: string[]): { allowed: boolean; reason?: string } {
    const config = this.configManager.get();
    const normalizedBlack = config.blackList.map((n) => normalizePhoneDigits(n)).filter(Boolean);
    const normalizedWhite = config.whiteList.map((n) => normalizePhoneDigits(n)).filter(Boolean);
    const normalizedPriority = (config.priorityNumbers ?? [])
      .map((n) => normalizePhoneDigits(n))
      .filter((d) => d.length >= 6);

    if (candidateDigits.some((digits) => normalizedBlack.includes(digits))) {
      return { allowed: false, reason: 'masuk Blacklist' };
    }
    if (
      normalizedPriority.length > 0 &&
      candidateDigits.some((digits) => normalizedPriority.includes(digits))
    ) {
      return { allowed: true };
    }
    if (
      normalizedWhite.length > 0 &&
      !candidateDigits.some((digits) => normalizedWhite.includes(digits))
    ) {
      return { allowed: false, reason: 'tidak ada di Whitelist' };
    }
    return { allowed: true };
  }

  private buildStoryForwardCaption(params: {
    displayName: string;
    phoneNumberLabel: string;
    storyType: 'FOTO' | 'VIDEO' | 'SOUND' | 'TEKS';
    uploadedAtMs: number | null;
    bodyText?: string;
  }): string {
    const phonePart = params.phoneNumberLabel ? ` (${params.phoneNumberLabel})` : '';
    const lines = [
      'NEW STORY WA',
      '',
      `Dari: ${params.displayName}${phonePart}`,
      '',
      `Tipe: ${params.storyType}`,
      '',
      `Jam: ${formatReadableStoryTime(params.uploadedAtMs)}`,
    ];
    if (this.callbacks.botLabel) {
      lines.push(`Bot: ${this.callbacks.botLabel}`);
    }
    if (params.bodyText && params.bodyText.length > 0) {
      lines.push('');
      lines.push(params.bodyText);
    }
    lines.push('');
    lines.push('CUYARA Assistant - @ITSME.CUYA');
    return lines.join('\n');
  }

  private buildForwardCaption(
    senderLabel: string,
    phoneNumberLabel: string,
    kind: 'IMAGE' | 'VIDEO' | 'AUDIO',
    originalCaption: string | undefined,
    language: 'id' | 'en',
    source: 'STATUS_STORY' | 'VIEW_ONCE' = 'STATUS_STORY',
    uploadedAtMs: number | null = null
  ): string {
    if (source === 'STATUS_STORY') {
      const storyType = kind === 'IMAGE' ? 'FOTO' : kind === 'VIDEO' ? 'VIDEO' : 'SOUND';
      return this.buildStoryForwardCaption({
        displayName: senderLabel,
        phoneNumberLabel,
        storyType,
        uploadedAtMs,
        bodyText: originalCaption,
      });
    }
    const header =
      language === 'id'
        ? `[CUYARA Auto Downloader] View Once ${kind} dari ${senderLabel}`
        : `[CUYARA Auto Downloader] View Once ${kind} from ${senderLabel}`;
    const cleanCaption = originalCaption?.trim();
    return cleanCaption ? `${header}\n\n${cleanCaption}` : header;
  }

  private getSafeKeyForRecord(msgId: string, record?: StoryLifecycleRecord | null): string {
    const hint = record?.knownPnDigits || record?.knownLidJids[0] || '';
    return buildSafeStoryKey(this.botId, msgId, hint || undefined);
  }

  private ensureLifecycleRecord(
    msgId: string,
    traceId?: string,
    identityHint?: { pnDigits?: string; lidJids?: string[] }
  ): StoryLifecycleRecord {
    const normId = normalizeStoryMessageId(msgId);
    const cKey = buildCanonicalStoryKey(this.botId, normId);
    let rec = this.lifecycleRecords.get(cKey);
    if (!rec) {
      rec = {
        canonicalKey: cKey,
        msgId: normId,
        botId: this.botId,
        senderType: 'unknown',
        senderHash: 'unknown',
        state: 'RECEIVED',
        forwardedDestinations: [],
        ambiguousSend: false,
        updatedAtMs: Date.now(),
        traceId: traceId || createStoryTraceId(),
        knownLidJids: [],
        knownPnDigits: '',
        ambiguousDestinations: new Set(),
      };
      this.lifecycleRecords.set(cKey, rec);
      if (this.lifecycleRecords.size > MAX_LIFECYCLE_RECORDS * 2) {
        const oldestKey = this.lifecycleRecords.keys().next().value;
        if (oldestKey && oldestKey !== cKey) {
          this.lifecycleRecords.delete(oldestKey);
        }
      }
    }
    if (traceId && !rec.traceId) {
      rec.traceId = traceId;
    }
    if (identityHint?.pnDigits) {
      rec.knownPnDigits = identityHint.pnDigits;
      rec.senderType = 'pn';
      rec.senderHash = hashStorySenderIdentity(`pn:${identityHint.pnDigits}`);
    } else if (identityHint?.lidJids && identityHint.lidJids.length > 0 && rec.senderType !== 'pn') {
      rec.senderType = 'lid';
      rec.senderHash = hashStorySenderIdentity(`lid:${identityHint.lidJids[0]}`);
    }
    if (identityHint?.lidJids) {
      for (const lid of identityHint.lidJids) {
        if (lid && !rec.knownLidJids.includes(lid)) {
          rec.knownLidJids.push(lid);
        }
      }
    }
    return rec;
  }

  private transitionLifecycleState(
    rec: StoryLifecycleRecord,
    nextState: StoryLifecycleState,
    reason?: string,
    options?: { persist?: boolean; destJid?: string; ambiguous?: boolean }
  ): void {
    rec.state = nextState;
    rec.updatedAtMs = Date.now();
    if (reason) {
      rec.lastReason = reason;
    }
    if (options?.destJid) {
      const normDest = normalizeStoryDestJid(options.destJid);
      if (normDest) {
        if (nextState === 'SENT' && !rec.forwardedDestinations.includes(normDest)) {
          rec.forwardedDestinations.push(normDest);
        }
        if (options.ambiguous) {
          rec.ambiguousDestinations.add(normDest);
        }
      }
    }
    if (options?.ambiguous) {
      rec.ambiguousSend = true;
    }
    if (nextState === 'SENT') {
      this.seenStatusIds.add(rec.msgId);
    }
    if (options?.persist) {
      this.saveStoryLifecycleState();
    }
  }

  getStoryLifecycleState(msgId: string | undefined | null): StoryLifecycleState | null {
    if (!msgId) return null;
    const cKey = buildCanonicalStoryKey(this.botId, msgId);
    return this.lifecycleRecords.get(cKey)?.state ?? null;
  }

  private isStoryDedupedAcrossBots(destJid: string, msgId: string): boolean {
    if (!this.callbacks.sharedForwardedDedup) return false;
    return this.callbacks.sharedForwardedDedup.has(`story:${destJid}:${msgId}`);
  }

  private markStoryDedupedAcrossBots(destJid: string, msgId: string): void {
    if (!this.callbacks.sharedForwardedDedup) return;
    const key = `story:${destJid}:${msgId}`;
    this.callbacks.sharedForwardedDedup.add(key);
    if (this.callbacks.sharedForwardedDedup.size > 4000) {
      const first = this.callbacks.sharedForwardedDedup.values().next().value;
      if (first) this.callbacks.sharedForwardedDedup.delete(first);
    }
  }

  private async resolveStorySenderInfo(
    sock: WASocket,
    msg: WAMessage
  ): Promise<{ displayName: string; phoneLabel: string; pnDigits: string; allLidJids: string[] }> {
    const config = this.configManager.get();
    const extraParticipant = (msg as { participant?: string }).participant;
    const identity = await resolveKeyIdentity(sock, msg.key, extraParticipant);
    const pnDigits =
      extractJidDigits(msg.key.participantAlt) ||
      extractJidDigits(msg.key.remoteJidAlt) ||
      extractJidDigits(msg.key.participant) ||
      extractJidDigits(extraParticipant) ||
      identity.digits[0] ||
      '';
    const knownContact = this.contactManager.getAll().find(
      (c) =>
        (pnDigits && c.phoneNumber === pnDigits) ||
        identity.pnJids.some((pn) => c.jid === pn) ||
        (msg.key.participantAlt && c.jid === msg.key.participantAlt) ||
        (msg.key.remoteJidAlt && c.jid === msg.key.remoteJidAlt)
    );
    const displayName =
      sanitizeDisplayName(knownContact?.name) ||
      sanitizeDisplayName(msg.pushName) ||
      (pnDigits ? `+${pnDigits}` : 'Kontak WhatsApp');
    const phoneLabel = pnDigits ? maskPhoneNumber(pnDigits, config.sensorNomor) : '';
    return { displayName, phoneLabel, pnDigits, allLidJids: identity.lidJids };
  }

  hasPendingOrHandledStory(msgId: string | undefined | null): boolean {
    if (!msgId) return false;
    const cKey = buildCanonicalStoryKey(this.botId, msgId);
    const rec = this.lifecycleRecords.get(cKey);
    const terminalOrLocked = Boolean(
      rec &&
        (rec.state === 'SENT' ||
          rec.state === 'PERMANENT_FAILURE' ||
          rec.ambiguousSend ||
          this.activeProcessingLocks.has(cKey))
    );
    return (
      terminalOrLocked ||
      this.seenStatusIds.has(msgId) ||
      this.inFlightStatusIds.has(msgId) ||
      this.deferredStories.has(msgId) ||
      this.deferredStories.has(cKey)
    );
  }

  shouldSkipOrBlockIncomingStory(msgId: string | undefined | null): {
    skip: boolean;
    reason?: string;
    state?: StoryLifecycleState;
  } {
    if (!msgId) return { skip: false };
    const cKey = buildCanonicalStoryKey(this.botId, msgId);
    const rec = this.lifecycleRecords.get(cKey);
    if (this.activeProcessingLocks.has(cKey) || this.inFlightStatusIds.has(msgId)) {
      return { skip: true, reason: 'in_flight', state: rec?.state ?? 'PROCESSING' };
    }
    if (this.deferredStories.has(cKey) || this.deferredStories.has(msgId)) {
      return { skip: true, reason: 'already_deferred', state: rec?.state ?? 'ELIGIBLE' };
    }
    if (rec?.state === 'SENT' || this.seenStatusIds.has(msgId)) {
      return { skip: true, reason: 'already_sent', state: 'SENT' };
    }
    if (rec?.ambiguousSend) {
      return {
        skip: true,
        reason: 'ambiguous_previous_send_no_blind_retry',
        state: rec.state,
      };
    }
    if (rec?.state === 'PERMANENT_FAILURE') {
      return { skip: true, reason: 'permanent_failure_recorded', state: 'PERMANENT_FAILURE' };
    }
    return { skip: false, state: rec?.state };
  }

  isStoryDestAlreadyHandledOrLocked(
    msgId: string | undefined | null,
    destJid: string | undefined | null
  ): { blocked: boolean; reason?: string; state?: StoryLifecycleState } {
    if (!msgId || !destJid) return { blocked: false };
    const cKey = buildCanonicalStoryKey(this.botId, msgId);
    const normDest = normalizeStoryDestJid(destJid);
    if (!normDest) return { blocked: false };
    const rec = this.lifecycleRecords.get(cKey);
    if (this.activeForwardLocks.has(`${cKey}::${normDest}`)) {
      return { blocked: true, reason: 'active_forward_lock_held', state: rec?.state ?? 'SENDING' };
    }
    if (rec) {
      if (
        rec.state === 'SENT' ||
        rec.forwardedDestinations.includes(normDest) ||
        rec.forwardedDestinations.some((d) => areJidsSameUser(d, destJid))
      ) {
        return { blocked: true, reason: 'already_sent_to_destination', state: 'SENT' };
      }
      if (rec.ambiguousSend || rec.ambiguousDestinations.has(normDest)) {
        return {
          blocked: true,
          reason: 'ambiguous_previous_send_no_blind_retry',
          state: rec.state,
        };
      }
    }
    if (this.seenStatusIds.has(msgId)) {
      return { blocked: true, reason: 'already_seen', state: 'SENT' };
    }
    return { blocked: false, state: rec?.state };
  }

  markExternalStoryForwardOutcome(params: {
    msgId: string;
    destJid?: string;
    state: StoryLifecycleState;
    reason?: string;
    ambiguous?: boolean;
  }): void {
    const rec = this.ensureLifecycleRecord(params.msgId);
    this.transitionLifecycleState(rec, params.state, params.reason, {
      persist: params.state === 'SENT' || params.state === 'PERMANENT_FAILURE' || Boolean(params.ambiguous),
      destJid: params.destJid,
      ambiguous: params.ambiguous,
    });
  }

  private async sendMediaToOwnerPrivateChat(
    sock: WASocket,
    downloaded: DownloadedMediaOutcome,
    senderDisplayName: string,
    phoneNumberLabel: string,
    uploadedAtMs: number | null,
    options?: {
      traceId?: string;
      pnDigits?: string;
      rawMsgId?: string;
      isPriority?: boolean;
      source?: string;
    }
  ): Promise<{
    sentOk: boolean;
    destJid: string | null;
    outcomeState: StoryLifecycleState;
    ambiguous: boolean;
  }> {
    const effectiveMsgId = options?.rawMsgId || downloaded.item.id;
    const cKey = buildCanonicalStoryKey(this.botId, effectiveMsgId);
    const rec = this.ensureLifecycleRecord(effectiveMsgId, options?.traceId);
    const traceId = options?.traceId || rec.traceId || createStoryTraceId();
    const safeKey = this.getSafeKeyForRecord(effectiveMsgId, rec);
    const config = this.configManager.get();
    const isPriority = Boolean(options?.isPriority);
    const source = options?.source || 'story_handler';
    const senderDigits =
      options?.pnDigits ||
      (isPhoneNumberJid(downloaded.item.senderJid)
        ? normalizePhoneDigits((downloaded.item.senderJid.split('@')[0] ?? '').split(':')[0] ?? '')
        : '');
    const pluginId = downloaded.item.source === 'VIEW_ONCE' ? 'view-once' : 'story-downloader';
    const destJid = this.callbacks.resolveDestination
      ? this.callbacks.resolveDestination(sock, {
          pluginId,
          contactDigits: senderDigits || undefined,
          category: downloaded.item.source === 'VIEW_ONCE' ? 'MEDIA' : 'STORY',
        })
      : resolveForwardDestinationJid(sock, config);
    const kind = downloaded.item.kind;
    const isStory = downloaded.item.source === 'STATUS_STORY';
    const logCat = isStory ? 'STORY' : 'VIEW_ONCE';

    if (!destJid || destJid === 'status@broadcast' || !destJid.includes('@')) {
      this.transitionLifecycleState(rec, 'PERMANENT_FAILURE', 'invalid_or_unavailable_destination', {
        persist: isStory,
      });
      this.logger.push(
        'ERROR',
        logCat,
        isStory
          ? formatStoryTraceLog({
              event: 'STORY_FORWARD_FAILED',
              detail: `Pengiriman media ${kind} gagal tujuan penerusan tidak valid atau tidak tersedia`,
              traceId,
              botId: this.botId,
              storyKey: safeKey,
              msgId: downloaded.item.id,
              source,
              priority: isPriority,
              state: 'PERMANENT_FAILURE',
              reason: 'invalid_destination',
              extraFields: { mode: config.forwardTargetMode },
            })
          : `Pengiriman media ${kind} gagal: tujuan penerusan tidak valid atau tidak tersedia (traceId=${traceId}, msgId=${downloaded.item.id}, mode=${config.forwardTargetMode}).`
      );
      return { sentOk: false, destJid: null, outcomeState: 'PERMANENT_FAILURE', ambiguous: false };
    }

    const normDest = normalizeStoryDestJid(destJid);
    if (isStory) {
      if (downloaded.item.forwardedToOwner || rec.forwardedDestinations.includes(normDest) || rec.state === 'SENT') {
        this.logger.push(
          'INFO',
          logCat,
          formatStoryTraceLog({
            event: 'STORY_FORWARD_DUPLICATE_BLOCKED',
            detail: `Pengiriman media ${kind} diblokir karena sudah berstatus SENT`,
            traceId,
            botId: this.botId,
            storyKey: safeKey,
            msgId: downloaded.item.id,
            source,
            priority: isPriority,
            state: 'SENT',
            reason: 'already_sent_to_destination',
            extraTags: ['STORY_DEDUP_SKIPPED'],
          })
        );
        return { sentOk: true, destJid, outcomeState: 'SENT', ambiguous: false };
      }

      if (rec.ambiguousSend || rec.ambiguousDestinations.has(normDest)) {
        this.logger.push(
          'WARN',
          logCat,
          formatStoryTraceLog({
            event: 'STORY_FORWARD_DUPLICATE_BLOCKED',
            detail: `Retry otomatis diblokir karena status pengiriman sebelumnya ambigu`,
            traceId,
            botId: this.botId,
            storyKey: safeKey,
            msgId: downloaded.item.id,
            source,
            priority: isPriority,
            state: rec.state,
            reason: 'ambiguous_previous_send_no_blind_retry',
          })
        );
        return { sentOk: false, destJid, outcomeState: rec.state, ambiguous: true };
      }

      if (this.isStoryDedupedAcrossBots(destJid, downloaded.item.id)) {
        downloaded.item.forwardedToOwner = true;
        this.saveMediaIndex();
        this.transitionLifecycleState(rec, 'SENT', 'cross_bot_dedup_already_forwarded', {
          persist: true,
          destJid,
        });
        this.logger.push(
          'INFO',
          logCat,
          formatStoryTraceLog({
            event: 'STORY_FORWARD_DUPLICATE_BLOCKED',
            detail: `Pengiriman media ${kind} dilewati karena sudah diteruskan bot lain`,
            traceId,
            botId: this.botId,
            storyKey: safeKey,
            msgId: downloaded.item.id,
            source,
            priority: isPriority,
            state: 'SENT',
            reason: 'cross_bot_dedup',
            extraTags: ['STORY_DEDUP_SKIPPED'],
          })
        );
        return { sentOk: true, destJid, outcomeState: 'SENT', ambiguous: false };
      }
    }

    const fwdLockKey = `${cKey}::${normDest}`;
    if (isStory) {
      if (this.activeForwardLocks.has(fwdLockKey)) {
        this.logger.push(
          'INFO',
          logCat,
          formatStoryTraceLog({
            event: 'STORY_FORWARD_DUPLICATE_BLOCKED',
            detail: `Lock forwarding aktif sedang dipakai worker lain untuk media ${kind}`,
            traceId,
            botId: this.botId,
            storyKey: safeKey,
            msgId: downloaded.item.id,
            source,
            priority: isPriority,
            state: 'SENDING',
            reason: 'active_forward_lock_held',
            extraTags: ['STORY_DEDUP_SKIPPED'],
          })
        );
        return { sentOk: false, destJid, outcomeState: rec.state, ambiguous: false };
      }
      this.activeForwardLocks.set(fwdLockKey, traceId);
      this.logger.push(
        'INFO',
        logCat,
        formatStoryTraceLog({
          event: 'STORY_FORWARD_LOCK_ACQUIRED',
          detail: `Lock atomik forwarding diperoleh untuk media ${kind}`,
          traceId,
          botId: this.botId,
          storyKey: safeKey,
          msgId: downloaded.item.id,
          source,
          priority: isPriority,
          state: 'SENDING',
          reason: 'atomic_lock_acquired',
        })
      );
    }

    try {
      const destDomain = destJid.split('@')[1] ?? 'unknown';
      if (isStory) {
        this.transitionLifecycleState(rec, 'SENDING', 'forward_started');
      }
      this.logger.push(
        'INFO',
        logCat,
        isStory
          ? formatStoryTraceLog({
              event: 'STORY_FORWARD_STARTED',
              detail: `Forwarding media ${kind} dimulai`,
              traceId,
              botId: this.botId,
              storyKey: safeKey,
              msgId: downloaded.item.id,
              source,
              priority: isPriority,
              state: 'SENDING',
              reason: 'dispatching_to_destination',
              extraFields: {
                mode: config.forwardTargetMode,
                domain: `@${destDomain}`,
                buffer: downloaded.item.sizeLabel,
                mime: downloaded.item.mimeType,
              },
            })
          : `Forwarding media ${kind} dimulai (traceId=${traceId}, msgId=${downloaded.item.id}, mode=${config.forwardTargetMode}, domain=@${destDomain}, buffer=${downloaded.item.sizeLabel}, mime=${downloaded.item.mimeType}).`
      );

      const lang = config.language;
      const caption = this.buildForwardCaption(
        senderDisplayName,
        phoneNumberLabel,
        kind,
        downloaded.item.caption,
        lang,
        downloaded.item.source,
        uploadedAtMs
      );

      let audioCaptionSent = false;
      for (let attempt = 1; attempt <= this.maxForwardAttempts; attempt += 1) {
        if (this.disposed || (this.callbacks.isSocketActive && !this.callbacks.isSocketActive(sock))) {
          if (isStory) {
            this.transitionLifecycleState(rec, 'RETRYABLE_FAILURE', 'socket_inactive_before_send', {
              persist: true,
            });
            this.logger.push(
              'WARN',
              logCat,
              formatStoryTraceLog({
                event: 'STORY_FORWARD_FAILED',
                detail: `Pengiriman media ${kind} dihentikan karena runtime/socket tidak aktif`,
                traceId,
                botId: this.botId,
                storyKey: safeKey,
                msgId: downloaded.item.id,
                source,
                priority: isPriority,
                state: 'RETRYABLE_FAILURE',
                reason: 'socket_inactive',
                extraFields: { attempt },
              })
            );
          } else {
            this.logger.push(
              'WARN',
              logCat,
              `Pengiriman media ${kind} dihentikan karena runtime/socket tidak lagi aktif (traceId=${traceId}, msgId=${downloaded.item.id}, attempt=${attempt}).`
            );
          }
          return { sentOk: false, destJid, outcomeState: 'RETRYABLE_FAILURE', ambiguous: false };
        }

        try {
          let sentId: string | undefined | null;
          const activeTrace = getActiveJobTraceContext();
          if (activeTrace?.traceStore) {
            activeTrace.stage = 'STORY_FORWARD';
            activeTrace.traceStore.appendEvent(activeTrace.traceId, {
              eventType: 'PROCESSING',
              stage: 'STORY_FORWARD',
              attempt: activeTrace.attempt,
              attemptId: activeTrace.attemptId,
              message: `Mengirim media ${kind} (${downloaded.item.sizeLabel}) ke tujuan aktif (attempt=${attempt})`,
            });
          }
          if (kind === 'IMAGE') {
            const sent = await withScopedBaileysTempWorkspace(
              { feature: 'story-media-upload', botId: this.callbacks.botId },
              async () =>
                await sock.sendMessage(destJid, {
                  image: downloaded.buffer,
                  caption,
                  mimetype: downloaded.item.mimeType || 'image/jpeg',
                })
            );
            sentId = sent?.key?.id;
            this.callbacks.rememberSentId(sentId);
            this.callbacks.patchStats((prev) => ({
              ...prev,
              messagesOut: (prev.messagesOut ?? 0) + 1,
            }));
          } else if (kind === 'VIDEO') {
            const sent = await withScopedBaileysTempWorkspace(
              { feature: 'story-media-upload', botId: this.callbacks.botId },
              async () =>
                await sock.sendMessage(destJid, {
                  video: downloaded.buffer,
                  caption,
                  mimetype: downloaded.item.mimeType || 'video/mp4',
                  gifPlayback: Boolean(downloaded.gifPlayback),
                })
            );
            sentId = sent?.key?.id;
            this.callbacks.rememberSentId(sentId);
            this.callbacks.patchStats((prev) => ({
              ...prev,
              messagesOut: (prev.messagesOut ?? 0) + 1,
            }));
          } else {
            if (isStory && !audioCaptionSent) {
              const textSent = await sock.sendMessage(destJid, { text: caption });
              audioCaptionSent = true;
              this.callbacks.rememberSentId(textSent?.key?.id);
              this.callbacks.patchStats((prev) => ({
                ...prev,
                messagesOut: (prev.messagesOut ?? 0) + 1,
              }));
            }
            const sent = await withScopedBaileysTempWorkspace(
              { feature: 'story-media-upload', botId: this.callbacks.botId },
              async () =>
                await sock.sendMessage(destJid, {
                  audio: downloaded.buffer,
                  mimetype: downloaded.item.mimeType || 'audio/ogg; codecs=opus',
                  ptt: Boolean(downloaded.ptt),
                })
            );
            sentId = sent?.key?.id;
            this.callbacks.rememberSentId(sentId);
            this.callbacks.patchStats((prev) => ({
              ...prev,
              messagesOut: (prev.messagesOut ?? 0) + 1,
            }));
          }

          if (isStory) {
            this.markStoryDedupedAcrossBots(destJid, downloaded.item.id);
            this.transitionLifecycleState(rec, 'SENT', 'forward_confirmed', {
              persist: true,
              destJid,
            });
          }
          downloaded.item.forwardedToOwner = true;
          this.saveMediaIndex();

          this.logger.push(
            'INFO',
            logCat,
            isStory
              ? formatStoryTraceLog({
                  event: 'STORY_FORWARD_SUCCESS',
                  detail: `Pengiriman media ${kind} ke tujuan aktif berhasil`,
                  traceId,
                  botId: this.botId,
                  storyKey: safeKey,
                  msgId: downloaded.item.id,
                  source,
                  priority: isPriority,
                  state: 'SENT',
                  reason: 'sent_confirmed',
                  extraFields: { outMsgId: sentId ?? 'ok', attempt },
                })
              : `Pengiriman media ${kind} ke tujuan aktif berhasil (traceId=${traceId}, msgId=${downloaded.item.id}, outMsgId=${sentId ?? 'ok'}, attempt=${attempt}).`
          );
          return { sentOk: true, destJid, outcomeState: 'SENT', ambiguous: false };
        } catch (err) {
          const { code, cause } = formatStoryErrorDetails(err);
          const permanent = isPermanentStorySendError(err);
          const ambiguous = isStory && isAmbiguousStorySendError(err);
          if (ambiguous) {
            this.transitionLifecycleState(rec, 'RETRYABLE_FAILURE', `ambiguous_send:${code}`, {
              persist: true,
              destJid,
              ambiguous: true,
            });
            this.logger.push(
              'WARN',
              logCat,
              formatStoryTraceLog({
                event: 'STORY_FORWARD_AMBIGUOUS',
                detail: `Status pengiriman media ${kind} ambigu error=${cause} retry otomatis diblokir agar tidak ganda`,
                traceId,
                botId: this.botId,
                storyKey: safeKey,
                msgId: downloaded.item.id,
                source,
                priority: isPriority,
                state: 'RETRYABLE_FAILURE',
                reason: `ambiguous_send_${code}`,
                extraFields: { errorCode: code, attempt },
              })
            );
            this.logger.push(
              'ERROR',
              logCat,
              formatStoryTraceLog({
                event: 'STORY_FORWARD_FAILED',
                detail: `Pengiriman media ${kind} berakhir ambigu tanpa konfirmasi ACK`,
                traceId,
                botId: this.botId,
                storyKey: safeKey,
                msgId: downloaded.item.id,
                source,
                priority: isPriority,
                state: 'RETRYABLE_FAILURE',
                reason: `ambiguous_send_${code}`,
                extraFields: { errorCode: code, attempt },
              })
            );
            return { sentOk: false, destJid, outcomeState: 'RETRYABLE_FAILURE', ambiguous: true };
          }
          if (!permanent && attempt < this.maxForwardAttempts && !this.disposed) {
            const waitMs = this.forwardRetryDelayMs * attempt;
            if (isStory) {
              this.transitionLifecycleState(rec, 'RETRYABLE_FAILURE', `transient_send:${code}`);
              this.logger.push(
                'WARN',
                logCat,
                formatStoryTraceLog({
                  event: 'STORY_RETRY_SCHEDULED',
                  detail: `Pengiriman media ${kind} gagal sementara percobaan #${attempt}/${this.maxForwardAttempts} coba ulang ${waitMs}ms`,
                  traceId,
                  botId: this.botId,
                  storyKey: safeKey,
                  msgId: downloaded.item.id,
                  source,
                  priority: isPriority,
                  state: 'RETRYABLE_FAILURE',
                  reason: `transient_forward_${code}`,
                  extraFields: { attempt, maxAttempts: this.maxForwardAttempts, delayMs: waitMs, errorCode: code },
                })
              );
            } else {
              this.logger.push(
                'WARN',
                logCat,
                `Pengiriman media ${kind} gagal sementara pada percobaan #${attempt}/${this.maxForwardAttempts} (traceId=${traceId}, msgId=${downloaded.item.id}, errorCode=${code}): ${cause} — mencoba ulang dalam ${waitMs}ms...`
              );
            }
            await new Promise((r) => setTimeout(r, waitMs));
            continue;
          }
          const failState: StoryLifecycleState = permanent ? 'PERMANENT_FAILURE' : 'RETRYABLE_FAILURE';
          if (isStory) {
            this.transitionLifecycleState(rec, failState, `${permanent ? 'permanent' : 'retry_exhausted'}:${code}`, {
              persist: true,
            });
          }
          this.logger.push(
            'ERROR',
            logCat,
            isStory
              ? formatStoryTraceLog({
                  event: 'STORY_FORWARD_FAILED',
                  detail: `Pengiriman media ${kind} ke tujuan aktif gagal: ${cause}`,
                  traceId,
                  botId: this.botId,
                  storyKey: safeKey,
                  msgId: downloaded.item.id,
                  source,
                  priority: isPriority,
                  state: failState,
                  reason: permanent ? `permanent_error_${code}` : `retry_exhausted_${code}`,
                  extraFields: { errorCode: code, attempt },
                })
              : `Pengiriman media ${kind} ke tujuan aktif gagal (traceId=${traceId}, msgId=${downloaded.item.id}, errorCode=${code}, attempt=${attempt}): ${cause}`
          );
          return { sentOk: false, destJid, outcomeState: failState, ambiguous: false };
        }
      }
      return { sentOk: false, destJid, outcomeState: 'RETRYABLE_FAILURE', ambiguous: false };
    } finally {
      if (isStory) {
        this.activeForwardLocks.delete(fwdLockKey);
      }
    }
  }

  private loadDeferredStoriesQueue(): void {
    if (!fs.existsSync(this.deferredQueuePath)) return;
    try {
      const parsed = JSON.parse(fs.readFileSync(this.deferredQueuePath, 'utf8')) as unknown;
      if (!Array.isArray(parsed)) return;
      const now = Date.now();
      let restoredCount = 0;
      for (const raw of parsed) {
        if (this.deferredStories.size >= MAX_DEFERRED_STORIES) break;
        if (!raw || typeof raw !== 'object') continue;
        const item = raw as Partial<PersistedDeferredStoryEntry>;
        const msgId = typeof item.msgId === 'string' ? normalizeStoryMessageId(item.msgId) : '';
        if (!msgId || msgId === 'unknown') continue;
        const receivedAtMs =
          typeof item.receivedAtMs === 'number' && Number.isFinite(item.receivedAtMs)
            ? item.receivedAtMs
            : now;
        if (now - receivedAtMs > MAX_DEFERRED_STORY_AGE_MS) continue;
        const canonicalKey = buildCanonicalStoryKey(this.botId, msgId);
        const dupGuard = this.shouldSkipOrBlockIncomingStory(msgId);
        if (dupGuard.skip) continue;
        const msg = decodeDeferredQueueValue(item.msg) as WAMessage | undefined;
        const unwrapped = decodeDeferredQueueValue(item.unwrapped) as
          | NonNullable<ReturnType<typeof extractMessageContent>>
          | undefined;
        const contentType = typeof item.contentType === 'string' ? item.contentType : '';
        if (!msg || !unwrapped || !contentType) continue;
        this.deferredStories.set(canonicalKey, {
          canonicalKey,
          msgId,
          traceId: typeof item.traceId === 'string' && item.traceId ? item.traceId : createStoryTraceId(),
          sock: null as unknown as WASocket,
          msg,
          unwrapped,
          contentType,
          participantJid: typeof item.participantJid === 'string' ? item.participantJid : '',
          senderInfo: item.senderInfo ?? {
            displayName: 'Kontak WhatsApp',
            phoneLabel: '',
            pnDigits: '',
            allLidJids: [],
          },
          resolvedFilterDigits: Array.isArray(item.resolvedFilterDigits) ? item.resolvedFilterDigits : [],
          senderLabel: typeof item.senderLabel === 'string' ? item.senderLabel : 'Kontak WhatsApp',
          uploadedAtMs: typeof item.uploadedAtMs === 'number' ? item.uploadedAtMs : null,
          receivedAtMs,
          source: typeof item.source === 'string' ? `${item.source}:restored` : 'disk_restored',
          attempts: typeof item.attempts === 'number' && Number.isFinite(item.attempts) ? Math.max(0, item.attempts) : 0,
          maxAttempts:
            typeof item.maxAttempts === 'number' && Number.isFinite(item.maxAttempts)
              ? Math.max(1, item.maxAttempts)
              : this.maxDeferredRetries,
          deferredAtMs:
            typeof item.deferredAtMs === 'number' && Number.isFinite(item.deferredAtMs)
              ? item.deferredAtMs
              : now,
          nextAttemptAtMs: now,
          lastReason: typeof item.lastReason === 'string' ? item.lastReason : 'restored_after_restart',
        });
        restoredCount += 1;
      }
      if (restoredCount > 0) {
        this.logger.push(
          'INFO',
          'STORY',
          `[STORY_DEFERRED_RESTORED] Memuat ${restoredCount} antrean story tertunda yang belum terkirim dari disk untuk pemulihan otomatis.`
        );
      }
    } catch {
      // Non-fatal deferred queue load safeguard
    }
  }

  private saveDeferredStoriesQueue(): void {
    try {
      const now = Date.now();
      const serializable: PersistedDeferredStoryEntry[] = [];
      for (const entry of this.deferredStories.values()) {
        if (now - entry.receivedAtMs > MAX_DEFERRED_STORY_AGE_MS) continue;
        const rec = this.lifecycleRecords.get(entry.canonicalKey);
        if (
          this.seenStatusIds.has(entry.msgId) ||
          rec?.state === 'SENT' ||
          rec?.state === 'PERMANENT_FAILURE' ||
          rec?.ambiguousSend
        ) {
          continue;
        }
        serializable.push({
          canonicalKey: entry.canonicalKey,
          msgId: entry.msgId,
          traceId: entry.traceId,
          msg: encodeDeferredQueueValue(entry.msg),
          unwrapped: encodeDeferredQueueValue(entry.unwrapped),
          contentType: entry.contentType,
          participantJid: entry.participantJid,
          senderInfo: entry.senderInfo,
          resolvedFilterDigits: [...entry.resolvedFilterDigits],
          senderLabel: entry.senderLabel,
          uploadedAtMs: entry.uploadedAtMs,
          receivedAtMs: entry.receivedAtMs,
          source: entry.source,
          attempts: entry.attempts,
          maxAttempts: entry.maxAttempts,
          deferredAtMs: entry.deferredAtMs,
          nextAttemptAtMs: entry.nextAttemptAtMs,
          lastReason: entry.lastReason,
        });
      }
      if (serializable.length === 0) {
        if (fs.existsSync(this.deferredQueuePath)) {
          fs.unlinkSync(this.deferredQueuePath);
        }
        return;
      }
      const tmpPath = `${this.deferredQueuePath}.${process.pid}.${Date.now()}.tmp`;
      fs.writeFileSync(tmpPath, JSON.stringify(serializable.slice(-MAX_DEFERRED_STORIES)), 'utf8');
      fs.renameSync(tmpPath, this.deferredQueuePath);
    } catch {
      // Non-fatal deferred queue write safeguard
    }
  }

  getDeferredStoriesCount(): number {
    return this.deferredStories.size;
  }

  cancelDeferredStories(reason = 'Cancelled'): number {
    if (this.deferredFlushTimer) {
      clearTimeout(this.deferredFlushTimer);
      this.deferredFlushTimer = null;
    }
    this.pendingImmediateResumeTrigger = null;
    const count = this.deferredStories.size;
    if (count > 0) {
      this.deferredStories.clear();
      this.logger.push(
        'INFO',
        'STORY',
        `Membersihkan ${count} antrean story tertunda (${sanitizeLogText(reason)}).`
      );
    }
    this.saveDeferredStoriesQueue();
    return count;
  }

  dispose(reason = 'Disposed'): void {
    this.disposed = true;
    this.pendingImmediateResumeTrigger = null;
    if (this.deferredFlushTimer) {
      clearTimeout(this.deferredFlushTimer);
      this.deferredFlushTimer = null;
    }
    this.saveDeferredStoriesQueue();
    if (this.deferredStories.size > 0) {
      this.logger.push(
        'INFO',
        'STORY',
        `Menyimpan ${this.deferredStories.size} antrean story tertunda ke disk sebelum runtime ditutup (${sanitizeLogText(reason)}).`
      );
      this.deferredStories.clear();
    }
  }

  private scheduleDeferredFlush(): void {
    if (this.disposed || this.deferredStories.size === 0) return;
    if (this.deferredFlushTimer) {
      clearTimeout(this.deferredFlushTimer);
      this.deferredFlushTimer = null;
    }
    const now = Date.now();
    let earliestMs = now + this.deferredRetryDelayMs;
    for (const entry of this.deferredStories.values()) {
      if (entry.nextAttemptAtMs < earliestMs) {
        earliestMs = entry.nextAttemptAtMs;
      }
    }
    const waitMs = Math.max(15, earliestMs - now);
    this.deferredFlushTimer = setTimeout(() => {
      this.deferredFlushTimer = null;
      void this.resumeDeferredStories('retry_timer');
    }, waitMs);
    this.deferredFlushTimer.unref?.();
  }

  private isPrioritySenderDigits(candidateDigits: string[]): boolean {
    const config = this.configManager.get();
    const normalizedPriorityDigits = new Set(
      (config.priorityNumbers ?? []).map((n) => normalizePhoneDigits(n)).filter((d) => d.length >= 6)
    );
    return candidateDigits.some((d) => normalizedPriorityDigits.has(d));
  }

  private async executeStoryMediaAndForward(params: {
    sock: WASocket;
    msg: WAMessage;
    msgId: string;
    canonicalKey: string;
    traceId: string;
    unwrapped: NonNullable<ReturnType<typeof extractMessageContent>>;
    contentType: string;
    participantJid: string;
    senderInfo: { displayName: string; phoneLabel: string; pnDigits: string; allLidJids: string[] };
    resolvedFilterDigits: string[];
    senderLabel: string;
    uploadedAtMs: number | null;
    receivedAtMs: number;
    source: string;
    isDeferredResume?: boolean;
  }): Promise<{
    deferred: boolean;
    deferReason?: string;
    markAsSeen: boolean;
    downloadMs: number;
    forwardMs: number;
    actionParts: string[];
    forwardedDestJids: string[];
    outcomeState: StoryLifecycleState;
    ambiguous: boolean;
    mediaResult: StoryAlreadyForwardedMediaPayload | null;
  }> {
    const {
      sock,
      msg,
      msgId,
      canonicalKey,
      traceId,
      unwrapped,
      contentType,
      participantJid,
      senderInfo,
      resolvedFilterDigits,
      senderLabel,
      uploadedAtMs,
      receivedAtMs,
      source,
      isDeferredResume,
    } = params;
    const config = this.configManager.get();
    const rec = this.ensureLifecycleRecord(msgId, traceId, {
      pnDigits: senderInfo.pnDigits,
      lidJids: senderInfo.allLidJids,
    });
    const safeKey = this.getSafeKeyForRecord(msgId, rec);
    const isPrioritySenderStatus = this.isPrioritySenderDigits(resolvedFilterDigits);
    const actionParts: string[] = [];
    let downloadMs = 0;
    let forwardMs = 0;

    if (!config.downloadMediaStatus) {
      this.logger.push(
        'INFO',
        'STORY',
        formatStoryTraceLog({
          event: 'STORY_ELIGIBILITY_REJECTED',
          detail: 'Pengunduhan & forward story tidak aktif karena downloadMediaStatus=OFF',
          traceId,
          botId: this.botId,
          storyKey: safeKey,
          msgId,
          source,
          priority: isPrioritySenderStatus,
          state: rec.state,
          reason: 'downloadMediaStatus_disabled',
          extraTags: ['STORY_ELIGIBILITY_CHECK'],
          extraFields: { eligible: false, downloadMediaStatus: 'OFF' },
        })
      );
      return {
        deferred: false,
        markAsSeen: false,
        downloadMs,
        forwardMs,
        actionParts,
        forwardedDestJids: [...rec.forwardedDestinations],
        outcomeState: rec.state,
        ambiguous: rec.ambiguousSend,
        mediaResult: null,
      };
    }

    if (this.callbacks.shouldDeferStoryMedia) {
      const deferral = this.callbacks.shouldDeferStoryMedia({
        isPriority: isPrioritySenderStatus,
        senderDigits: senderInfo.pnDigits || resolvedFilterDigits[0] || '',
      });
      if (deferral.defer) {
        if (!isDeferredResume) {
          this.callbacks.onStoryMediaDeferred?.();
          if (!this.disposed && !this.deferredStories.has(canonicalKey)) {
            if (this.deferredStories.size >= MAX_DEFERRED_STORIES) {
              const oldestKey = this.deferredStories.keys().next().value;
              if (oldestKey) {
                this.deferredStories.delete(oldestKey);
                this.logger.push(
                  'WARN',
                  'STORY',
                  `[STORY_DEFERRED] Antrean story tertunda penuh (${MAX_DEFERRED_STORIES}); entri tertua dibersihkan.`
                );
              }
            }
            const now = Date.now();
            const reasonLabel = deferral.reason || 'proteksi termal/backpressure';
            this.deferredStories.set(canonicalKey, {
              canonicalKey,
              msgId,
              traceId,
              sock,
              msg,
              unwrapped,
              contentType,
              participantJid,
              senderInfo,
              resolvedFilterDigits,
              senderLabel,
              uploadedAtMs,
              receivedAtMs,
              source,
              attempts: 0,
              maxAttempts: this.maxDeferredRetries,
              deferredAtMs: now,
              nextAttemptAtMs: now + this.deferredRetryDelayMs,
              lastReason: reasonLabel,
            });
            this.saveDeferredStoriesQueue();
            this.scheduleDeferredFlush();
            this.logger.push(
              'WARN',
              'STORY',
              `[STORY_DEFERRED] Unduhan media story non-prioritas ditunda sementara (traceId=${traceId}, botId=${sanitizeSafeBotId(this.botId)}, storyKey=${safeKey}, msgId=${msgId}, priority=false, reason=${sanitizeStoryLogReason(reasonLabel)}, retryIn=${this.deferredRetryDelayMs}ms, attempt=0/${this.maxDeferredRetries}).`
            );
            this.logger.push(
              'INFO',
              'STORY',
              formatStoryTraceLog({
                event: 'STORY_RETRY_SCHEDULED',
                detail: `Penjadwalan ulang story non-prioritas akibat backpressure/thermal`,
                traceId,
                botId: this.botId,
                storyKey: safeKey,
                msgId,
                source,
                priority: isPrioritySenderStatus,
                state: 'ELIGIBLE',
                reason: reasonLabel,
                extraFields: { retryInMs: this.deferredRetryDelayMs },
              })
            );
          }
        }
        return {
          deferred: true,
          deferReason: deferral.reason || 'proteksi termal/backpressure',
          markAsSeen: false,
          downloadMs,
          forwardMs,
          actionParts,
          forwardedDestJids: [...rec.forwardedDestinations],
          outcomeState: rec.state,
          ambiguous: rec.ambiguousSend,
          mediaResult: null,
        };
      }
    }

    if (contentType === 'conversation' || contentType === 'extendedTextMessage') {
      const textBody =
        contentType === 'conversation'
          ? unwrapped.conversation ?? ''
          : unwrapped.extendedTextMessage?.text ?? '';
      if (textBody.trim().length > 0) {
        const destJid = this.callbacks.resolveDestination
          ? this.callbacks.resolveDestination(sock, {
              pluginId: 'story-downloader',
              contactDigits: senderInfo.pnDigits || undefined,
              category: 'STORY',
            })
          : resolveForwardDestinationJid(sock, config);
        if (!destJid || destJid === 'status@broadcast' || !destJid.includes('@')) {
          this.transitionLifecycleState(rec, 'PERMANENT_FAILURE', 'invalid_destination', { persist: true });
          this.logger.push(
            'ERROR',
            'STORY',
            formatStoryTraceLog({
              event: 'STORY_FORWARD_FAILED',
              detail: 'Pengiriman story teks gagal: tujuan penerusan tidak valid atau tidak tersedia',
              traceId,
              botId: this.botId,
              storyKey: safeKey,
              msgId,
              source,
              priority: isPrioritySenderStatus,
              state: 'PERMANENT_FAILURE',
              reason: 'invalid_destination',
              extraFields: { mode: config.forwardTargetMode },
            })
          );
          return {
            deferred: false,
            markAsSeen: false,
            downloadMs,
            forwardMs,
            actionParts,
            forwardedDestJids: [...rec.forwardedDestinations],
            outcomeState: 'PERMANENT_FAILURE',
            ambiguous: false,
            mediaResult: null,
          };
        }

        const normDest = normalizeStoryDestJid(destJid);
        if (rec.forwardedDestinations.includes(normDest) || rec.state === 'SENT') {
          this.logger.push(
            'INFO',
            'STORY',
            formatStoryTraceLog({
              event: 'STORY_FORWARD_DUPLICATE_BLOCKED',
              detail: 'Pengiriman story teks diblokir karena sudah berstatus SENT',
              traceId,
              botId: this.botId,
              storyKey: safeKey,
              msgId,
              source,
              priority: isPrioritySenderStatus,
              state: 'SENT',
              reason: 'already_sent_to_destination',
              extraTags: ['STORY_DEDUP_SKIPPED'],
            })
          );
          return {
            deferred: false,
            markAsSeen: true,
            downloadMs,
            forwardMs,
            actionParts,
            forwardedDestJids: [...rec.forwardedDestinations],
            outcomeState: 'SENT',
            ambiguous: false,
            mediaResult: null,
          };
        }

        if (rec.ambiguousSend || rec.ambiguousDestinations.has(normDest)) {
          this.logger.push(
            'WARN',
            'STORY',
            formatStoryTraceLog({
              event: 'STORY_FORWARD_DUPLICATE_BLOCKED',
              detail: 'Retry otomatis story teks diblokir karena status pengiriman sebelumnya ambigu',
              traceId,
              botId: this.botId,
              storyKey: safeKey,
              msgId,
              source,
              priority: isPrioritySenderStatus,
              state: rec.state,
              reason: 'ambiguous_previous_send_no_blind_retry',
            })
          );
          return {
            deferred: false,
            markAsSeen: false,
            downloadMs,
            forwardMs,
            actionParts,
            forwardedDestJids: [...rec.forwardedDestinations],
            outcomeState: rec.state,
            ambiguous: true,
            mediaResult: null,
          };
        }

        if (this.isStoryDedupedAcrossBots(destJid, msgId)) {
          this.transitionLifecycleState(rec, 'SENT', 'cross_bot_dedup', { persist: true, destJid });
          this.logger.push(
            'INFO',
            'STORY',
            formatStoryTraceLog({
              event: 'STORY_FORWARD_DUPLICATE_BLOCKED',
              detail: 'Pengiriman story teks dilewati karena sudah diteruskan bot lain',
              traceId,
              botId: this.botId,
              storyKey: safeKey,
              msgId,
              source,
              priority: isPrioritySenderStatus,
              state: 'SENT',
              reason: 'cross_bot_dedup',
              extraTags: ['STORY_DEDUP_SKIPPED'],
            })
          );
          return {
            deferred: false,
            markAsSeen: true,
            downloadMs,
            forwardMs,
            actionParts,
            forwardedDestJids: [...rec.forwardedDestinations],
            outcomeState: 'SENT',
            ambiguous: false,
            mediaResult: null,
          };
        }

        const fwdLockKey = `${canonicalKey}::${normDest}`;
        if (this.activeForwardLocks.has(fwdLockKey)) {
          this.logger.push(
            'INFO',
            'STORY',
            formatStoryTraceLog({
              event: 'STORY_FORWARD_DUPLICATE_BLOCKED',
              detail: 'Lock forwarding story teks sedang aktif di worker lain',
              traceId,
              botId: this.botId,
              storyKey: safeKey,
              msgId,
              source,
              priority: isPrioritySenderStatus,
              state: 'SENDING',
              reason: 'active_forward_lock_held',
              extraTags: ['STORY_DEDUP_SKIPPED'],
            })
          );
          return {
            deferred: false,
            markAsSeen: false,
            downloadMs,
            forwardMs,
            actionParts,
            forwardedDestJids: [...rec.forwardedDestinations],
            outcomeState: rec.state,
            ambiguous: rec.ambiguousSend,
            mediaResult: null,
          };
        }

        this.activeForwardLocks.set(fwdLockKey, traceId);
        this.logger.push(
          'INFO',
          'STORY',
          formatStoryTraceLog({
            event: 'STORY_FORWARD_LOCK_ACQUIRED',
            detail: 'Lock atomik forwarding story teks diperoleh',
            traceId,
            botId: this.botId,
            storyKey: safeKey,
            msgId,
            source,
            priority: isPrioritySenderStatus,
            state: 'SENDING',
            reason: 'atomic_lock_acquired',
          })
        );

        let textSentOk = false;
        let textOutcomeState: StoryLifecycleState = 'RETRYABLE_FAILURE';
        let textAmbiguous = false;
        try {
          const textCaption = this.buildStoryForwardCaption({
            displayName: senderInfo.displayName,
            phoneNumberLabel: senderInfo.phoneLabel,
            storyType: 'TEKS',
            uploadedAtMs,
            bodyText: textBody,
          });
          this.transitionLifecycleState(rec, 'SENDING', 'forward_text_started');
          this.logger.push(
            'INFO',
            'STORY',
            formatStoryTraceLog({
              event: 'STORY_FORWARD_STARTED',
              detail: 'Forwarding story teks dimulai',
              traceId,
              botId: this.botId,
              storyKey: safeKey,
              msgId,
              source,
              priority: isPrioritySenderStatus,
              state: 'SENDING',
              reason: 'dispatching_text_story',
              extraFields: { mode: config.forwardTargetMode },
            })
          );
          const fwdStart = Date.now();
          for (let attempt = 1; attempt <= this.maxForwardAttempts; attempt += 1) {
            if (this.disposed || (this.callbacks.isSocketActive && !this.callbacks.isSocketActive(sock))) {
              this.transitionLifecycleState(rec, 'RETRYABLE_FAILURE', 'socket_inactive', { persist: true });
              break;
            }
            try {
              const sent = await sock.sendMessage(destJid, { text: textCaption });
              forwardMs = Date.now() - fwdStart;
              this.callbacks.rememberSentId(sent?.key?.id);
              this.markStoryDedupedAcrossBots(destJid, msgId);
              this.transitionLifecycleState(rec, 'SENT', 'text_sent_confirmed', {
                persist: true,
                destJid,
              });
              this.callbacks.patchStats((prev) => ({
                ...prev,
                messagesOut: (prev.messagesOut ?? 0) + 1,
              }));
              this.logger.push(
                'INFO',
                'STORY',
                formatStoryTraceLog({
                  event: 'STORY_FORWARD_SUCCESS',
                  detail: 'Pengiriman story teks ke tujuan aktif berhasil',
                  traceId,
                  botId: this.botId,
                  storyKey: safeKey,
                  msgId,
                  source,
                  priority: isPrioritySenderStatus,
                  state: 'SENT',
                  reason: 'sent_confirmed',
                  extraFields: { outMsgId: sent?.key?.id ?? 'ok', forwardMs, attempt },
                })
              );
              actionParts.push('Teks Story');
              textSentOk = true;
              textOutcomeState = 'SENT';
              break;
            } catch (err) {
              forwardMs = Date.now() - fwdStart;
              const { code, cause } = formatStoryErrorDetails(err);
              const permanent = isPermanentStorySendError(err);
              const ambiguous = isAmbiguousStorySendError(err);
              if (ambiguous) {
                textAmbiguous = true;
                textOutcomeState = 'RETRYABLE_FAILURE';
                this.transitionLifecycleState(rec, 'RETRYABLE_FAILURE', `ambiguous_send:${code}`, {
                  persist: true,
                  destJid,
                  ambiguous: true,
                });
                this.logger.push(
                  'WARN',
                  'STORY',
                  formatStoryTraceLog({
                    event: 'STORY_FORWARD_AMBIGUOUS',
                    detail: `Pengiriman story teks ambigu error=${cause} retry otomatis diblokir`,
                    traceId,
                    botId: this.botId,
                    storyKey: safeKey,
                    msgId,
                    source,
                    priority: isPrioritySenderStatus,
                    state: 'RETRYABLE_FAILURE',
                    reason: `ambiguous_send_${code}`,
                    extraFields: { errorCode: code, attempt },
                  })
                );
                this.logger.push(
                  'ERROR',
                  'STORY',
                  formatStoryTraceLog({
                    event: 'STORY_FORWARD_FAILED',
                    detail: `Pengiriman story teks ambigu tanpa ACK: ${cause}`,
                    traceId,
                    botId: this.botId,
                    storyKey: safeKey,
                    msgId,
                    source,
                    priority: isPrioritySenderStatus,
                    state: 'RETRYABLE_FAILURE',
                    reason: `ambiguous_send_${code}`,
                    extraFields: { errorCode: code, attempt },
                  })
                );
                break;
              }
              if (!permanent && attempt < this.maxForwardAttempts && !this.disposed) {
                const waitMs = this.forwardRetryDelayMs * attempt;
                this.transitionLifecycleState(rec, 'RETRYABLE_FAILURE', `transient_text:${code}`);
                this.logger.push(
                  'WARN',
                  'STORY',
                  formatStoryTraceLog({
                    event: 'STORY_RETRY_SCHEDULED',
                    detail: `Pengiriman story teks gagal sementara percobaan #${attempt}/${this.maxForwardAttempts}`,
                    traceId,
                    botId: this.botId,
                    storyKey: safeKey,
                    msgId,
                    source,
                    priority: isPrioritySenderStatus,
                    state: 'RETRYABLE_FAILURE',
                    reason: `transient_forward_${code}`,
                    extraFields: { attempt, delayMs: waitMs, errorCode: code },
                  })
                );
                await new Promise((r) => setTimeout(r, waitMs));
                continue;
              }
              textOutcomeState = permanent ? 'PERMANENT_FAILURE' : 'RETRYABLE_FAILURE';
              this.transitionLifecycleState(
                rec,
                textOutcomeState,
                `${permanent ? 'permanent' : 'retry_exhausted'}:${code}`,
                { persist: true }
              );
              this.logger.push(
                'ERROR',
                'STORY',
                formatStoryTraceLog({
                  event: 'STORY_FORWARD_FAILED',
                  detail: `Pengiriman story teks gagal: ${cause}`,
                  traceId,
                  botId: this.botId,
                  storyKey: safeKey,
                  msgId,
                  source,
                  priority: isPrioritySenderStatus,
                  state: textOutcomeState,
                  reason: permanent ? `permanent_error_${code}` : `retry_exhausted_${code}`,
                  extraFields: { errorCode: code, attempt },
                })
              );
              break;
            }
          }
        } finally {
          this.activeForwardLocks.delete(fwdLockKey);
        }
        return {
          deferred: false,
          markAsSeen: textSentOk,
          downloadMs,
          forwardMs,
          actionParts,
          forwardedDestJids: [...rec.forwardedDestinations],
          outcomeState: textOutcomeState,
          ambiguous: textAmbiguous,
          mediaResult: null,
        };
      }
      this.logger.push(
        'INFO',
        'STORY',
        formatStoryTraceLog({
          event: 'STORY_ELIGIBILITY_REJECTED',
          detail: 'Story teks kosong dilewati',
          traceId,
          botId: this.botId,
          storyKey: safeKey,
          msgId,
          source,
          priority: isPrioritySenderStatus,
          state: rec.state,
          reason: 'empty_text',
          extraTags: ['STORY_ELIGIBILITY_CHECK'],
        })
      );
      return {
        deferred: false,
        markAsSeen: false,
        downloadMs,
        forwardMs,
        actionParts,
        forwardedDestJids: [...rec.forwardedDestinations],
        outcomeState: rec.state,
        ambiguous: rec.ambiguousSend,
        mediaResult: null,
      };
    }

    const dlStart = Date.now();
    const dlResult = await this.tryDownloadMedia(
      sock,
      msg,
      unwrapped,
      contentType,
      senderInfo.pnDigits ? `${senderInfo.pnDigits}@s.whatsapp.net` : participantJid,
      senderLabel,
      'STATUS_STORY',
      traceId,
      { isPriority: isPrioritySenderStatus, source, safeStoryKey: safeKey }
    );
    downloadMs = Date.now() - dlStart;
    if (!dlResult.outcome) {
      const dlFailState: StoryLifecycleState = dlResult.nonMedia
        ? rec.state
        : dlResult.transientFailure
          ? 'RETRYABLE_FAILURE'
          : 'PERMANENT_FAILURE';
      if (!dlResult.nonMedia) {
        this.transitionLifecycleState(
          rec,
          dlFailState,
          dlResult.transientFailure ? 'download_transient_failure' : 'download_permanent_failure',
          { persist: true }
        );
        if (
          dlResult.transientFailure &&
          !isDeferredResume &&
          !this.disposed &&
          !this.deferredStories.has(canonicalKey) &&
          !this.callbacks.isRuntimeStoppedOrDisposed?.()
        ) {
          if (this.deferredStories.size >= MAX_DEFERRED_STORIES) {
            const oldestKey = this.deferredStories.keys().next().value;
            if (oldestKey) this.deferredStories.delete(oldestKey);
          }
          const now = Date.now();
          this.deferredStories.set(canonicalKey, {
            canonicalKey,
            msgId,
            traceId,
            sock,
            msg,
            unwrapped,
            contentType,
            participantJid,
            senderInfo,
            resolvedFilterDigits,
            senderLabel,
            uploadedAtMs,
            receivedAtMs,
            source,
            attempts: 0,
            maxAttempts: this.maxDeferredRetries,
            deferredAtMs: now,
            nextAttemptAtMs: now + this.deferredRetryDelayMs,
            lastReason: 'download_transient_failure',
          });
          this.saveDeferredStoriesQueue();
          this.scheduleDeferredFlush();
          this.logger.push(
            'WARN',
            'STORY',
            formatStoryTraceLog({
              event: 'STORY_RETRY_SCHEDULED',
              detail: `Unduhan media gagal sementara; dijadwalkan ulang otomatis (${this.deferredRetryDelayMs}ms)`,
              traceId,
              botId: this.botId,
              storyKey: safeKey,
              msgId,
              source,
              priority: isPrioritySenderStatus,
              state: 'RETRYABLE_FAILURE',
              reason: 'download_transient_failure_queued',
              extraFields: { retryInMs: this.deferredRetryDelayMs },
            })
          );
          return {
            deferred: true,
            deferReason: 'download_transient_failure',
            markAsSeen: false,
            downloadMs,
            forwardMs,
            actionParts,
            forwardedDestJids: [...rec.forwardedDestinations],
            outcomeState: 'RETRYABLE_FAILURE',
            ambiguous: rec.ambiguousSend,
            mediaResult: null,
          };
        }
      }
      return {
        deferred: false,
        markAsSeen: false,
        downloadMs,
        forwardMs,
        actionParts,
        forwardedDestJids: [...rec.forwardedDestinations],
        outcomeState: dlFailState,
        ambiguous: rec.ambiguousSend,
        mediaResult: null,
      };
    }

    this.transitionLifecycleState(rec, 'DOWNLOADED', 'media_downloaded');
    const downloaded = dlResult.outcome;
    this.callbacks.patchStats((prev) => ({
      ...prev,
      mediaDownloaded: prev.mediaDownloaded + 1,
    }));
    const fwdStart = Date.now();
    const fwdOutcome = await this.sendMediaToOwnerPrivateChat(
      sock,
      downloaded,
      senderInfo.displayName,
      senderInfo.phoneLabel,
      uploadedAtMs,
      {
        traceId,
        pnDigits: senderInfo.pnDigits || undefined,
        rawMsgId: msgId,
        isPriority: isPrioritySenderStatus,
        source,
      }
    );
    forwardMs = Date.now() - fwdStart;
    actionParts.push(`Media (${downloaded.item.fileName}, forwarded=${String(fwdOutcome.sentOk)})`);
    if (
      fwdOutcome.outcomeState === 'RETRYABLE_FAILURE' &&
      !fwdOutcome.ambiguous &&
      !isDeferredResume &&
      !this.disposed &&
      !this.deferredStories.has(canonicalKey) &&
      !this.callbacks.isRuntimeStoppedOrDisposed?.()
    ) {
      if (this.deferredStories.size >= MAX_DEFERRED_STORIES) {
        const oldestKey = this.deferredStories.keys().next().value;
        if (oldestKey) this.deferredStories.delete(oldestKey);
      }
      const now = Date.now();
      this.deferredStories.set(canonicalKey, {
        canonicalKey,
        msgId,
        traceId,
        sock,
        msg,
        unwrapped,
        contentType,
        participantJid,
        senderInfo,
        resolvedFilterDigits,
        senderLabel,
        uploadedAtMs,
        receivedAtMs,
        source,
        attempts: 0,
        maxAttempts: this.maxDeferredRetries,
        deferredAtMs: now,
        nextAttemptAtMs: now + this.deferredRetryDelayMs,
        lastReason: 'forward_transient_failure',
      });
      this.saveDeferredStoriesQueue();
      this.scheduleDeferredFlush();
    }
    return {
      deferred:
        fwdOutcome.outcomeState === 'RETRYABLE_FAILURE' &&
        !fwdOutcome.ambiguous &&
        this.deferredStories.has(canonicalKey),
      markAsSeen: fwdOutcome.sentOk,
      downloadMs,
      forwardMs,
      actionParts,
      forwardedDestJids: [...rec.forwardedDestinations],
      outcomeState: fwdOutcome.outcomeState,
      ambiguous: fwdOutcome.ambiguous,
      mediaResult: {
        kind: downloaded.item.kind,
        caption: downloaded.item.caption,
        fileName: downloaded.item.fileName,
        buffer: downloaded.buffer,
        mimeType: downloaded.item.mimeType,
        gifPlayback: downloaded.gifPlayback,
        ptt: downloaded.ptt,
        forwardedDestJids: [...rec.forwardedDestinations],
        traceId,
        canonicalStoryKey: canonicalKey,
        safeStoryKey: safeKey,
        outcomeState: fwdOutcome.outcomeState,
        ambiguous: fwdOutcome.ambiguous,
        downloadMediaEnabled: true,
      },
    };
  }

  async resumeDeferredStories(
    trigger = 'manual',
    options?: { ignoreBackoff?: boolean }
  ): Promise<number> {
    if (this.disposed || this.deferredStories.size === 0) {
      return 0;
    }
    if (this.deferredFlushInFlight) {
      if (options?.ignoreBackoff) {
        this.pendingImmediateResumeTrigger = trigger;
      }
      return 0;
    }
    this.deferredFlushInFlight = true;
    let resumedCount = 0;
    let queueMutated = false;
    const scheduledTasks: Array<Promise<void>> = [];

    try {
      const now = Date.now();
      const snapshot = Array.from(this.deferredStories.values());
      for (const entry of snapshot) {
        if (this.disposed || this.callbacks.isRuntimeStoppedOrDisposed?.()) {
          this.deferredStories.delete(entry.canonicalKey);
          queueMutated = true;
          continue;
        }
        if (now - entry.receivedAtMs > MAX_DEFERRED_STORY_AGE_MS) {
          this.deferredStories.delete(entry.canonicalKey);
          queueMutated = true;
          continue;
        }
        if (!options?.ignoreBackoff && entry.nextAttemptAtMs > now) {
          continue;
        }

        // Rebind to current active connected socket if WhatsApp reconnected while deferred
        const latestActiveSock = this.callbacks.getActiveSocket?.() ?? null;
        if (latestActiveSock) {
          entry.sock = latestActiveSock;
        } else if (this.callbacks.isSocketActive && !this.callbacks.isSocketActive(entry.sock)) {
          // If runtime was explicitly stopped, cancel; otherwise keep deferred for socket_reconnected recovery!
          if (!this.callbacks.getActiveSocket) {
            this.deferredStories.delete(entry.canonicalKey);
            queueMutated = true;
            this.logger.push(
              'WARN',
              'STORY',
              `[STORY_DEFERRED] Story tertunda dibatalkan karena koneksi WhatsApp tidak lagi aktif (traceId=${entry.traceId}, msgId=${entry.msgId}).`
            );
          } else {
            entry.nextAttemptAtMs = Date.now() + this.deferredRetryDelayMs;
            queueMutated = true;
            this.logger.push(
              'WARN',
              'STORY',
              `[STORY_DEFERRED] Story tertunda menunggu socket terhubung kembali sebelum resume (traceId=${entry.traceId}, msgId=${entry.msgId}, retryIn=${this.deferredRetryDelayMs}ms).`
            );
          }
          continue;
        }

        const config = this.configManager.get();
        const safeKey = buildSafeStoryKey(
          this.botId,
          entry.msgId,
          entry.senderInfo.pnDigits || entry.senderInfo.allLidJids[0] || undefined
        );
        const isPriority = this.isPrioritySenderDigits(entry.resolvedFilterDigits);
        if (!config.downloadMediaStatus) {
          this.deferredStories.delete(entry.canonicalKey);
          queueMutated = true;
          this.logger.push(
            'INFO',
            'STORY',
            formatStoryTraceLog({
              event: 'STORY_ELIGIBILITY_REJECTED',
              detail: 'Story tertunda dibatalkan karena downloadMediaStatus=OFF',
              traceId: entry.traceId,
              botId: this.botId,
              storyKey: safeKey,
              msgId: entry.msgId,
              source: 'deferred_resume',
              priority: isPriority,
              state: 'ELIGIBLE',
              reason: 'downloadMediaStatus_disabled',
              extraTags: ['STORY_ELIGIBILITY_CHECK'],
            })
          );
          continue;
        }

        const filterCheck = this.isAllowedByFilter(entry.resolvedFilterDigits);
        if (!filterCheck.allowed) {
          this.deferredStories.delete(entry.canonicalKey);
          queueMutated = true;
          this.logger.push(
            'INFO',
            'STORY',
            formatStoryTraceLog({
              event: 'STORY_ELIGIBILITY_REJECTED',
              detail: `Story tertunda dilewati karena perubahan filter (${filterCheck.reason})`,
              traceId: entry.traceId,
              botId: this.botId,
              storyKey: safeKey,
              msgId: entry.msgId,
              source: 'deferred_resume',
              priority: isPriority,
              state: 'ELIGIBLE',
              reason: filterCheck.reason || 'filter_rejected',
              extraTags: ['STORY_ELIGIBILITY_CHECK'],
            })
          );
          continue;
        }

        const effectiveMaxAttempts = Math.max(1, this.maxDeferredRetries);
        if (this.callbacks.shouldDeferStoryMedia) {
          const deferral = this.callbacks.shouldDeferStoryMedia({
            isPriority,
            senderDigits: entry.senderInfo.pnDigits || entry.resolvedFilterDigits[0] || '',
          });
          if (deferral.defer) {
            entry.attempts += 1;
            entry.lastReason = deferral.reason || 'proteksi termal/backpressure';
            queueMutated = true;
            if (entry.attempts >= effectiveMaxAttempts) {
              this.deferredStories.delete(entry.canonicalKey);
              const rec = this.ensureLifecycleRecord(entry.msgId, entry.traceId);
              this.transitionLifecycleState(rec, 'RETRYABLE_FAILURE', 'deferred_max_retries_exceeded', {
                persist: true,
              });
              this.logger.push(
                'ERROR',
                'STORY',
                `[STORY_DOWNLOAD_FAILED] Story tertunda melebihi batas retry (${entry.attempts}/${effectiveMaxAttempts}, traceId=${entry.traceId}, botId=${sanitizeSafeBotId(this.botId)}, storyKey=${safeKey}, msgId=${entry.msgId}, reason=${sanitizeStoryLogReason(entry.lastReason)}) — dibersihkan.`
              );
            } else {
              const backoffMs = Math.min(
                30_000,
                this.deferredRetryDelayMs * Math.pow(2, entry.attempts - 1)
              );
              entry.nextAttemptAtMs = Date.now() + backoffMs;
              this.logger.push(
                'WARN',
                'STORY',
                `[STORY_DEFERRED] Story tertunda masih menunggu kondisi pulih (traceId=${entry.traceId}, msgId=${entry.msgId}, reason=${sanitizeStoryLogReason(entry.lastReason)}, retryIn=${backoffMs}ms, attempt=${entry.attempts}/${effectiveMaxAttempts}).`
              );
            }
            continue;
          }
        }

        this.deferredStories.delete(entry.canonicalKey);
        queueMutated = true;
        const dupGuard = this.shouldSkipOrBlockIncomingStory(entry.msgId);
        if (dupGuard.skip) {
          this.logger.push(
            'INFO',
            'STORY',
            formatStoryTraceLog({
              event: 'STORY_FORWARD_DUPLICATE_BLOCKED',
              detail: 'Resume story tertunda diblokir oleh guard dedup/lock',
              traceId: entry.traceId,
              botId: this.botId,
              storyKey: safeKey,
              msgId: entry.msgId,
              source: 'deferred_resume',
              priority: isPriority,
              state: dupGuard.state ?? 'SENT',
              reason: dupGuard.reason || 'already_handled_or_locked',
              extraTags: ['STORY_DEDUP_SKIPPED'],
            })
          );
          continue;
        }

        const deferredDurationMs = Math.max(0, Date.now() - entry.deferredAtMs);
        this.logger.push(
          'INFO',
          'STORY',
          `[STORY_RESUMED] Story tertunda dilanjutkan kembali (traceId=${entry.traceId}, botId=${sanitizeSafeBotId(this.botId)}, storyKey=${safeKey}, msgId=${entry.msgId}, trigger=${trigger}, deferredMs=${deferredDurationMs}, attempt=${entry.attempts + 1}).`
        );
        resumedCount += 1;

        const runResumed = async (signal?: AbortSignal) => {
          if (this.disposed || signal?.aborted || this.callbacks.isRuntimeStoppedOrDisposed?.()) return;
          const activeCheck = this.shouldSkipOrBlockIncomingStory(entry.msgId);
          if (activeCheck.skip) {
            return;
          }
          const currentSock = this.callbacks.getActiveSocket?.() ?? entry.sock;
          if (this.callbacks.isSocketActive && !this.callbacks.isSocketActive(currentSock)) {
            if (!this.disposed && !this.callbacks.isRuntimeStoppedOrDisposed?.() && this.callbacks.getActiveSocket) {
              entry.nextAttemptAtMs = Date.now() + this.deferredRetryDelayMs;
              this.deferredStories.set(entry.canonicalKey, entry);
              this.saveDeferredStoriesQueue();
              this.scheduleDeferredFlush();
            }
            return;
          }
          this.activeProcessingLocks.set(entry.canonicalKey, entry.traceId);
          this.inFlightStatusIds.add(entry.msgId);
          const rec = this.ensureLifecycleRecord(entry.msgId, entry.traceId);
          this.transitionLifecycleState(rec, 'PROCESSING', 'deferred_resume_started');
          this.logger.push(
            'INFO',
            'STORY',
            formatStoryTraceLog({
              event: 'STORY_PROCESS_STARTED',
              detail: 'Eksekusi story tertunda dimulai',
              traceId: entry.traceId,
              botId: this.botId,
              storyKey: safeKey,
              msgId: entry.msgId,
              source: 'deferred_resume',
              priority: isPriority,
              state: 'PROCESSING',
              reason: `resumed_${trigger}`,
            })
          );
          try {
            const outcome = await this.executeStoryMediaAndForward({
              sock: currentSock,
              msg: entry.msg,
              msgId: entry.msgId,
              canonicalKey: entry.canonicalKey,
              traceId: entry.traceId,
              unwrapped: entry.unwrapped,
              contentType: entry.contentType,
              participantJid: entry.participantJid,
              senderInfo: entry.senderInfo,
              resolvedFilterDigits: entry.resolvedFilterDigits,
              senderLabel: entry.senderLabel,
              uploadedAtMs: entry.uploadedAtMs,
              receivedAtMs: entry.receivedAtMs,
              source: 'deferred_resume',
              isDeferredResume: true,
            });
            if (outcome.deferred) {
              entry.attempts += 1;
              entry.lastReason = outcome.deferReason || 'proteksi termal/backpressure';
              const maxCap = Math.max(1, this.maxDeferredRetries);
              if (entry.attempts < maxCap && !this.disposed) {
                const backoffMs = Math.min(
                  30_000,
                  this.deferredRetryDelayMs * Math.pow(2, entry.attempts - 1)
                );
                entry.nextAttemptAtMs = Date.now() + backoffMs;
                this.deferredStories.set(entry.canonicalKey, entry);
                this.saveDeferredStoriesQueue();
                this.scheduleDeferredFlush();
                this.logger.push(
                  'WARN',
                  'STORY',
                  `[STORY_DEFERRED] Story tertunda kembali ditunda saat eksekusi (traceId=${entry.traceId}, msgId=${entry.msgId}, reason=${sanitizeStoryLogReason(entry.lastReason)}, retryIn=${backoffMs}ms, attempt=${entry.attempts}/${maxCap}).`
                );
              } else {
                this.saveDeferredStoriesQueue();
                this.transitionLifecycleState(rec, 'RETRYABLE_FAILURE', 'deferred_max_retries_exceeded', {
                  persist: true,
                });
                this.logger.push(
                  'ERROR',
                  'STORY',
                  `[STORY_DOWNLOAD_FAILED] Story tertunda gagal dilanjutkan setelah batas retry (traceId=${entry.traceId}, msgId=${entry.msgId}, reason=${sanitizeStoryLogReason(entry.lastReason)}).`
                );
              }
              return;
            }
            const totalLatencyMs = Math.max(0, Date.now() - entry.receivedAtMs);
            if (outcome.actionParts.length > 0) {
              this.logger.push(
                'INFO',
                'STORY',
                `Ringkasan status tertunda selesai (${entry.senderLabel}, traceId=${entry.traceId}): ${outcome.actionParts.join(' · ')} [dl=${outcome.downloadMs}ms, fwd=${outcome.forwardMs}ms, total=${totalLatencyMs}ms].`
              );
            }
            if (outcome.markAsSeen) {
              this.seenStatusIds.add(entry.msgId);
            }
          } finally {
            this.activeProcessingLocks.delete(entry.canonicalKey);
            this.inFlightStatusIds.delete(entry.msgId);
          }
        };

        const p = this.callbacks.enqueueDeferredResume
          ? this.callbacks.enqueueDeferredResume(entry.msgId, (signal) => runResumed(signal))
          : runResumed();
        scheduledTasks.push(
          p.catch((err) => {
            const { code, cause } = formatStoryErrorDetails(err);
            this.logger.push(
              'ERROR',
              'STORY',
              `[STORY_DOWNLOAD_FAILED] Eksekusi ulang story tertunda gagal (traceId=${entry.traceId}, msgId=${entry.msgId}, errorCode=${code}): ${cause}`
            );
          })
        );
      }

      if (queueMutated) {
        this.saveDeferredStoriesQueue();
      }
      if (scheduledTasks.length > 0) {
        await Promise.allSettled(scheduledTasks);
      }
    } finally {
      this.deferredFlushInFlight = false;
      const pendingTrigger = this.pendingImmediateResumeTrigger;
      this.pendingImmediateResumeTrigger = null;
      if (
        pendingTrigger &&
        !this.disposed &&
        this.deferredStories.size > 0 &&
        !this.callbacks.isRuntimeStoppedOrDisposed?.()
      ) {
        queueMicrotask(() => {
          void this.resumeDeferredStories(pendingTrigger, { ignoreBackoff: true });
        });
      } else if (!this.disposed && this.deferredStories.size > 0) {
        this.scheduleDeferredFlush();
      }
    }
    return resumedCount;
  }

  async handleStatusMessage(
    sock: WASocket,
    msg: WAMessage,
    options?: {
      receivedAtMs?: number;
      queueDelayMs?: number;
      traceId?: string;
      source?: string;
      decryptionRecovered?: boolean;
      isPriorityHint?: boolean;
    }
  ): Promise<void> {
    const receivedAtMs = options?.receivedAtMs ?? Date.now();
    const startedAtMs = Date.now();
    const queueDelayMs = options?.queueDelayMs ?? Math.max(0, startedAtMs - receivedAtMs);
    const traceId = options?.traceId || createStoryTraceId();
    const source = options?.source || 'direct_handler';
    const rawMsgId = msg.key?.id || `status_${Date.now()}`;
    const normMsgId = normalizeStoryMessageId(rawMsgId);
    const canonicalKey = buildCanonicalStoryKey(this.botId, normMsgId);
    const initialSenderHint =
      msg.key?.participantAlt ||
      msg.key?.remoteJidAlt ||
      msg.key?.participant ||
      (msg as { participant?: string }).participant ||
      '';
    const initialSafeKey = buildSafeStoryKey(this.botId, normMsgId, initialSenderHint || undefined);

    if (!options?.traceId) {
      this.logger.push(
        'INFO',
        'STORY',
        formatStoryTraceLog({
          event: 'STORY_EVENT_RECEIVED',
          detail: 'Event story diterima di handler',
          traceId,
          botId: this.botId,
          storyKey: initialSafeKey,
          msgId: rawMsgId,
          source,
          priority: typeof options?.isPriorityHint === 'boolean' ? options.isPriorityHint : 'unknown',
          state: 'RECEIVED',
          reason: 'received_direct',
          extraTags: ['STORY_RECEIVED'],
        })
      );
    }

    if (!msg.message) {
      const stubType = (msg as { messageStubType?: unknown }).messageStubType;
      this.logger.push(
        'WARN',
        'STORY',
        formatStoryTraceLog({
          event: 'STORY_DECRYPTION_PENDING',
          detail: `Event status@broadcast diterima tanpa payload msg.message stub=${String(stubType ?? 'none')}`,
          traceId,
          botId: this.botId,
          storyKey: initialSafeKey,
          msgId: rawMsgId,
          source,
          priority: typeof options?.isPriorityHint === 'boolean' ? options.isPriorityHint : 'unknown',
          state: 'RECEIVED',
          reason: 'missing_payload',
          extraTags: ['STORY_ELIGIBILITY_CHECK'],
          extraFields: { eligible: false, stub: String(stubType ?? 'none') },
        })
      );
      return;
    }

    if (options?.decryptionRecovered) {
      this.logger.push(
        'INFO',
        'STORY',
        formatStoryTraceLog({
          event: 'STORY_DECRYPTION_READY',
          detail: 'Payload story berhasil didekripsi dan siap diproses',
          traceId,
          botId: this.botId,
          storyKey: initialSafeKey,
          msgId: rawMsgId,
          source,
          priority: typeof options?.isPriorityHint === 'boolean' ? options.isPriorityHint : 'unknown',
          state: 'RECEIVED',
          reason: 'decryption_ready',
        })
      );
    }

    if (msg.key?.fromMe) {
      this.logger.push(
        'INFO',
        'STORY',
        formatStoryTraceLog({
          event: 'STORY_ELIGIBILITY_REJECTED',
          detail: 'Status sendiri di status@broadcast dilewati',
          traceId,
          botId: this.botId,
          storyKey: initialSafeKey,
          msgId: rawMsgId,
          source,
          priority: 'unknown',
          state: 'RECEIVED',
          reason: 'from_me',
          extraTags: ['STORY_ELIGIBILITY_CHECK'],
          extraFields: { eligible: false, fromMe: true },
        })
      );
      return;
    }

    const dupGuard = this.shouldSkipOrBlockIncomingStory(rawMsgId);
    if (dupGuard.skip) {
      this.logger.push(
        'INFO',
        'STORY',
        formatStoryTraceLog({
          event: 'STORY_FORWARD_DUPLICATE_BLOCKED',
          detail: `Status diblokir dedup/lock sebelum diproses`,
          traceId,
          botId: this.botId,
          storyKey: initialSafeKey,
          msgId: rawMsgId,
          source,
          priority: typeof options?.isPriorityHint === 'boolean' ? options.isPriorityHint : 'unknown',
          state: dupGuard.state ?? 'SENT',
          reason: dupGuard.reason || 'already_handled_or_locked',
          extraTags: ['STORY_DEDUP_SKIPPED'],
        })
      );
      return;
    }

    const deepContainer = unwrapMessageContainers(msg.message) ?? msg.message;
    const unwrapped = extractMessageContent(deepContainer) ?? deepContainer;
    if (!unwrapped) {
      this.logger.push(
        'WARN',
        'STORY',
        formatStoryTraceLog({
          event: 'STORY_ELIGIBILITY_REJECTED',
          detail: `Status tidak dapat di-unwrap tipeAwal=${getContentType(msg.message) ?? 'unknown'}`,
          traceId,
          botId: this.botId,
          storyKey: initialSafeKey,
          msgId: rawMsgId,
          source,
          priority: 'unknown',
          state: 'RECEIVED',
          reason: 'unwrap_failed',
          extraTags: ['STORY_ELIGIBILITY_CHECK'],
          extraFields: { eligible: false },
        })
      );
      return;
    }
    const contentType = getContentType(unwrapped);

    // Ignore protocol/revocation/reaction/key-distribution frames inside status@broadcast
    if (
      !contentType ||
      contentType === 'protocolMessage' ||
      contentType === 'senderKeyDistributionMessage' ||
      contentType === 'reactionMessage'
    ) {
      this.logger.push(
        'INFO',
        'STORY',
        formatStoryTraceLog({
          event: 'STORY_ELIGIBILITY_REJECTED',
          detail: `Frame kontrol status@broadcast dilewati tipe=${contentType ?? 'unknown'}`,
          traceId,
          botId: this.botId,
          storyKey: initialSafeKey,
          msgId: rawMsgId,
          source,
          priority: 'unknown',
          state: 'RECEIVED',
          reason: 'control_frame',
          extraTags: ['STORY_ELIGIBILITY_CHECK'],
          extraFields: { eligible: false },
        })
      );
      return;
    }

    // Acquire atomic synchronous processing lock BEFORE any async await so parallel
    // upsert/update/worker calls cannot both pass dedup and process concurrently.
    this.activeProcessingLocks.set(canonicalKey, traceId);
    this.inFlightStatusIds.add(rawMsgId);
    const rec = this.ensureLifecycleRecord(rawMsgId, traceId);
    this.transitionLifecycleState(rec, 'PROCESSING', 'worker_processing_started');

    try {
      const extraParticipant =
        (msg as { participant?: string }).participant ||
        ((msg.key as { participantPn?: string } | undefined)?.participantPn ?? '') ||
        '';
      const participantJid =
        msg.key.participantAlt ||
        msg.key.remoteJidAlt ||
        msg.key.participant ||
        extraParticipant ||
        '';

      const config = this.configManager.get();
      const senderLabel = safeSenderLabel(msg.pushName);
      const uploadedAtMs = extractEventTimestampMs(msg.messageTimestamp);
      const senderInfo = await this.resolveStorySenderInfo(sock, msg);
      const rawParticipantDigits = Array.from(
        new Set(
          [
            msg.key.participantAlt,
            msg.key.remoteJidAlt,
            msg.key.participant,
            extraParticipant,
            (msg.key as { senderPn?: string } | undefined)?.senderPn,
          ]
            .filter((j): j is string => Boolean(j) && isPhoneNumberJid(j))
            .map((j) => extractJidDigits(j))
            .filter(Boolean)
        )
      );
      const resolvedFilterDigits = Array.from(
        new Set([...(senderInfo.pnDigits ? [senderInfo.pnDigits] : []), ...rawParticipantDigits])
      );

      // Upgrade record identity aliases (@lid + PN)
      this.ensureLifecycleRecord(rawMsgId, traceId, {
        pnDigits: senderInfo.pnDigits || resolvedFilterDigits[0] || '',
        lidJids: senderInfo.allLidJids,
      });
      const safeKey = this.getSafeKeyForRecord(rawMsgId, rec);
      const isPrioritySenderStatus = this.isPrioritySenderDigits(resolvedFilterDigits);
      const hasLid =
        isLidJid(msg.key.participant) ||
        isLidJid(msg.key.remoteJidAlt) ||
        isLidJid(extraParticipant);
      const lidResolved = hasLid ? (resolvedFilterDigits.length > 0 ? 'ya' : 'tidak') : 'na';

      this.logger.push(
        'INFO',
        'STORY',
        formatStoryTraceLog({
          event: 'STORY_ID_NORMALIZED',
          detail: `Identitas story dinormalisasi senderHash=${rec.senderHash} senderType=${rec.senderType}`,
          traceId,
          botId: this.botId,
          storyKey: safeKey,
          msgId: rawMsgId,
          source,
          priority: isPrioritySenderStatus,
          state: 'PROCESSING',
          reason: hasLid
            ? resolvedFilterDigits.length > 0
              ? 'lid_mapped_to_pn'
              : 'lid_unmapped'
            : 'pn_normalized',
          extraFields: { lid: hasLid ? 'ya' : 'tidak', lidResolved },
        })
      );

      if (!participantJid && resolvedFilterDigits.length === 0) {
        this.transitionLifecycleState(rec, 'PERMANENT_FAILURE', 'missing_participant', {
          persist: true,
        });
        this.logger.push(
          'WARN',
          'STORY',
          formatStoryTraceLog({
            event: 'STORY_ELIGIBILITY_REJECTED',
            detail: `Status tipe=${contentType} tidak memiliki participant JID yang valid`,
            traceId,
            botId: this.botId,
            storyKey: safeKey,
            msgId: rawMsgId,
            source,
            priority: false,
            state: 'PERMANENT_FAILURE',
            reason: 'missing_participant',
            extraTags: ['STORY_ELIGIBILITY_CHECK'],
            extraFields: { eligible: false },
          })
        );
        return;
      }

      this.logger.push(
        'INFO',
        'STORY',
        formatStoryTraceLog({
          event: 'STORY_PROCESS_STARTED',
          detail: `Memulai pemrosesan story tipe=${contentType} pengirim=${senderLabel}`,
          traceId,
          botId: this.botId,
          storyKey: safeKey,
          msgId: rawMsgId,
          source,
          priority: isPrioritySenderStatus,
          state: 'PROCESSING',
          reason: 'processing_started',
          extraFields: { queueDelayMs, autoDownload: config.downloadMediaStatus },
        })
      );

      this.logger.push(
        'INFO',
        'STORY',
        `Status terdeteksi (traceId=${traceId}, msgId=${rawMsgId}, tipe=${contentType}, pengirim=${senderLabel}, priority=${String(isPrioritySenderStatus)}, autoDownload=${String(config.downloadMediaStatus)}, lid=${hasLid ? 'ya' : 'tidak'}, lidResolved=${lidResolved}, queueDelayMs=${queueDelayMs}).`
      );

      const filterCheck = this.isAllowedByFilter(resolvedFilterDigits);
      if (!filterCheck.allowed) {
        this.transitionLifecycleState(rec, 'PERMANENT_FAILURE', filterCheck.reason || 'filter_rejected', {
          persist: false,
        });
        this.seenStatusIds.add(rawMsgId);
        this.logger.push(
          'INFO',
          'STORY',
          formatStoryTraceLog({
            event: 'STORY_ELIGIBILITY_REJECTED',
            detail: `Status dari ${senderLabel} dilewati karena filter (${filterCheck.reason} — tidak memenuhi konfigurasi)`,
            traceId,
            botId: this.botId,
            storyKey: safeKey,
            msgId: rawMsgId,
            source,
            priority: isPrioritySenderStatus,
            state: 'PERMANENT_FAILURE',
            reason: filterCheck.reason || 'filter_rejected',
            extraTags: ['STORY_ELIGIBILITY_CHECK'],
            extraFields: { eligible: false },
          })
        );
        return;
      }

      this.transitionLifecycleState(rec, 'ELIGIBLE', 'eligibility_allowed');
      this.logger.push(
        'INFO',
        'STORY',
        formatStoryTraceLog({
          event: 'STORY_ELIGIBILITY_ALLOWED',
          detail: 'Story memenuhi konfigurasi downloader',
          traceId,
          botId: this.botId,
          storyKey: safeKey,
          msgId: rawMsgId,
          source,
          priority: isPrioritySenderStatus,
          state: 'ELIGIBLE',
          reason: isPrioritySenderStatus ? 'eligible_priority' : 'eligible_non_priority',
          extraTags: ['STORY_ELIGIBILITY_CHECK'],
          extraFields: { eligible: true, downloadMediaStatus: config.downloadMediaStatus },
        })
      );

      const actionParts: string[] = [];

      // Jalankan autoRead & autoLike secara paralel agar tidak memblokir unduh & forward story
      const runReadAndLike = async (): Promise<void> => {
        const subTasks: Array<Promise<void>> = [];
        if (config.autoReadStatus) {
          subTasks.push(
            (async () => {
              try {
                await sock.readMessages([msg.key]);
                this.callbacks.patchStats((prev) => ({
                  ...prev,
                  storiesRead: prev.storiesRead + 1,
                }));
                actionParts.push('Dibaca');
              } catch (err) {
                const reason = err instanceof Error ? err.message : 'Unknown error';
                this.logger.push('WARN', 'STORY', `Gagal Auto Read status (${senderLabel}): ${reason}`);
              }
            })()
          );
        }
        if (config.autoLikeStatus && config.emojis.length > 0) {
          subTasks.push(
            (async () => {
              const emoji = config.emojis[Math.floor(Math.random() * config.emojis.length)] ?? '❤️';
              const reactTargetJid = msg.key.participant || participantJid;
              try {
                const sent = await sock.sendMessage(
                  'status@broadcast',
                  {
                    react: {
                      text: emoji,
                      key: msg.key,
                    },
                  },
                  {
                    statusJidList: [reactTargetJid],
                  }
                );
                this.callbacks.rememberSentId(sent?.key?.id);
                this.callbacks.patchStats((prev) => ({
                  ...prev,
                  storiesLiked: prev.storiesLiked + 1,
                }));
                actionParts.push(`Like ${emoji}`);
              } catch (err) {
                const reason = err instanceof Error ? err.message : 'Unknown error';
                this.logger.push('WARN', 'STORY', `Gagal Auto Like status (${senderLabel}): ${reason}`);
              }
            })()
          );
        }
        if (subTasks.length > 0) {
          await Promise.allSettled(subTasks);
        }
      };

      const [, mediaOutcome] = await Promise.all([
        runReadAndLike(),
        this.executeStoryMediaAndForward({
          sock,
          msg,
          msgId: rawMsgId,
          canonicalKey,
          traceId,
          unwrapped,
          contentType,
          participantJid,
          senderInfo,
          resolvedFilterDigits,
          senderLabel,
          uploadedAtMs,
          receivedAtMs,
          source,
        }),
      ]);

      const combinedActionParts = [...actionParts, ...mediaOutcome.actionParts];

      if (this.callbacks.onPriorityStory) {
        try {
          const dispatchCtx: StoryForwardDispatchContext = {
            traceId,
            botId: this.botId,
            canonicalStoryKey: canonicalKey,
            safeStoryKey: safeKey,
            source,
            downloadMediaEnabled: Boolean(config.downloadMediaStatus),
            forwardedDestJids: mediaOutcome.forwardedDestJids,
            outcomeState: mediaOutcome.outcomeState,
            ambiguous: mediaOutcome.ambiguous,
          };
          const prioRes = await this.callbacks.onPriorityStory(
            sock,
            msg,
            mediaOutcome.mediaResult,
            dispatchCtx
          );
          if (
            isPrioritySenderStatus &&
            mediaOutcome.markAsSeen &&
            prioRes &&
            prioRes.duplicateBlockedSameDest
          ) {
            this.callbacks.patchStats((prev) => ({
              ...prev,
              priorityForwarded: (prev.priorityForwarded ?? 0) + 1,
            }));
          }
        } catch (err) {
          const reason = err instanceof Error ? err.message : 'Unknown priority story error';
          this.logger.push('ERROR', 'PRIORITY', `Forward story prioritas gagal: ${reason}`);
        }
      }

      const totalLatencyMs = Math.max(0, Date.now() - receivedAtMs);
      if (combinedActionParts.length > 0) {
        this.logger.push(
          'INFO',
          'STORY',
          `Ringkasan status (${senderLabel}, traceId=${traceId}): ${combinedActionParts.join(' · ')} [queue=${queueDelayMs}ms, dl=${mediaOutcome.downloadMs}ms, fwd=${mediaOutcome.forwardMs}ms, total=${totalLatencyMs}ms, originalEventAtMs=${uploadedAtMs ?? 'null'}].`
        );
      }

      if (!mediaOutcome.deferred && mediaOutcome.markAsSeen) {
        this.seenStatusIds.add(rawMsgId);
      }
    } finally {
      this.activeProcessingLocks.delete(canonicalKey);
      this.inFlightStatusIds.delete(rawMsgId);
    }
  }

  async handlePossibleViewOnce(sock: WASocket, msg: WAMessage): Promise<boolean> {
    if (!msg.message || msg.key.fromMe) return false;
    const rawMsg = msg.message;
    const isViewOnce = hasViewOnceContainerOrFlag(rawMsg);
    if (!isViewOnce) return false;

    const config = this.configManager.get();
    const senderJid = msg.key.participantAlt || msg.key.participant || msg.key.remoteJid || '';
    const senderLabel = safeSenderLabel(msg.pushName);

    if (!config.viewOnce) {
      this.logger.push(
        'INFO',
        'VIEW_ONCE',
        `Pesan View Once dari ${senderLabel} terdeteksi (fitur View Once OFF).`
      );
      return true;
    }

    const unwrapped = unwrapMessageContainers(msg.message) ?? extractMessageContent(msg.message);
    const contentType = unwrapped ? getContentType(unwrapped) : undefined;
    if (!unwrapped || !contentType) {
      return true;
    }

    const dlRes = await this.tryDownloadMedia(
      sock,
      msg,
      unwrapped,
      contentType,
      senderJid,
      senderLabel,
      'VIEW_ONCE'
    );
    if (dlRes.outcome) {
      const downloaded = dlRes.outcome;
      this.callbacks.patchStats((prev) => ({
        ...prev,
        viewOnceCaptured: prev.viewOnceCaptured + 1,
      }));
      const fwdRes = await this.sendMediaToOwnerPrivateChat(
        sock,
        downloaded,
        senderLabel,
        isPhoneNumberJid(senderJid) ? maskPhoneNumber(senderJid, config.sensorNomor) : '',
        extractEventTimestampMs(msg.messageTimestamp)
      );
      this.logger.push(
        'INFO',
        'VIEW_ONCE',
        `View Once diekstrak dari ${senderLabel}: ${downloaded.item.fileName} (forwarded=${String(fwdRes.sentOk)}).`
      );
    } else {
      this.logger.push(
        'WARN',
        'VIEW_ONCE',
        `View Once dari ${senderLabel} tidak dapat diunduh karena keterbatasan payload WhatsApp Web.`
      );
    }
    return true;
  }

  async handlePossibleGroupStoryTag(sock: WASocket, msg: WAMessage): Promise<boolean> {
    if (!msg.message || msg.key.fromMe) return false;
    const rawMsg = msg.message as Record<string, unknown>;
    const hasGroupStoryMention = Boolean(
      rawMsg['groupStatusMentionMessage'] || rawMsg['groupStatusMessageV2']
    );
    const remoteJid = msg.key.remoteJid || '';
    if (!hasGroupStoryMention || !isGroupTransportJid(remoteJid)) {
      return false;
    }

    const config = this.configManager.get();
    const participant = msg.key.participant || '';
    const masked = maskPhoneNumber(participant, config.sensorNomor);

    if (!config.autoKickStory) {
      this.logger.push(
        'INFO',
        'GROUP',
        `Tag story grup oleh ${masked} terdeteksi (Auto Kick Story Grup OFF).`
      );
      return true;
    }

    try {
      const meta = await resolveGroupMetadataSafe(sock, remoteJid);
      if (meta.metadataStatus === 'UNAVAILABLE') {
        this.logger.push(
          'WARN',
          'GROUP',
          `Auto Kick Story Grup dilewati: metadata grup tidak tersedia (${meta.groupId}).`
        );
        return true;
      }
      const meId = sock.user?.id;
      const meNormalized = meId ? jidNormalizedUser(meId) : '';
      const meCanon = canonicalizeGroupParticipantId(meId);
      const botParticipant = meta.participants.find(
        (p) =>
          p.id === meId ||
          p.id === meNormalized ||
          canonicalizeGroupParticipantId(p.id) === meCanon ||
          p.phoneNumber === meNormalized
      );
      if (!botParticipant || (botParticipant.admin !== 'admin' && botParticipant.admin !== 'superadmin')) {
        this.logger.push(
          'WARN',
          'GROUP',
          `Auto Kick Story Grup dilewati di "${meta.subject}": bot bukan admin grup.`
        );
        return true;
      }

      if (!participant) return true;
      const boundaryJid = meta.transportJid || toBaileysGroupJid(remoteJid) || remoteJid;
      await sock.groupParticipantsUpdate(boundaryJid, [participant], 'remove');
      this.callbacks.patchStats((prev) => ({
        ...prev,
        groupKicks: prev.groupKicks + 1,
      }));
      this.logger.push(
        'WARN',
        'GROUP',
        `Auto Kick Story Grup mengeksekusi remove pada ${masked} di "${meta.subject}".`
      );
    } catch (err) {
      const reason = err instanceof Error ? err.message : 'Unknown error';
      this.logger.push('WARN', 'GROUP', `Auto Kick Story Grup gagal: ${reason}`);
    }
    return true;
  }

  async handleCalls(sock: WASocket, calls: WACallEvent[]): Promise<void> {
    const config = this.configManager.get();
    for (const call of calls) {
      if (call.status !== 'offer') continue;
      if (this.seenCallIds.has(call.id)) continue;
      this.seenCallIds.add(call.id);
      const masked = maskPhoneNumber(call.from, true);
      if (!config.antiTelpon) {
        this.logger.push('INFO', 'CALL', `Panggilan masuk dari ${masked} (Anti-Telpon OFF).`);
        continue;
      }
      try {
        await sock.rejectCall(call.id, call.from);
        this.callbacks.patchStats((prev) => ({
          ...prev,
          callsRejected: prev.callsRejected + 1,
        }));
        this.logger.push('WARN', 'CALL', `Anti-Telpon menolak panggilan masuk dari ${masked}.`);
      } catch (err) {
        const reason = err instanceof Error ? err.message : 'Unknown error';
        this.logger.push('ERROR', 'CALL', `Gagal menolak panggilan dari ${masked}: ${reason}`);
      }
    }
  }

  private async tryDownloadMedia(
    sock: WASocket,
    msg: WAMessage,
    unwrapped: NonNullable<ReturnType<typeof extractMessageContent>>,
    contentType: string,
    senderJid: string,
    senderLabel: string,
    source: 'STATUS_STORY' | 'VIEW_ONCE',
    traceId?: string,
    obsMeta?: { isPriority?: boolean; source?: string; safeStoryKey?: string }
  ): Promise<{
    outcome: DownloadedMediaOutcome | null;
    transientFailure: boolean;
    nonMedia?: boolean;
    fromCache?: boolean;
  }> {
    const isStory = source === 'STATUS_STORY';
    const logCat = isStory ? 'STORY' : 'VIEW_ONCE';
    const effectiveTraceId = traceId || createStoryTraceId();
    const obsSource = obsMeta?.source || 'story_handler';
    const obsPriority = Boolean(obsMeta?.isPriority);
    const obsStoryKey =
      obsMeta?.safeStoryKey || buildSafeStoryKey(this.botId, msg.key?.id ?? 'unknown');

    let kind: 'IMAGE' | 'VIDEO' | 'AUDIO' | null = null;
    let mimeType = '';
    let caption: string | undefined;
    let ptt: boolean | undefined;
    let gifPlayback: boolean | undefined;

    if (contentType === 'imageMessage' && unwrapped.imageMessage) {
      kind = 'IMAGE';
      mimeType = unwrapped.imageMessage.mimetype || 'image/jpeg';
      caption = unwrapped.imageMessage.caption || undefined;
    } else if (
      (contentType === 'videoMessage' && unwrapped.videoMessage) ||
      (contentType === 'ptvMessage' && unwrapped.ptvMessage)
    ) {
      const vidObj = unwrapped.videoMessage ?? unwrapped.ptvMessage!;
      kind = 'VIDEO';
      mimeType = vidObj.mimetype || 'video/mp4';
      caption = vidObj.caption || undefined;
      gifPlayback = Boolean(vidObj.gifPlayback);
    } else if (contentType === 'audioMessage' && unwrapped.audioMessage) {
      kind = 'AUDIO';
      mimeType = unwrapped.audioMessage.mimetype || 'audio/ogg; codecs=opus';
      ptt = Boolean(unwrapped.audioMessage.ptt);
    } else {
      this.logger.push(
        'INFO',
        logCat,
        `Status/pesan tipe "${contentType}" bukan media foto/video/audio (traceId=${effectiveTraceId}) — dilewati tanpa error.`
      );
      return { outcome: null, transientFailure: false, nonMedia: true };
    }

    const msgId = (msg.key.id || `${Date.now()}`).replace(/[^a-zA-Z0-9_-]/g, '_');
    const existing = this.mediaByIdMap.get(msgId);
    if (existing) {
      const existingAbs = resolveSafeSubpath(
        this.configManager.getDownloadsBaseDir(),
        existing.localRelativePath
      );
      if (fs.existsSync(existingAbs)) {
        const buf = fs.readFileSync(existingAbs);
        if (buf.length > 0) {
          this.logger.push(
            'INFO',
            logCat,
            isStory
              ? formatStoryTraceLog({
                  event: 'STORY_DOWNLOAD_SUCCESS',
                  detail: `Media ditemukan di penyimpanan lokal tipe=${kind} fromCache=true`,
                  traceId: effectiveTraceId,
                  botId: this.botId,
                  storyKey: obsStoryKey,
                  msgId,
                  source: obsSource,
                  priority: obsPriority,
                  state: 'DOWNLOADED',
                  reason: 'cache_hit',
                  extraFields: { tipe: kind, fromCache: true },
                })
              : `Media ditemukan di penyimpanan lokal (traceId=${effectiveTraceId}, msgId=${msgId}, tipe=${kind}, fromCache=true).`
          );
          return {
            outcome: { item: existing, buffer: buf, ptt, gifPlayback },
            transientFailure: false,
            fromCache: true,
          };
        }
      }
    }

    this.logger.push(
      'INFO',
      logCat,
      `${isStory ? '[STORY_DOWNLOAD_STARTED] ' : ''}Unduhan media dimulai (traceId=${effectiveTraceId}, msgId=${msgId}, tipe=${kind}, mime=${mimeType}).`
    );

    const maxAttempts = 3;
    const reuploadFn =
      typeof sock?.updateMediaMessage === 'function'
        ? (m: WAMessage) => sock.updateMediaMessage(m)
        : undefined;

    const activeTrace = getActiveJobTraceContext();
    if (activeTrace?.traceStore) {
      activeTrace.stage = `${source}_DOWNLOAD`;
      activeTrace.traceStore.appendEvent(activeTrace.traceId, {
        eventType: 'PROCESSING',
        stage: `${source}_DOWNLOAD`,
        attempt: activeTrace.attempt,
        attemptId: activeTrace.attemptId,
        message: `Mengunduh media ${kind} (${mimeType})`,
      });
    }

    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      try {
        const buffer = await withScopedBaileysTempWorkspace(
          { feature: 'story-media-download', botId: this.callbacks.botId },
          async () =>
            this.callbacks.downloadMediaFn
              ? await this.callbacks.downloadMediaFn(msg, sock)
              : await downloadMediaMessage(
                  msg,
                  'buffer',
                  {},
                  reuploadFn
                    ? {
                        logger: this.baileysSilentLogger,
                        reuploadRequest: reuploadFn,
                      }
                    : undefined
                )
        );

        if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
          if (attempt < maxAttempts) {
            const waitMs = 180 * attempt;
            if (isStory) {
              this.logger.push(
                'WARN',
                logCat,
                formatStoryTraceLog({
                  event: 'STORY_RETRY_SCHEDULED',
                  detail: `Buffer unduhan kosong percobaan #${attempt}/${maxAttempts} coba ulang ${waitMs}ms`,
                  traceId: effectiveTraceId,
                  botId: this.botId,
                  storyKey: obsStoryKey,
                  msgId,
                  source: obsSource,
                  priority: obsPriority,
                  state: 'RETRYABLE_FAILURE',
                  reason: 'empty_download_buffer',
                  extraFields: { attempt, delayMs: waitMs },
                })
              );
            }
            await new Promise((r) => setTimeout(r, waitMs));
            continue;
          }
          this.logger.push(
            'WARN',
            logCat,
            isStory
              ? formatStoryTraceLog({
                  event: 'STORY_DOWNLOAD_FAILED',
                  detail: `Unduhan media gagal buffer kosong setelah dekripsi tipe=${kind}`,
                  traceId: effectiveTraceId,
                  botId: this.botId,
                  storyKey: obsStoryKey,
                  msgId,
                  source: obsSource,
                  priority: obsPriority,
                  state: 'RETRYABLE_FAILURE',
                  reason: 'empty_buffer',
                  extraFields: { tipe: kind },
                })
              : `Unduhan media gagal (traceId=${effectiveTraceId}, msgId=${msgId}, tipe=${kind}): buffer kosong setelah dekripsi.`
          );
          return { outcome: null, transientFailure: true };
        }

        const rawSenderUser = (senderJid.split('@')[0] ?? 'unknown').split(':')[0] ?? 'unknown';
        const senderDigits = isLidJid(senderJid)
          ? rawSenderUser.replace(/\D/g, '') || 'unknown'
          : normalizePhoneDigits(rawSenderUser) || 'unknown';
        const subFolder =
          source === 'VIEW_ONCE' ? path.join('viewonce', senderDigits) : path.join('status', senderDigits);
        const targetDir = this.configManager.getConfiguredDownloadDir(subFolder);
        const ext = getExtensionFromMime(mimeType, kind);
        const fileName = `${source.toLowerCase()}_${msgId}.${ext}`;
        const absFilePath = resolveSafeSubpath(targetDir, fileName);

        if (!fs.existsSync(absFilePath)) {
          fs.writeFileSync(absFilePath, buffer);
        }

        const sizeLabel = formatBytes(buffer.length);
        const relPath = path.relative(this.configManager.getDownloadsBaseDir(), absFilePath);
        const item: CapturedStatusMedia = {
          id: msgId,
          senderJid,
          senderName: senderLabel,
          kind,
          source,
          fileName,
          mimeType,
          sizeLabel,
          caption,
          capturedAtMs: Date.now(),
          originalTimestampMs: extractEventTimestampMs(msg.messageTimestamp),
          localRelativePath: relPath,
          forwardedToOwner: false,
        };
        this.capturedMedia = [item, ...this.capturedMedia.filter((m) => m.id !== msgId)].slice(
          0,
          MAX_MEDIA_INDEX_ITEMS
        );
        this.rebuildMediaLookup();
        this.saveMediaIndex();

        this.logger.push(
          'INFO',
          logCat,
          isStory
            ? formatStoryTraceLog({
                event: 'STORY_DOWNLOAD_SUCCESS',
                detail: `Unduhan media berhasil tipe=${kind} ukuran=${sizeLabel} mime=${mimeType} file=${fileName}`,
                traceId: effectiveTraceId,
                botId: this.botId,
                storyKey: obsStoryKey,
                msgId,
                source: obsSource,
                priority: obsPriority,
                state: 'DOWNLOADED',
                reason: 'download_ok',
                extraFields: {
                  tipe: kind,
                  ukuran: sizeLabel,
                  mime: mimeType,
                  file: fileName,
                  retryAttempt: attempt > 1 ? attempt : undefined,
                },
              })
            : `Unduhan media berhasil (traceId=${effectiveTraceId}, msgId=${msgId}, tipe=${kind}, ukuran=${sizeLabel}, mime=${mimeType}, file=${fileName}${attempt > 1 ? `, retryAttempt=${attempt}` : ''}).`
        );
        return { outcome: { item, buffer, ptt, gifPlayback }, transientFailure: false };
      } catch (err) {
        const { code, cause } = formatStoryErrorDetails(err);
        const isTransient = isTransientMediaDownloadError(err);
        if (attempt < maxAttempts && isTransient) {
          const waitMs = 180 * attempt;
          this.logger.push(
            'WARN',
            logCat,
            `Unduhan media percobaan #${attempt} gagal sementara (attempt=${attempt}/${maxAttempts}, traceId=${effectiveTraceId}, msgId=${msgId}, tipe=${kind}, errorCode=${code}): ${cause} — mencoba ulang...`
          );
          if (isStory) {
            this.logger.push(
              'INFO',
              logCat,
              formatStoryTraceLog({
                event: 'STORY_RETRY_SCHEDULED',
                detail: `Retry unduhan media dijadwalkan percobaan #${attempt + 1}/${maxAttempts}`,
                traceId: effectiveTraceId,
                botId: this.botId,
                storyKey: obsStoryKey,
                msgId,
                source: obsSource,
                priority: obsPriority,
                state: 'RETRYABLE_FAILURE',
                reason: `transient_download_${code}`,
                extraFields: { attempt, delayMs: waitMs, errorCode: code },
              })
            );
          }
          await new Promise((r) => setTimeout(r, waitMs));
          continue;
        }
        const failState: StoryLifecycleState = isTransient ? 'RETRYABLE_FAILURE' : 'PERMANENT_FAILURE';
        this.logger.push(
          'ERROR',
          logCat,
          isStory
            ? formatStoryTraceLog({
                event: 'STORY_DOWNLOAD_FAILED',
                detail: `Unduhan media gagal tipe=${kind} errorCode=${code}: ${cause}`,
                traceId: effectiveTraceId,
                botId: this.botId,
                storyKey: obsStoryKey,
                msgId,
                source: obsSource,
                priority: obsPriority,
                state: failState,
                reason: isTransient ? `transient_download_${code}` : `permanent_download_${code}`,
                extraFields: { tipe: kind, errorCode: code },
              })
            : `Unduhan media gagal (traceId=${effectiveTraceId}, msgId=${msgId}, tipe=${kind}, errorCode=${code}): ${cause}`
        );
        return { outcome: null, transientFailure: isTransient };
      }
    }
    return { outcome: null, transientFailure: true };
  }

  async postStory(sock: WASocket | null, payload: PostStoryPayload): Promise<PostStoryResult> {
    const lang = this.configManager.get().language;
    const cleanTargets = payload.targetNumbers
      .map((n) => normalizePhoneDigits(n))
      .filter((n) => n.length >= 6);
    const textPart = payload.text.trim();
    const targetSuffix = cleanTargets.length > 0 ? ` | ${cleanTargets.join(', ')}` : '';
    const commandPreview =
      payload.type === 'TEXT'
        ? `#poststory ${textPart}${targetSuffix}`.trim()
        : `#poststory${textPart ? ` ${textPart}` : ''}${targetSuffix} [${payload.type}${
            payload.mediaFileName ? `: ${payload.mediaFileName}` : ''
          }]`;

    if (!sock || !sock.user) {
      throw new Error(
        lang === 'id'
          ? 'WhatsApp belum terhubung. Lakukan Pairing QR / Pairing Code terlebih dahulu.'
          : 'WhatsApp is not connected yet. Pair your device first via QR or Pairing Code.'
      );
    }

    if (payload.type === 'TEXT' && !textPart) {
      throw new Error(
        lang === 'id'
          ? 'Isi teks story wajib diisi untuk Post Story teks.'
          : 'Story text is required for text story posting.'
      );
    }

    if (payload.type !== 'TEXT' && !payload.mediaBase64) {
      throw new Error(
        lang === 'id'
          ? 'Lampiran media (foto/video/audio) wajib dipilih dan dikirim sebagai payload media.'
          : 'Media attachment (image/video/audio) is required.'
      );
    }

    const syncedJids = this.contactManager.getAll().map((c) => c.jid);
    const explicitJids = cleanTargets.map((digits) => `${digits}@s.whatsapp.net`);
    const selfJid = resolveOwnerPrivateChatJid(sock);
    const statusJidList = Array.from(
      new Set([...(explicitJids.length > 0 ? explicitJids : syncedJids), ...(selfJid ? [selfJid] : [])].filter(Boolean))
    );

    if (payload.type === 'TEXT') {
      const sent = await sock.sendMessage(
        'status@broadcast',
        { text: textPart },
        {
          backgroundColor: payload.backgroundColor || '#9C1464',
          font: 1,
          statusJidList,
        }
      );
      this.callbacks.rememberSentId(sent?.key?.id);
    } else {
      const mediaBuf = Buffer.from(payload.mediaBase64!, 'base64');
      await withScopedBaileysTempWorkspace(
        { feature: 'post-story-media-upload', botId: this.callbacks.botId },
        async () => {
          if (payload.type === 'IMAGE') {
            const sent = await sock.sendMessage(
              'status@broadcast',
              {
                image: mediaBuf,
                caption: textPart || undefined,
                mimetype: payload.mediaMimeType || 'image/jpeg',
              },
              { statusJidList }
            );
            this.callbacks.rememberSentId(sent?.key?.id);
          } else if (payload.type === 'VIDEO') {
            const sent = await sock.sendMessage(
              'status@broadcast',
              {
                video: mediaBuf,
                caption: textPart || undefined,
                mimetype: payload.mediaMimeType || 'video/mp4',
              },
              { statusJidList }
            );
            this.callbacks.rememberSentId(sent?.key?.id);
          } else {
            const sent = await sock.sendMessage(
              'status@broadcast',
              {
                audio: mediaBuf,
                mimetype: payload.mediaMimeType || 'audio/mp4',
              },
              { statusJidList }
            );
            this.callbacks.rememberSentId(sent?.key?.id);
          }
        }
      );
    }

    this.callbacks.patchStats((prev) => ({
      ...prev,
      storiesPosted: prev.storiesPosted + 1,
      messagesOut: (prev.messagesOut ?? 0) + 1,
    }));

    const targetDesc =
      cleanTargets.length > 0
        ? `${cleanTargets.length} kontak target`
        : `${statusJidList.length} kontak`;

    this.logger.push(
      'INFO',
      'POST_STORY',
      `Story (${payload.type}) dikirim via Baileys ke status@broadcast (${targetDesc}).`
    );

    return {
      accepted: true,
      isMock: false,
      commandPreview,
      message:
        lang === 'id'
          ? `Story ${payload.type} berhasil dikirim ke WhatsApp (${targetDesc}).`
          : `${payload.type} story successfully posted to WhatsApp (${targetDesc}).`,
    };
  }
}
