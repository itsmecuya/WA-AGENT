import crypto from 'node:crypto';
import fs from 'node:fs';
import {
  WAProto,
  areJidsSameUser,
  decryptPollVote,
  generateWAMessageContent,
  getKeyAuthor,
  jidNormalizedUser,
  normalizeMessageContent,
  type WAMessage,
  type WASocket,
  type proto,
} from '@whiskeysockets/baileys';
import { resolveSafeSubpath } from './configManager.ts';
import { atomicWriteFileWithFsync } from './connectionResilience.ts';
import { maskPhoneNumber, sanitizeLogText, type StructuredBotLogger } from './logger.ts';
import { extractCandidateDigits, extractJidDigits, resolveKeyIdentity } from './messageMonitor.ts';
import type { InteractiveCardPayload } from './whatsappInteractiveUi.ts';

export const MAX_POLL_OPTIONS = 12;
export const MIN_POLL_OPTIONS = 2;
const DEFAULT_POLL_SESSION_TTL_MS = 15 * 60 * 1000;
const MAX_ACTIVE_POLL_SESSIONS = 150;

export interface PollMenuOptionSpec {
  optionName: string;
  commandId: string;
  sha256Hex: string;
}

export interface BuiltNativePollPayload {
  pollName: string;
  options: PollMenuOptionSpec[];
  values: string[];
  selectableCount: 1;
}

export interface NativePollSessionRecord {
  pollId: string;
  botId: string;
  chatJid: string;
  chatAltJids: string[];
  pollCreatorJids: string[];
  pollEncKeyB64: string;
  fromMe: boolean;
  isGroup: boolean;
  createdAtMs: number;
  expiresAtMs: number;
  options: PollMenuOptionSpec[];
  respondedVoteEventIds: string[];
  voterLastTimestampMs: Record<string, number>;
  voterLastOptionHex: Record<string, string>;
}

export interface SendNativePollOutcome {
  ok: boolean;
  pollId: string | null;
  pollName: string;
  optionCount: number;
  fallbackRequired: boolean;
  reason?: string;
}

export type PollVoteValidationOutcome =
  | {
      handled: false;
    }
  | {
      handled: true;
      accepted: false;
      reason: string;
      pollId?: string;
    }
  | {
      handled: true;
      accepted: true;
      pollId: string;
      commandId: string;
      optionName: string;
      voterDigits: string[];
    };

function normalizeJidSafe(raw: string | null | undefined): string {
  const clean = String(raw ?? '').trim();
  if (!clean) return '';
  try {
    return jidNormalizedUser(clean);
  } catch {
    return clean;
  }
}

function maskChatSafe(jid: string | null | undefined): string {
  const clean = String(jid ?? '').trim();
  if (!clean) return '-';
  if (clean.endsWith('@lid')) {
    const digits = extractJidDigits(clean);
    return digits.length >= 6 ? `${digits.slice(0, 3)}****${digits.slice(-2)}@lid` : '***@lid';
  }
  const masked = maskPhoneNumber(clean, true);
  return clean.includes('@') ? `${masked}@${clean.split('@')[1]}` : masked;
}

export function computePollOptionSha256Hex(optionName: string): string {
  return crypto.createHash('sha256').update(Buffer.from(optionName, 'utf8')).digest('hex');
}

