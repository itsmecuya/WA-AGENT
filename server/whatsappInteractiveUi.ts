import {
  areJidsSameUser,
  extractMessageContent,
  getContentType,
  jidNormalizedUser,
  type WAMessage,
  type WASocket,
  type proto,
} from '@whiskeysockets/baileys';
import {
  InteractiveValidationError,
  inferNativeFlowName,
  sendNativeInteractiveMessage,
  validateNativeFlowButtonCombination,
  type NativeFlowButtonInput,
} from './buttonHelper.ts';
import { sanitizeLogText, type StructuredBotLogger } from './logger.ts';
import { CUYARA_ASSISTANT_FOOTER } from './messageFormatter.ts';
import type { AssetConfigKey, AssetConfigManager } from './assetConfigManager.ts';

export interface InteractiveMenuRow {
  id: string;
  title: string;
  description?: string;
}

export interface InteractiveMenuSection {
  title: string;
  rows: InteractiveMenuRow[];
}

export interface InteractiveButtonOption {
  id: string;
  displayText: string;
  type?: 'quick_reply' | 'cta_url' | 'cta_copy' | 'cta_call';
  url?: string;
  merchantUrl?: string;
  copyCode?: string;
  phoneNumber?: string;
}

export interface InteractiveCardPayload {
  title: string;
  subtitle?: string;
  bodyText: string;
  footer?: string;
  assetKey?: AssetConfigKey;
  sections?: InteractiveMenuSection[];
  buttons?: InteractiveButtonOption[];
  fallbackButtons?: InteractiveButtonOption[];
  buttonLabel?: string;
  preferNativeInteractive?: boolean;
  preferTextOnly?: boolean;
}

export type InteractiveDeliveryStatus =
  | 'TEXT_FALLBACK_SENT'
  | 'IMAGE_FALLBACK_SENT'
  | 'NATIVE_RELAYED_UNVERIFIED_DELIVERY'
  | 'NATIVE_SERVER_ACKED_RENDER_UNVERIFIED'
  | 'NATIVE_DELIVERY_ACKED_RENDER_UNVERIFIED'
  | 'NATIVE_DELIVERY_UNCONFIRMED_FALLBACK_SENT'
  | 'FAILED';

export interface InteractiveDeliveryAckResult {
  ackReceived: boolean;
  serverAckReceived?: boolean;
  deliveryAckReceived?: boolean;
  nackReceived?: boolean;
  timedOut?: boolean;
  errorCode?: string;
  reason?: string;
}

export interface InteractiveSendOutcome {
  sentMessageId: string | null;
  confirmedSent: boolean;
  deliveryMode: 'NATIVE_INTERACTIVE' | 'CAPTURED_IMAGE_FALLBACK' | 'TEXT_FALLBACK';
  numberedOptionsCount: number;
  nativePayloadBuilt?: boolean;
  nativeRelayed?: boolean;
  realClientRenderVerified?: boolean;
  payload_built: boolean;
  relay_attempted: boolean;
  relay_completed: boolean;
  server_ack_received: boolean;
  delivery_ack_received: boolean;
  nack_received: boolean;
  nack_error_code?: string;
  delivery_status: InteractiveDeliveryStatus;
  real_client_render_verified: boolean;
  fallbackReason?: string;
}

export interface InteractiveCardSessionRecord {
  sentMessageId: string;
  botId: string;
  chatJid: string;
  chatAltJids: string[];
  allowedButtonIds: Set<string>;
  respondedButtonIds: Set<string>;
  expiresAtMs: number;
}

export interface ExtractedInteractiveCallback {
  selectedId: string;
  displayText: string;
  stanzaId?: string | null;
  sourceType:
    | 'buttonsResponseMessage'
    | 'listResponseMessage'
    | 'templateButtonReplyMessage'
    | 'interactiveResponseMessage';
}

const ACTIVE_FALLBACK_SESSION_TTL_MS = 5 * 60 * 1000;

