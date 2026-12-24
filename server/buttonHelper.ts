import crypto from 'node:crypto';
import {
  WAProto,
  generateWAMessageFromContent,
  normalizeMessageContent,
  prepareWAMessageMedia,
  type BinaryNode,
  type WAMessage,
  type WASocket,
  type proto,
} from '@whiskeysockets/baileys';
import { withScopedBaileysTempWorkspace } from './tempDirectoryManager.ts';

export class InteractiveValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InteractiveValidationError';
  }
}

export interface NativeFlowSelectRow {
  id: string;
  title: string;
  description?: string;
  header?: string;
}

export interface NativeFlowSelectSection {
  title: string;
  rows: NativeFlowSelectRow[];
}

export type NativeFlowButtonInput =
  | {
      type: 'quick_reply';
      displayText: string;
      id: string;
    }
  | {
      type: 'single_select';
      title: string;
      sections: NativeFlowSelectSection[];
    }
  | {
      type: 'cta_url';
      displayText: string;
      url: string;
      merchantUrl?: string;
    }
  | {
      type: 'cta_copy';
      displayText: string;
      copyCode: string;
      id?: string;
    }
  | {
      type: 'cta_call';
      displayText: string;
      phoneNumber: string;
    };

export interface NativeFlowButtonProto {
  name: string;
  buttonParamsJson: string;
}

export interface NativeFlowMessageInput {
  title?: string;
  subtitle?: string;
  bodyText: string;
  footer?: string;
  buttons: NativeFlowButtonInput[];
  headerMedia?: {
    imageMessage?: proto.Message.IImageMessage;
    videoMessage?: proto.Message.IVideoMessage;
    documentMessage?: proto.Message.IDocumentMessage;
  };
  mentions?: string[];
  messageParamsJson?: string;
}

export interface NativeFlowValidationOptions {
  strictCompatibility?: boolean;
  maxButtons?: number;
  hasMediaHeader?: boolean;
}

export interface NativeFlowBuildOptions {
  wrapViewOnce?: boolean;
  strictCompatibility?: boolean;
  messageVersion?: number;
}

export interface SendNativeInteractiveOptions {
  quoted?: WAMessage;
  mediaBuf?: { buffer: Buffer; mimeType: string } | null;
  botId?: string;
  includeBotNode?: boolean;
  nativeFlowName?: string;
  wrapViewOnce?: boolean;
  strictCompatibility?: boolean;
  messageVersion?: number;
  relayTimeoutMs?: number;
  mediaUploadTimeoutMs?: number;
}

export interface NativeInteractiveInspectionResult {
  protobufValid: boolean;
  buttonParamsJsonValid: boolean;
  buttonCount: number;
  buttonTypes: string[];
  decodedButtons: Array<{ name: string; parsedParams: Record<string, unknown> }>;
  additionalNodes: BinaryNode[];
  nodeTags: string[];
  hasMediaHeader: boolean;
  wrappedInViewOnce: boolean;
  compatibilityWarnings: string[];
  messageContent: proto.IMessage;
}

const DEFAULT_MEDIA_UPLOAD_TIMEOUT_MS = 4500;
const DEFAULT_RELAY_TIMEOUT_MS = 6000;

async function withTimeoutGuard<T>(
  promise: Promise<T>,
  timeoutMs: number,
  label: string
): Promise<T> {
  const safeMs =
    typeof timeoutMs === 'number' && Number.isFinite(timeoutMs) && timeoutMs > 0
      ? Math.max(50, Math.floor(timeoutMs))
      : DEFAULT_RELAY_TIMEOUT_MS;
  let timer: ReturnType<typeof setTimeout> | null = null;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          const err = new Error(`${label} melewati batas waktu ${safeMs}ms.`);
          err.name = 'TimeoutError';
          reject(err);
        }, safeMs);
        if (typeof (timer as { unref?: () => void }).unref === 'function') {
          (timer as { unref: () => void }).unref();
        }
      }),
    ]);
  } finally {
    if (timer) {
      clearTimeout(timer);
    }
  }
}

export function isGroupOrBroadcastJid(jid: string): boolean {
  const clean = String(jid ?? '').trim().toLowerCase();
  return clean.endsWith('@g.us') || clean.endsWith('@broadcast') || clean.endsWith('@newsletter');
}