export function buildNativePollPayloadFromCard(
  card: InteractiveCardPayload
): BuiltNativePollPayload {
  const rawTitle = String(card.title ?? '').trim() || 'CUYARA CORE';
  const rawSubtitle = String(card.subtitle ?? '').trim();
  const pollName = (rawSubtitle ? `${rawTitle} — ${rawSubtitle}` : rawTitle).slice(0, 255);

  const options: PollMenuOptionSpec[] = [];
  const seenNames = new Set<string>();
  const seenCommands = new Set<string>();

  const pushOption = (label: string, commandId: string) => {
    if (options.length >= MAX_POLL_OPTIONS) return;
    const cleanCmd = String(commandId ?? '').trim();
    if (!cleanCmd || seenCommands.has(cleanCmd)) return;
    let optionName = String(label ?? '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 96);
    if (!optionName) return;
    if (seenNames.has(optionName)) {
      optionName = `${optionName.slice(0, 80)} (${cleanCmd})`.slice(0, 96);
    }
    if (seenNames.has(optionName)) return;
    seenNames.add(optionName);
    seenCommands.add(cleanCmd);
    options.push({
      optionName,
      commandId: cleanCmd,
      sha256Hex: computePollOptionSha256Hex(optionName),
    });
  };

  for (const sec of card.sections ?? []) {
    for (const row of sec.rows ?? []) {
      pushOption(row.title, row.id);
    }
  }
  for (const btn of [...(card.buttons ?? []), ...(card.fallbackButtons ?? [])]) {
    if ((btn.type ?? 'quick_reply') === 'quick_reply') {
      pushOption(btn.displayText, btn.id);
    }
  }

  if (options.length < MIN_POLL_OPTIONS) {
    throw new Error(
      `Native Poll membutuhkan minimal ${MIN_POLL_OPTIONS} opsi unik (ditemukan ${options.length}).`
    );
  }

  return {
    pollName,
    options,
    values: options.map((o) => o.optionName),
    selectableCount: 1,
  };
}

export async function validateNativePollCreationMessage(
  payload: BuiltNativePollPayload,
  messageSecret: Buffer
): Promise<{ valid: boolean; encodedBytes: number; pollType: 'pollCreationMessageV3' | 'other' }> {
  const generated = await generateWAMessageContent(
    {
      poll: {
        name: payload.pollName,
        values: payload.values,
        selectableCount: payload.selectableCount,
        messageSecret,
      },
    },
    { upload: async () => ({ mediaUrl: '', directPath: '' }) } as never
  );
  const encoded = WAProto.Message.encode(generated).finish();
  const decoded = WAProto.Message.decode(encoded);
  const pollV3 = decoded.pollCreationMessageV3;
  const opts = pollV3?.options ?? [];
  const valid = Boolean(
    encoded.length > 0 &&
      pollV3 &&
      pollV3.name === payload.pollName &&
      Number(pollV3.selectableOptionsCount ?? 0) === 1 &&
      opts.length === payload.values.length &&
      decoded.messageContextInfo?.messageSecret &&
      decoded.messageContextInfo.messageSecret.length === 32
  );
  return {
    valid,
    encodedBytes: encoded.length,
    pollType: pollV3 ? 'pollCreationMessageV3' : 'other',
  };
}

export function extractUnwrappedPollUpdate(
  rawMessage: proto.IMessage | null | undefined
): proto.Message.IPollUpdateMessage | null {
  if (!rawMessage) return null;
  let current: proto.IMessage | null | undefined = rawMessage;
  for (let i = 0; i < 6 && current; i += 1) {
    if (current.pollUpdateMessage) {
      return current.pollUpdateMessage;
    }
    if (current.deviceSentMessage?.message) {
      current = current.deviceSentMessage.message;
      continue;
    }
    if (current.ephemeralMessage?.message) {
      current = current.ephemeralMessage.message;
      continue;
    }
    if (current.viewOnceMessage?.message) {
      current = current.viewOnceMessage.message;
      continue;
    }
    if (current.viewOnceMessageV2?.message) {
      current = current.viewOnceMessageV2.message;
      continue;
    }
    if (current.associatedChildMessage?.message) {
      current = current.associatedChildMessage.message;
      continue;
    }
    const normalized = normalizeMessageContent(current);
    if (normalized?.pollUpdateMessage) {
      return normalized.pollUpdateMessage;
    }
    break;
  }
  return null;
}

export class NativePollMenuController {
  private readonly botId: string;
  private readonly logger: StructuredBotLogger;
  private readonly rememberSentId: (id: string | undefined | null) => void;
  private readonly sessionFilePath: string;
  private readonly sessionTtlMs: number;
  private readonly activePolls = new Map<string, NativePollSessionRecord>();
  private readonly processedVoteEventIds = new Set<string>();

  constructor(options: {
    storageRootDir: string;
    botId: string;
    logger: StructuredBotLogger;
    rememberSentId: (id: string | undefined | null) => void;
    sessionTtlMs?: number;
  }) {
    this.botId = options.botId || 'default';
    this.logger = options.logger;
    this.rememberSentId = options.rememberSentId;
    this.sessionFilePath = resolveSafeSubpath(options.storageRootDir, 'native-poll-sessions.json');
    this.sessionTtlMs =
      typeof options.sessionTtlMs === 'number' && options.sessionTtlMs > 0
        ? options.sessionTtlMs
        : DEFAULT_POLL_SESSION_TTL_MS;
    this.loadFromDisk();
  }

  private loadFromDisk(): void {
    try {
      if (!fs.existsSync(this.sessionFilePath)) return;
      const raw = JSON.parse(fs.readFileSync(this.sessionFilePath, 'utf8')) as unknown;
      if (!Array.isArray(raw)) return;
      const now = Date.now();
      for (const item of raw) {
        if (!item || typeof item !== 'object') continue;
        const rec = item as Partial<NativePollSessionRecord>;
        if (
          typeof rec.pollId !== 'string' ||
          !rec.pollId ||
          rec.botId !== this.botId ||
          typeof rec.chatJid !== 'string' ||
          typeof rec.pollEncKeyB64 !== 'string' ||
          !Array.isArray(rec.options) ||
          typeof rec.expiresAtMs !== 'number' ||
          rec.expiresAtMs < now
        ) {
          continue;
        }
        this.activePolls.set(rec.pollId, {
          pollId: rec.pollId,
          botId: rec.botId,
          chatJid: rec.chatJid,
          chatAltJids: Array.isArray(rec.chatAltJids) ? rec.chatAltJids : [],
          pollCreatorJids: Array.isArray(rec.pollCreatorJids) ? rec.pollCreatorJids : [],
          pollEncKeyB64: rec.pollEncKeyB64,
          fromMe: Boolean(rec.fromMe),
          isGroup: Boolean(rec.isGroup),
          createdAtMs: typeof rec.createdAtMs === 'number' ? rec.createdAtMs : now,
          expiresAtMs: rec.expiresAtMs,
          options: rec.options,
          respondedVoteEventIds: Array.isArray(rec.respondedVoteEventIds)
            ? rec.respondedVoteEventIds
            : [],
          voterLastTimestampMs:
            rec.voterLastTimestampMs && typeof rec.voterLastTimestampMs === 'object'
              ? rec.voterLastTimestampMs
              : {},
          voterLastOptionHex:
            rec.voterLastOptionHex && typeof rec.voterLastOptionHex === 'object'
              ? rec.voterLastOptionHex
              : {},
        });
      }
    } catch {
      // Ignore corrupt session file cleanly
    }
  }

  private saveToDisk(): void {
    try {
      const records = Array.from(this.activePolls.values());
      atomicWriteFileWithFsync(this.sessionFilePath, JSON.stringify(records, null, 2));
    } catch {
      // Non-fatal persistence error
    }
  }

  private pruneSessions(): void {
    const now = Date.now();
    let changed = false;
    for (const [id, rec] of this.activePolls.entries()) {
      if (rec.expiresAtMs < now) {
        this.activePolls.delete(id);
        changed = true;
      }
    }
    while (this.activePolls.size > MAX_ACTIVE_POLL_SESSIONS) {
      const oldest = this.activePolls.keys().next().value;
      if (!oldest) break;
      this.activePolls.delete(oldest);
      changed = true;
    }
    if (changed) {
      this.saveToDisk();
    }
  }

  getActivePollCount(): number {
    this.pruneSessions();
    return this.activePolls.size;
  }

  async sendPollMenu(
    sock: WASocket,
    params: {
      remoteJid: string;
      card: InteractiveCardPayload;
      quoted?: WAMessage;
      candidateAltJids?: Array<string | null | undefined>;
      ttlMs?: number;
      verifyDeliveryAck?: (
        messageId: string,
        remoteJid: string,
        timeoutMs: number
      ) => Promise<{ ackReceived: boolean; errorCode?: string; reason?: string }>;
      ackTimeoutMs?: number;
    }
  ): Promise<SendNativePollOutcome> {
    const cleanJid = String(params.remoteJid ?? '').trim();
    if (!cleanJid) {
      return {
        ok: false,
        pollId: null,
        pollName: params.card.title || 'CUYARA CORE',
        optionCount: 0,
        fallbackRequired: true,
        reason: 'missing_remote_jid',
      };
    }

    let built: BuiltNativePollPayload;
    try {
      built = buildNativePollPayloadFromCard(params.card);
    } catch (buildErr) {
      const reason = sanitizeLogText(
        buildErr instanceof Error ? buildErr.message : 'poll_build_error'
      );
      return {
        ok: false,
        pollId: null,
        pollName: params.card.title || 'CUYARA CORE',
        optionCount: 0,
        fallbackRequired: true,
        reason,
      };
    }

    const messageSecret = crypto.randomBytes(32);
    try {
      const check = await validateNativePollCreationMessage(built, messageSecret);
      if (!check.valid) {
        return {
          ok: false,
          pollId: null,
          pollName: built.pollName,
          optionCount: built.options.length,
          fallbackRequired: true,
          reason: 'poll_protobuf_validation_failed',
        };
      }
    } catch (valErr) {
      return {
        ok: false,
        pollId: null,
        pollName: built.pollName,
        optionCount: built.options.length,
        fallbackRequired: true,
        reason: sanitizeLogText(valErr instanceof Error ? valErr.message : 'poll_validate_error'),
      };
    }

    try {
      const sent = await sock.sendMessage(
        cleanJid,
        {
          poll: {
            name: built.pollName,
            values: built.values,
            selectableCount: built.selectableCount,
            messageSecret,
          },
        },
        params.quoted ? { quoted: params.quoted } : undefined
      );
      const pollId = String(sent?.key?.id ?? '').trim();
      if (!pollId) {
        return {
          ok: false,
          pollId: null,
          pollName: built.pollName,
          optionCount: built.options.length,
          fallbackRequired: true,
          reason: 'poll_send_no_message_id',
        };
      }

      this.rememberSentId(pollId);

      // Extract actual messageSecret if socket generated or overrode it
      const sentSecret = sent?.message?.messageContextInfo?.messageSecret;
      const effectiveSecret =
        sentSecret && sentSecret.length === 32 ? Buffer.from(sentSecret) : messageSecret;

      const meIdNorm = normalizeJidSafe(sock.user?.id);
      const meLidNorm = normalizeJidSafe((sock.user as { lid?: string } | undefined)?.lid);
      const pollCreatorJids = Array.from(new Set([meIdNorm, meLidNorm].filter(Boolean)));

      const canonChat = normalizeJidSafe(cleanJid);
      const chatAltJids = Array.from(
        new Set(
          [cleanJid, ...(params.candidateAltJids ?? [])]
            .map((j) => normalizeJidSafe(j))
            .filter((j) => Boolean(j) && j !== canonChat)
        )
      );

      const now = Date.now();
      const ttl =
        typeof params.ttlMs === 'number' && params.ttlMs > 0 ? params.ttlMs : this.sessionTtlMs;

      // Register poll session BEFORE awaiting verifyDeliveryAck so fast incoming votes
      // arriving immediately after sendMessage never race ahead of session registration.
      this.activePolls.set(pollId, {
        pollId,
        botId: this.botId,
        chatJid: canonChat,
        chatAltJids,
        pollCreatorJids,
        pollEncKeyB64: effectiveSecret.toString('base64'),
        fromMe: true,
        isGroup: canonChat.endsWith('@g.us'),
        createdAtMs: now,
        expiresAtMs: now + ttl,
        options: built.options,
        respondedVoteEventIds: [],
        voterLastTimestampMs: {},
        voterLastOptionHex: {},
      });
      this.pruneSessions();
      this.saveToDisk();

      if (typeof params.verifyDeliveryAck === 'function') {
        const ack = await params
          .verifyDeliveryAck(pollId, cleanJid, params.ackTimeoutMs ?? 1500)
          .catch(() => ({ ackReceived: false, errorCode: undefined, reason: 'ack_probe_failed' }));
        if (ack.errorCode) {
          this.activePolls.delete(pollId);
          this.saveToDisk();
          return {
            ok: false,
            pollId,
            pollName: built.pollName,
            optionCount: built.options.length,
            fallbackRequired: true,
            reason: `server_nack_${ack.errorCode}`,
          };
        }
      }

      this.logger.push(
        'SUCCESS',
        'COMMAND',
        `[NATIVE_POLL_MENU] Polling dikirim (botId=${this.botId}, chat=${maskChatSafe(cleanJid)}, pollId=${pollId}, options=${built.options.length}, selectableCount=1).`
      );

      return {
        ok: true,
        pollId,
        pollName: built.pollName,
        optionCount: built.options.length,
        fallbackRequired: false,
      };
    } catch (sendErr) {
      const reason = sanitizeLogText(
        sendErr instanceof Error ? sendErr.message : 'poll_send_error'
      );
      this.logger.push(
        'WARN',
        'COMMAND',
        `[NATIVE_POLL_MENU] Pengiriman polling gagal (${reason}); beralih ke fallback teks bernomor.`
      );
      return {
        ok: false,
        pollId: null,
        pollName: built.pollName,
        optionCount: built.options.length,
        fallbackRequired: true,
        reason,
      };
    }
  }

  async handleIncomingPollUpdate(
    sock: WASocket,
    msg: WAMessage,
    ctx: {
      isConnected: boolean;
      accessMode: 'SELF' | 'PUBLIC';
      isOwnerSender: boolean;
    }
  ): Promise<PollVoteValidationOutcome> {
    const pollUpdate = extractUnwrappedPollUpdate(msg.message);
    if (!pollUpdate) {
      return { handled: false };
    }

    const remoteJid = String(msg.key?.remoteJid ?? '').trim();
    const maskedChat = maskChatSafe(remoteJid);
    const creationKey = pollUpdate.pollCreationMessageKey;
    const pollId = String(creationKey?.id ?? '').trim();

    if (!pollId) {
      this.logger.push(
        'WARN',
        'COMMAND',
        `[NATIVE_POLL_VOTE] Ditolak: pollCreationMessageKey.id kosong (chat=${maskedChat}).`
      );
      return { handled: true, accepted: false, reason: 'missing_poll_id' };
    }

    const session = this.activePolls.get(pollId);
    if (!session || session.botId !== this.botId) {
      this.logger.push(
        'INFO',
        'COMMAND',
        `[NATIVE_POLL_VOTE] Diabaikan: pollId=${pollId} bukan polling milik bot ini (${this.botId}).`
      );
      return { handled: true, accepted: false, reason: 'unknown_or_foreign_poll_id', pollId };
    }

    if (Date.now() > session.expiresAtMs) {
      this.activePolls.delete(pollId);
      this.saveToDisk();
      this.logger.push(
        'WARN',
        'COMMAND',
        `[NATIVE_POLL_VOTE] Ditolak: sesi polling kedaluwarsa (pollId=${pollId}, chat=${maskedChat}).`
      );
      return { handled: true, accepted: false, reason: 'poll_session_expired', pollId };
    }

    if (!ctx.isConnected) {
      return { handled: true, accepted: false, reason: 'bot_disconnected', pollId };
    }

    // Verify origin chat matches poll chat (supports PN, LID, and remoteJidAlt)
    const inboundChatCandidates = Array.from(
      new Set(
        [
          remoteJid,
          msg.key?.remoteJidAlt,
          creationKey?.remoteJid,
        ]
          .map((j) => normalizeJidSafe(j))
          .filter(Boolean)
      )
    );
    const sessionChatJids = [session.chatJid, ...session.chatAltJids].filter(Boolean);
    const chatMatches = sessionChatJids.some((sJid) =>
      inboundChatCandidates.some((inJid) => sJid === inJid || areJidsSameUser(sJid, inJid))
    );
    if (!chatMatches) {
      this.logger.push(
        'WARN',
        'SECURITY',
        `[NATIVE_POLL_VOTE] Ditolak: vote berasal dari chat berbeda (pollId=${pollId}, chat=${maskedChat}).`
      );
      return { handled: true, accepted: false, reason: 'cross_chat_poll_vote', pollId };
    }

    // Duplicate event ID prevention
    const voteEventId = String(msg.key?.id ?? '').trim();
    if (
      voteEventId &&
      (this.processedVoteEventIds.has(voteEventId) ||
        session.respondedVoteEventIds.includes(voteEventId))
    ) {
      return { handled: true, accepted: false, reason: 'duplicate_vote_event', pollId };
    }

    // Voter authorization check (SELF mode requires owner or authorized private-chat party)
    const senderIdentity = await resolveKeyIdentity(sock, msg.key, remoteJid);
    const voterDigits = Array.from(
      new Set([...senderIdentity.digits, ...extractCandidateDigits(msg.key)])
    );
    const authorizedInSelf =
      ctx.accessMode !== 'SELF' ||
      Boolean(msg.key?.fromMe) ||
      ctx.isOwnerSender ||
      (!session.isGroup && chatMatches);
    if (!authorizedInSelf) {
      this.logger.push(
        'WARN',
        'SECURITY',
        `[NATIVE_POLL_VOTE] Ditolak: pemilih tidak sah pada mode SELF (pollId=${pollId}, chat=${maskedChat}).`
      );
      return { handled: true, accepted: false, reason: 'unauthorized_voter_self_mode', pollId };
    }

    const encVote = pollUpdate.vote;
    if (!encVote?.encPayload || !encVote?.encIv) {
      return { handled: true, accepted: false, reason: 'missing_encrypted_vote_payload', pollId };
    }

    // Decrypt using Baileys decryptPollVote across PN/LID creator & voter JID candidates
    const meIdNorm = normalizeJidSafe(sock.user?.id);
    const meLidNorm = normalizeJidSafe((sock.user as { lid?: string } | undefined)?.lid);
    const creatorCandidates = Array.from(
      new Set(
        [
          ...session.pollCreatorJids,
          meIdNorm,
          meLidNorm,
          normalizeJidSafe(creationKey?.participant),
          normalizeJidSafe(creationKey?.remoteJid),
        ].filter(Boolean)
      )
    );
    const voterCandidates = Array.from(
      new Set(
        [
          msg.key ? getKeyAuthor(msg.key, meIdNorm || 'me') : '',
          msg.key ? getKeyAuthor(msg.key, meLidNorm || 'me') : '',
          normalizeJidSafe(msg.key?.participant),
          normalizeJidSafe(msg.key?.participantAlt),
          normalizeJidSafe(msg.key?.remoteJid),
          normalizeJidSafe(msg.key?.remoteJidAlt),
          ...senderIdentity.pnJids.map((j) => normalizeJidSafe(j)),
          ...senderIdentity.lidJids.map((j) => normalizeJidSafe(j)),
        ].filter(Boolean)
      )
    );

    const pollEncKey = Buffer.from(session.pollEncKeyB64, 'base64');
    let decryptedVote: proto.Message.IPollVoteMessage | null = null;
    for (const pollCreatorJid of creatorCandidates) {
      for (const voterJid of voterCandidates) {
        try {
          decryptedVote = decryptPollVote(
            {
              encPayload: encVote.encPayload,
              encIv: encVote.encIv,
            },
            {
              pollCreatorJid,
              pollMsgId: pollId,
              pollEncKey,
              voterJid,
            }
          );
          if (decryptedVote) break;
        } catch {
          // Try next PN/LID candidate pair
        }
      }
      if (decryptedVote) break;
    }

    if (!decryptedVote) {
      this.logger.push(
        'WARN',
        'SECURITY',
        `[NATIVE_POLL_VOTE] Dekripsi vote gagal untuk pollId=${pollId} (chat=${maskedChat}).`
      );
      return { handled: true, accepted: false, reason: 'poll_vote_decrypt_failed', pollId };
    }

    const selectedHashes = (decryptedVote.selectedOptions ?? [])
      .map((buf) => Buffer.from(buf).toString('hex'))
      .filter(Boolean);

    if (selectedHashes.length === 0) {
      return { handled: true, accepted: false, reason: 'vote_cleared_no_selection', pollId };
    }

    if (selectedHashes.length > 1) {
      this.logger.push(
        'WARN',
        'SECURITY',
        `[NATIVE_POLL_VOTE] Ditolak: lebih dari 1 opsi dipilih pada single-select poll (pollId=${pollId}).`
      );
      return { handled: true, accepted: false, reason: 'multiple_options_not_allowed', pollId };
    }

    const chosenHex = selectedHashes[0];
    const matchedOption = session.options.find((opt) => opt.sha256Hex === chosenHex);
    if (!matchedOption) {
      this.logger.push(
        'WARN',
        'SECURITY',
        `[NATIVE_POLL_VOTE] Ditolak: hash opsi polling tidak dikenali (pollId=${pollId}).`
      );
      return { handled: true, accepted: false, reason: 'unknown_poll_option_hash', pollId };
    }

    // Replay & duplicate timestamp guard per voter
    const voterKey = voterDigits[0] || voterCandidates[0] || maskedChat;
    const rawTs = pollUpdate.senderTimestampMs;
    const senderTsMs =
      typeof rawTs === 'number'
        ? rawTs
        : rawTs && typeof (rawTs as { toNumber?: () => number }).toNumber === 'function'
          ? (rawTs as { toNumber: () => number }).toNumber()
          : 0;
    const prevTs = session.voterLastTimestampMs[voterKey] ?? 0;
    if (senderTsMs > 0 && prevTs > 0 && senderTsMs <= prevTs) {
      return { handled: true, accepted: false, reason: 'replayed_or_stale_vote_timestamp', pollId };
    }
    if (
      session.voterLastOptionHex[voterKey] === chosenHex &&
      senderTsMs > 0 &&
      senderTsMs - prevTs < 1500
    ) {
      return { handled: true, accepted: false, reason: 'duplicate_rapid_same_vote', pollId };
    }

    if (voteEventId) {
      this.processedVoteEventIds.add(voteEventId);
      while (this.processedVoteEventIds.size > 500) {
        const oldest = this.processedVoteEventIds.values().next().value;
        if (!oldest) break;
        this.processedVoteEventIds.delete(oldest);
      }
      session.respondedVoteEventIds.push(voteEventId);
    }
    if (senderTsMs > 0) {
      session.voterLastTimestampMs[voterKey] = senderTsMs;
    }
    session.voterLastOptionHex[voterKey] = chosenHex;
    this.saveToDisk();

    this.logger.push(
      'INFO',
      'COMMAND',
      `[NATIVE_POLL_VOTE] Vote terverifikasi (pollId=${pollId}, chat=${maskedChat}, option="${matchedOption.optionName}", cmd=${matchedOption.commandId}).`
    );

    return {
      handled: true,
      accepted: true,
      pollId,
      commandId: matchedOption.commandId,
      optionName: matchedOption.optionName,
      voterDigits,
    };
  }
}
