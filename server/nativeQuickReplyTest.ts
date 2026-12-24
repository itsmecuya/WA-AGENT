import crypto from 'node:crypto';
import fs from 'node:fs';
import {
  WAProto,
  areJidsSameUser,
  extractMessageContent,
  generateWAMessageFromContent,
  getContentType,
  jidNormalizedUser,
  normalizeMessageContent,
  WAMessageStatus,
  type BinaryNode,
  type WAMessage,
  type WASocket,
  type proto,
} from '@whiskeysockets/baileys';
import {
  InteractiveValidationError,
  buildInteractiveNodes,
  buildNativeInteractiveMessageContent,
  convertNativeFlowButton,
  inferNativeFlowName,
  isGroupOrBroadcastJid,
  validateNativeInteractiveProtobufRoundtrip,
  type NativeFlowButtonInput,
  type NativeFlowMessageInput,
} from './buttonHelper.ts';
import { resolveSafeSubpath } from './configManager.ts';
import { atomicWriteFileWithFsync } from './connectionResilience.ts';
import { maskPhoneNumber, sanitizeLogText, type StructuredBotLogger } from './logger.ts';
import {
  extractCandidateDigits,
  extractJidDigits,
  resolveKeyIdentity,
} from './messageMonitor.ts';

export const NATIVE_QUICK_REPLY_TEST_BODY =
  'WA AGENT Native Quick Reply Test. Silakan tekan salah satu tombol untuk menguji respons bot.';

export const QUICK_REPLY_TEST_BUTTON_PING_ID = 'cuyara_test_ping';
export const QUICK_REPLY_TEST_BUTTON_STATUS_ID = 'cuyara_test_status';

export const ALLOWED_QUICK_REPLY_TEST_BUTTON_IDS = new Set<string>([
  QUICK_REPLY_TEST_BUTTON_PING_ID,
  QUICK_REPLY_TEST_BUTTON_STATUS_ID,
]);

export const QUICK_REPLY_TEST_BUTTONS: ReadonlyArray<{
  type: 'quick_reply';
  displayText: string;
  id: string;
}> = [
  {
    type: 'quick_reply',
    displayText: 'PING',
    id: QUICK_REPLY_TEST_BUTTON_PING_ID,
  },
  {
    type: 'quick_reply',
    displayText: 'STATUS',
    id: QUICK_REPLY_TEST_BUTTON_STATUS_ID,
  },
];

export type QuickReplyDeliveryStage =
  | 'PAYLOAD_BUILT'
  | 'RELAY_ATTEMPTED'
  | 'RELAY_COMPLETED'
  | 'SERVER_ACK_RECEIVED'
  | 'DELIVERY_ACK_RECEIVED'
  | 'NACK_RECEIVED'
  | 'TIMEOUT'
  | 'TEXT_FALLBACK_SENT'
  | 'DELIVERY_UNVERIFIED';

export interface QuickReplyPayloadValidationResult {
  protobufValid: boolean;
  buttonParamsJsonValid: boolean;
  buttonCount: number;
  buttonTypes: string[];
  buttonIds: string[];
  hasMediaHeader: boolean;
  wrappedInViewOnce: boolean;
  additionalNodes: BinaryNode[];
  messageContent: proto.IMessage;
}

export type StrictQuickReplyExtractionResult =
  | {
      kind: 'BUTTON_RESPONSE';
      buttonId: string;
      sourceType:
        | 'interactiveResponseMessage'
        | 'buttonsResponseMessage'
        | 'templateButtonReplyMessage';
      stanzaId: string | null;
      displayText: string;
    }
  | {
      kind: 'MISSING_OR_INVALID_ID';
      sourceType:
        | 'interactiveResponseMessage'
        | 'buttonsResponseMessage'
        | 'templateButtonReplyMessage'
        | 'listResponseMessage';
      stanzaId: string | null;
      reason: string;
    }
  | {
      kind: 'NONE';
    };

export interface QuickReplyTestSessionRecord {
  sentMessageId: string;
  botId: string;
  chatJid: string;
  chatAltJids?: string[];
  senderJid: string;
  senderDigits: string[];
  fromMe: boolean;
  createdAtMs: number;
  respondedButtonIds: string[];
  respondedInboundMessageIds: string[];
}

export interface QuickReplySendOutcome {
  sentMessageId: string | null;
  fallbackMessageId: string | null;
  stages: QuickReplyDeliveryStage[];
  payloadBuilt: boolean;
  relayAttempted: boolean;
  relayCompleted: boolean;
  serverAckReceived: boolean;
  deliveryAckReceived: boolean;
  nackReceived: boolean;
  nackErrorCode?: string;
  timedOut: boolean;
  fallbackCount: number;
  fallbackReason?: string;
  nativeDeliveryConfirmed: boolean;
  deliveryStatus: 'DELIVERY_ACK_RECEIVED' | 'DELIVERY_UNVERIFIED';
  realClientRenderVerified: false;
  lateAckAfterFallback: boolean;
}

export interface QuickReplyInteractionOutcome {
  handled: boolean;
  rejected?: boolean;
  deduplicated?: boolean;
  reason?: string;
  buttonId?: string;
  replyText?: string;
  replyMessageId?: string | null;
  processingMs?: number;
}

interface QuickReplyAttemptTracker {
  messageId: string;
  botId: string;
  maskedChat: string;
  stages: QuickReplyDeliveryStage[];
  payloadBuilt: boolean;
  relayAttempted: boolean;
  relayCompleted: boolean;
  serverAckReceived: boolean;
  deliveryAckReceived: boolean;
  nackReceived: boolean;
  nackErrorCode?: string;
  timedOut: boolean;
  fallbackTriggered: boolean;
  fallbackCount: number;
  fallbackMessageId: string | null;
  fallbackReason?: string;
  lateAckAfterFallback: boolean;
  settled: boolean;
  wakeWaiter?: () => void;
  createdAtMs: number;
}

const DEFAULT_ACK_TIMEOUT_MS = 2000;
const DEFAULT_RELAY_TIMEOUT_MS = 6000;
const MAX_TRACKED_ATTEMPTS = 200;
const MAX_ACTIVE_SESSIONS = 150;
const SESSION_TTL_MS = 24 * 60 * 60 * 1000;

function maskChatForLog(jid: string | null | undefined): string {
  const clean = String(jid ?? '').trim();
  if (!clean) return '-';
  if (clean.endsWith('@lid')) {
    const digits = extractJidDigits(clean);
    return digits.length >= 6 ? `${digits.slice(0, 3)}****${digits.slice(-2)}@lid` : '***@lid';
  }
  const masked = maskPhoneNumber(clean, true);
  return clean.includes('@') ? `${masked}@${clean.split('@')[1]}` : masked;
}

function pushUniqueStage(
  stages: QuickReplyDeliveryStage[],
  stage: QuickReplyDeliveryStage
): void {
  if (!stages.includes(stage)) {
    stages.push(stage);
  }
}

function canonicalChatJid(jid: string | null | undefined): string {
  const raw = String(jid ?? '').trim();
  if (!raw) return '';
  try {
    return jidNormalizedUser(raw);
  } catch {
    return raw;
  }
}