export function extractInteractiveSelection(
  rawMessage: proto.IMessage | null | undefined
): ExtractedInteractiveCallback | null {
  if (!rawMessage) return null;
  let candidate: proto.IMessage | null | undefined = rawMessage;
  for (let i = 0; i < 6 && candidate; i++) {
    if (candidate.deviceSentMessage?.message) {
      candidate = candidate.deviceSentMessage.message;
      continue;
    }
    if (candidate.ephemeralMessage?.message) {
      candidate = candidate.ephemeralMessage.message;
      continue;
    }
    if (candidate.viewOnceMessage?.message) {
      candidate = candidate.viewOnceMessage.message;
      continue;
    }
    if (candidate.viewOnceMessageV2?.message) {
      candidate = candidate.viewOnceMessageV2.message;
      continue;
    }
    if (candidate.associatedChildMessage?.message) {
      candidate = candidate.associatedChildMessage.message;
      continue;
    }
    break;
  }
  const unwrapped = extractMessageContent(candidate) ?? candidate;
  const contentType = getContentType(unwrapped);

  if (contentType === 'buttonsResponseMessage' && unwrapped.buttonsResponseMessage) {
    const selectedId = (unwrapped.buttonsResponseMessage.selectedButtonId ?? '').trim();
    const displayText = (unwrapped.buttonsResponseMessage.selectedDisplayText ?? '').trim();
    const stanzaId = unwrapped.buttonsResponseMessage.contextInfo?.stanzaId ?? null;
    if (selectedId || displayText) {
      return {
        selectedId: selectedId || displayText,
        displayText: displayText || selectedId,
        stanzaId,
        sourceType: 'buttonsResponseMessage',
      };
    }
  }

  if (contentType === 'listResponseMessage' && unwrapped.listResponseMessage) {
    const selectedId = (
      unwrapped.listResponseMessage.singleSelectReply?.selectedRowId ?? ''
    ).trim();
    const displayText = (unwrapped.listResponseMessage.title ?? '').trim();
    const stanzaId = unwrapped.listResponseMessage.contextInfo?.stanzaId ?? null;
    if (selectedId || displayText) {
      return {
        selectedId: selectedId || displayText,
        displayText: displayText || selectedId,
        stanzaId,
        sourceType: 'listResponseMessage',
      };
    }
  }

  if (contentType === 'templateButtonReplyMessage' && unwrapped.templateButtonReplyMessage) {
    const selectedId = (unwrapped.templateButtonReplyMessage.selectedId ?? '').trim();
    const displayText = (unwrapped.templateButtonReplyMessage.selectedDisplayText ?? '').trim();
    const stanzaId = unwrapped.templateButtonReplyMessage.contextInfo?.stanzaId ?? null;
    if (selectedId || displayText) {
      return {
        selectedId: selectedId || displayText,
        displayText: displayText || selectedId,
        stanzaId,
        sourceType: 'templateButtonReplyMessage',
      };
    }
  }

  const interactiveResp = unwrapped.interactiveResponseMessage;
  if (contentType === 'interactiveResponseMessage' && interactiveResp) {
    const bodyText = (interactiveResp.body?.text ?? '').trim();
    const stanzaId = interactiveResp.contextInfo?.stanzaId ?? null;
    const paramsRaw = interactiveResp.nativeFlowResponseMessage?.paramsJson ?? '';
    if (paramsRaw) {
      try {
        const parsed = JSON.parse(paramsRaw) as {
          id?: unknown;
          selectedId?: unknown;
          selectedRowId?: unknown;
          selected_id?: unknown;
          selected_row_id?: unknown;
          selected_button_id?: unknown;
          displayText?: unknown;
          display_text?: unknown;
          title?: unknown;
        };
        const selectedId = String(
          parsed.id ??
            parsed.selectedId ??
            parsed.selectedRowId ??
            parsed.selected_id ??
            parsed.selected_row_id ??
            parsed.selected_button_id ??
            ''
        ).trim();
        const displayText = String(
          parsed.displayText ?? parsed.display_text ?? parsed.title ?? bodyText ?? selectedId
        ).trim();
        if (selectedId || displayText) {
          return {
            selectedId: selectedId || displayText,
            displayText: displayText || selectedId,
            stanzaId,
            sourceType: 'interactiveResponseMessage',
          };
        }
      } catch {
        // Fallback to raw body text below
      }
    }
    if (bodyText) {
      return {
        selectedId: bodyText,
        displayText: bodyText,
        stanzaId,
        sourceType: 'interactiveResponseMessage',
      };
    }
  }

  return null;
}

export class WhatsAppInteractiveUiManager {
  private readonly assetConfigManager?: AssetConfigManager;
  private readonly rememberSentId?: (id: string | undefined | null) => void;
  private readonly logger?: StructuredBotLogger;
  private readonly fallbackMenuSessions = new Map<
    string,
    { expiresAtMs: number; optionsByIndex: Map<string, string> }
  >();
  private readonly nativeCardSessions = new Map<string, InteractiveCardSessionRecord>();
  private readonly processedCallbackInboundIds = new Set<string>();

  constructor(options?: {
    assetConfigManager?: AssetConfigManager;
    rememberSentId?: (id: string | undefined | null) => void;
    logger?: StructuredBotLogger;
  }) {
    this.assetConfigManager = options?.assetConfigManager;
    this.rememberSentId = options?.rememberSentId;
    this.logger = options?.logger;
  }

