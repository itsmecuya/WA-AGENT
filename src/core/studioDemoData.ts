import type {
  PrivateForwarderSnapshot,
  StudioConversationSummary,
  StudioConversationsResponse,
  StudioFilterCategory,
  StudioMessageRecord,
  StudioMessagesResponse,
  StudioRetentionPolicy,
} from './autoReadStoryTypes';

/**
 * Isolated Preview Demo Fixtures for Studio / Inbox & Private Chat Forwarder.
 * NEVER mixed into live WhatsApp archives — only rendered when Preview Simulation
 * mode is explicitly active (e.g. Google AI Studio Preview without a paired bot).
 */

const BASE_TIME = Date.now();
const MIN = 60_000;
const HOUR = 60 * MIN;

const DEMO_MEDIA_IMAGE_DATA_URL =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 420">` +
      `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">` +
      `<stop offset="0%" stop-color="#0f766e"/><stop offset="55%" stop-color="#115e59"/><stop offset="100%" stop-color="#134e4a"/></linearGradient></defs>` +
      `<rect width="640" height="420" fill="url(#g)"/>` +
      `<circle cx="490" cy="110" r="68" fill="#5eead4" fill-opacity="0.22"/>` +
      `<path d="M0 320 L150 220 L290 300 L430 190 L640 310 L640 420 L0 420 Z" fill="#042f2e" fill-opacity="0.55"/>` +
      `<text x="36" y="64" fill="#ccfbf1" font-family="sans-serif" font-size="22" font-weight="600">Preview Media · View Once RVO</text>` +
      `<text x="36" y="96" fill="#99f6e4" font-family="sans-serif" font-size="14">Sampel visual simulasi lokal (bukan data WhatsApp asli)</text>` +
      `</svg>`
  );

const DEMO_STICKER_DATA_URL =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 180">` +
      `<rect x="10" y="10" width="160" height="160" rx="44" fill="#0f766e"/>` +
      `<circle cx="66" cy="74" r="10" fill="#f0fdfa"/>` +
      `<circle cx="114" cy="74" r="10" fill="#f0fdfa"/>` +
      `<path d="M62 110 Q90 134 118 110" stroke="#f0fdfa" stroke-width="8" fill="none" stroke-linecap="round"/>` +
      `</svg>`
  );

export const STUDIO_DEMO_MEDIA_URLS: Record<string, string> = {
  'demo-img-vo': DEMO_MEDIA_IMAGE_DATA_URL,
  'demo-sticker': DEMO_STICKER_DATA_URL,
};

export const STUDIO_DEMO_RETENTION: StudioRetentionPolicy = {
  maxMessagesPerChat: 250,
  maxConversations: 200,
  maxAgeDays: 90,
};