async function withTimeoutGuard<T>(
  promise: Promise<T>,
  timeoutMs: number,
  label: string
): Promise<T> {
  const safeMs =
    typeof timeoutMs === 'number' && Number.isFinite(timeoutMs) && timeoutMs > 0
      ? Math.max(20, Math.floor(timeoutMs))
      : DEFAULT_RELAY_TIMEOUT_MS;
  let timer: ReturnType<typeof setTimeout> | null = null;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          const err = new Error(`${label} timeout after ${safeMs}ms`);
          err.name = 'TimeoutError';
          reject(err);
        }, safeMs);
        if (typeof (timer as { unref?: () => void }).unref === 'function') {
          (timer as { unref: () => void }).unref();
        }
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export function buildDefaultQuickReplyTestInput(): NativeFlowMessageInput {
  return {
    bodyText: NATIVE_QUICK_REPLY_TEST_BODY,
    buttons: QUICK_REPLY_TEST_BUTTONS.map((btn) => ({ ...btn })),
  };
}

/**
 * Strict validator specifically for #testbutton:
 * - Only private chat (non-group, non-broadcast, non-newsletter)
 * - Body text required
 * - NO media header (image/video/document forbidden)
 * - Exactly 2 quick_reply buttons only (no single_select, cta_url, cta_copy, cta_call)
 * - Valid buttonParamsJson & protobuf WAProto.Message encode/decode roundtrip BEFORE relay
 */
export function validateQuickReplyTestPayload(
  remoteJid: string,
  input: NativeFlowMessageInput,
  options?: { wrapViewOnce?: boolean; includeBotNode?: boolean }
): QuickReplyPayloadValidationResult {
  const cleanJid = String(remoteJid ?? '').trim();
  if (!cleanJid || isGroupOrBroadcastJid(cleanJid)) {
    throw new InteractiveValidationError(
      '#testbutton hanya diizinkan pada private chat (bukan grup/broadcast/newsletter).'
    );
  }

  if (!input || typeof input !== 'object') {
    throw new InteractiveValidationError('Payload #testbutton tidak valid.');
  }

  const bodyText = String(input.bodyText ?? '').trim();
  if (!bodyText) {
    throw new InteractiveValidationError('Body text #testbutton tidak boleh kosong.');
  }

  const hasMediaHeader = Boolean(
    input.headerMedia?.imageMessage ||
      input.headerMedia?.videoMessage ||
      input.headerMedia?.documentMessage
  );
  if (hasMediaHeader) {
    throw new InteractiveValidationError(
      '#testbutton tidak mengizinkan media header pada fase uji quick_reply terisolasi.'
    );
  }

  if (!Array.isArray(input.buttons) || input.buttons.length !== 2) {
    throw new InteractiveValidationError(
      '#testbutton wajib berisi tepat 2 tombol quick_reply (PING dan STATUS).'
    );
  }

  const seenIds = new Set<string>();
  const buttonIds: string[] = [];

  for (const btn of input.buttons) {
    if (!btn || typeof btn !== 'object' || btn.type !== 'quick_reply') {
      throw new InteractiveValidationError(
        `Tipe tombol tidak valid untuk #testbutton: hanya quick_reply yang diizinkan.`
      );
    }
    const protoBtn = convertNativeFlowButton(btn);
    let parsedParams: Record<string, unknown>;
    try {
      parsedParams = JSON.parse(protoBtn.buttonParamsJson) as Record<string, unknown>;
    } catch {
      throw new InteractiveValidationError('buttonParamsJson quick_reply bukan JSON yang valid.');
    }
    const paramDisplay = String(parsedParams.display_text ?? '').trim();
    const paramId = String(parsedParams.id ?? '').trim();
    if (!paramDisplay || !paramId) {
      throw new InteractiveValidationError(
        'buttonParamsJson quick_reply wajib berisi display_text dan id yang valid.'
      );
    }
    if (!ALLOWED_QUICK_REPLY_TEST_BUTTON_IDS.has(paramId)) {
      throw new InteractiveValidationError(
        `ID tombol quick_reply tidak masuk allowlist #testbutton: ${paramId}`
      );
    }
    if (seenIds.has(paramId)) {
      throw new InteractiveValidationError(`ID tombol quick_reply duplikat: ${paramId}`);
    }
    seenIds.add(paramId);
    buttonIds.push(paramId);
  }

  const wrapViewOnce = options?.wrapViewOnce === true;
  const includeBotNode = options?.includeBotNode === true;
  const messageContent = buildNativeInteractiveMessageContent(input, {
    wrapViewOnce,
    strictCompatibility: true,
    messageVersion: 1,
  });

  const roundtrip = validateNativeInteractiveProtobufRoundtrip(
    messageContent,
    input.buttons.length
  );
  const decoded = WAProto.Message.decode(WAProto.Message.encode(messageContent).finish());
  const normalized = normalizeMessageContent(decoded);
  const decodedButtons = normalized?.interactiveMessage?.nativeFlowMessage?.buttons ?? [];

  if (!roundtrip.protobufValid || !roundtrip.buttonParamsJsonValid || decodedButtons.length !== 2) {
    throw new InteractiveValidationError(
      'Validasi protobuf encode/decode interactiveMessage.nativeFlowMessage gagal.'
    );
  }

  for (const decodedBtn of decodedButtons) {
    if (decodedBtn.name !== 'quick_reply') {
      throw new InteractiveValidationError(
        `Protobuf decode menghasilkan tombol non-quick_reply: ${String(decodedBtn.name)}`
      );
    }
    let decodedParams: Record<string, unknown>;
    try {
      decodedParams = JSON.parse(String(decodedBtn.buttonParamsJson ?? '')) as Record<
        string,
        unknown
      >;
    } catch {
      throw new InteractiveValidationError(
        'buttonParamsJson hasil decode protobuf bukan JSON valid.'
      );
    }
    const decodedId = String(decodedParams.id ?? '').trim();
    const decodedDisplay = String(decodedParams.display_text ?? '').trim();
    if (!decodedId || !decodedDisplay || !ALLOWED_QUICK_REPLY_TEST_BUTTON_IDS.has(decodedId)) {
      throw new InteractiveValidationError(
        'Isi buttonParamsJson hasil decode protobuf tidak sesuai allowlist #testbutton.'
      );
    }
  }

  const additionalNodes = buildInteractiveNodes(cleanJid, {
    includeBotNode,
    nativeFlowName: inferNativeFlowName(input.buttons),
  });

  return {
    protobufValid: true,
    buttonParamsJsonValid: true,
    buttonCount: decodedButtons.length,
    buttonTypes: decodedButtons.map((b) => String(b.name)),
    buttonIds,
    hasMediaHeader: false,
    wrappedInViewOnce: wrapViewOnce,
    additionalNodes,
    messageContent,
  };
}

/**
 * Strict extraction of real WhatsApp button clicks.
 * NEVER falls back to caption/body text when button ID is missing.
 */