  private normalizeJidSafe(rawJid: string | null | undefined): string {
    const raw = String(rawJid ?? '').trim();
    if (!raw) return '';
    try {
      return jidNormalizedUser(raw);
    } catch {
      return raw;
    }
  }

  private buildSessionKey(botId: string, remoteJid: string): string {
    const canon = this.normalizeJidSafe(remoteJid);
    return `${botId || 'default'}::${canon || String(remoteJid ?? '').trim()}`;
  }

  private pruneNativeSessions(): void {
    const now = Date.now();
    for (const [id, rec] of this.nativeCardSessions.entries()) {
      if (rec.expiresAtMs < now) {
        this.nativeCardSessions.delete(id);
      }
    }
    while (this.nativeCardSessions.size > 400) {
      const oldest = this.nativeCardSessions.keys().next().value;
      if (!oldest) break;
      this.nativeCardSessions.delete(oldest);
    }
  }

  private extractCardButtonIds(payload: InteractiveCardPayload): Set<string> {
    const ids = new Set<string>();
    for (const sec of payload.sections ?? []) {
      for (const row of sec.rows ?? []) {
        const id = String(row.id ?? '').trim();
        if (id) ids.add(id);
      }
    }
    for (const btn of payload.buttons ?? []) {
      if ((btn.type ?? 'quick_reply') === 'quick_reply') {
        const id = String(btn.id ?? '').trim();
        if (id) ids.add(id);
      }
    }
    return ids;
  }

  recordNativeCardSession(params: {
    botId: string;
    sentMessageId: string | null | undefined;
    remoteJid: string;
    candidateAltJids?: Array<string | null | undefined>;
    payload: InteractiveCardPayload;
  }): void {
    const msgId = String(params.sentMessageId ?? '').trim();
    const canonChat = this.normalizeJidSafe(params.remoteJid);
    if (!msgId || !canonChat) return;
    const altJids = Array.from(
      new Set(
        [params.remoteJid, ...(params.candidateAltJids ?? [])]
          .map((j) => this.normalizeJidSafe(j))
          .filter(Boolean)
      )
    );
    this.nativeCardSessions.set(msgId, {
      sentMessageId: msgId,
      botId: params.botId || 'default',
      chatJid: canonChat,
      chatAltJids: altJids,
      allowedButtonIds: this.extractCardButtonIds(params.payload),
      respondedButtonIds: new Set<string>(),
      expiresAtMs: Date.now() + ACTIVE_FALLBACK_SESSION_TTL_MS,
    });
    this.pruneNativeSessions();
  }

  private matchesSessionChat(
    session: InteractiveCardSessionRecord,
    candidateJids: Array<string | null | undefined>
  ): boolean {
    const normalizedCandidates = candidateJids
      .map((j) => this.normalizeJidSafe(j))
      .filter(Boolean);
    const sessionJids = [session.chatJid, ...session.chatAltJids].filter(Boolean);
    for (const sJid of sessionJids) {
      for (const cJid of normalizedCandidates) {
        if (sJid === cJid || areJidsSameUser(sJid, cJid)) {
          return true;
        }
      }
    }
    return false;
  }

  hasAuthorizedCallbackSession(
    botId: string,
    candidateJids: Array<string | null | undefined>,
    stanzaId: string | null | undefined,
    selectedId: string
  ): boolean {
    this.pruneNativeSessions();
    const cleanStanza = String(stanzaId ?? '').trim();
    const cleanSelected = String(selectedId ?? '').trim();
    if (!cleanStanza || !cleanSelected) return false;
    const session = this.nativeCardSessions.get(cleanStanza);
    if (!session) return false;
    if (session.botId !== (botId || 'default')) return false;
    if (!session.allowedButtonIds.has(cleanSelected)) return false;
    return this.matchesSessionChat(session, candidateJids);
  }