export function createInitialStudioDemoMessages(): StudioMessageRecord[] {
  return [
    // Conversation 1: Raka Pratama (personal, rich content types incl. View Once RVO & reply)
    {
      id: 'demo::raka::1',
      chatId: '6281200001001@s.whatsapp.net',
      messageId: 'DEMO_RAKA_1',
      senderId: '6281200001001@s.whatsapp.net',
      senderName: 'Raka Pratama',
      timestampMs: BASE_TIME - 42 * MIN,
      direction: 'INCOMING',
      messageKind: 'TEXT',
      textContent: 'Sore, file desain sprint minggu ini sudah siap ditinjau.',
      mediaAvailability: 'NONE',
      openedInStudio: true,
      archivedAtMs: BASE_TIME - 42 * MIN,
    },
    {
      id: 'demo::raka::2',
      chatId: '6281200001001@s.whatsapp.net',
      messageId: 'DEMO_RAKA_2',
      senderId: 'self',
      senderName: 'Anda',
      timestampMs: BASE_TIME - 38 * MIN,
      direction: 'OUTGOING',
      messageKind: 'TEXT',
      textContent: 'Oke, kirim preview-nya kalau sudah beres.',
      quoted: {
        stanzaId: 'DEMO_RAKA_1',
        text: 'Sore, file desain sprint minggu ini sudah siap ditinjau.',
        messageKind: 'TEXT',
      },
      mediaAvailability: 'NONE',
      openedInStudio: true,
      archivedAtMs: BASE_TIME - 38 * MIN,
    },
    {
      id: 'demo::raka::3',
      chatId: '6281200001001@s.whatsapp.net',
      messageId: 'DEMO_RAKA_3',
      senderId: '6281200001001@s.whatsapp.net',
      senderName: 'Raka Pratama',
      timestampMs: BASE_TIME - 24 * MIN,
      direction: 'INCOMING',
      messageKind: 'IMAGE',
      textContent: '',
      caption: 'Revisi hero card v2 — mohon cek kontras teks di mode gelap.',
      mediaId: 'demo-img-vo',
      rvoLinkedMediaId: 'demo-img-vo',
      mediaMimeType: 'image/svg+xml',
      mediaFileName: 'revisi-hero-v2.svg',
      mediaSizeBytes: 84210,
      mediaAvailability: 'AVAILABLE',
      isViewOnce: true,
      openedInStudio: false,
      sourceMeta: { sourceType: 'RVO' },
      archivedAtMs: BASE_TIME - 24 * MIN,
    },
    {
      id: 'demo::raka::4',
      chatId: '6281200001001@s.whatsapp.net',
      messageId: 'DEMO_RAKA_4',
      senderId: '6281200001001@s.whatsapp.net',
      senderName: 'Raka Pratama',
      timestampMs: BASE_TIME - 18 * MIN,
      direction: 'INCOMING',
      messageKind: 'VOICE_NOTE',
      textContent: '',
      mediaMimeType: 'audio/ogg; codecs=opus',
      mediaDurationSec: 27,
      mediaSizeBytes: 42100,
      mediaAvailability: 'UNAVAILABLE',
      mediaUnavailableReason: 'Sampel simulasi — file audio lokal tidak disertakan di mode preview.',
      openedInStudio: false,
      archivedAtMs: BASE_TIME - 18 * MIN,
    },
    {
      id: 'demo::raka::5',
      chatId: '6281200001001@s.whatsapp.net',
      messageId: 'DEMO_RAKA_5',
      senderId: '6281200001001@s.whatsapp.net',
      senderName: 'Raka Pratama',
      timestampMs: BASE_TIME - 8 * MIN,
      direction: 'INCOMING',
      messageKind: 'DOCUMENT',
      textContent: '',
      caption: 'Brief ringkas perubahan layout.',
      mediaMimeType: 'application/pdf',
      mediaFileName: 'Brief-Sprint-12.pdf',
      mediaSizeBytes: 318400,
      mediaAvailability: 'UNAVAILABLE',
      mediaUnavailableReason: 'Dokumen belum tersimpan secara lokal pada demo preview.',
      openedInStudio: false,
      archivedAtMs: BASE_TIME - 8 * MIN,
    },

    // Conversation 2: Nadia Kusuma (personal: location, contact, sticker, video unavailable)
    {
      id: 'demo::nadia::1',
      chatId: '6281200002002@s.whatsapp.net',
      messageId: 'DEMO_NADIA_1',
      senderId: '6281200002002@s.whatsapp.net',
      senderName: 'Nadia Kusuma',
      timestampMs: BASE_TIME - 3 * HOUR,
      direction: 'INCOMING',
      messageKind: 'LOCATION',
      textContent: 'Titik temu besok pagi',
      location: {
        latitude: -6.208763,
        longitude: 106.845599,
        name: 'Stasiun Sudirman · Pintu Timur',
        address: 'Jakarta Pusat, DKI Jakarta',
      },
      mediaAvailability: 'NONE',
      openedInStudio: true,
      archivedAtMs: BASE_TIME - 3 * HOUR,
    },
    {
      id: 'demo::nadia::2',
      chatId: '6281200002002@s.whatsapp.net',
      messageId: 'DEMO_NADIA_2',
      senderId: '6281200002002@s.whatsapp.net',
      senderName: 'Nadia Kusuma',
      timestampMs: BASE_TIME - 2 * HOUR - 20 * MIN,
      direction: 'INCOMING',
      messageKind: 'CONTACT',
      textContent: 'Kontak PIC gedung',
      contact: {
        displayName: 'Dimas Saputra (PIC)',
        phone: '+6281299990001',
      },
      mediaAvailability: 'NONE',
      openedInStudio: false,
      archivedAtMs: BASE_TIME - 2 * HOUR - 20 * MIN,
    },
    {
      id: 'demo::nadia::3',
      chatId: '6281200002002@s.whatsapp.net',
      messageId: 'DEMO_NADIA_3',
      senderId: '6281200002002@s.whatsapp.net',
      senderName: 'Nadia Kusuma',
      timestampMs: BASE_TIME - 90 * MIN,
      direction: 'INCOMING',
      messageKind: 'STICKER',
      textContent: '',
      mediaId: 'demo-sticker',
      mediaMimeType: 'image/svg+xml',
      mediaFileName: 'ok-sticker.svg',
      mediaAvailability: 'AVAILABLE',
      openedInStudio: false,
      archivedAtMs: BASE_TIME - 90 * MIN,
    },

    // Conversation 3: Tim Operasional (group)
    {
      id: 'demo::ops::1',
      chatId: '120363000000000111@g.us',
      messageId: 'DEMO_OPS_1',
      senderId: '6281200003003@s.whatsapp.net',
      senderName: 'Bima Mahendra',
      timestampMs: BASE_TIME - 5 * HOUR,
      direction: 'INCOMING',
      messageKind: 'TEXT',
      textContent: 'Pengingat: sinkronisasi malam dijadwalkan pukul 21:00 WIB.',
      mediaAvailability: 'NONE',
      openedInStudio: true,
      archivedAtMs: BASE_TIME - 5 * HOUR,
    },
    {
      id: 'demo::ops::2',
      chatId: '120363000000000111@g.us',
      messageId: 'DEMO_OPS_2',
      senderId: '6281200004004@s.whatsapp.net',
      senderName: 'Citra Dewi',
      timestampMs: BASE_TIME - 4 * HOUR - 12 * MIN,
      direction: 'INCOMING',
      messageKind: 'VIDEO',
      textContent: '',
      caption: 'Rekaman pengecekan perangkat.',
      mediaMimeType: 'video/mp4',
      mediaFileName: 'cek-perangkat.mp4',
      mediaDurationSec: 14,
      mediaSizeBytes: 1_940_000,
      mediaAvailability: 'UNAVAILABLE',
      mediaUnavailableReason: 'Video tidak diunduh otomatis saat pesan diterima.',
      openedInStudio: true,
      archivedAtMs: BASE_TIME - 4 * HOUR - 12 * MIN,
    },

    // Conversation 4: Arsip Lama (archived)
    {
      id: 'demo::arch::1',
      chatId: '6281200005005@s.whatsapp.net',
      messageId: 'DEMO_ARCH_1',
      senderId: '6281200005005@s.whatsapp.net',
      senderName: 'Fajar Hidayat',
      timestampMs: BASE_TIME - 48 * HOUR,
      direction: 'INCOMING',
      messageKind: 'AUDIO',
      textContent: '',
      mediaMimeType: 'audio/mpeg',
      mediaFileName: 'ringkasan-rapat.mp3',
      mediaDurationSec: 52,
      mediaAvailability: 'UNAVAILABLE',
      mediaUnavailableReason: 'Media arsip sudah kedaluwarsa.',
      openedInStudio: true,
      archivedAtMs: BASE_TIME - 48 * HOUR,
    },
  ];
}