export function extractStrictQuickReplyResponse(
  rawMessage: proto.IMessage | null | undefined
): StrictQuickReplyExtractionResult {
  if (!rawMessage) return { kind: 'NONE' };

  let candidate: proto.IMessage | null | undefined = rawMessage;
  for (let depth = 0; depth < 6 && candidate; depth += 1) {
    if (candidate.deviceSentMessage?.message) {
      candidate = candidate.deviceSentMessage.message;
      continue;
    }
    const nextExtracted = extractMessageContent(candidate);
    if (nextExtracted && nextExtracted !== candidate) {
      candidate = nextExtracted;
      continue;
    }
    break;
  }
  const unwrapped = candidate;
  if (!unwrapped) return { kind: 'NONE' };
  const contentType = getContentType(unwrapped);

  if ((contentType === 'interactiveResponseMessage' || unwrapped.interactiveResponseMessage) && unwrapped.interactiveResponseMessage) {
    const resp = unwrapped.interactiveResponseMessage;
    const stanzaId = String(resp.contextInfo?.stanzaId ?? '').trim() || null;
    const paramsRaw = String(resp.nativeFlowResponseMessage?.paramsJson ?? '').trim();
    if (!paramsRaw) {
      return {
        kind: 'MISSING_OR_INVALID_ID',
        sourceType: 'interactiveResponseMessage',
        stanzaId,
        reason: 'missing_native_flow_params_json',
      };
    }
    try {
      const parsed = JSON.parse(paramsRaw) as Record<string, unknown>;
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        return {
          kind: 'MISSING_OR_INVALID_ID',
          sourceType: 'interactiveResponseMessage',
          stanzaId,
          reason: 'invalid_native_flow_params_object',
        };
      }
      const buttonId = String(
        parsed.id ??
          parsed.selectedId ??
          parsed.selected_id ??
          parsed.selected_button_id ??
          parsed.selectedRowId ??
          parsed.selected_row_id ??
          ''
      ).trim();
      if (!buttonId) {
        return {
          kind: 'MISSING_OR_INVALID_ID',
          sourceType: 'interactiveResponseMessage',
          stanzaId,
          reason: 'missing_button_id_in_params_json',
        };
      }
      const displayText = String(
        parsed.displayText ?? parsed.display_text ?? parsed.title ?? resp.body?.text ?? buttonId
      ).trim();
      return {
        kind: 'BUTTON_RESPONSE',
        buttonId,
        sourceType: 'interactiveResponseMessage',
        stanzaId,
        displayText: displayText || buttonId,
      };
    } catch {
      return {
        kind: 'MISSING_OR_INVALID_ID',
        sourceType: 'interactiveResponseMessage',
        stanzaId,
        reason: 'malformed_native_flow_params_json',
      };
    }
  }

  if ((contentType === 'buttonsResponseMessage' || unwrapped.buttonsResponseMessage) && unwrapped.buttonsResponseMessage) {
    const resp = unwrapped.buttonsResponseMessage;
    const stanzaId = String(resp.contextInfo?.stanzaId ?? '').trim() || null;
    const buttonId = String(resp.selectedButtonId ?? '').trim();
    if (!buttonId) {
      return {
        kind: 'MISSING_OR_INVALID_ID',
        sourceType: 'buttonsResponseMessage',
        stanzaId,
        reason: 'missing_selected_button_id',
      };
    }
    return {
      kind: 'BUTTON_RESPONSE',
      buttonId,
      sourceType: 'buttonsResponseMessage',
      stanzaId,
      displayText: String(resp.selectedDisplayText ?? '').trim() || buttonId,
    };
  }

  if ((contentType === 'templateButtonReplyMessage' || unwrapped.templateButtonReplyMessage) && unwrapped.templateButtonReplyMessage) {
    const resp = unwrapped.templateButtonReplyMessage;
    const stanzaId = String(resp.contextInfo?.stanzaId ?? '').trim() || null;
    const buttonId = String(resp.selectedId ?? '').trim();
    if (!buttonId) {
      return {
        kind: 'MISSING_OR_INVALID_ID',
        sourceType: 'templateButtonReplyMessage',
        stanzaId,
        reason: 'missing_template_selected_id',
      };
    }
    return {
      kind: 'BUTTON_RESPONSE',
      buttonId,
      sourceType: 'templateButtonReplyMessage',
      stanzaId,
      displayText: String(resp.selectedDisplayText ?? '').trim() || buttonId,
    };
  }

  if ((contentType === 'listResponseMessage' || unwrapped.listResponseMessage) && unwrapped.listResponseMessage) {
    const resp = unwrapped.listResponseMessage;
    const stanzaId = String(resp.contextInfo?.stanzaId ?? '').trim() || null;
    return {
      kind: 'MISSING_OR_INVALID_ID',
      sourceType: 'listResponseMessage',
      stanzaId,
      reason: 'list_response_not_allowed_for_quick_reply_test',
    };
  }

  return { kind: 'NONE' };
}

function formatDurationShort(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return `${h}h ${m}m ${s}s`;
}

export class NativeQuickReplyTestController {
  private readonly botId: string;
  private readonly sessionsPath: string;
  private readonly logger: StructuredBotLogger;
  private readonly rememberSentId: (id: string | undefined | null) => void;
  private readonly ackTimeoutMs: number;
  private readonly relayTimeoutMs: number;

  private readonly activeSessions = new Map<string, QuickReplyTestSessionRecord>();
  private readonly attemptsByMessageId = new Map<string, QuickReplyAttemptTracker>();
  private readonly processedInboundIds = new Set<string>();
  private readonly activeWaitTimers = new Set<ReturnType<typeof setTimeout>>();

  private ignoredForeignAckCount = 0;

  constructor(options: {
    storageRootDir: string;
    botId: string;
    logger: StructuredBotLogger;
    rememberSentId: (id: string | undefined | null) => void;
    ackTimeoutMs?: number;
    relayTimeoutMs?: number;
  }) {
    this.botId = options.botId;
    this.sessionsPath = resolveSafeSubpath(
      options.storageRootDir,
      'native-quick-reply-sessions.json'
    );
    this.logger = options.logger;
    this.rememberSentId = options.rememberSentId;
    this.ackTimeoutMs = Math.max(20, options.ackTimeoutMs ?? DEFAULT_ACK_TIMEOUT_MS);
    this.relayTimeoutMs = Math.max(50, options.relayTimeoutMs ?? DEFAULT_RELAY_TIMEOUT_MS);
    this.loadSessionsFromDisk();
  }