  /**
   * Mencegah eksekusi ulang saat callback tombol WhatsApp terkirim ganda (inboundMsgId duplikat
   * atau tombol yang sama ditekan berulang pada stanza kartu yang sama).
   */
  consumeInteractiveCallback(params: {
    botId: string;
    inboundMsgId?: string | null;
    stanzaId?: string | null;
    selectedId: string;
    candidateJids: Array<string | null | undefined>;
  }): { allowed: boolean; reason?: string } {
    this.pruneNativeSessions();
    const cleanInboundId = String(params.inboundMsgId ?? '').trim();
    const cleanStanza = String(params.stanzaId ?? '').trim();
    const cleanSelected = String(params.selectedId ?? '').trim();

    if (cleanInboundId && this.processedCallbackInboundIds.has(cleanInboundId)) {
      return { allowed: false, reason: 'duplicate_inbound_callback_id' };
    }

    if (cleanStanza) {
      const session = this.nativeCardSessions.get(cleanStanza);
      if (session && session.botId === (params.botId || 'default')) {
        if (!this.matchesSessionChat(session, params.candidateJids)) {
          return { allowed: false, reason: 'cross_chat_callback_stanza' };
        }
        if (cleanSelected && session.respondedButtonIds.has(cleanSelected)) {
          return { allowed: false, reason: 'duplicate_stanza_button_click' };
        }
        if (cleanSelected) {
          session.respondedButtonIds.add(cleanSelected);
        }
      }
    }

    if (cleanInboundId) {
      this.processedCallbackInboundIds.add(cleanInboundId);
      while (this.processedCallbackInboundIds.size > 500) {
        const oldest = this.processedCallbackInboundIds.values().next().value;
        if (!oldest) break;
        this.processedCallbackInboundIds.delete(oldest);
      }
    }
    return { allowed: true };
  }

  clearNumberedMenuSession(botId: string, remoteJid: string): void {
    this.fallbackMenuSessions.delete(this.buildSessionKey(botId, remoteJid));
  }

  recordNumberedMenuSession(
    botId: string,
    remoteJid: string,
    payload: InteractiveCardPayload,
    candidateAltJids?: Array<string | null | undefined>
  ): number {
    const optionsByIndex = new Map<string, string>();
    let idx = 1;
    for (const sec of payload.sections ?? []) {
      for (const row of sec.rows) {
        if (row.id.trim()) {
          optionsByIndex.set(String(idx), row.id.trim());
          idx += 1;
        }
      }
    }
    for (const btn of [...(payload.buttons ?? []), ...(payload.fallbackButtons ?? [])]) {
      const btnType = btn.type ?? 'quick_reply';
      if (btnType === 'quick_reply' && btn.id.trim()) {
        optionsByIndex.set(String(idx), btn.id.trim());
        idx += 1;
      }
    }
    if (optionsByIndex.size > 0) {
      const jidsToBind = Array.from(
        new Set([remoteJid, ...(candidateAltJids ?? [])].map((j) => this.normalizeJidSafe(j)).filter(Boolean))
      );
      const expiresAtMs = Date.now() + ACTIVE_FALLBACK_SESSION_TTL_MS;
      for (const targetJid of jidsToBind) {
        const key = this.buildSessionKey(botId, targetJid);
        this.fallbackMenuSessions.set(key, {
          expiresAtMs,
          optionsByIndex,
        });
      }
      while (this.fallbackMenuSessions.size > 400) {
        const oldest = this.fallbackMenuSessions.keys().next().value;
        if (!oldest) break;
        this.fallbackMenuSessions.delete(oldest);
      }
    }
    return optionsByIndex.size;
  }

  resolveNumberedReply(botId: string, remoteJid: string, rawText: string): string | null {
    const clean = rawText.trim();
    if (!/^\d{1,2}$/.test(clean)) return null;
    const key = this.buildSessionKey(botId, remoteJid);
    const session = this.fallbackMenuSessions.get(key);
    if (!session || session.optionsByIndex.size === 0) return null;
    if (session.expiresAtMs < Date.now()) {
      this.fallbackMenuSessions.delete(key);
      return null;
    }
    const matched = session.optionsByIndex.get(clean) ?? null;
    if (matched) {
      session.expiresAtMs = Date.now() + ACTIVE_FALLBACK_SESSION_TTL_MS;
    }
    return matched;
  }

  resolveNumberedReplyForCandidates(
    botId: string,
    candidateJids: Array<string | null | undefined>,
    rawText: string
  ): string | null {
    for (const jid of candidateJids) {
      const cleanJid = String(jid ?? '').trim();
      if (!cleanJid) continue;
      const match = this.resolveNumberedReply(botId, cleanJid, rawText);
      if (match) return match;
    }
    return null;
  }