/**
 * Menentukan atribut `native_flow.name` sesuai kombinasi tombol yang dikirim.
 */
export function inferNativeFlowName(buttons: NativeFlowButtonInput[]): string {
  if (!Array.isArray(buttons) || buttons.length === 0) {
    return 'mixed';
  }
  const uniqueTypes = Array.from(new Set(buttons.map((b) => b?.type).filter(Boolean)));
  if (uniqueTypes.length === 1) {
    return uniqueTypes[0]!;
  }
  return 'mixed';
}

/**
 * Membangun additionalNodes WhatsApp Web/Baileys 7.0.2 untuk interactive native_flow.
 * - Default: hanya mengirim `<biz><interactive type="native_flow" v="1"><native_flow name="..." v="9"/></interactive></biz>`
 * - Node `<bot biz_bot="1"/>` TIDAK disertakan secara default karena akun pendamping personal/non-WABA
 *   umumnya ditolak server dengan ACK error 405 (not-allowed); hanya aktif jika `includeBotNode: true`.
 */
export function buildInteractiveNodes(
  remoteJid: string,
  options?: { includeBotNode?: boolean; nativeFlowName?: string }
): BinaryNode[] {
  const flowName = String(options?.nativeFlowName ?? '').trim() || 'mixed';
  const nodes: BinaryNode[] = [
    {
      tag: 'biz',
      attrs: {},
      content: [
        {
          tag: 'interactive',
          attrs: { type: 'native_flow', v: '1' },
          content: [
            {
              tag: 'native_flow',
              attrs: { name: flowName, v: '9' },
              content: [],
            },
          ],
        },
      ],
    },
  ];

  if (!isGroupOrBroadcastJid(remoteJid) && options?.includeBotNode === true) {
    nodes.push({
      tag: 'bot',
      attrs: { biz_bot: '1' },
    });
  }

  return nodes;
}

export function convertNativeFlowButton(button: NativeFlowButtonInput): NativeFlowButtonProto {
  if (!button || typeof button !== 'object') {
    throw new InteractiveValidationError('Definisi tombol interaktif tidak valid.');
  }

  switch (button.type) {
    case 'quick_reply': {
      const displayText = String(button.displayText ?? '').trim();
      const id = String(button.id ?? '').trim();
      if (!displayText || !id) {
        throw new InteractiveValidationError('Tombol quick_reply membutuhkan displayText dan id.');
      }
      return {
        name: 'quick_reply',
        buttonParamsJson: JSON.stringify({
          display_text: displayText,
          id,
        }),
      };
    }

    case 'single_select': {
      const title = String(button.title ?? '').trim() || 'Pilih Menu';
      if (!Array.isArray(button.sections) || button.sections.length === 0) {
        throw new InteractiveValidationError('Tombol single_select membutuhkan minimal 1 section.');
      }
      const sections = button.sections.map((section) => {
        if (!section || !Array.isArray(section.rows) || section.rows.length === 0) {
          throw new InteractiveValidationError('Setiap section single_select wajib memiliki minimal 1 row.');
        }
        return {
          title: String(section.title ?? '').trim() || 'Menu',
          rows: section.rows.map((row) => {
            const rowId = String(row.id ?? '').trim();
            const rowTitle = String(row.title ?? '').trim();
            if (!rowId || !rowTitle) {
              throw new InteractiveValidationError('Setiap row single_select membutuhkan id dan title.');
            }
            return {
              id: rowId,
              title: rowTitle,
              description: String(row.description ?? ''),
              ...(row.header ? { header: String(row.header) } : {}),
            };
          }),
        };
      });
      return {
        name: 'single_select',
        buttonParamsJson: JSON.stringify({
          title,
          sections,
        }),
      };
    }

    case 'cta_url': {
      const displayText = String(button.displayText ?? '').trim();
      const rawUrl = String(button.url ?? '').trim();
      if (!displayText || !rawUrl) {
        throw new InteractiveValidationError('Tombol cta_url membutuhkan displayText dan url.');
      }
      let parsed: URL;
      try {
        parsed = new URL(rawUrl);
      } catch {
        throw new InteractiveValidationError(`URL cta_url tidak valid: ${rawUrl}`);
      }
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
        throw new InteractiveValidationError('URL cta_url wajib menggunakan skema http/https.');
      }
      return {
        name: 'cta_url',
        buttonParamsJson: JSON.stringify({
          display_text: displayText,
          url: parsed.toString(),
          merchant_url: button.merchantUrl ? String(button.merchantUrl).trim() : parsed.toString(),
        }),
      };
    }

    case 'cta_copy': {
      const displayText = String(button.displayText ?? '').trim();
      const copyCode = String(button.copyCode ?? '').trim();
      if (!displayText || !copyCode) {
        throw new InteractiveValidationError('Tombol cta_copy membutuhkan displayText dan copyCode.');
      }
      return {
        name: 'cta_copy',
        buttonParamsJson: JSON.stringify({
          display_text: displayText,
          id: button.id ? String(button.id).trim() : copyCode,
          copy_code: copyCode,
        }),
      };
    }

    case 'cta_call': {
      const displayText = String(button.displayText ?? '').trim();
      const phoneDigits = String(button.phoneNumber ?? '').replace(/[^\d+]/g, '');
      if (!displayText || phoneDigits.length < 6) {
        throw new InteractiveValidationError('Tombol cta_call membutuhkan displayText dan nomor telepon valid.');
      }
      return {
        name: 'cta_call',
        buttonParamsJson: JSON.stringify({
          display_text: displayText,
          phone_number: phoneDigits,
        }),
      };
    }

    default: {
      throw new InteractiveValidationError('Tipe tombol native_flow tidak dikenali.');
    }
  }
}