  private loadSessionsFromDisk(): void {
    try {
      if (!fs.existsSync(this.sessionsPath)) return;
      const raw = fs.readFileSync(this.sessionsPath, 'utf8');
      const parsed = JSON.parse(raw) as unknown;
      if (!Array.isArray(parsed)) return;
      const now = Date.now();
      let droppedInvalidOrExpired = false;
      for (const item of parsed) {
        if (!item || typeof item !== 'object' || Array.isArray(item)) {
          droppedInvalidOrExpired = true;
          continue;
        }
        const rec = item as Record<string, unknown>;
        const sentMessageId =
          typeof rec.sentMessageId === 'string' ? rec.sentMessageId.trim() : '';
        const rawChatJid = typeof rec.chatJid === 'string' ? rec.chatJid.trim() : '';
        const chatJid = canonicalChatJid(rawChatJid);
        const createdAtMs =
          typeof rec.createdAtMs === 'number' && Number.isFinite(rec.createdAtMs)
            ? rec.createdAtMs
            : NaN;

        if (
          !sentMessageId ||
          !chatJid ||
          isGroupOrBroadcastJid(chatJid) ||
          !Number.isFinite(createdAtMs) ||
          createdAtMs <= 0 ||
          createdAtMs > now + 60_000 ||
          now - createdAtMs > SESSION_TTL_MS
        ) {
          droppedInvalidOrExpired = true;
          continue;
        }

        const senderDigits = Array.isArray(rec.senderDigits)
          ? rec.senderDigits
              .filter((d): d is string => typeof d === 'string')
              .map((d) => d.replace(/\D/g, ''))
              .filter((d) => d.length >= 6 && d.length <= 20)
          : [];
        const respondedButtonIds = Array.isArray(rec.respondedButtonIds)
          ? rec.respondedButtonIds
              .filter((b): b is string => typeof b === 'string')
              .map((b) => b.trim())
              .filter((b) => ALLOWED_QUICK_REPLY_TEST_BUTTON_IDS.has(b))
          : [];
        const respondedInboundMessageIds = Array.isArray(rec.respondedInboundMessageIds)
          ? rec.respondedInboundMessageIds
              .filter((m): m is string => typeof m === 'string')
              .map((m) => m.trim())
              .filter(Boolean)
              .slice(-50)
          : [];

        const chatAltJids = Array.isArray(rec.chatAltJids)
          ? rec.chatAltJids
              .filter((j): j is string => typeof j === 'string')
              .map((j) => canonicalChatJid(j))
              .filter(Boolean)
          : undefined;
        this.activeSessions.set(sentMessageId, {
          sentMessageId,
          botId:
            typeof rec.botId === 'string' && rec.botId.trim()
              ? rec.botId.trim()
              : this.botId,
          chatJid,
          ...(chatAltJids && chatAltJids.length > 0 ? { chatAltJids } : {}),
          senderJid:
            typeof rec.senderJid === 'string' ? canonicalChatJid(rec.senderJid) : '',
          senderDigits,
          fromMe: rec.fromMe === true,
          createdAtMs,
          respondedButtonIds,
          respondedInboundMessageIds,
        });
      }
      this.pruneSessions();
      if (droppedInvalidOrExpired) {
        this.saveSessionsToDisk();
      }
    } catch {
      // Ignore corrupt session cache safely; start empty.
    }
  }

  private saveSessionsToDisk(): void {
    try {
      const list = Array.from(this.activeSessions.values()).slice(-MAX_ACTIVE_SESSIONS);
      atomicWriteFileWithFsync(this.sessionsPath, JSON.stringify(list, null, 2));
    } catch {
      // Non-fatal persistence error; in-memory state remains authoritative.
    }
  }

  private logDiag(
    severity: 'INFO' | 'WARN' | 'ERROR' | 'SUCCESS',
    fields: Record<string, string | number | boolean | undefined>
  ): void {
    const parts = Object.entries(fields)
      .filter(([, v]) => v !== undefined)
      .map(([k, v]) => `${k}=${String(v)}`);
    this.logger.push(
      severity,
      'COMMAND',
      sanitizeLogText(`[NATIVE_QUICK_REPLY_TEST] ${parts.join(' ')}`)
    );
  }

  private pruneAttempts(): void {
    while (this.attemptsByMessageId.size > MAX_TRACKED_ATTEMPTS) {
      const oldest = this.attemptsByMessageId.keys().next().value;
      if (!oldest) break;
      this.attemptsByMessageId.delete(oldest);
    }
  }

  private pruneSessions(): void {
    const now = Date.now();
    for (const [id, rec] of this.activeSessions) {
      if (now - rec.createdAtMs > SESSION_TTL_MS) {
        this.activeSessions.delete(id);
      }
    }
    while (this.activeSessions.size > MAX_ACTIVE_SESSIONS) {
      const oldest = this.activeSessions.keys().next().value;
      if (!oldest) break;
      this.activeSessions.delete(oldest);
    }
  }

  getAttemptSnapshot(messageId: string): Readonly<QuickReplyAttemptTracker> | null {
    return this.attemptsByMessageId.get(messageId) ?? null;
  }

  getIgnoredForeignAckCount(): number {
    return this.ignoredForeignAckCount;
  }

  getPendingWaitersCount(): number {
    return this.activeWaitTimers.size;
  }

  getActiveSessionCount(): number {
    return this.activeSessions.size;
  }

  getDiagnosticsSnapshot(): { activeSessions: number; respondedButtonsTotal: number } {
    this.pruneSessions();
    let respondedButtonsTotal = 0;
    for (const sess of this.activeSessions.values()) {
      respondedButtonsTotal += sess.respondedButtonIds.length;
    }
    return {
      activeSessions: this.activeSessions.size,
      respondedButtonsTotal,
    };
  }

  /**
   * Aborts pending ACK timers on socket dispose / disconnect / reconnect.
   * Active button-response sessions remain persisted so button clicks survive reconnects.
   */
  abortPendingAckWaiters(reason = 'socket_disposed'): void {
    for (const timer of this.activeWaitTimers) {
      clearTimeout(timer);
    }
    this.activeWaitTimers.clear();
    for (const tracker of this.attemptsByMessageId.values()) {
      if (!tracker.settled) {
        tracker.settled = true;
        tracker.timedOut = true;
        pushUniqueStage(tracker.stages, 'TIMEOUT');
        pushUniqueStage(tracker.stages, 'DELIVERY_UNVERIFIED');
        tracker.fallbackReason = tracker.fallbackReason || reason;
        tracker.wakeWaiter?.();
      }
    }
  }

  /**
   * Records Baileys `messages.update` status / NACK updates strictly matched by `messageId`.
   */
  recordAckUpdate(
    messageId: string | undefined | null,
    update: { status?: number | null; errorCode?: string }
  ): boolean {
    const id = String(messageId ?? '').trim();
    if (!id) return false;
    const tracker = this.attemptsByMessageId.get(id);
    if (!tracker) {
      this.ignoredForeignAckCount += 1;
      return false;
    }

    const statusNum = typeof update.status === 'number' ? update.status : undefined;
    const isError = statusNum === WAMessageStatus.ERROR || Boolean(update.errorCode);

    if (tracker.fallbackTriggered) {
      tracker.lateAckAfterFallback = true;
      if (isError) {
        tracker.nackReceived = true;
        tracker.nackErrorCode = update.errorCode || tracker.nackErrorCode || 'SERVER_ERROR';
        pushUniqueStage(tracker.stages, 'NACK_RECEIVED');
      } else if (typeof statusNum === 'number' && statusNum >= WAMessageStatus.DELIVERY_ACK) {
        tracker.serverAckReceived = true;
        tracker.deliveryAckReceived = true;
        pushUniqueStage(tracker.stages, 'SERVER_ACK_RECEIVED');
        pushUniqueStage(tracker.stages, 'DELIVERY_ACK_RECEIVED');
      } else if (typeof statusNum === 'number' && statusNum >= WAMessageStatus.SERVER_ACK) {
        tracker.serverAckReceived = true;
        pushUniqueStage(tracker.stages, 'SERVER_ACK_RECEIVED');
      }
      this.logDiag('WARN', {
        event: 'LATE_ACK_AFTER_FALLBACK',
        bot_id: this.botId,
        chat: tracker.maskedChat,
        msg_id: id,
        fallback_count: tracker.fallbackCount,
        nack: tracker.nackReceived,
        server_ack: tracker.serverAckReceived,
        delivery_ack: tracker.deliveryAckReceived,
        real_client_render_verified: false,
      });
      return true;
    }

    if (isError) {
      tracker.nackReceived = true;
      tracker.nackErrorCode = update.errorCode || 'SERVER_ERROR';
      pushUniqueStage(tracker.stages, 'NACK_RECEIVED');
      tracker.settled = true;
      tracker.wakeWaiter?.();
      return true;
    }

    if (typeof statusNum === 'number' && statusNum >= WAMessageStatus.SERVER_ACK) {
      tracker.serverAckReceived = true;
      pushUniqueStage(tracker.stages, 'SERVER_ACK_RECEIVED');
    }
    if (typeof statusNum === 'number' && statusNum >= WAMessageStatus.DELIVERY_ACK) {
      tracker.deliveryAckReceived = true;
      pushUniqueStage(tracker.stages, 'DELIVERY_ACK_RECEIVED');
      tracker.settled = true;
      tracker.wakeWaiter?.();
    }
    return true;
  }