  formatFallbackCardText(payload: InteractiveCardPayload): string {
    const lines: string[] = [
      `╭━━━〔 🤖 ${payload.title.trim()} 〕━━━╮`,
    ];
    if (payload.subtitle?.trim()) {
      lines.push(`┃ _${payload.subtitle.trim()}_`);
    }
    lines.push('┃');
    for (const line of payload.bodyText.split('\n')) {
      lines.push(line ? `┃ ${line}` : '┃');
    }

    let counter = 1;
    if (Array.isArray(payload.sections) && payload.sections.length > 0) {
      lines.push('┃');
      lines.push('┃ *Pilih Kategori / Aksi (balas angka atau ketik perintah):*');
      for (const sec of payload.sections) {
        if (sec.title.trim()) {
          lines.push(`┃ ▸ *${sec.title.trim()}*`);
        }
        for (const row of sec.rows) {
          const desc = row.description?.trim() ? ` — _${row.description.trim()}_` : '';
          lines.push(`┃   ${counter}. *${row.title.trim()}* (\`${row.id.trim()}\`)${desc}`);
          counter += 1;
        }
      }
    }

    const fallbackButtonsList = [
      ...(Array.isArray(payload.buttons) ? payload.buttons : []),
      ...(Array.isArray(payload.fallbackButtons) ? payload.fallbackButtons : []),
    ];
    if (fallbackButtonsList.length > 0) {
      const quickButtons = fallbackButtonsList.filter((b) => (b.type ?? 'quick_reply') === 'quick_reply');
      const linkOrActionButtons = fallbackButtonsList.filter(
        (b) => (b.type ?? 'quick_reply') !== 'quick_reply'
      );
      if (quickButtons.length > 0) {
        lines.push('┃');
        lines.push('┃ *Aksi Cepat:*');
        for (const btn of quickButtons) {
          lines.push(`┃   ${counter}. *${btn.displayText.trim()}* → \`${btn.id.trim()}\``);
          counter += 1;
        }
      }
      if (linkOrActionButtons.length > 0) {
        lines.push('┃');
        lines.push('┃ *Tautan / Referensi:*');
        for (const btn of linkOrActionButtons) {
          if (btn.type === 'cta_url' && btn.url) {
            lines.push(`┃   • *${btn.displayText.trim()}*: ${btn.url.trim()}`);
          } else if (btn.type === 'cta_copy' && btn.copyCode) {
            lines.push(`┃   • *${btn.displayText.trim()}*: \`${btn.copyCode.trim()}\``);
          } else if (btn.type === 'cta_call' && btn.phoneNumber) {
            lines.push(`┃   • *${btn.displayText.trim()}*: ${btn.phoneNumber.trim()}`);
          }
        }
      }
    }

    lines.push('┃');
    lines.push(`┃ ${payload.footer?.trim() || CUYARA_ASSISTANT_FOOTER}`);
    lines.push('╰━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━╯');
    return lines.join('\n');
  }

  private convertCardButtons(payload: InteractiveCardPayload): NativeFlowButtonInput[] {
    const buttons: NativeFlowButtonInput[] = [];
    const hasSections = Array.isArray(payload.sections) && payload.sections.length > 0;
    if (hasSections) {
      buttons.push({
        type: 'single_select',
        title: payload.buttonLabel || 'Pilih Menu',
        sections: payload.sections!.map((s) => ({
          title: s.title,
          rows: s.rows.map((r) => ({
            id: r.id,
            title: r.title,
            description: r.description || '',
          })),
        })),
      });
    }
    for (const btn of (payload.buttons ?? []).slice(0, 3)) {
      const btnType = btn.type ?? 'quick_reply';
      if (btnType === 'cta_url' && btn.url) {
        buttons.push({
          type: 'cta_url',
          displayText: btn.displayText,
          url: btn.url,
          ...(btn.merchantUrl ? { merchantUrl: btn.merchantUrl } : {}),
        });
      } else if (btnType === 'cta_copy' && btn.copyCode) {
        buttons.push({
          type: 'cta_copy',
          displayText: btn.displayText,
          copyCode: btn.copyCode,
          id: btn.id,
        });
      } else if (btnType === 'cta_call' && btn.phoneNumber) {
        buttons.push({
          type: 'cta_call',
          displayText: btn.displayText,
          phoneNumber: btn.phoneNumber,
        });
      } else {
        buttons.push({
          type: 'quick_reply',
          displayText: btn.displayText,
          id: btn.id,
        });
      }
    }
    return buttons;
  }