export function validateNativeFlowButtonCombination(
  buttons: NativeFlowButtonInput[],
  options?: NativeFlowValidationOptions
): {
  converted: NativeFlowButtonProto[];
  buttonTypes: string[];
  compatibilityWarnings: string[];
} {
  if (!Array.isArray(buttons) || buttons.length === 0) {
    throw new InteractiveValidationError('Pesan interaktif membutuhkan minimal 1 tombol.');
  }
  const maxButtons = options?.maxButtons ?? 10;
  if (buttons.length > maxButtons) {
    throw new InteractiveValidationError(
      `Jumlah tombol native_flow maksimal ${maxButtons} tombol per kartu.`
    );
  }

  let singleSelectCount = 0;
  let quickReplyCount = 0;
  let ctaCount = 0;
  const seenActionIds = new Set<string>();

  for (const btn of buttons) {
    if (!btn || typeof btn !== 'object') {
      throw new InteractiveValidationError('Definisi tombol interaktif tidak valid.');
    }
    if (btn.type === 'quick_reply') {
      quickReplyCount += 1;
      const id = String(btn.id ?? '').trim();
      if (seenActionIds.has(id)) {
        throw new InteractiveValidationError(`ID tombol duplikat pada kartu interaktif: ${id}`);
      }
      seenActionIds.add(id);
    } else if (btn.type === 'single_select') {
      singleSelectCount += 1;
      for (const sec of btn.sections ?? []) {
        for (const row of sec.rows ?? []) {
          const rowId = String(row.id ?? '').trim();
          if (seenActionIds.has(rowId)) {
            throw new InteractiveValidationError(`ID row duplikat pada kartu interaktif: ${rowId}`);
          }
          seenActionIds.add(rowId);
        }
      }
    } else if (btn.type === 'cta_url' || btn.type === 'cta_copy' || btn.type === 'cta_call') {
      ctaCount += 1;
    } else {
      throw new InteractiveValidationError(`Tipe tombol tidak valid: ${String((btn as { type?: unknown }).type)}`);
    }
  }

  if (singleSelectCount > 1) {
    throw new InteractiveValidationError(
      'Kombinasi tombol tidak valid: maksimal 1 tombol single_select per kartu.'
    );
  }

  const compatibilityWarnings: string[] = [];
  if (singleSelectCount > 0 && (quickReplyCount > 0 || ctaCount > 0)) {
    compatibilityWarnings.push('MIXED_SINGLE_SELECT_AND_QUICK_REPLY');
    if (options?.strictCompatibility) {
      throw new InteractiveValidationError(
        'Kombinasi single_select + tombol lain ditolak pada mode kompatibilitas ketat sampai terverifikasi di WhatsApp nyata.'
      );
    }
  }

  if (quickReplyCount > 3) {
    compatibilityWarnings.push('QUICK_REPLY_EXCEEDS_3');
    if (options?.strictCompatibility) {
      throw new InteractiveValidationError(
        'Kombinasi tombol tidak valid: quick_reply maksimal 3 tombol pada mode kompatibilitas ketat.'
      );
    }
  }

  if (options?.hasMediaHeader) {
    compatibilityWarnings.push('HEADER_MEDIA_WITHOUT_TOPLEVEL_MEDIATYPE');
  }

  const converted = buttons.map((b) => {
    const protoBtn = convertNativeFlowButton(b);
    let parsed: Record<string, unknown>;
    try {
      parsed = JSON.parse(protoBtn.buttonParamsJson) as Record<string, unknown>;
    } catch {
      throw new InteractiveValidationError(`buttonParamsJson tidak valid JSON untuk tombol ${protoBtn.name}.`);
    }
    if (!parsed || typeof parsed !== 'object') {
      throw new InteractiveValidationError(`buttonParamsJson harus berupa objek JSON untuk tombol ${protoBtn.name}.`);
    }
    return protoBtn;
  });

  return {
    converted,
    buttonTypes: converted.map((b) => b.name),
    compatibilityWarnings,
  };
}