  /**
   * Records Baileys `message-receipt.update` delivery receipts strictly matched by `messageId`.
   */
  recordReceiptUpdate(messageId: string | undefined | null): boolean {
    const id = String(messageId ?? '').trim();
    if (!id) return false;
    const tracker = this.attemptsByMessageId.get(id);
    if (!tracker) {
      this.ignoredForeignAckCount += 1;
      return false;
    }
    if (tracker.fallbackTriggered) {
      tracker.lateAckAfterFallback = true;
      tracker.serverAckReceived = true;
      tracker.deliveryAckReceived = true;
      pushUniqueStage(tracker.stages, 'SERVER_ACK_RECEIVED');
      pushUniqueStage(tracker.stages, 'DELIVERY_ACK_RECEIVED');
      this.logDiag('WARN', {
        event: 'LATE_RECEIPT_AFTER_FALLBACK',
        bot_id: this.botId,
        chat: tracker.maskedChat,
        msg_id: id,
        fallback_count: tracker.fallbackCount,
        real_client_render_verified: false,
      });
      return true;
    }
    tracker.serverAckReceived = true;
    tracker.deliveryAckReceived = true;
    pushUniqueStage(tracker.stages, 'SERVER_ACK_RECEIVED');
    pushUniqueStage(tracker.stages, 'DELIVERY_ACK_RECEIVED');
    tracker.settled = true;
    tracker.wakeWaiter?.();
    return true;
  }

  private async sendSingleTextFallback(
    sock: WASocket,
    remoteJid: string,
    quoted: WAMessage | undefined,
    tracker: QuickReplyAttemptTracker | null,
    reason: string
  ): Promise<string | null> {
    if (tracker) {
      if (tracker.fallbackTriggered) {
        return tracker.fallbackMessageId;
      }
      tracker.fallbackTriggered = true;
      tracker.fallbackReason = reason;
      pushUniqueStage(tracker.stages, 'DELIVERY_UNVERIFIED');
    }

    const cleanReason = sanitizeLogText(reason || 'delivery_unverified');
    const fallbackText = [
      '⚠️ *WA AGENT Native Quick Reply Test*',
      'Pengiriman tombol Quick Reply tidak memperoleh konfirmasi delivery dari WhatsApp.',
      '',
      `• Status: *DELIVERY_UNVERIFIED* (real_client_render_verified=false)`,
      `• Alasan: ${cleanReason}`,
      '• Pilihan menu teks (balas angka atau ketik perintah):',
      '  1. *PING* → `#ping`',
      '  2. *STATUS* → `#status`',
    ].join('\n');

    const sent = await sock.sendMessage(
      remoteJid,
      { text: fallbackText },
      quoted ? { quoted } : undefined
    );
    const fbId = sent?.key?.id ?? null;
    if (fbId) {
      this.rememberSentId(fbId);
    }
    if (tracker) {
      tracker.fallbackCount += 1;
      tracker.fallbackMessageId = fbId;
      pushUniqueStage(tracker.stages, 'TEXT_FALLBACK_SENT');
    }
    return fbId;
  }