  private async trySendNativeInteractive(
    sock: WASocket,
    botId: string,
    remoteJid: string,
    payload: InteractiveCardPayload,
    mediaBuf?: { buffer: Buffer; mimeType: string } | null,
    options?: {
      quoted?: WAMessage;
      relayTimeoutMs?: number;
      mediaUploadTimeoutMs?: number;
      strictNativeCompatibility?: boolean;
      includeBotNode?: boolean;
      wrapViewOnce?: boolean;
      allowMixedButtons?: boolean;
    }
  ): Promise<{
    messageId: string | null;
    payloadBuilt: boolean;
    relayAttempted: boolean;
    relayCompleted: boolean;
  }> {
    if (typeof sock.relayMessage !== 'function') {
      return { messageId: null, payloadBuilt: false, relayAttempted: false, relayCompleted: false };
    }
    const strictCompatibility = options?.strictNativeCompatibility ?? true;
    const buttons = this.convertCardButtons(payload);
    if (buttons.length === 0) {
      return { messageId: null, payloadBuilt: false, relayAttempted: false, relayCompleted: false };
    }

    // Validasi ketat sebelum membuat & merelay pesan interaktif
    validateNativeFlowButtonCombination(buttons, {
      strictCompatibility,
      hasMediaHeader: Boolean(mediaBuf),
    });

    const { messageId } = await sendNativeInteractiveMessage(
      sock,
      remoteJid,
      {
        title: payload.title,
        subtitle: payload.subtitle || '',
        bodyText: payload.bodyText,
        footer: payload.footer || CUYARA_ASSISTANT_FOOTER,
        buttons,
      },
      {
        quoted: options?.quoted,
        mediaBuf,
        botId,
        nativeFlowName: inferNativeFlowName(buttons),
        includeBotNode: options?.includeBotNode ?? false,
        wrapViewOnce: options?.wrapViewOnce ?? false,
        strictCompatibility,
        relayTimeoutMs: options?.relayTimeoutMs,
        mediaUploadTimeoutMs: options?.mediaUploadTimeoutMs,
      }
    );
    this.rememberSentId?.(messageId);
    return {
      messageId,
      payloadBuilt: true,
      relayAttempted: true,
      relayCompleted: true,
    };
  }