export function buildNativeInteractiveMessageContent(
  input: NativeFlowMessageInput,
  options?: NativeFlowBuildOptions
): proto.IMessage {
  const bodyText = String(input.bodyText ?? '').trim();
  if (!bodyText) {
    throw new InteractiveValidationError('bodyText pesan interaktif tidak boleh kosong.');
  }

  const hasMediaAttachment = Boolean(
    input.headerMedia?.imageMessage ||
      input.headerMedia?.videoMessage ||
      input.headerMedia?.documentMessage
  );

  const { converted: nativeButtons } = validateNativeFlowButtonCombination(input.buttons, {
    strictCompatibility: options?.strictCompatibility,
    hasMediaHeader: hasMediaAttachment,
  });

  const cleanParamsJson = String(input.messageParamsJson ?? '').trim();
  if (cleanParamsJson) {
    try {
      JSON.parse(cleanParamsJson);
    } catch {
      throw new InteractiveValidationError('messageParamsJson tidak valid JSON.');
    }
  }

  const cleanTitle = String(input.title ?? '').trim();
  const cleanSubtitle = String(input.subtitle ?? '').trim();
  const cleanFooter = String(input.footer ?? '').trim();

  const headerObj: proto.Message.InteractiveMessage.IHeader = {
    title: cleanTitle,
    ...(cleanSubtitle ? { subtitle: cleanSubtitle } : {}),
    hasMediaAttachment,
    ...(input.headerMedia?.imageMessage
      ? { imageMessage: input.headerMedia.imageMessage }
      : {}),
    ...(input.headerMedia?.videoMessage
      ? { videoMessage: input.headerMedia.videoMessage }
      : {}),
    ...(input.headerMedia?.documentMessage
      ? { documentMessage: input.headerMedia.documentMessage }
      : {}),
  };

  const interactiveMessage: proto.Message.IInteractiveMessage = {
    header: headerObj,
    body: {
      text: bodyText,
    },
    ...(cleanFooter ? { footer: { text: cleanFooter } } : {}),
    nativeFlowMessage: {
      buttons: nativeButtons,
      messageVersion: options?.messageVersion ?? 1,
      ...(cleanParamsJson ? { messageParamsJson: cleanParamsJson } : {}),
    },
    ...(Array.isArray(input.mentions) && input.mentions.length > 0
      ? { contextInfo: { mentionedJid: input.mentions } }
      : {}),
  };

  const msgCtxInfo: proto.IMessageContextInfo = {
    deviceListMetadata: {},
    deviceListMetadataVersion: 2,
    messageSecret: crypto.randomBytes(32),
  };

  // Default: kirim interactiveMessage langsung di root WAProto.Message tanpa pembungkus viewOnceMessage
  // agar sesuai struktur protobuf modern dan tidak memicu penolakan klien/wrapper usang.
  if (options?.wrapViewOnce !== true) {
    return {
      messageContextInfo: msgCtxInfo,
      interactiveMessage,
    };
  }

  return {
    messageContextInfo: msgCtxInfo,
    viewOnceMessage: {
      message: {
        messageContextInfo: {
          deviceListMetadata: {},
          deviceListMetadataVersion: 2,
        },
        interactiveMessage,
      },
    },
  };
}