  async sendTestMessage(
    sock: WASocket,
    params: {
      remoteJid: string;
      inboundMsg: WAMessage;
      payloadInput?: NativeFlowMessageInput;
      ackTimeoutMs?: number;
      relayTimeoutMs?: number;
      wrapViewOnce?: boolean;
      includeBotNode?: boolean;
    }
  ): Promise<QuickReplySendOutcome> {
    const startMs = Date.now();
    const cleanJid = String(params.remoteJid ?? '').trim();
    const maskedChat = maskChatForLog(cleanJid);
    const stages: QuickReplyDeliveryStage[] = [];

    if (!cleanJid || isGroupOrBroadcastJid(cleanJid)) {
      throw new InteractiveValidationError(
        '#testbutton hanya diizinkan pada private chat (bukan grup/broadcast/newsletter).'
      );
    }

    if (typeof sock?.relayMessage !== 'function') {
      throw new Error('Socket Baileys tidak mendukung relayMessage untuk #testbutton.');
    }

    const payloadInput = params.payloadInput ?? buildDefaultQuickReplyTestInput();
    const validation = validateQuickReplyTestPayload(cleanJid, payloadInput, {
      wrapViewOnce: params.wrapViewOnce ?? false,
      includeBotNode: params.includeBotNode ?? false,
    });
    pushUniqueStage(stages, 'PAYLOAD_BUILT');

    const userJid = sock.user?.id || `${crypto.randomUUID()}@s.whatsapp.net`;
    const waMsg = generateWAMessageFromContent(cleanJid, validation.messageContent, {
      userJid,
      ...(params.inboundMsg?.message ? { quoted: params.inboundMsg } : {}),
    });
    const messageId = waMsg.key?.id ?? crypto.randomUUID();
    this.rememberSentId(messageId);

    const tracker: QuickReplyAttemptTracker = {
      messageId,
      botId: this.botId,
      maskedChat,
      stages: [...stages],
      payloadBuilt: true,
      relayAttempted: false,
      relayCompleted: false,
      serverAckReceived: false,
      deliveryAckReceived: false,
      nackReceived: false,
      timedOut: false,
      fallbackTriggered: false,
      fallbackCount: 0,
      fallbackMessageId: null,
      lateAckAfterFallback: false,
      settled: false,
      createdAtMs: Date.now(),
    };
    // Register ACK tracker BEFORE calling relayMessage so synchronous or fast ACKs/NACKs correlate properly.
    this.attemptsByMessageId.set(messageId, tracker);
    this.pruneAttempts();

    // Persist session immediately bound to (sentMessageId, chatJid, senderIdentity)
    const senderIdentity = await resolveKeyIdentity(sock, params.inboundMsg.key, cleanJid);
    const canonChat = canonicalChatJid(cleanJid);
    const chatAltJids = Array.from(
      new Set(
        [
          params.inboundMsg.key.remoteJid,
          params.inboundMsg.key.remoteJidAlt,
          params.inboundMsg.key.participant,
          params.inboundMsg.key.participantAlt,
          ...senderIdentity.pnJids,
          ...senderIdentity.lidJids,
        ]
          .map((j) => canonicalChatJid(j))
          .filter((j) => Boolean(j) && j !== canonChat && !isGroupOrBroadcastJid(j))
      )
    );
    const senderJid = canonicalChatJid(
      params.inboundMsg.key.participant || params.inboundMsg.key.remoteJid || cleanJid
    );
    const senderDigits = Array.from(
      new Set([
        ...senderIdentity.digits,
        ...extractCandidateDigits(params.inboundMsg.key),
      ])
    );
    this.activeSessions.set(messageId, {
      sentMessageId: messageId,
      botId: this.botId,
      chatJid: canonChat,
      ...(chatAltJids.length > 0 ? { chatAltJids } : {}),
      senderJid,
      senderDigits,
      fromMe: Boolean(params.inboundMsg.key.fromMe),
      createdAtMs: Date.now(),
      respondedButtonIds: [],
      respondedInboundMessageIds: [],
    });
    this.pruneSessions();
    this.saveSessionsToDisk();

    this.logDiag('INFO', {
      event: 'PAYLOAD_BUILT',
      bot_id: this.botId,
      chat: maskedChat,
      msg_id: messageId,
      payload_valid: validation.protobufValid && validation.buttonParamsJsonValid,
      buttons: validation.buttonIds.join(','),
      real_client_render_verified: false,
    });

    tracker.relayAttempted = true;
    pushUniqueStage(tracker.stages, 'RELAY_ATTEMPTED');

    const relayTimeout = params.relayTimeoutMs ?? this.relayTimeoutMs;
    try {
      await withTimeoutGuard(
        sock.relayMessage(cleanJid, waMsg.message!, {
          messageId,
          additionalNodes: validation.additionalNodes,
        }),
        relayTimeout,
        'relayMessage(#testbutton)'
      );
      tracker.relayCompleted = true;
      pushUniqueStage(tracker.stages, 'RELAY_COMPLETED');
      this.logDiag('INFO', {
        event: 'RELAY_COMPLETED',
        bot_id: this.botId,
        chat: maskedChat,
        msg_id: messageId,
        relay_attempted: true,
        relay_completed: true,
        real_client_render_verified: false,
      });
    } catch (relayErr) {
      const reason = sanitizeLogText(
        relayErr instanceof Error ? relayErr.message : 'relay_failed'
      );
      if (relayErr instanceof Error && relayErr.name === 'TimeoutError') {
        tracker.timedOut = true;
        pushUniqueStage(tracker.stages, 'TIMEOUT');
      }
      tracker.settled = true;
      if (tracker.fallbackReason === 'socket_disposed') {
        pushUniqueStage(tracker.stages, 'DELIVERY_UNVERIFIED');
      } else {
        await this.sendSingleTextFallback(sock, cleanJid, params.inboundMsg, tracker, reason);
      }
      this.logDiag('WARN', {
        event:
          tracker.fallbackReason === 'socket_disposed'
            ? 'ABORTED_ON_SOCKET_DISPOSE'
            : 'RELAY_FAILED_FALLBACK_SENT',
        bot_id: this.botId,
        chat: maskedChat,
        msg_id: messageId,
        fallback_msg_id: tracker.fallbackMessageId || '-',
        fallback_reason: tracker.fallbackReason || reason,
        fallback_count: tracker.fallbackCount,
        delivery_status: 'DELIVERY_UNVERIFIED',
        processing_ms: Date.now() - startMs,
        real_client_render_verified: false,
      });
      return {
        sentMessageId: messageId,
        fallbackMessageId: tracker.fallbackMessageId,
        stages: [...tracker.stages],
        payloadBuilt: tracker.payloadBuilt,
        relayAttempted: tracker.relayAttempted,
        relayCompleted: tracker.relayCompleted,
        serverAckReceived: tracker.serverAckReceived,
        deliveryAckReceived: tracker.deliveryAckReceived,
        nackReceived: tracker.nackReceived,
        nackErrorCode: tracker.nackErrorCode,
        timedOut: tracker.timedOut,
        fallbackCount: tracker.fallbackCount,
        fallbackReason: tracker.fallbackReason,
        nativeDeliveryConfirmed: false,
        deliveryStatus: 'DELIVERY_UNVERIFIED',
        realClientRenderVerified: false,
        lateAckAfterFallback: tracker.lateAckAfterFallback,
      };
    }

    // Wait for explicit DELIVERY_ACK / receipt or NACK (relay resolving alone is NOT delivery proof!)
    const waitMs = Math.max(20, params.ackTimeoutMs ?? this.ackTimeoutMs);
    if (!tracker.deliveryAckReceived && !tracker.nackReceived && !tracker.settled) {
      await new Promise<void>((resolve) => {
        let done = false;
        let timer: ReturnType<typeof setTimeout> | null = null;
        const finish = () => {
          if (done) return;
          done = true;
          if (timer) {
            clearTimeout(timer);
            this.activeWaitTimers.delete(timer);
            timer = null;
          }
          tracker.wakeWaiter = undefined;
          resolve();
        };
        tracker.wakeWaiter = finish;
        if (tracker.deliveryAckReceived || tracker.nackReceived || tracker.settled) {
          finish();
          return;
        }
        timer = setTimeout(() => {
          if (!tracker.deliveryAckReceived && !tracker.nackReceived && !tracker.settled) {
            tracker.timedOut = true;
            tracker.settled = true;
            pushUniqueStage(tracker.stages, 'TIMEOUT');
          }
          finish();
        }, waitMs);
        this.activeWaitTimers.add(timer);
      });
    }

    if (tracker.deliveryAckReceived && !tracker.nackReceived) {
      this.logDiag('INFO', {
        event: 'DELIVERY_ACK_RECEIVED',
        bot_id: this.botId,
        chat: maskedChat,
        msg_id: messageId,
        server_ack: tracker.serverAckReceived,
        delivery_ack: true,
        delivery_status: 'DELIVERY_ACK_RECEIVED',
        processing_ms: Date.now() - startMs,
        real_client_render_verified: false,
      });
      return {
        sentMessageId: messageId,
        fallbackMessageId: null,
        stages: [...tracker.stages],
        payloadBuilt: tracker.payloadBuilt,
        relayAttempted: tracker.relayAttempted,
        relayCompleted: tracker.relayCompleted,
        serverAckReceived: tracker.serverAckReceived,
        deliveryAckReceived: true,
        nackReceived: false,
        timedOut: false,
        fallbackCount: 0,
        nativeDeliveryConfirmed: true,
        deliveryStatus: 'DELIVERY_ACK_RECEIVED',
        realClientRenderVerified: false,
        lateAckAfterFallback: tracker.lateAckAfterFallback,
      };
    }

    if (tracker.fallbackReason === 'socket_disposed') {
      pushUniqueStage(tracker.stages, 'DELIVERY_UNVERIFIED');
      this.logDiag('WARN', {
        event: 'ABORTED_ON_SOCKET_DISPOSE',
        bot_id: this.botId,
        chat: maskedChat,
        msg_id: messageId,
        fallback_count: tracker.fallbackCount,
        delivery_status: 'DELIVERY_UNVERIFIED',
        processing_ms: Date.now() - startMs,
        real_client_render_verified: false,
      });
      return {
        sentMessageId: messageId,
        fallbackMessageId: tracker.fallbackMessageId,
        stages: [...tracker.stages],
        payloadBuilt: tracker.payloadBuilt,
        relayAttempted: tracker.relayAttempted,
        relayCompleted: tracker.relayCompleted,
        serverAckReceived: tracker.serverAckReceived,
        deliveryAckReceived: tracker.deliveryAckReceived,
        nackReceived: tracker.nackReceived,
        nackErrorCode: tracker.nackErrorCode,
        timedOut: tracker.timedOut,
        fallbackCount: tracker.fallbackCount,
        fallbackReason: tracker.fallbackReason,
        nativeDeliveryConfirmed: false,
        deliveryStatus: 'DELIVERY_UNVERIFIED',
        realClientRenderVerified: false,
        lateAckAfterFallback: tracker.lateAckAfterFallback,
      };
    }

    const fallbackReason = tracker.nackReceived
      ? `server_nack_${tracker.nackErrorCode || 'ERROR'}`
      : tracker.serverAckReceived
        ? 'server_ack_without_delivery_proof'
        : tracker.timedOut
          ? 'delivery_ack_timeout'
          : tracker.fallbackReason || 'delivery_unverified';

    await this.sendSingleTextFallback(sock, cleanJid, params.inboundMsg, tracker, fallbackReason);

    this.logDiag('WARN', {
      event: 'DELIVERY_UNVERIFIED_FALLBACK_SENT',
      bot_id: this.botId,
      chat: maskedChat,
      msg_id: messageId,
      fallback_msg_id: tracker.fallbackMessageId || '-',
      server_ack: tracker.serverAckReceived,
      delivery_ack: tracker.deliveryAckReceived,
      nack: tracker.nackReceived,
      timed_out: tracker.timedOut,
      fallback_reason: fallbackReason,
      fallback_count: tracker.fallbackCount,
      delivery_status: 'DELIVERY_UNVERIFIED',
      processing_ms: Date.now() - startMs,
      real_client_render_verified: false,
    });

    return {
      sentMessageId: messageId,
      fallbackMessageId: tracker.fallbackMessageId,
      stages: [...tracker.stages],
      payloadBuilt: tracker.payloadBuilt,
      relayAttempted: tracker.relayAttempted,
      relayCompleted: tracker.relayCompleted,
      serverAckReceived: tracker.serverAckReceived,
      deliveryAckReceived: tracker.deliveryAckReceived,
      nackReceived: tracker.nackReceived,
      nackErrorCode: tracker.nackErrorCode,
      timedOut: tracker.timedOut,
      fallbackCount: tracker.fallbackCount,
      fallbackReason,
      nativeDeliveryConfirmed: false,
      deliveryStatus: 'DELIVERY_UNVERIFIED',
      realClientRenderVerified: false,
      lateAckAfterFallback: tracker.lateAckAfterFallback,
    };
  }