const DEMO_META: Record<
  string,
  { chatType: 'PERSONAL' | 'GROUP'; displayName: string; identityLabel: string; archived: boolean }
> = {
  '6281200001001@s.whatsapp.net': {
    chatType: 'PERSONAL',
    displayName: 'Raka Pratama',
    identityLabel: '+62812••••1001',
    archived: false,
  },
  '6281200002002@s.whatsapp.net': {
    chatType: 'PERSONAL',
    displayName: 'Nadia Kusuma',
    identityLabel: '+62812••••2002',
    archived: false,
  },
  '120363000000000111@g.us': {
    chatType: 'GROUP',
    displayName: 'Tim Operasional',
    identityLabel: '120363•••••111@g.us',
    archived: false,
  },
  '6281200005005@s.whatsapp.net': {
    chatType: 'PERSONAL',
    displayName: 'Fajar Hidayat',
    identityLabel: '+62812••••5005',
    archived: true,
  },
};

function isDemoMediaKind(k: StudioMessageRecord['messageKind']): boolean {
  return (
    k === 'IMAGE' ||
    k === 'VIDEO' ||
    k === 'GIF' ||
    k === 'AUDIO' ||
    k === 'VOICE_NOTE' ||
    k === 'STICKER' ||
    k === 'DOCUMENT' ||
    k === 'VIEW_ONCE'
  );
}

function previewTextForDemo(msg: StudioMessageRecord): string {
  if (msg.caption) return msg.caption;
  if (msg.textContent) return msg.textContent;
  switch (msg.messageKind) {
    case 'IMAGE':
      return 'Foto';
    case 'VIDEO':
      return 'Video';
    case 'GIF':
      return 'GIF';
    case 'VOICE_NOTE':
      return 'Pesan Suara';
    case 'AUDIO':
      return 'Audio';
    case 'STICKER':
      return 'Stiker';
    case 'DOCUMENT':
      return msg.mediaFileName || 'Dokumen';
    case 'LOCATION':
      return msg.location?.name || 'Lokasi';
    case 'CONTACT':
      return msg.contact?.displayName || 'Kontak';
    default:
      return 'Pesan';
  }
}

