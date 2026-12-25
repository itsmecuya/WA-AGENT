export type RvoSupportedMediaKind = 'IMAGE' | 'VIDEO' | 'AUDIO';

export interface RvoUnwrapResult<TMessage = unknown> {
  unwrapped: TMessage | null;
  isViewOnce: boolean;
  viewOnceClassification:
    | 'VIEW_ONCE_DETECTED'
    | 'VIEW_ONCE_NOT_DETECTED'
    | 'VIEW_ONCE_CLASSIFICATION_UNKNOWN';
  contentType: string;
  kind: RvoSupportedMediaKind | null;
  mimeType: string;
  caption?: string;
  ptt?: boolean;
  gifPlayback?: boolean;
  hasMediaPayload: boolean;
  mediaPayloadAvailability: 'MEDIA_PAYLOAD_AVAILABLE' | 'MEDIA_PAYLOAD_UNAVAILABLE';
}

const VIEW_ONCE_WRAPPER_KEYS = ['viewOnceMessage', 'viewOnceMessageV2', 'viewOnceMessageV2Extension'] as const;
const RECURSIVE_WRAPPER_KEYS = [
  'ephemeralMessage', 'viewOnceMessage', 'viewOnceMessageV2', 'viewOnceMessageV2Extension',
  'documentWithCaptionMessage', 'editedMessage', 'associatedChildMessage', 'groupStatusMessage',
  'groupStatusMessageV2', 'statusMentionMessage', 'deviceSentMessage',
] as const;
const MESSAGE_CONTENT_KEYS = new Set([
  'conversation', 'extendedTextMessage', 'imageMessage', 'videoMessage', 'ptvMessage', 'audioMessage',
  'documentMessage', 'stickerMessage', 'contactMessage', 'contactsArrayMessage', 'locationMessage',
  'liveLocationMessage', 'reactionMessage', 'pollCreationMessage', 'pollUpdateMessage', 'buttonsMessage',
  'buttonsResponseMessage', 'listMessage', 'listResponseMessage', 'templateMessage',
  'templateButtonReplyMessage', 'interactiveMessage', 'interactiveResponseMessage', 'protocolMessage',
  'senderKeyDistributionMessage', 'call', 'chat', 'groupInviteMessage', 'keepInChatMessage',
  'requestPhoneNumberMessage', 'editedMessage', 'pinInChatMessage', 'secretEncryptedMessage',
]);

function hasMediaPayload(media: Record<string, unknown>): boolean {
  const key = media.mediaKey;
  return (key instanceof Uint8Array && key.byteLength > 0) ||
    (Array.isArray(key) && key.length > 0) ||
    (typeof key === 'string' && key.trim().length > 0) ||
    (typeof media.directPath === 'string' && media.directPath.trim().length > 0) ||
    (typeof media.url === 'string' && media.url.trim().length > 0);
}

export function unwrapViewOnceMessage<TMessage extends object>(rawMsg: TMessage | null | undefined): RvoUnwrapResult<TMessage> {
  if (!rawMsg || typeof rawMsg !== 'object') {
    return { unwrapped: null, isViewOnce: false, viewOnceClassification: 'VIEW_ONCE_CLASSIFICATION_UNKNOWN', contentType: '', kind: null, mimeType: '', hasMediaPayload: false, mediaPayloadAvailability: 'MEDIA_PAYLOAD_UNAVAILABLE' };
  }

  let isViewOnce = false;
  let malformedViewOnceWrapper = false;
  let current: Record<string, unknown> = rawMsg as Record<string, unknown>;
  let traversalComplete = false;
  for (let depth = 0; depth < 12; depth += 1) {
    for (const key of VIEW_ONCE_WRAPPER_KEYS) {
      if (current[key] == null) continue;
      const wrapper = current[key];
      if (typeof wrapper === 'object' && wrapper && typeof (wrapper as Record<string, unknown>).message === 'object' && (wrapper as Record<string, unknown>).message) isViewOnce = true;
      else malformedViewOnceWrapper = true;
    }

    let next: unknown;
    for (const key of RECURSIVE_WRAPPER_KEYS) {
      const container = current[key];
      if (container && typeof container === 'object') {
        const message = (container as Record<string, unknown>).message;
        if (message && typeof message === 'object') { next = message; break; }
      }
    }
    if (next) { current = next as Record<string, unknown>; continue; }
    traversalComplete = true;
    break;
  }

  const image = current.imageMessage as Record<string, unknown> | undefined;
  const video = (current.videoMessage ?? current.ptvMessage) as Record<string, unknown> | undefined;
  const audio = current.audioMessage as Record<string, unknown> | undefined;
  let kind: RvoSupportedMediaKind | null = null;
  let media: Record<string, unknown> | undefined;
  if (image && typeof image === 'object') { media = image; kind = 'IMAGE'; }
  else if (video && typeof video === 'object') { media = video; kind = 'VIDEO'; }
  else if (audio && typeof audio === 'object') { media = audio; kind = 'AUDIO'; }
  if (media?.viewOnce === true) isViewOnce = true;
  const contentType = Object.keys(current).find((key) => MESSAGE_CONTENT_KEYS.has(key) && current[key] != null) ?? '';
  const available = media ? hasMediaPayload(media) : false;
  return {
    unwrapped: current as TMessage,
    isViewOnce,
    viewOnceClassification: isViewOnce ? 'VIEW_ONCE_DETECTED' : traversalComplete && !malformedViewOnceWrapper && contentType ? 'VIEW_ONCE_NOT_DETECTED' : 'VIEW_ONCE_CLASSIFICATION_UNKNOWN',
    contentType: contentType || (kind === 'IMAGE' ? 'imageMessage' : kind === 'VIDEO' ? (current.videoMessage ? 'videoMessage' : 'ptvMessage') : kind === 'AUDIO' ? 'audioMessage' : ''),
    kind,
    mimeType: typeof media?.mimetype === 'string' ? media.mimetype : kind === 'IMAGE' ? 'image/jpeg' : kind === 'VIDEO' ? 'video/mp4' : kind === 'AUDIO' ? 'audio/ogg; codecs=opus' : '',
    ...(typeof media?.caption === 'string' && media.caption.length ? { caption: media.caption } : {}),
    ...(kind === 'AUDIO' ? { ptt: Boolean(audio?.ptt) } : {}),
    ...(kind === 'VIDEO' ? { gifPlayback: Boolean(video?.gifPlayback) } : {}),
    hasMediaPayload: available,
    mediaPayloadAvailability: available ? 'MEDIA_PAYLOAD_AVAILABLE' : 'MEDIA_PAYLOAD_UNAVAILABLE',
  };
}

export function shouldEmitRvoIngressDiagnostic(result: RvoUnwrapResult): boolean {
  return result.viewOnceClassification !== 'VIEW_ONCE_NOT_DETECTED' || result.kind !== null;
}