  private findAuthorizedSession(
    chatJid: string,
    stanzaId: string | null,
    inboundSenderDigits: string[] = [],
    inboundCandidateJids: string[] = []
  ): { session: QuickReplyTestSessionRecord | null; mismatchReason?: string } {
    const beforeCount = this.activeSessions.size;
    this.pruneSessions();
    if (this.activeSessions.size !== beforeCount) {
      this.saveSessionsToDisk();
    }
    const cleanChat = canonicalChatJid(chatJid);
    const normalizedInboundJids = Array.from(
      new Set([cleanChat, ...inboundCandidateJids.map((j) => canonicalChatJid(j))].filter(Boolean))
    );
    const matchesSessionUser = (rec: QuickReplyTestSessionRecord): boolean => {
      const sessionJids = [rec.chatJid, ...(rec.chatAltJids ?? [])].filter(Boolean);
      for (const sJid of sessionJids) {
        for (const inJid of normalizedInboundJids) {
          if (sJid === inJid || areJidsSameUser(sJid, inJid)) {
            return true;
          }
        }
      }
      if (
        rec.senderDigits.length > 0 &&
        inboundSenderDigits.some((d) => rec.senderDigits.includes(d))
      ) {
        return true;
      }
      return false;
    };

    if (stanzaId) {
      const exact = this.activeSessions.get(stanzaId);
      if (!exact) {
        return { session: null, mismatchReason: 'unknown_or_expired_stanza_session' };
      }
      if (!matchesSessionUser(exact)) {
        return { session: null, mismatchReason: 'cross_chat_session_mismatch' };
      }
      return { session: exact };
    }

    // Fallback lookup only within the same chat if WhatsApp omitted stanzaId, choosing newest active session.
    const candidates = Array.from(this.activeSessions.values())
      .filter((s) => matchesSessionUser(s))
      .sort((a, b) => b.createdAtMs - a.createdAtMs);
    if (candidates.length === 0) {
      return { session: null, mismatchReason: 'no_active_test_session_in_chat' };
    }
    return { session: candidates[0] };
  }

  private isMatchingSender(
    session: QuickReplyTestSessionRecord,
    msg: WAMessage,
    inboundSenderDigits: string[],
    inboundSenderJid: string,
    inboundCandidateJids: string[] = []
  ): boolean {
    if (session.fromMe && msg.key.fromMe) {
      return true;
    }
    const normalizedInbound = Array.from(
      new Set([inboundSenderJid, ...inboundCandidateJids].map((j) => canonicalChatJid(j)).filter(Boolean))
    );
    const sessionJids = [session.chatJid, session.senderJid, ...(session.chatAltJids ?? [])]
      .map((j) => canonicalChatJid(j))
      .filter(Boolean);
    const matchesSameParty =
      (session.senderDigits.length > 0 &&
        inboundSenderDigits.some((d) => session.senderDigits.includes(d))) ||
      sessionJids.some((sJid) =>
        normalizedInbound.some((inJid) => sJid === inJid || areJidsSameUser(sJid, inJid))
      );

    if (!session.fromMe && msg.key.fromMe) {
      return matchesSameParty;
    }
    return matchesSameParty;
  }