export function buildDemoConversationsResponse(params: {
  messages: StudioMessageRecord[];
  archivedMap: Record<string, boolean>;
  category: StudioFilterCategory;
  search: string;
  retention: StudioRetentionPolicy;
}): StudioConversationsResponse {
  const byChat = new Map<string, StudioMessageRecord[]>();
  let totalUnopened = 0;

  for (const m of params.messages) {
    const list = byChat.get(m.chatId) ?? [];
    list.push(m);
    byChat.set(m.chatId, list);
    if (m.direction === 'INCOMING' && !m.openedInStudio) totalUnopened += 1;
  }

  const all: StudioConversationSummary[] = [];
  for (const [chatId, msgs] of byChat.entries()) {
    const meta = DEMO_META[chatId];
    if (!meta) continue;
    msgs.sort((a, b) => b.timestampMs - a.timestampMs);
    const latest = msgs[0];
    all.push({
      chatId,
      chatType: meta.chatType,
      displayName: meta.displayName,
      identityLabel: meta.identityLabel,
      lastMessageId: latest.messageId,
      lastMessagePreview: previewTextForDemo(latest),
      lastMessageKind: latest.messageKind,
      lastMessageAtMs: latest.timestampMs,
      lastMediaAvailability: latest.mediaAvailability,
      unopenedCount: msgs.filter((m) => m.direction === 'INCOMING' && !m.openedInStudio).length,
      messageCount: msgs.length,
      archived: params.archivedMap[chatId] ?? meta.archived,
    });
  }

  all.sort((a, b) => b.lastMessageAtMs - a.lastMessageAtMs);
  const q = params.search.trim().toLowerCase();

  const filtered = all.filter((conv) => {
    const chatMsgs = byChat.get(conv.chatId) ?? [];
    if (params.category === 'ARCHIVED') {
      if (!conv.archived) return false;
    } else if (conv.archived && params.category === 'ALL') {
      return false;
    }
    switch (params.category) {
      case 'UNOPENED':
        if (conv.unopenedCount <= 0) return false;
        break;
      case 'PERSONAL':
        if (conv.chatType !== 'PERSONAL') return false;
        break;
      case 'GROUP':
        if (conv.chatType !== 'GROUP') return false;
        break;
      case 'MEDIA':
        if (!chatMsgs.some((m) => isDemoMediaKind(m.messageKind))) return false;
        break;
      case 'IMAGE':
        if (!chatMsgs.some((m) => m.messageKind === 'IMAGE' || m.messageKind === 'GIF')) return false;
        break;
      case 'VIDEO':
        if (!chatMsgs.some((m) => m.messageKind === 'VIDEO' || m.messageKind === 'GIF')) return false;
        break;
      case 'AUDIO':
        if (!chatMsgs.some((m) => m.messageKind === 'AUDIO' || m.messageKind === 'VOICE_NOTE')) return false;
        break;
      case 'DOCUMENT':
        if (!chatMsgs.some((m) => m.messageKind === 'DOCUMENT')) return false;
        break;
      default:
        break;
    }
    if (q) {
      const hay = `${conv.displayName} ${conv.identityLabel} ${conv.lastMessagePreview}`.toLowerCase();
      const msgHit = chatMsgs.some((m) =>
        `${m.textContent} ${m.caption || ''} ${m.mediaFileName || ''}`.toLowerCase().includes(q)
      );
      if (!hay.includes(q) && !msgHit) return false;
    }
    return true;
  });

  return {
    botId: 'preview-demo',
    schemaVersion: 1,
    conversations: filtered,
    totalConversations: all.length,
    totalUnopened,
    totalMessages: params.messages.length,
    retention: params.retention,
    readReceiptPolicy: {
      studioNeverSendsReadReceipts: true,
      autoReadChatEnabled: false,
      autoReadStatusEnabled: false,
    },
    updatedAtMs: Date.now(),
  };
}