export interface NativeProtobufRoundtripResult {
  protobufValid: boolean;
  buttonParamsJsonValid: boolean;
  encodedBytes: number;
  buttonCount: number;
  buttonTypes: string[];
  decodedButtons: Array<{ name: string; parsedParams: Record<string, unknown> }>;
}

/**
 * Memverifikasi serialisasi protobuf `WAProto.Message.encode -> decode` serta validitas JSON
 * `buttonParamsJson` sebelum pesan interaktif diteruskan ke `sock.relayMessage()`.
 */
export function validateNativeInteractiveProtobufRoundtrip(
  messageContent: proto.IMessage,
  expectedButtonCount: number
): NativeProtobufRoundtripResult {
  const encoded = WAProto.Message.encode(messageContent).finish();
  const decoded = WAProto.Message.decode(encoded);
  const normalized = normalizeMessageContent(decoded);
  const decodedButtonsRaw = normalized?.interactiveMessage?.nativeFlowMessage?.buttons ?? [];

  let buttonParamsJsonValid = decodedButtonsRaw.length === expectedButtonCount;
  const decodedButtons: Array<{ name: string; parsedParams: Record<string, unknown> }> = [];
  for (const btn of decodedButtonsRaw) {
    const name = String(btn.name ?? '').trim();
    if (!name) {
      buttonParamsJsonValid = false;
    }
    try {
      const parsed = JSON.parse(String(btn.buttonParamsJson ?? '')) as Record<string, unknown>;
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        buttonParamsJsonValid = false;
        decodedButtons.push({ name, parsedParams: {} });
      } else {
        decodedButtons.push({ name, parsedParams: parsed });
      }
    } catch {
      buttonParamsJsonValid = false;
      decodedButtons.push({ name, parsedParams: {} });
    }
  }

  const protobufValid = Boolean(
    encoded.length > 0 &&
      normalized?.interactiveMessage?.nativeFlowMessage &&
      decodedButtonsRaw.length === expectedButtonCount
  );

  return {
    protobufValid,
    buttonParamsJsonValid,
    encodedBytes: encoded.length,
    buttonCount: decodedButtonsRaw.length,
    buttonTypes: decodedButtons.map((b) => b.name),
    decodedButtons,
  };
}

export function inspectNativeInteractivePayload(
  remoteJid: string,
  input: NativeFlowMessageInput,
  options?: {
    includeBotNode?: boolean;
    wrapViewOnce?: boolean;
    strictCompatibility?: boolean;
    nativeFlowName?: string;
    messageVersion?: number;
  }
): NativeInteractiveInspectionResult {
  const hasMediaHeader = Boolean(
    input.headerMedia?.imageMessage ||
      input.headerMedia?.videoMessage ||
      input.headerMedia?.documentMessage
  );
  const validation = validateNativeFlowButtonCombination(input.buttons, {
    strictCompatibility: options?.strictCompatibility,
    hasMediaHeader,
  });
  const wrapViewOnce = options?.wrapViewOnce === true;
  const messageContent = buildNativeInteractiveMessageContent(input, {
    wrapViewOnce,
    strictCompatibility: options?.strictCompatibility,
    messageVersion: options?.messageVersion,
  });
  const roundtrip = validateNativeInteractiveProtobufRoundtrip(
    messageContent,
    input.buttons.length
  );

  const flowName = options?.nativeFlowName ?? inferNativeFlowName(input.buttons);
  const additionalNodes = buildInteractiveNodes(remoteJid, {
    includeBotNode: options?.includeBotNode === true,
    nativeFlowName: flowName,
  });
  const nodeTags = additionalNodes.map((n) => n.tag);
  const warnings = [...validation.compatibilityWarnings];
  if (wrapViewOnce) {
    warnings.push('VIEW_ONCE_WRAPPER_PRESENT');
  }
  if (nodeTags.includes('bot')) {
    warnings.push('BOT_BIZ_NODE_ON_PRIVATE_CHAT');
  }

  return {
    protobufValid: roundtrip.protobufValid,
    buttonParamsJsonValid: roundtrip.buttonParamsJsonValid,
    buttonCount: roundtrip.buttonCount,
    buttonTypes: roundtrip.buttonTypes,
    decodedButtons: roundtrip.decodedButtons,
    additionalNodes,
    nodeTags,
    hasMediaHeader,
    wrappedInViewOnce: wrapViewOnce,
    compatibilityWarnings: warnings,
    messageContent,
  };
}