  async sendInteractiveOrFallback(
    sock: WASocket,
    botId: string,
    remoteJid: string,
    payload: InteractiveCardPayload,
    options?: {
      quoted?: WAMessage;
      candidateAltJids?: Array<string | null | undefined>;
      mediaTimeoutMs?: number;
      relayTimeoutMs?: number;
      mediaUploadTimeoutMs?: number;
      strictNativeCompatibility?: boolean;
      includeBotNode?: boolean;
      wrapViewOnce?: boolean;
      allowMixedButtons?: boolean;
      requireDeliveryProof?: boolean;
      deliveryAckTimeoutMs?: number;
      preferTextFallback?: boolean;
      verifyDeliveryAck?: (
        messageId: string,
        remoteJid: string,
        timeoutMs: number
      ) => Promise<InteractiveDeliveryAckResult>;
    }
  ): Promise<InteractiveSendOutcome> {
    const preferTextOnly = Boolean(payload.preferTextOnly || options?.preferTextFallback);
    const shouldTryNative = payload.preferNativeInteractive === true;
    const media =
      !preferTextOnly && payload.assetKey
        ? await this.assetConfigManager
            ?.resolveMediaBuffer(payload.assetKey, {
              timeoutMs: options?.mediaTimeoutMs ?? 1200,
            })
            .catch((err) => {
              const reason = sanitizeLogText(
                err instanceof Error ? err.message : 'Asset load error'
              );
              this.logger?.push(
                'WARN',
                'COMMAND',
                `Gagal memuat aset menu (${payload.assetKey}): ${reason}`
              );
              return null;
            })
        : null;
    const hasValidMedia = Boolean(
      media?.buffer &&
        media.buffer.length > 0 &&
        (!media.mimeType || media.mimeType.startsWith('image/'))
    );

    let payloadBuilt = false;
    let relayAttempted = false;
    let relayCompleted = false;
    let serverAckReceived = false;
    let deliveryAckReceived = false;
    let nackReceived = false;
    let nackErrorCode: string | undefined;
    let fallbackReason: string | undefined;

    if (shouldTryNative) {
      if (typeof sock.relayMessage !== 'function') {
        fallbackReason = 'relayMessage_unavailable';
      } else {
        try {
          const nativeAttempt = await this.trySendNativeInteractive(
            sock,
            botId,
            remoteJid,
            payload,
            null,
            {
              quoted: options?.quoted,
              relayTimeoutMs: options?.relayTimeoutMs,
              mediaUploadTimeoutMs: options?.mediaUploadTimeoutMs,
              strictNativeCompatibility: options?.strictNativeCompatibility,
              includeBotNode: options?.includeBotNode,
              wrapViewOnce: options?.wrapViewOnce,
              allowMixedButtons: options?.allowMixedButtons,
            }
          );
          payloadBuilt = nativeAttempt.payloadBuilt;
          relayAttempted = nativeAttempt.relayAttempted;
          relayCompleted = nativeAttempt.relayCompleted;

          if (nativeAttempt.messageId) {
            this.recordNativeCardSession({
              botId,
              sentMessageId: nativeAttempt.messageId,
              remoteJid,
              candidateAltJids: options?.candidateAltJids,
              payload,
            });

            if (typeof options?.verifyDeliveryAck === 'function') {
              const ackRes: InteractiveDeliveryAckResult = await options
                .verifyDeliveryAck(
                  nativeAttempt.messageId,
                  remoteJid,
                  options.deliveryAckTimeoutMs ?? 1800
                )
                .catch(
                  (ackErr): InteractiveDeliveryAckResult => ({
                    ackReceived: false,
                    serverAckReceived: false,
                    deliveryAckReceived: false,
                    nackReceived: false,
                    reason: ackErr instanceof Error ? ackErr.message : 'ack_probe_failed',
                  })
                );

              serverAckReceived = Boolean(ackRes.serverAckReceived ?? ackRes.ackReceived);
              deliveryAckReceived = Boolean(
                ackRes.deliveryAckReceived ?? (ackRes.ackReceived && !ackRes.nackReceived && !ackRes.errorCode)
              );
              nackReceived = Boolean(ackRes.nackReceived || ackRes.errorCode);
              nackErrorCode = ackRes.errorCode;

              if (nackReceived || !deliveryAckReceived) {
                fallbackReason =
                  ackRes.reason ||
                  (ackRes.errorCode
                    ? `server_nack_${ackRes.errorCode}`
                    : serverAckReceived
                      ? 'server_ack_without_delivery_proof'
                      : 'delivery_ack_timeout');
              }
            }

            if (deliveryAckReceived && !nackReceived) {
              const numberedOptionsCount = this.recordNumberedMenuSession(
                botId,
                remoteJid,
                payload,
                options?.candidateAltJids
              );
              return {
                sentMessageId: nativeAttempt.messageId,
                confirmedSent: true,
                deliveryMode: 'NATIVE_INTERACTIVE',
                numberedOptionsCount,
                nativePayloadBuilt: true,
                nativeRelayed: true,
                realClientRenderVerified: false,
                payload_built: true,
                relay_attempted: true,
                relay_completed: true,
                server_ack_received: serverAckReceived,
                delivery_ack_received: true,
                nack_received: false,
                delivery_status: 'NATIVE_DELIVERY_ACKED_RENDER_UNVERIFIED',
                real_client_render_verified: false,
              };
            }

            if (!options?.requireDeliveryProof && !nackReceived) {
              const numberedOptionsCount = this.recordNumberedMenuSession(
                botId,
                remoteJid,
                payload,
                options?.candidateAltJids
              );
              // CRITICAL: relayMessage() resolving is NOT proof of server ACK, delivery, or client render.
              return {
                sentMessageId: nativeAttempt.messageId,
                confirmedSent: false,
                deliveryMode: 'NATIVE_INTERACTIVE',
                numberedOptionsCount,
                nativePayloadBuilt: true,
                nativeRelayed: true,
                realClientRenderVerified: false,
                payload_built: true,
                relay_attempted: true,
                relay_completed: true,
                server_ack_received: serverAckReceived,
                delivery_ack_received: false,
                nack_received: false,
                delivery_status: 'NATIVE_RELAYED_UNVERIFIED_DELIVERY',
                real_client_render_verified: false,
                ...(fallbackReason ? { fallbackReason } : {}),
              };
            }

            fallbackReason = fallbackReason || 'relay_completed_without_delivery_proof';
            this.logger?.push(
              'WARN',
              'COMMAND',
              `Native interactive relay tidak terverifikasi (${fallbackReason}); mengirim fallback teks bernomor 1x agar chat tidak kosong.`
            );
          } else {
            fallbackReason = 'native_buttons_empty';
          }
        } catch (nativeErr) {
          const isValidationErr = nativeErr instanceof InteractiveValidationError;
          payloadBuilt = !isValidationErr;
          relayAttempted = !isValidationErr;
          relayCompleted = false;
          const reason = sanitizeLogText(
            nativeErr instanceof Error ? nativeErr.message : 'Native interactive gagal'
          );
          fallbackReason = reason || 'native_relay_error';
          this.logger?.push(
            'WARN',
            'COMMAND',
            `Native interactive UI dilewati/gagal (${reason}); beralih ke fallback yang terlihat.`
          );
        }
      }
    }

    const baseFallbackText = this.formatFallbackCardText(payload);
    const fallbackText =
      relayAttempted && !deliveryAckReceived && fallbackReason
        ? `${baseFallbackText}\n\n⚠️ _Mode teks bernomor aktif (native_status=${nackReceived ? `DELIVERY_UNVERIFIED/${nackErrorCode ? `NACK_${nackErrorCode}` : 'NACK'}` : 'DELIVERY_UNVERIFIED'}, alasan=${sanitizeLogText(fallbackReason)})._`
        : baseFallbackText;
    let fallbackExecuted = false;

    // If native relay already completed without delivery proof, immediately send guaranteed plain text fallback once.
    const shouldSkipImageFallback =
      preferTextOnly || (relayCompleted && !deliveryAckReceived);

    if (!fallbackExecuted && !shouldSkipImageFallback && hasValidMedia && media) {
      try {
        const sent = await sock.sendMessage(
          remoteJid,
          {
            image: media.buffer,
            caption: fallbackText,
            mimetype: media.mimeType || 'image/jpeg',
          },
          options?.quoted ? { quoted: options.quoted } : undefined
        );
        const sentId = sent?.key?.id ?? null;
        const confirmedSent = Boolean(sentId || (sent && typeof sent === 'object'));
        if (confirmedSent) {
          fallbackExecuted = true;
          this.rememberSentId?.(sentId);
          const numberedOptionsCount = this.recordNumberedMenuSession(
            botId,
            remoteJid,
            payload,
            options?.candidateAltJids
          );
          return {
            sentMessageId: sentId,
            confirmedSent: true,
            deliveryMode: 'CAPTURED_IMAGE_FALLBACK',
            numberedOptionsCount,
            nativePayloadBuilt: payloadBuilt,
            nativeRelayed: relayCompleted,
            realClientRenderVerified: false,
            payload_built: payloadBuilt,
            relay_attempted: relayAttempted,
            relay_completed: relayCompleted,
            server_ack_received: serverAckReceived,
            delivery_ack_received: deliveryAckReceived,
            nack_received: nackReceived,
            ...(nackErrorCode ? { nack_error_code: nackErrorCode } : {}),
            delivery_status:
              relayAttempted && !deliveryAckReceived
                ? 'NATIVE_DELIVERY_UNCONFIRMED_FALLBACK_SENT'
                : 'IMAGE_FALLBACK_SENT',
            real_client_render_verified: false,
            ...(relayAttempted || fallbackReason ? { fallbackReason } : {}),
          };
        }
        this.logger?.push(
          'WARN',
          'COMMAND',
          'Pengiriman banner menu mengembalikan respons kosong; mencoba fallback teks.'
        );
      } catch (imgErr) {
        const reason = sanitizeLogText(imgErr instanceof Error ? imgErr.message : 'Image send failed');
        this.logger?.push(
          'WARN',
          'COMMAND',
          `Pengiriman gambar menu (${payload.assetKey ?? 'banner'}) gagal (${reason}); beralih ke fallback teks.`
        );
      }
    }

    if (fallbackExecuted) {
      throw new Error('Duplicate fallback send prevented.');
    }

    let sent: Awaited<ReturnType<WASocket['sendMessage']>>;
    try {
      sent = await sock.sendMessage(
        remoteJid,
        { text: fallbackText },
        options?.quoted ? { quoted: options.quoted } : undefined
      );
    } catch (textErr) {
      this.clearNumberedMenuSession(botId, remoteJid);
      throw textErr;
    }
    const sentId = sent?.key?.id ?? null;
    const confirmedSent = Boolean(sentId || (sent && typeof sent === 'object'));
    if (!confirmedSent) {
      this.clearNumberedMenuSession(botId, remoteJid);
      throw new Error('WhatsApp socket tidak mengembalikan konfirmasi pengiriman pesan menu.');
    }
    fallbackExecuted = true;
    this.rememberSentId?.(sentId);
    const numberedOptionsCount = this.recordNumberedMenuSession(
      botId,
      remoteJid,
      payload,
      options?.candidateAltJids
    );
    return {
      sentMessageId: sentId,
      confirmedSent: true,
      deliveryMode: 'TEXT_FALLBACK',
      numberedOptionsCount,
      nativePayloadBuilt: payloadBuilt,
      nativeRelayed: relayCompleted,
      realClientRenderVerified: false,
      payload_built: payloadBuilt,
      relay_attempted: relayAttempted,
      relay_completed: relayCompleted,
      server_ack_received: serverAckReceived,
      delivery_ack_received: deliveryAckReceived,
      nack_received: nackReceived,
      ...(nackErrorCode ? { nack_error_code: nackErrorCode } : {}),
      delivery_status:
        relayAttempted && !deliveryAckReceived
          ? 'NATIVE_DELIVERY_UNCONFIRMED_FALLBACK_SENT'
          : 'TEXT_FALLBACK_SENT',
      real_client_render_verified: false,
      ...(relayAttempted || fallbackReason ? { fallbackReason } : {}),
    };
  }
}