export function buildDemoMessagesResponse(params: {
  chatId: string;
  messages: StudioMessageRecord[];
  archivedMap: Record<string, boolean>;
}): StudioMessagesResponse {
  const list = params.messages
    .filter((m) => m.chatId === params.chatId)
    .sort((a, b) => a.timestampMs - b.timestampMs);
  const meta = DEMO_META[params.chatId];
  const latest = list[list.length - 1];
  return {
    botId: 'preview-demo',
    chatId: params.chatId,
    conversation:
      meta && latest
        ? {
            chatId: params.chatId,
            chatType: meta.chatType,
            displayName: meta.displayName,
            identityLabel: meta.identityLabel,
            lastMessageId: latest.messageId,
            lastMessagePreview: previewTextForDemo(latest),
            lastMessageKind: latest.messageKind,
            lastMessageAtMs: latest.timestampMs,
            lastMediaAvailability: latest.mediaAvailability,
            unopenedCount: list.filter((m) => m.direction === 'INCOMING' && !m.openedInStudio).length,
            messageCount: list.length,
            archived: params.archivedMap[params.chatId] ?? meta.archived,
          }
        : null,
    messages: list,
    hasMore: false,
    readReceiptPolicy: {
      studioNeverSendsReadReceipts: true,
      autoReadChatEnabled: false,
      autoReadStatusEnabled: false,
    },
  };
}

export function createDemoPrivateForwarderSnapshot(): PrivateForwarderSnapshot {
  return {
    botId: 'preview-demo',
    botLabel: 'WA AGENT Preview',
    enabled: true,
    includeAllContacts: false,
    includeCaption: true,
    includeMetadata: true,
    destinations: [
      {
        id: 'demo-dest-owner',
        label: 'Arsip Pemilik',
        mode: 'OWNER',
        targetJid: '',
        enabled: true,
        createdAtMs: BASE_TIME - 72 * HOUR,
        updatedAtMs: BASE_TIME - 2 * HOUR,
      },
      {
        id: 'demo-dest-ops',
        label: 'Grup Arsip Internal',
        mode: 'GROUP',
        targetJid: '120363000000000999@g.us',
        enabled: true,
        createdAtMs: BASE_TIME - 48 * HOUR,
        updatedAtMs: BASE_TIME - 1 * HOUR,
      },
    ],
    contactRules: [
      {
        id: 'demo-rule-raka',
        label: 'Raka Pratama',
        groupLabel: 'Tim Desain',
        digits: '6281200001001',
        mode: 'INCLUDE',
        enabled: true,
        destinationIds: ['demo-dest-owner'],
        createdAtMs: BASE_TIME - 24 * HOUR,
        updatedAtMs: BASE_TIME - 2 * HOUR,
      },
      {
        id: 'demo-rule-spam',
        label: 'Nomor Promosi',
        groupLabel: 'Abaikan',
        digits: '6281199998888',
        mode: 'EXCLUDE',
        enabled: true,
        createdAtMs: BASE_TIME - 12 * HOUR,
        updatedAtMs: BASE_TIME - 12 * HOUR,
      },
    ],
    mediaFilter: {
      text: true,
      image: true,
      video: true,
      document: true,
      audio: true,
      voiceNote: true,
      sticker: false,
      location: true,
      contact: true,
      other: false,
    },
    excludedDigits: [],
    logs: [
      {
        id: 'demo-log-1',
        msgId: 'DEMO_RAKA_3',
        senderLabel: 'Raka Pratama',
        senderNumber: '+62812••••1001',
        messageKind: 'IMAGE',
        destinationId: 'demo-dest-owner',
        destinationLabel: 'Arsip Pemilik',
        targetJid: '6281200000000@s.whatsapp.net',
        status: 'DELIVERED',
        detail: 'Diteruskan dengan media (IMAGE).',
        ruleId: 'demo-rule-raka',
        ruleName: 'Raka Pratama',
        timestampMs: BASE_TIME - 23 * MIN,
      },
      {
        id: 'demo-log-2',
        msgId: 'DEMO_NADIA_1',
        senderLabel: 'Nadia Kusuma',
        senderNumber: '+62812••••2002',
        messageKind: 'LOCATION',
        destinationId: 'demo-dest-ops',
        destinationLabel: 'Grup Arsip Internal',
        targetJid: '120363000000000999@g.us',
        status: 'FAILED',
        detail: '[NETWORK_TIMEOUT] Koneksi tujuan sedang tidak stabil.',
        errorMessage: 'Koneksi tujuan sedang tidak stabil.',
        timestampMs: BASE_TIME - 2 * HOUR,
      },
    ],
    updatedAtMs: BASE_TIME - 23 * MIN,
  };
}