  async handleIncomingInteraction(
    sock: WASocket,
    msg: WAMessage,
    ctx: {
      isConnected: boolean;
      nativeQuickReplyTestEnabled: boolean;
      accessMode: 'SELF' | 'PUBLIC';
      uptimeMs: number;
    }
  ): Promise<QuickReplyInteractionOutcome> {
    const startMs = Date.now();
    const remoteJid = String(msg.key?.remoteJid ?? '').trim();
    const maskedChat = maskChatForLog(remoteJid);
    const extraction = extractStrictQuickReplyResponse(msg.message);

    if (extraction.kind === 'NONE') {
      return { handled: false };
    }

    const inboundMsgId = String(msg.key?.id ?? '').trim();

    if (extraction.kind === 'MISSING_OR_INVALID_ID') {
      this.pruneSessions();
      const hasRelatedSession =
        (extraction.stanzaId && this.activeSessions.has(extraction.stanzaId)) ||
        Array.from(this.activeSessions.values()).some(
          (s) => s.chatJid === canonicalChatJid(remoteJid)
        );
      if (!hasRelatedSession) {
        return { handled: false };
      }
      this.logDiag('WARN', {
        event: 'BUTTON_RESPONSE_REJECTED',
        bot_id: this.botId,
        chat: maskedChat,
        stanza_id: extraction.stanzaId || '-',
        button_id: 'MISSING',
        reason: extraction.reason,
        processing_ms: Date.now() - startMs,
        real_client_render_verified: false,
      });
      return {
        handled: true,
        rejected: true,
        reason: extraction.reason,
        processingMs: Date.now() - startMs,
      };
    }

    // Determine whether this button interaction targets #testbutton
    const referencesTestSession = Boolean(
      extraction.stanzaId && this.activeSessions.has(extraction.stanzaId)
    );
    const looksLikeTestButtonId = extraction.buttonId.toLowerCase().startsWith('cuyara_test_');
    if (!referencesTestSession && !looksLikeTestButtonId) {
      return { handled: false };
    }

    if (!ctx.nativeQuickReplyTestEnabled) {
      this.logDiag('WARN', {
        event: 'BUTTON_RESPONSE_REJECTED',
        bot_id: this.botId,
        chat: maskedChat,
        stanza_id: extraction.stanzaId || '-',
        button_id: extraction.buttonId,
        reason: 'experiment_disabled',
        processing_ms: Date.now() - startMs,
      });
      return {
        handled: true,
        rejected: true,
        reason: 'experiment_disabled',
        buttonId: extraction.buttonId,
        processingMs: Date.now() - startMs,
      };
    }

    if (!ctx.isConnected) {
      return {
        handled: true,
        rejected: true,
        reason: 'bot_disconnected',
        buttonId: extraction.buttonId,
        processingMs: Date.now() - startMs,
      };
    }

    if (!remoteJid || isGroupOrBroadcastJid(remoteJid)) {
      this.logDiag('WARN', {
        event: 'BUTTON_RESPONSE_REJECTED',
        bot_id: this.botId,
        chat: maskedChat,
        button_id: extraction.buttonId,
        reason: 'non_private_chat_rejected',
        processing_ms: Date.now() - startMs,
      });
      return {
        handled: true,
        rejected: true,
        reason: 'non_private_chat_rejected',
        buttonId: extraction.buttonId,
        processingMs: Date.now() - startMs,
      };
    }

    if (!ALLOWED_QUICK_REPLY_TEST_BUTTON_IDS.has(extraction.buttonId)) {
      this.logDiag('WARN', {
        event: 'BUTTON_RESPONSE_REJECTED',
        bot_id: this.botId,
        chat: maskedChat,
        stanza_id: extraction.stanzaId || '-',
        button_id: extraction.buttonId,
        reason: 'unknown_button_id_rejected',
        processing_ms: Date.now() - startMs,
      });
      return {
        handled: true,
        rejected: true,
        reason: 'unknown_button_id_rejected',
        buttonId: extraction.buttonId,
        processingMs: Date.now() - startMs,
      };
    }

    const senderIdentity = await resolveKeyIdentity(sock, msg.key, remoteJid);
    const inboundDigits = Array.from(
      new Set([...senderIdentity.digits, ...extractCandidateDigits(msg.key)])
    );
    const inboundSenderJid = canonicalChatJid(
      msg.key.participant || msg.key.remoteJid || remoteJid
    );
    const inboundCandidateJids = Array.from(
      new Set(
        [
          remoteJid,
          msg.key.remoteJidAlt,
          msg.key.participant,
          msg.key.participantAlt,
          ...senderIdentity.pnJids,
          ...senderIdentity.lidJids,
        ]
          .map((j) => canonicalChatJid(j))
          .filter(Boolean)
      )
    );

    const sessionLookup = this.findAuthorizedSession(
      remoteJid,
      extraction.stanzaId,
      inboundDigits,
      inboundCandidateJids
    );
    if (!sessionLookup.session) {
      this.logDiag('WARN', {
        event: 'BUTTON_RESPONSE_REJECTED',
        bot_id: this.botId,
        chat: maskedChat,
        stanza_id: extraction.stanzaId || '-',
        button_id: extraction.buttonId,
        reason: sessionLookup.mismatchReason || 'session_not_found',
        processing_ms: Date.now() - startMs,
      });
      return {
        handled: true,
        rejected: true,
        reason: sessionLookup.mismatchReason || 'session_not_found',
        buttonId: extraction.buttonId,
        processingMs: Date.now() - startMs,
      };
    }
    const session = sessionLookup.session;

    if (!this.isMatchingSender(session, msg, inboundDigits, inboundSenderJid, inboundCandidateJids)) {
      this.logDiag('WARN', {
        event: 'BUTTON_RESPONSE_REJECTED',
        bot_id: this.botId,
        chat: maskedChat,
        stanza_id: session.sentMessageId,
        button_id: extraction.buttonId,
        reason: 'sender_identity_mismatch',
        processing_ms: Date.now() - startMs,
      });
      return {
        handled: true,
        rejected: true,
        reason: 'sender_identity_mismatch',
        buttonId: extraction.buttonId,
        processingMs: Date.now() - startMs,
      };
    }

    if (
      (inboundMsgId && this.processedInboundIds.has(inboundMsgId)) ||
      (inboundMsgId && session.respondedInboundMessageIds.includes(inboundMsgId)) ||
      session.respondedButtonIds.includes(extraction.buttonId)
    ) {
      this.logDiag('INFO', {
        event: 'BUTTON_RESPONSE_DEDUPLICATED',
        bot_id: this.botId,
        chat: maskedChat,
        stanza_id: session.sentMessageId,
        button_id: extraction.buttonId,
        inbound_msg_id: inboundMsgId || '-',
        processing_ms: Date.now() - startMs,
      });
      return {
        handled: true,
        deduplicated: true,
        reason: 'duplicate_button_click_prevented',
        buttonId: extraction.buttonId,
        processingMs: Date.now() - startMs,
      };
    }

    // Reserve synchronously before awaiting sendMessage to prevent concurrent duplicate clicks.
    if (inboundMsgId) {
      this.processedInboundIds.add(inboundMsgId);
      if (this.processedInboundIds.size > 500) {
        const oldest = this.processedInboundIds.values().next().value;
        if (oldest) this.processedInboundIds.delete(oldest);
      }
      session.respondedInboundMessageIds.push(inboundMsgId);
    }
    session.respondedButtonIds.push(extraction.buttonId);
    this.saveSessionsToDisk();

    const replyText =
      extraction.buttonId === QUICK_REPLY_TEST_BUTTON_PING_ID
        ? 'WA AGENT Quick Reply: PONG.'
        : `WA AGENT Quick Reply: STATUS CONNECTED · Mode=${ctx.accessMode} · Bot=${this.botId} · Uptime=${formatDurationShort(ctx.uptimeMs)}`;

    const sent = await sock.sendMessage(remoteJid, { text: replyText }, { quoted: msg });
    const replyMessageId = sent?.key?.id ?? null;
    if (replyMessageId) {
      this.rememberSentId(replyMessageId);
    }

    const processingMs = Date.now() - startMs;
    this.logDiag('SUCCESS', {
      event: 'BUTTON_RESPONSE_PROCESSED',
      bot_id: this.botId,
      chat: maskedChat,
      stanza_id: session.sentMessageId,
      button_id: extraction.buttonId,
      source: extraction.sourceType,
      reply_msg_id: replyMessageId || '-',
      processing_ms: processingMs,
    });

    return {
      handled: true,
      buttonId: extraction.buttonId,
      replyText,
      replyMessageId,
      processingMs,
    };
  }
}