export async function sendNativeInteractiveMessage(
  sock: WASocket,
  remoteJid: string,
  input: NativeFlowMessageInput,
  options?: SendNativeInteractiveOptions
): Promise<{
  messageId: string;
  additionalNodes: BinaryNode[];
  buttonNames: string[];
  payloadBuilt: boolean;
  relayAttempted: boolean;
  relayCompleted: boolean;
  protobufBytes: number;
}> {
  const cleanJid = String(remoteJid ?? '').trim();
  if (!cleanJid) {
    throw new InteractiveValidationError('Target remoteJid tidak boleh kosong.');
  }
  if (typeof sock?.relayMessage !== 'function') {
    throw new Error('Socket Baileys tidak mendukung relayMessage untuk native interactive UI.');
  }

  let headerMedia = input.headerMedia;
  if (!headerMedia && options?.mediaBuf && typeof sock.waUploadToServer === 'function') {
    try {
      const mediaTimeoutMs = options.mediaUploadTimeoutMs ?? DEFAULT_MEDIA_UPLOAD_TIMEOUT_MS;
      const prepared = await withTimeoutGuard(
        withScopedBaileysTempWorkspace(
          { feature: 'interactive-header-media', botId: options.botId },
          async () =>
            await prepareWAMessageMedia(
              {
                image: options.mediaBuf!.buffer,
                mimetype: options.mediaBuf!.mimeType || 'image/jpeg',
              },
              {
                upload: sock.waUploadToServer,
                mediaUploadTimeoutMs: mediaTimeoutMs,
              }
            )
        ),
        mediaTimeoutMs,
        'Unggah header media interaktif'
      );
      if (prepared.imageMessage) {
        headerMedia = { imageMessage: prepared.imageMessage };
      }
    } catch {
      headerMedia = undefined;
    }
  }

  const strictCompatibility = options?.strictCompatibility ?? true;
  const wrapViewOnce = options?.wrapViewOnce === true;
  const msgContent = buildNativeInteractiveMessageContent(
    {
      ...input,
      headerMedia,
    },
    {
      wrapViewOnce,
      strictCompatibility,
      messageVersion: options?.messageVersion,
    }
  );
  const roundtrip = validateNativeInteractiveProtobufRoundtrip(
    msgContent,
    input.buttons.length
  );
  if (!roundtrip.protobufValid || !roundtrip.buttonParamsJsonValid) {
    throw new InteractiveValidationError(
      'Serialisasi protobuf atau buttonParamsJson interactiveMessage gagal tervalidasi.'
    );
  }
  const normalizedForCheck = normalizeMessageContent(msgContent);
  const buttonNames =
    normalizedForCheck?.interactiveMessage?.nativeFlowMessage?.buttons
      ?.map((b) => String(b.name ?? '').trim())
      .filter(Boolean) ?? [];

  const userJid = sock.user?.id || `${crypto.randomUUID()}@s.whatsapp.net`;
  const waMsg = generateWAMessageFromContent(cleanJid, msgContent, {
    userJid,
    ...(options?.quoted ? { quoted: options.quoted } : {}),
  });
  const messageId = waMsg.key?.id ?? crypto.randomUUID();
  const additionalNodes = buildInteractiveNodes(cleanJid, {
    includeBotNode: options?.includeBotNode === true,
    nativeFlowName: options?.nativeFlowName ?? inferNativeFlowName(input.buttons),
  });

  await withTimeoutGuard(
    sock.relayMessage(cleanJid, waMsg.message!, {
      messageId,
      additionalNodes,
    }),
    options?.relayTimeoutMs ?? DEFAULT_RELAY_TIMEOUT_MS,
    'Relay pesan interaktif WhatsApp'
  );

  return {
    messageId,
    additionalNodes,
    buttonNames,
    payloadBuilt: true,
    relayAttempted: true,
    relayCompleted: true,
    protobufBytes: roundtrip.encodedBytes,
  };
}
