import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  ArchiveRestore,
  ArrowLeft,
  CheckSquare,
  ChevronDown,
  Download,
  EyeOff,
  FileText,
  Film,
  Forward,
  HardDrive,
  Image as ImageIcon,
  Inbox,
  MapPin,
  Mic,
  RefreshCw,
  Search,
  Settings2,
  Smile,
  Square,
  Trash2,
  UserRound,
  Users,
  Volume2,
  X,
} from 'lucide-react';
import type {
  BotLanguage,
  StudioConversationSummary,
  StudioFilterCategory,
  StudioHistorySyncStatus,
  StudioMediaArchiveSettings,
  StudioMediaStorageStats,
  StudioMessageCursor,
  StudioMessageKind,
  StudioMessageRecord,
  StudioReadReceiptPolicy,
  StudioRetentionPolicy,
} from '../core/autoReadStoryTypes';
import { controlApiClient } from '../core/controlApiClient';
import {
  DEFAULT_NEAR_BOTTOM_THRESHOLD_PX,
  areStudioMessageListsEqual,
  computePrependedScrollTop,
  countNewTrailingMessages,
  isNearScrollBottom,
  mergeStudioMessages,
} from '../core/studioChatScroll';
import {
  STUDIO_DEMO_MEDIA_URLS,
  STUDIO_DEMO_RETENTION,
  buildDemoConversationsResponse,
  buildDemoMessagesResponse,
  createInitialStudioDemoMessages,
} from '../core/studioDemoData';
import { ConfirmActionModal } from './ConfirmActionModal';

interface StudioInboxViewProps {
  language: BotLanguage;
  isMock: boolean;
  onOpenForwarder: () => void;
  onToast?: (message: string, type?: 'success' | 'error' | 'info') => void;
}

const FILTER_OPTIONS: Array<{
  id: StudioFilterCategory;
  labelId: string;
  labelEn: string;
}> = [
  { id: 'ALL', labelId: 'Semua', labelEn: 'All' },
  { id: 'UNOPENED', labelId: 'Belum Dibuka', labelEn: 'Unopened' },
  { id: 'PERSONAL', labelId: 'Pribadi', labelEn: 'Personal' },
  { id: 'GROUP', labelId: 'Grup', labelEn: 'Groups' },
  { id: 'MEDIA', labelId: 'Media', labelEn: 'Media' },
  { id: 'IMAGE', labelId: 'Foto', labelEn: 'Images' },
  { id: 'VIDEO', labelId: 'Video', labelEn: 'Video' },
  { id: 'AUDIO', labelId: 'Audio', labelEn: 'Audio' },
  { id: 'DOCUMENT', labelId: 'Dokumen', labelEn: 'Docs' },
  { id: 'ARCHIVED', labelId: 'Arsip', labelEn: 'Archived' },
];

function formatClock(tsMs: number): string {
  try {
    return new Date(tsMs).toLocaleTimeString('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '--:--';
  }
}

function getDateKey(tsMs: number): string {
  const d = new Date(tsMs);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function formatDateSeparator(tsMs: number, isEn: boolean): string {
  const d = new Date(tsMs);
  const now = new Date();
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (getDateKey(d.getTime()) === getDateKey(now.getTime())) {
    return isEn ? 'Today' : 'Hari Ini';
  }
  if (getDateKey(d.getTime()) === getDateKey(yesterday.getTime())) {
    return isEn ? 'Yesterday' : 'Kemarin';
  }
  return d.toLocaleDateString(isEn ? 'en-US' : 'id-ID', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: d.getFullYear() !== now.getFullYear() ? 'numeric' : undefined,
  });
}

function formatListTime(tsMs: number): string {
  const now = new Date();
  const d = new Date(tsMs);
  const sameDay =
    now.getFullYear() === d.getFullYear() &&
    now.getMonth() === d.getMonth() &&
    now.getDate() === d.getDate();
  if (sameDay) return formatClock(tsMs);
  return d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short' });
}

function formatFileSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatDuration(sec?: number): string {
  if (!sec || sec <= 0) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

function getInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return 'WA';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}

function isMessageKindMedia(kind: StudioMessageRecord['messageKind']): boolean {
  return (
    kind === 'IMAGE' ||
    kind === 'VIDEO' ||
    kind === 'GIF' ||
    kind === 'AUDIO' ||
    kind === 'VOICE_NOTE' ||
    kind === 'STICKER' ||
    kind === 'DOCUMENT' ||
    kind === 'VIEW_ONCE'
  );
}

export const StudioInboxView: React.FC<StudioInboxViewProps> = ({
  language,
  isMock,
  onOpenForwarder,
  onToast,
}) => {
  const isEn = language === 'en';
  const [demoMode, setDemoMode] = useState<boolean>(isMock);
  const [demoMessages, setDemoMessages] = useState<StudioMessageRecord[]>(() =>
    createInitialStudioDemoMessages()
  );
  const [demoArchived, setDemoArchived] = useState<Record<string, boolean>>({});
  const [demoRetention, setDemoRetention] = useState<StudioRetentionPolicy>(STUDIO_DEMO_RETENTION);

  const [category, setCategory] = useState<StudioFilterCategory>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  const [conversations, setConversations] = useState<StudioConversationSummary[]>([]);
  const [totalUnopened, setTotalUnopened] = useState(0);
  const [totalMessages, setTotalMessages] = useState(0);
  const DEFAULT_MEDIA_SETTINGS: StudioMediaArchiveSettings = {
    autoDownloadMedia: true,
    maxMediaFileSizeMb: 15,
    maxMediaStorageMb: 150,
    allowedMediaKinds: ['IMAGE', 'VIDEO', 'GIF', 'AUDIO', 'VOICE_NOTE', 'DOCUMENT', 'STICKER'],
  };
  const [retention, setRetention] = useState<StudioRetentionPolicy>(STUDIO_DEMO_RETENTION);
  const [mediaSettings, setMediaSettings] = useState<StudioMediaArchiveSettings>(DEFAULT_MEDIA_SETTINGS);
  const [mediaStats, setMediaStats] = useState<StudioMediaStorageStats | null>(null);
  const [historySyncStatus, setHistorySyncStatus] = useState<StudioHistorySyncStatus | null>(null);
  const [readReceiptPolicy, setReadReceiptPolicy] = useState<StudioReadReceiptPolicy>({
    studioNeverSendsReadReceipts: true,
    autoReadChatEnabled: false,
    autoReadStatusEnabled: false,
  });

  const [selectedChatId, setSelectedChatId] = useState<string | null>(null);
  const [messages, setMessages] = useState<StudioMessageRecord[]>([]);
  const [hasMoreMessages, setHasMoreMessages] = useState(false);
  const [nextCursor, setNextCursor] = useState<StudioMessageCursor | null>(null);
  const [brokenMediaIds, setBrokenMediaIds] = useState<Record<string, boolean>>({});
  const [retryingMediaIds, setRetryingMediaIds] = useState<Record<string, boolean>>({});

  const [loadingList, setLoadingList] = useState(false);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [lightboxUrl, setLightboxUrl] = useState<{ url: string; caption?: string } | null>(null);
  const [showRetentionModal, setShowRetentionModal] = useState(false);
  const [retentionDraft, setRetentionDraft] = useState<StudioRetentionPolicy>(STUDIO_DEMO_RETENTION);
  const [mediaSettingsDraft, setMediaSettingsDraft] = useState<StudioMediaArchiveSettings>(DEFAULT_MEDIA_SETTINGS);
  const [confirmDeleteChat, setConfirmDeleteChat] = useState<StudioConversationSummary | null>(null);
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const [showStorageReviewModal, setShowStorageReviewModal] = useState(false);
  const [storageReviewLoading, setStorageReviewLoading] = useState(false);
  const [storageReviewSubmitting, setStorageReviewSubmitting] = useState(false);
  const [selectedCleanupIds, setSelectedCleanupIds] = useState<string[]>([]);
  const [localFeedback, setLocalFeedback] = useState<{
    message: string;
    type: 'success' | 'error' | 'info';
  } | null>(null);
  const [showJumpToLatest, setShowJumpToLatest] = useState(false);
  const [unreadNewCount, setUnreadNewCount] = useState(0);
  const [activeConvDetail, setActiveConvDetail] = useState<StudioConversationSummary | null>(null);
  const [showGroupInfo, setShowGroupInfo] = useState(false);
  const messagesContainerRef = useRef<HTMLDivElement | null>(null);
  const messagesContentRef = useRef<HTMLDivElement | null>(null);
  const selectedChatIdRef = useRef<string | null>(null);
  const messagesRef = useRef<StudioMessageRecord[]>([]);
  const isNearBottomRef = useRef(true);
  const initialPinActiveRef = useRef(false);
  const scrollIntentRef = useRef<'NONE' | 'INIT_BOTTOM' | 'PREPEND_PRESERVE' | 'STICK_BOTTOM'>('NONE');
  const prependSnapshotRef = useRef<{
    chatId: string;
    prevScrollHeight: number;
    prevScrollTop: number;
  } | null>(null);
  const isLoadingOlderRef = useRef(false);
  const isPollingActiveRef = useRef(false);
  const chatEpochRef = useRef(0);

  useEffect(() => {
    selectedChatIdRef.current = selectedChatId;
  }, [selectedChatId]);

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  const notify = useCallback(
    (message: string, type: 'success' | 'error' | 'info' = 'info') => {
      if (onToast) {
        onToast(message, type);
        return;
      }
      setLocalFeedback({ message, type });
    },
    [onToast]
  );

  useEffect(() => {
    if (!localFeedback) return;
    const t = window.setTimeout(() => setLocalFeedback(null), 4000);
    return () => window.clearTimeout(t);
  }, [localFeedback]);

  const listReqIdRef = useRef(0);
  const msgReqIdRef = useRef(0);

  const resetActiveChatView = useCallback(() => {
    chatEpochRef.current += 1;
    msgReqIdRef.current += 1;
    isLoadingOlderRef.current = false;
    prependSnapshotRef.current = null;
    scrollIntentRef.current = 'NONE';
    initialPinActiveRef.current = false;
    isNearBottomRef.current = true;
    setSelectedChatId(null);
    setMessages([]);
    setHasMoreMessages(false);
    setNextCursor(null);
    setBrokenMediaIds({});
    setShowJumpToLatest(false);
    setUnreadNewCount(0);
    setActiveConvDetail(null);
    setShowGroupInfo(false);
  }, []);

  const pinIfFollowingBottom = useCallback(() => {
    const container = messagesContainerRef.current;
    if (!container) return;
    if (isLoadingOlderRef.current || scrollIntentRef.current === 'PREPEND_PRESERVE') return;
    if (!initialPinActiveRef.current && !isNearBottomRef.current) return;
    container.scrollTop = container.scrollHeight;
    isNearBottomRef.current = true;
  }, []);

  const scrollToLatestMessage = useCallback((behavior: ScrollBehavior = 'smooth') => {
    const container = messagesContainerRef.current;
    if (!container) return;
    isNearBottomRef.current = true;
    initialPinActiveRef.current = true;
    scrollIntentRef.current = 'NONE';
    setShowJumpToLatest(false);
    setUnreadNewCount(0);
    if (typeof container.scrollTo === 'function') {
      container.scrollTo({ top: container.scrollHeight, behavior });
    } else {
      container.scrollTop = container.scrollHeight;
    }
  }, []);

  const handleMessagesScroll = useCallback(() => {
    const container = messagesContainerRef.current;
    if (!container) return;
    if (scrollIntentRef.current === 'PREPEND_PRESERVE') return;
    const near = isNearScrollBottom(
      {
        scrollTop: container.scrollTop,
        scrollHeight: container.scrollHeight,
        clientHeight: container.clientHeight,
      },
      DEFAULT_NEAR_BOTTOM_THRESHOLD_PX
    );
    isNearBottomRef.current = near;
    if (!near) {
      initialPinActiveRef.current = false;
      setShowJumpToLatest(true);
    } else {
      setShowJumpToLatest(false);
      setUnreadNewCount(0);
    }
  }, []);

  const handleUserScrollUpIntent = useCallback(() => {
    initialPinActiveRef.current = false;
  }, []);

  // Deterministic DOM-commit scroll positioning (no arbitrary setTimeout)
  useLayoutEffect(() => {
    const container = messagesContainerRef.current;
    if (!container || !selectedChatId) return;

    const intent = scrollIntentRef.current;
    if (intent === 'PREPEND_PRESERVE') {
      const snap = prependSnapshotRef.current;
      if (snap && snap.chatId === selectedChatId) {
        container.scrollTop = computePrependedScrollTop({
          prevScrollTop: snap.prevScrollTop,
          prevScrollHeight: snap.prevScrollHeight,
          nextScrollHeight: container.scrollHeight,
        });
      }
      prependSnapshotRef.current = null;
      scrollIntentRef.current = 'NONE';
      return;
    }

    if (intent === 'INIT_BOTTOM') {
      if (messages.length === 0) return;
      container.scrollTop = container.scrollHeight;
      isNearBottomRef.current = true;
      setShowJumpToLatest(false);
      setUnreadNewCount(0);
      scrollIntentRef.current = 'NONE';
      return;
    }

    if (intent === 'STICK_BOTTOM') {
      container.scrollTop = container.scrollHeight;
      isNearBottomRef.current = true;
      setShowJumpToLatest(false);
      setUnreadNewCount(0);
      scrollIntentRef.current = 'NONE';
    }
  }, [messages, selectedChatId]);

  // Keep pinned to latest message if media/layout resizes during initial open or sticky-bottom mode
  useEffect(() => {
    if (!selectedChatId) return;
    const contentEl = messagesContentRef.current;
    if (!contentEl || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => {
      pinIfFollowingBottom();
    });
    observer.observe(contentEl);
    return () => observer.disconnect();
  }, [pinIfFollowingBottom, selectedChatId]);

  useEffect(() => {
    if (isMock) setDemoMode(true);
  }, [isMock]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (lightboxUrl) setLightboxUrl(null);
        else if (showRetentionModal) setShowRetentionModal(false);
      }
    };
    if (!lightboxUrl && !showRetentionModal) return;
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxUrl, showRetentionModal]);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(searchQuery.trim()), 180);
    return () => window.clearTimeout(timer);
  }, [searchQuery]);

  const loadConversations = useCallback(async () => {
    const reqId = ++listReqIdRef.current;
    setLoadingList(true);
    setErrorMsg(null);
    try {
      if (demoMode) {
        const res = buildDemoConversationsResponse({
          messages: demoMessages,
          archivedMap: demoArchived,
          category,
          search: debouncedSearch,
          retention: demoRetention,
        });
        if (reqId !== listReqIdRef.current) return;
        setConversations(res.conversations);
        setTotalUnopened(res.totalUnopened);
        setTotalMessages(res.totalMessages);
        setRetention(res.retention);
        setReadReceiptPolicy(res.readReceiptPolicy);
        return;
      }

      const res = await controlApiClient.getStudioConversations({
        category,
        search: debouncedSearch,
        limit: 120,
      });
      if (reqId !== listReqIdRef.current) return;
      setConversations(res.conversations);
      setTotalUnopened(res.totalUnopened);
      setTotalMessages(res.totalMessages);
      setRetention(res.retention);
      if (res.mediaSettings) setMediaSettings(res.mediaSettings);
      setMediaStats(res.mediaStats ?? null);
      setHistorySyncStatus(res.historySyncStatus ?? null);
      setReadReceiptPolicy(res.readReceiptPolicy);
    } catch (err) {
      if (reqId !== listReqIdRef.current) return;
      setErrorMsg(
        err instanceof Error
          ? err.message
          : isEn
            ? 'Failed to load Studio archive.'
            : 'Gagal memuat arsip Studio.'
      );
    } finally {
      if (reqId === listReqIdRef.current) setLoadingList(false);
    }
  }, [category, debouncedSearch, demoArchived, demoMessages, demoMode, demoRetention, isEn]);

  useEffect(() => {
    void loadConversations();
  }, [loadConversations]);

  const loadMessagesForChat = useCallback(
    async (chatId: string, cursor?: StudioMessageCursor | null) => {
      if (cursor && isLoadingOlderRef.current) return;
      const epoch = chatEpochRef.current;
      const reqId = ++msgReqIdRef.current;
      if (cursor) {
        isLoadingOlderRef.current = true;
      } else {
        isLoadingOlderRef.current = false;
        prependSnapshotRef.current = null;
        scrollIntentRef.current = 'INIT_BOTTOM';
        initialPinActiveRef.current = true;
        isNearBottomRef.current = true;
        setShowJumpToLatest(false);
        setUnreadNewCount(0);
      }
      setLoadingMessages(true);
      try {
        if (demoMode) {
          const res = buildDemoMessagesResponse({
            chatId,
            messages: demoMessages,
            archivedMap: demoArchived,
          });
          if (reqId !== msgReqIdRef.current || epoch !== chatEpochRef.current) return;
          setMessages(mergeStudioMessages([], res.messages));
          setHasMoreMessages(false);
          setNextCursor(null);
          // Mark opened strictly in local Studio demo state (never touches WhatsApp)
          setDemoMessages((prev) =>
            prev.map((m) =>
              m.chatId === chatId && !m.openedInStudio
                ? { ...m, openedInStudio: true, openedInStudioAtMs: Date.now() }
                : m
            )
          );
          return;
        }

        const res = await controlApiClient.getStudioMessages(chatId, {
          limit: 80,
          before: cursor?.beforeTimestampMs,
          beforeArchivedAtMs: cursor?.beforeArchivedAtMs,
          beforeMessageId: cursor?.beforeMessageId,
        });
        if (
          reqId !== msgReqIdRef.current ||
          epoch !== chatEpochRef.current ||
          selectedChatIdRef.current !== chatId
        ) {
          return;
        }

        if (cursor) {
          const liveContainer = messagesContainerRef.current;
          prependSnapshotRef.current = liveContainer
            ? {
                chatId,
                prevScrollHeight: liveContainer.scrollHeight,
                prevScrollTop: liveContainer.scrollTop,
              }
            : null;
          scrollIntentRef.current = 'PREPEND_PRESERVE';
          setMessages((prev) => mergeStudioMessages(prev, res.messages));
          setHasMoreMessages(res.hasMore);
          setNextCursor(res.nextCursor ?? null);
          if (res.conversation) setActiveConvDetail(res.conversation);
        } else {
          setBrokenMediaIds({});
          scrollIntentRef.current = 'INIT_BOTTOM';
          initialPinActiveRef.current = true;
          isNearBottomRef.current = true;
          setShowJumpToLatest(false);
          setUnreadNewCount(0);
          setMessages(mergeStudioMessages([], res.messages));
          setHasMoreMessages(res.hasMore);
          setNextCursor(res.nextCursor ?? null);
          setActiveConvDetail(res.conversation ?? null);
          await controlApiClient.openStudioConversation(chatId).catch(() => undefined);
          if (reqId !== msgReqIdRef.current || epoch !== chatEpochRef.current) return;
          setConversations((prev) =>
            prev.map((c) => (c.chatId === chatId ? { ...c, unopenedCount: 0 } : c))
          );
        }
        setReadReceiptPolicy(res.readReceiptPolicy);
      } catch (err) {
        if (reqId !== msgReqIdRef.current || epoch !== chatEpochRef.current) return;
        if (cursor) {
          prependSnapshotRef.current = null;
          scrollIntentRef.current = 'NONE';
        }
        notify(
          err instanceof Error
            ? err.message
            : isEn
              ? 'Failed to load messages.'
              : 'Gagal memuat pesan.',
          'error'
        );
      } finally {
        if (cursor) isLoadingOlderRef.current = false;
        if (reqId === msgReqIdRef.current) setLoadingMessages(false);
      }
    },
    [demoArchived, demoMessages, demoMode, isEn, notify]
  );

  // Silent live refresh for the currently open chat so incoming/outgoing messages appear
  // without duplicates, forcing scroll only when the user is already near the bottom.
  useEffect(() => {
    if (demoMode || !selectedChatId) return;
    const pollActiveChat = async () => {
      if (document.visibilityState !== 'visible') return;
      if (isLoadingOlderRef.current || isPollingActiveRef.current) return;
      const activeId = selectedChatIdRef.current;
      const pollEpoch = chatEpochRef.current;
      if (!activeId) return;

      isPollingActiveRef.current = true;
      try {
        const res = await controlApiClient.getStudioMessages(activeId, { limit: 80 });
        if (
          pollEpoch !== chatEpochRef.current ||
          selectedChatIdRef.current !== activeId ||
          isLoadingOlderRef.current
        ) {
          return;
        }
        const prev = messagesRef.current;
        if (prev.length === 0) {
          if (res.messages.length > 0) {
            scrollIntentRef.current = 'INIT_BOTTOM';
            initialPinActiveRef.current = true;
            isNearBottomRef.current = true;
            setMessages(mergeStudioMessages([], res.messages));
            setHasMoreMessages(res.hasMore);
            setNextCursor(res.nextCursor ?? null);
          }
          setReadReceiptPolicy(res.readReceiptPolicy);
          return;
        }

        const addedTrailing = countNewTrailingMessages(prev, res.messages);
        const merged = mergeStudioMessages(prev, res.messages);
        if (areStudioMessageListsEqual(prev, merged)) return;

        if (addedTrailing > 0) {
          if (isNearBottomRef.current) {
            scrollIntentRef.current = 'STICK_BOTTOM';
          } else {
            setUnreadNewCount((n) => n + addedTrailing);
            setShowJumpToLatest(true);
          }
          void loadConversations();
        }
        setMessages(merged);
        setReadReceiptPolicy(res.readReceiptPolicy);
      } catch {
        // Silent background poll failure must never spam user toasts
      } finally {
        isPollingActiveRef.current = false;
      }
    };

    const timer = window.setInterval(() => {
      void pollActiveChat();
    }, 4000);
    return () => window.clearInterval(timer);
  }, [demoMode, loadConversations, selectedChatId]);

  const handleSelectConversation = useCallback(
    (conv: StudioConversationSummary) => {
      const switching = conv.chatId !== selectedChatIdRef.current;
      if (switching) {
        chatEpochRef.current += 1;
        isLoadingOlderRef.current = false;
        prependSnapshotRef.current = null;
        setMessages([]);
        setHasMoreMessages(false);
        setNextCursor(null);
        setBrokenMediaIds({});
        setActiveConvDetail(null);
        setShowGroupInfo(false);
      }
      selectedChatIdRef.current = conv.chatId;
      scrollIntentRef.current = 'INIT_BOTTOM';
      initialPinActiveRef.current = true;
      isNearBottomRef.current = true;
      setShowJumpToLatest(false);
      setUnreadNewCount(0);
      setSelectedChatId(conv.chatId);
      void loadMessagesForChat(conv.chatId);
    },
    [loadMessagesForChat]
  );

  const activeConversation = useMemo(() => {
    const fromList = conversations.find((c) => c.chatId === selectedChatId) ?? null;
    if (activeConvDetail && activeConvDetail.chatId === selectedChatId) {
      return {
        ...fromList,
        ...activeConvDetail,
        unopenedCount: fromList?.unopenedCount ?? activeConvDetail.unopenedCount,
        archived: fromList?.archived ?? activeConvDetail.archived,
      };
    }
    return fromList;
  }, [activeConvDetail, conversations, selectedChatId]);

  const resolveMediaUrl = useCallback(
    (record: StudioMessageRecord, download = false): string | null => {
      if (record.mediaAvailability !== 'AVAILABLE') return null;
      if (demoMode) {
        return (record.mediaId && STUDIO_DEMO_MEDIA_URLS[record.mediaId]) || null;
      }
      return controlApiClient.getStudioMediaUrl(record.id, download);
    },
    [demoMode]
  );

  const handleToggleArchive = async (conv: StudioConversationSummary) => {
    const nextArchived = !conv.archived;
    if (demoMode) {
      setDemoArchived((prev) => ({ ...prev, [conv.chatId]: nextArchived }));
      notify(
        nextArchived
          ? isEn
            ? 'Conversation archived (Preview).'
            : 'Percakapan diarsipkan (Preview).'
          : isEn
            ? 'Conversation restored (Preview).'
            : 'Percakapan dipulihkan (Preview).',
        'success'
      );
      return;
    }
    try {
      await controlApiClient.setStudioConversationArchived(conv.chatId, nextArchived);
      await loadConversations();
      notify(
        nextArchived
          ? isEn
            ? 'Conversation moved to Archive.'
            : 'Percakapan dipindahkan ke Arsip.'
          : isEn
            ? 'Conversation restored from Archive.'
            : 'Percakapan dipulihkan dari Arsip.',
        'success'
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal memperbarui arsip.', 'error');
    }
  };

  const handleDeleteConversation = async (conv: StudioConversationSummary) => {
    setConfirmDeleteChat(null);
    if (demoMode) {
      setDemoMessages((prev) => prev.filter((m) => m.chatId !== conv.chatId));
      if (selectedChatId === conv.chatId) {
        resetActiveChatView();
      }
      notify(isEn ? 'Deleted from Preview inbox.' : 'Dihapus dari inbox Preview.', 'success');
      return;
    }
    try {
      await controlApiClient.deleteStudioConversation(conv.chatId, true);
      if (selectedChatId === conv.chatId) {
        resetActiveChatView();
      }
      await loadConversations();
      notify(
        isEn ? 'Conversation deleted locally.' : 'Percakapan dihapus dari arsip lokal.',
        'success'
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal menghapus percakapan.', 'error');
    }
  };

  const handleClearArchive = async () => {
    setConfirmClearAll(false);
    if (demoMode) {
      setDemoMessages([]);
      resetActiveChatView();
      notify(isEn ? 'Preview archive cleared.' : 'Arsip Preview dibersihkan.', 'success');
      return;
    }
    try {
      await controlApiClient.clearStudioArchive(true);
      resetActiveChatView();
      await loadConversations();
      notify(isEn ? 'Local archive cleared.' : 'Arsip lokal dibersihkan.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal membersihkan arsip.', 'error');
    }
  };

  const handleSaveRetention = async () => {
    if (demoMode) {
      setDemoRetention(retentionDraft);
      setRetention(retentionDraft);
      setMediaSettings(mediaSettingsDraft);
      setShowRetentionModal(false);
      notify(
        isEn ? 'Settings updated (Preview).' : 'Pengaturan diperbarui (Preview).',
        'success'
      );
      return;
    }
    try {
      const [retRes, mediaRes] = await Promise.all([
        controlApiClient.updateStudioRetention(retentionDraft),
        controlApiClient.updateStudioMediaSettings(mediaSettingsDraft),
      ]);
      setRetention(retRes.retention);
      setMediaSettings({
        ...mediaRes.mediaSettings,
        allowedMediaKinds: mediaRes.mediaSettings.allowedMediaKinds as StudioMessageKind[],
      });
      setShowRetentionModal(false);
      await loadConversations();
      notify(
        isEn ? 'Studio archive settings saved.' : 'Pengaturan arsip Studio berhasil disimpan.',
        'success'
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal menyimpan pengaturan.', 'error');
    }
  };

  const openStorageReview = async () => {
    setShowRetentionModal(false);
    setShowStorageReviewModal(true);
    if (demoMode) return;
    setStorageReviewLoading(true);
    try {
      const res = await controlApiClient.getStudioStorageCleanupPreview();
      setMediaStats(res.mediaStats);
      setSelectedCleanupIds(res.cleanupPreview.items.map((item) => item.recordId));
    } catch (err) {
      notify(
        err instanceof Error ? err.message : 'Gagal memuat pratinjau penyimpanan media.',
        'error'
      );
    } finally {
      setStorageReviewLoading(false);
    }
  };

  const handleDismissStorageWarning = async () => {
    if (demoMode) return;
    try {
      const res = await controlApiClient.dismissStudioStorageWarning();
      setMediaStats(res.mediaStats);
      setShowStorageReviewModal(false);
      notify(
        isEn
          ? 'Cleanup canceled. All media files are preserved.'
          : 'Pembersihan dibatalkan. Seluruh file media tetap dipertahankan.',
        'info'
      );
    } catch (err) {
      notify(
        err instanceof Error ? err.message : 'Gagal membatalkan peringatan penyimpanan.',
        'error'
      );
    }
  };

  const handleApproveMediaCleanup = async () => {
    if (demoMode || selectedCleanupIds.length === 0) return;
    setStorageReviewSubmitting(true);
    try {
      const res = await controlApiClient.approveStudioMediaCleanup(selectedCleanupIds);
      setMediaStats(res.mediaStats);
      setSelectedCleanupIds(res.mediaStats.cleanupPreview.items.map((item) => item.recordId));
      setShowStorageReviewModal(false);
      if (selectedChatId) {
        void loadMessagesForChat(selectedChatId);
      }
      await loadConversations();
      notify(
        isEn
          ? `Removed ${res.deletedCount} media file(s) (${formatFileSize(res.freedBytes) || '0 B'} freed). All message text & metadata preserved.`
          : `${res.deletedCount} file media dibersihkan (${formatFileSize(res.freedBytes) || '0 B'} dibebaskan). Seluruh teks pesan & metadata tetap tersimpan.`,
        'success'
      );
    } catch (err) {
      notify(
        err instanceof Error ? err.message : 'Gagal membersihkan media yang disetujui.',
        'error'
      );
    } finally {
      setStorageReviewSubmitting(false);
    }
  };

  const handleRetryMedia = async (msg: StudioMessageRecord) => {
    if (demoMode || !selectedChatId) return;
    setRetryingMediaIds((prev) => ({ ...prev, [msg.id]: true }));
    try {
      const res = await controlApiClient.retryStudioMediaDownload(msg.id);
      if (res.ok) {
        notify(
          res.status === 'ALREADY_AVAILABLE'
            ? isEn
              ? 'Media is already saved locally.'
              : 'Media sudah tersimpan secara lokal.'
            : isEn
              ? 'Media re-download queued.'
              : 'Unduhan ulang media masuk antrean.',
          'success'
        );
        window.setTimeout(() => {
          void loadMessagesForChat(selectedChatId);
        }, 1200);
      } else {
        notify(
          res.reason || (isEn ? 'Media cannot be retried.' : 'Media tidak dapat diunduh ulang.'),
          'info'
        );
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal mengulang unduhan media.', 'error');
    } finally {
      setRetryingMediaIds((prev) => {
        const next = { ...prev };
        delete next[msg.id];
        return next;
      });
    }
  };

  const renderMessageBody = (msg: StudioMessageRecord) => {
    const rawMediaUrl = resolveMediaUrl(msg, false);
    const mediaUrl = rawMediaUrl && !brokenMediaIds[msg.id] ? rawMediaUrl : null;
    const downloadUrl = resolveMediaUrl(msg, true);
    const isMedia = isMessageKindMedia(msg.messageKind);
    const isRetentionRemoved = msg.mediaDownloadStatus === 'RETENTION_REMOVED';
    const sizeText = formatFileSize(msg.mediaSizeBytes);
    const canRetryMedia =
      !demoMode &&
      isMedia &&
      !msg.isViewOnce &&
      !isRetentionRemoved &&
      (msg.mediaDownloadStatus === 'FAILED' || msg.mediaDownloadStatus === 'SKIPPED');
    const isRetrying = Boolean(retryingMediaIds[msg.id]);

    return (
      <div className="space-y-1.5">
        {msg.revokedAtMs && (
          <div className="text-[11px] italic text-amber-700 dark:text-amber-300">
            {isEn
              ? 'Deleted on WhatsApp · Local copy preserved'
              : 'Dihapus di WhatsApp · Salinan lokal dipertahankan'}
          </div>
        )}
        {msg.quoted && (
          <div className="rounded-lg bg-black/[0.06] dark:bg-white/[0.07] px-2.5 py-1.5 text-[12px] text-[var(--md-on-surface-variant)]">
            <span className="font-semibold text-[var(--md-primary)]">
              {isEn ? 'Replied message' : 'Membalas pesan'}
            </span>
            <p className="truncate">{msg.quoted.text || msg.quoted.messageKind || 'Media'}</p>
          </div>
        )}

        {(msg.isViewOnce || msg.sourceMeta?.sourceType === 'RVO') && (
          <div className="text-[11px] font-medium text-[var(--md-primary)]">
            {isEn ? 'View Once' : 'Sekali Lihat'}
            {msg.rvoLinkedMediaId ? ' · RVO' : ''}
          </div>
        )}

        {msg.messageKind === 'IMAGE' && mediaUrl && (
          <button
            type="button"
            onClick={() => setLightboxUrl({ url: mediaUrl, caption: msg.caption })}
            className="block w-full overflow-hidden rounded-xl border border-[var(--md-outline-variant)]/40 focus:outline-none focus:ring-2 focus:ring-[var(--md-primary)]"
          >
            <img
              src={mediaUrl}
              alt={msg.caption || msg.mediaFileName || 'Image'}
              className="max-h-72 w-full object-cover"
              loading="lazy"
              onLoad={pinIfFollowingBottom}
              onError={() => setBrokenMediaIds((prev) => ({ ...prev, [msg.id]: true }))}
            />
          </button>
        )}

        {msg.messageKind === 'STICKER' && mediaUrl && (
          <img
            src={mediaUrl}
            alt="Sticker"
            className="h-28 w-28 object-contain"
            loading="lazy"
            onLoad={pinIfFollowingBottom}
            onError={() => setBrokenMediaIds((prev) => ({ ...prev, [msg.id]: true }))}
          />
        )}

        {(msg.messageKind === 'VIDEO' || msg.messageKind === 'GIF') && mediaUrl && (
          <video
            src={mediaUrl}
            controls
            playsInline
            preload="metadata"
            autoPlay={msg.messageKind === 'GIF'}
            loop={msg.messageKind === 'GIF'}
            muted={msg.messageKind === 'GIF'}
            onLoadedMetadata={pinIfFollowingBottom}
            className="max-h-72 w-full rounded-xl border border-[var(--md-outline-variant)]/40 bg-black"
          />
        )}

        {(msg.messageKind === 'AUDIO' || msg.messageKind === 'VOICE_NOTE') && mediaUrl && (
          <div className="space-y-1">
            <div className="flex items-center gap-1.5 text-[12px] text-[var(--md-on-surface-variant)]">
              {msg.messageKind === 'VOICE_NOTE' ? (
                <Mic className="h-3.5 w-3.5" />
              ) : (
                <Volume2 className="h-3.5 w-3.5" />
              )}
              <span>
                {msg.messageKind === 'VOICE_NOTE'
                  ? isEn
                    ? 'Voice note'
                    : 'Pesan suara'
                  : msg.mediaFileName || 'Audio'}
                {msg.mediaDurationSec ? ` · ${formatDuration(msg.mediaDurationSec)}` : ''}
              </span>
            </div>
            <audio src={mediaUrl} controls preload="metadata" className="w-full max-w-[280px]" />
          </div>
        )}

        {msg.messageKind === 'DOCUMENT' && mediaUrl && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-[var(--md-outline-variant)]/40 bg-black/[0.03] dark:bg-white/[0.04] px-3 py-2.5">
            <div className="flex min-w-0 items-center gap-2.5">
              <FileText className="h-5 w-5 shrink-0 text-[var(--md-primary)]" />
              <div className="min-w-0">
                <p className="truncate text-[13px] font-medium">
                  {msg.mediaFileName || (isEn ? 'Document' : 'Dokumen')}
                </p>
                <p className="text-[11px] text-[var(--md-on-surface-variant)] tabular-nums">
                  {msg.mediaMimeType || 'application/octet-stream'}
                  {sizeText ? ` · ${sizeText}` : ''}
                </p>
              </div>
            </div>
            {downloadUrl && (
              <a
                href={downloadUrl}
                download={msg.mediaFileName || 'document'}
                className="inline-flex min-h-[36px] min-w-[36px] shrink-0 items-center justify-center rounded-lg text-[var(--md-primary)] hover:bg-black/[0.06] dark:hover:bg-white/[0.08]"
                title={isEn ? 'Download file' : 'Unduh file'}
              >
                <Download className="h-4 w-4" />
              </a>
            )}
          </div>
        )}

        {isMedia && !mediaUrl && (
          <div className="flex items-start gap-2.5 rounded-xl border border-dashed border-[var(--md-outline-variant)] bg-black/[0.02] dark:bg-white/[0.03] px-3 py-2.5">
            {msg.messageKind === 'IMAGE' ? (
              <ImageIcon className="mt-0.5 h-4 w-4 shrink-0 text-[var(--md-on-surface-variant)]" />
            ) : msg.messageKind === 'VIDEO' || msg.messageKind === 'GIF' ? (
              <Film className="mt-0.5 h-4 w-4 shrink-0 text-[var(--md-on-surface-variant)]" />
            ) : msg.messageKind === 'AUDIO' || msg.messageKind === 'VOICE_NOTE' ? (
              <Mic className="mt-0.5 h-4 w-4 shrink-0 text-[var(--md-on-surface-variant)]" />
            ) : msg.messageKind === 'STICKER' ? (
              <Smile className="mt-0.5 h-4 w-4 shrink-0 text-[var(--md-on-surface-variant)]" />
            ) : (
              <FileText className="mt-0.5 h-4 w-4 shrink-0 text-[var(--md-on-surface-variant)]" />
            )}
            <div className="min-w-0 text-[12px]">
              <p className="font-medium text-[var(--md-on-surface)]">
                {msg.mediaFileName || msg.messageKind.replace('_', ' ')}
                {msg.mediaDurationSec ? ` · ${formatDuration(msg.mediaDurationSec)}` : ''}
                {sizeText ? ` · ${sizeText}` : ''}
              </p>
              <p className="text-[var(--md-on-surface-variant)]">
                {brokenMediaIds[msg.id]
                  ? isEn
                    ? 'Failed to load image/media preview from local storage.'
                    : 'Gagal memuat pratinjau media dari penyimpanan lokal.'
                  : isRetentionRemoved
                    ? isEn
                      ? 'Media removed per retention policy · metadata preserved.'
                      : 'Media telah dibersihkan sesuai kebijakan retensi · metadata tersimpan.'
                    : msg.mediaUnavailableReason ||
                      (msg.mediaAvailability === 'PENDING'
                        ? isEn
                          ? 'Downloading media into local archive...'
                          : 'Mengunduh media ke arsip lokal...'
                        : msg.mediaAvailability === 'EXPIRED'
                          ? isEn
                            ? 'Media expired and is no longer stored locally.'
                            : 'Media sudah kedaluwarsa dan tidak tersimpan secara lokal.'
                          : isEn
                            ? 'Media unavailable in local storage.'
                            : 'Media tidak tersedia di penyimpanan lokal.')}
              </p>
              {canRetryMedia && (
                <button
                  type="button"
                  disabled={isRetrying}
                  onClick={() => void handleRetryMedia(msg)}
                  className="mt-1.5 inline-flex items-center gap-1 rounded-lg border border-[var(--md-primary)]/40 px-2 py-1 text-[11px] font-semibold text-[var(--md-primary)] hover:bg-[var(--md-primary)]/10 disabled:opacity-50"
                >
                  <RefreshCw className={`h-3 w-3 ${isRetrying ? 'animate-spin' : ''}`} />
                  <span>{isEn ? 'Retry download' : 'Coba unduh ulang'}</span>
                </button>
              )}
            </div>
          </div>
        )}

        {msg.messageKind === 'LOCATION' && msg.location && (
          <div className="rounded-xl border border-[var(--md-outline-variant)]/40 bg-black/[0.03] dark:bg-white/[0.04] px-3 py-2.5 text-[13px]">
            <div className="flex items-start gap-2">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[var(--md-primary)]" />
              <div className="min-w-0 space-y-0.5">
                <p className="font-medium">{msg.location.name || (isEn ? 'Location' : 'Lokasi')}</p>
                {msg.location.address && (
                  <p className="text-[12px] text-[var(--md-on-surface-variant)]">
                    {msg.location.address}
                  </p>
                )}
                <p className="font-mono text-[11px] text-[var(--md-on-surface-variant)] tabular-nums">
                  {msg.location.latitude.toFixed(5)}, {msg.location.longitude.toFixed(5)}
                </p>
              </div>
            </div>
          </div>
        )}

        {msg.messageKind === 'CONTACT' && msg.contact && (
          <div className="flex items-center gap-2.5 rounded-xl border border-[var(--md-outline-variant)]/40 bg-black/[0.03] dark:bg-white/[0.04] px-3 py-2.5 text-[13px]">
            <UserRound className="h-5 w-5 shrink-0 text-[var(--md-primary)]" />
            <div className="min-w-0">
              <p className="truncate font-medium">{msg.contact.displayName}</p>
              {msg.contact.phone && (
                <p className="font-mono text-[11px] text-[var(--md-on-surface-variant)] tabular-nums">
                  {msg.contact.phone}
                </p>
              )}
            </div>
          </div>
        )}

        {msg.caption && (
          <p className="whitespace-pre-wrap break-words text-[13.5px] leading-relaxed">
            {msg.caption}
          </p>
        )}
        {!isMedia && msg.textContent && (
          <p className="whitespace-pre-wrap break-words text-[13.5px] leading-relaxed">
            {msg.textContent}
          </p>
        )}
      </div>
    );
  };

  return (
    <div className="flex h-full flex-col gap-3">
      {/* Header bar */}
      <div className="lg-card flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h1 className="text-[18px] font-bold tracking-tight text-[var(--md-on-surface)]">
              Studio
            </h1>
            <span className="text-[12px] text-[var(--md-on-surface-variant)] tabular-nums">
              {conversations.length} {isEn ? 'chats' : 'chat'} · {totalUnopened}{' '}
              {isEn ? 'unopened' : 'belum dibuka'} · {totalMessages} {isEn ? 'msgs' : 'pesan'}
            </span>
          </div>
          <p className="mt-0.5 flex items-center gap-1.5 text-[12px] text-[var(--md-on-surface-variant)]">
            <EyeOff className="h-3.5 w-3.5 shrink-0 text-[var(--md-primary)]" />
            <span>
              {isEn
                ? 'Read-only local archive · Opening chats never sends WhatsApp read receipts'
                : 'Arsip lokal baca-saja · Membuka chat tidak mengirim centang biru ke WhatsApp'}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              resetActiveChatView();
              setDemoMode((v) => !v);
            }}
            className={`min-h-[38px] whitespace-nowrap shrink-0 rounded-xl border px-3 text-[12px] font-semibold transition-colors ${
              demoMode
                ? 'border-[var(--md-primary)] bg-[var(--md-primary)]/12 text-[var(--md-primary)]'
                : 'border-[var(--md-outline-variant)]/60 text-[var(--md-on-surface-variant)] hover:bg-black/[0.04] dark:hover:bg-white/[0.06]'
            }`}
          >
            {demoMode
              ? isEn
                ? 'Preview Demo: On'
                : 'Demo Preview: Aktif'
              : isEn
                ? 'Preview Demo'
                : 'Demo Preview'}
          </button>

          <button
            type="button"
            onClick={onOpenForwarder}
            className="inline-flex min-h-[38px] whitespace-nowrap shrink-0 items-center gap-1.5 rounded-xl border border-[var(--md-outline-variant)]/60 px-3 text-[12px] font-semibold text-[var(--md-on-surface)] hover:bg-black/[0.04] dark:hover:bg-white/[0.06]"
          >
            <Forward className="h-3.5 w-3.5" />
            <span>{isEn ? 'Forwarder' : 'Forwarder'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setRetentionDraft(retention);
              setMediaSettingsDraft(mediaSettings);
              setShowRetentionModal(true);
            }}
            className="inline-flex min-h-[38px] min-w-[38px] shrink-0 items-center justify-center rounded-xl border border-[var(--md-outline-variant)]/60 text-[var(--md-on-surface-variant)] hover:bg-black/[0.04] dark:hover:bg-white/[0.06]"
            title={isEn ? 'Archive & media settings' : 'Pengaturan arsip & media'}
          >
            <Settings2 className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => void loadConversations()}
            className="inline-flex min-h-[38px] min-w-[38px] shrink-0 items-center justify-center rounded-xl border border-[var(--md-outline-variant)]/60 text-[var(--md-on-surface-variant)] hover:bg-black/[0.04] dark:hover:bg-white/[0.06]"
            title={isEn ? 'Refresh' : 'Segarkan'}
          >
            <RefreshCw className={`h-4 w-4 ${loadingList ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {localFeedback && (
        <div
          role="status"
          className={`flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2 text-[12px] ${
            localFeedback.type === 'error'
              ? 'border-rose-500/40 bg-rose-500/10 text-rose-800 dark:text-rose-200'
              : localFeedback.type === 'success'
                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200'
                : 'border-[var(--md-primary)]/35 bg-[var(--md-primary)]/10 text-[var(--md-on-surface)]'
          }`}
        >
          <span>{localFeedback.message}</span>
          <button
            type="button"
            onClick={() => setLocalFeedback(null)}
            className="shrink-0 opacity-75 hover:opacity-100"
            aria-label={isEn ? 'Dismiss notice' : 'Tutup notifikasi'}
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {!demoMode &&
        mediaStats &&
        (mediaStats.warning?.level === 'NEAR_LIMIT' || mediaStats.warning?.level === 'FULL') &&
        !mediaStats.warning.dismissedAtMs && (
          <div
            role="alert"
            className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-[12px] ${
              mediaStats.warning.level === 'FULL'
                ? 'border-amber-500/45 bg-amber-500/12 text-amber-950 dark:text-amber-100'
                : 'border-[var(--md-primary)]/40 bg-[var(--md-primary)]/10 text-[var(--md-on-surface)]'
            }`}
          >
            <div className="flex min-w-0 flex-1 items-start gap-2.5">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-300" />
              <div className="min-w-0 space-y-0.5">
                <p className="font-semibold">
                  {mediaStats.warning.level === 'FULL'
                    ? isEn
                      ? 'Studio media storage is full'
                      : 'Penyimpanan media Studio penuh'
                    : isEn
                      ? 'Studio media storage is nearly full'
                      : 'Penyimpanan media Studio hampir penuh'}
                </p>
                <p className="text-[11.5px] opacity-85">
                  {mediaStats.warning.reason ||
                    (isEn
                      ? 'No files were deleted automatically. Review and approve media cleanup to free space.'
                      : 'Tidak ada file yang dihapus otomatis. Tinjau dan setujui pembersihan media untuk memberi ruang.')}
                </p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={() => void handleDismissStorageWarning()}
                className="min-h-[34px] rounded-lg border border-current/25 px-2.5 text-[11.5px] font-medium hover:bg-black/5 dark:hover:bg-white/10"
              >
                {isEn ? 'Cancel' : 'Batalkan'}
              </button>
              <button
                type="button"
                onClick={() => void openStorageReview()}
                className="min-h-[34px] rounded-lg bg-[var(--md-primary)] px-3 text-[11.5px] font-semibold text-[var(--md-on-primary)]"
              >
                {isEn ? 'Review Media' : 'Tinjau Media'}
              </button>
            </div>
          </div>
        )}

      {demoMode && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--md-primary)]/30 bg-[var(--md-primary)]/[0.07] px-3.5 py-2 text-[12px] text-[var(--md-on-surface)]">
          <span>
            {isEn
              ? 'Simulation mode active — displaying isolated sample conversations, completely separate from live WhatsApp archives.'
              : 'Mode simulasi aktif — menampilkan percakapan contoh terpisah dari arsip WhatsApp asli.'}
          </span>
          {demoMessages.length === 0 && (
            <button
              type="button"
              onClick={() => setDemoMessages(createInitialStudioDemoMessages())}
              className="whitespace-nowrap shrink-0 font-semibold text-[var(--md-primary)] hover:underline"
            >
              {isEn ? 'Restore samples' : 'Pulihkan contoh'}
            </button>
          )}
        </div>
      )}

      {readReceiptPolicy.autoReadChatEnabled && (
        <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 px-3.5 py-2 text-[12px] text-[var(--md-on-surface)]">
          {isEn
            ? 'Note: Global AutoRead Chat is currently enabled in bot settings. Studio itself never sends read receipts.'
            : 'Catatan: AutoRead Chat global sedang aktif di pengaturan bot. Studio sendiri tidak pernah mengirim read receipt.'}
        </div>
      )}

      {/* Main split pane */}
      <div className="lg-card grid h-[calc(100dvh-15rem)] min-h-[420px] grid-cols-1 overflow-hidden rounded-2xl sm:h-[calc(100dvh-13.5rem)] lg:h-[calc(100dvh-12rem)] lg:min-h-[520px] lg:max-h-[840px] lg:grid-cols-[340px_1fr]">
        {/* Conversation list pane */}
        <section
          className={`flex min-h-0 flex-col overflow-hidden border-b border-[var(--md-outline-variant)]/40 lg:border-b-0 lg:border-r ${
            selectedChatId ? 'hidden lg:flex' : 'flex'
          }`}
        >
          {/* Search */}
          <div className="border-b border-[var(--md-outline-variant)]/30 p-3">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--md-on-surface-variant)]" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  isEn ? 'Search contacts, text, captions...' : 'Cari kontak, teks, caption...'
                }
                className="min-h-[42px] w-full rounded-xl border border-[var(--md-outline-variant)]/50 bg-[var(--md-surface)]/70 pl-9 pr-3 text-[13px] text-[var(--md-on-surface)] placeholder:text-[var(--md-on-surface-variant)]/70 focus:border-[var(--md-primary)] focus:outline-none"
              />
            </div>

            {/* Filter strip */}
            <div className="mt-2.5 flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
              {FILTER_OPTIONS.map((opt) => {
                const active = category === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setCategory(opt.id)}
                    className={`min-h-[34px] whitespace-nowrap shrink-0 rounded-lg px-2.5 text-[12px] font-medium transition-colors ${
                      active
                        ? 'bg-[var(--md-primary)] text-[var(--md-on-primary)]'
                        : 'text-[var(--md-on-surface-variant)] hover:bg-black/[0.05] dark:hover:bg-white/[0.07]'
                    }`}
                  >
                    {isEn ? opt.labelEn : opt.labelId}
                  </button>
                );
              })}
            </div>
          </div>

          {/* List body */}
          <div className="flex-1 overflow-y-auto divide-y divide-[var(--md-outline-variant)]/25">
            {errorMsg && (
              <div className="p-4 text-[13px] text-rose-600 dark:text-rose-400">
                <p>{errorMsg}</p>
                <button
                  type="button"
                  onClick={() => void loadConversations()}
                  className="mt-2 font-semibold text-[var(--md-primary)] hover:underline"
                >
                  {isEn ? 'Retry' : 'Coba lagi'}
                </button>
              </div>
            )}

            {!errorMsg && loadingList && conversations.length === 0 && (
              <div className="space-y-3 p-4">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="flex animate-pulse items-center gap-3">
                    <div className="h-11 w-11 shrink-0 rounded-full bg-black/[0.08] dark:bg-white/[0.08]" />
                    <div className="flex-1 space-y-2">
                      <div className="h-3.5 w-1/2 rounded bg-black/[0.08] dark:bg-white/[0.08]" />
                      <div className="h-3 w-4/5 rounded bg-black/[0.06] dark:bg-white/[0.06]" />
                    </div>
                  </div>
                ))}
              </div>
            )}

            {!errorMsg && !loadingList && conversations.length === 0 && (
              <div className="flex h-full min-h-[280px] flex-col items-center justify-center px-6 text-center">
                <Inbox className="mb-3 h-8 w-8 text-[var(--md-on-surface-variant)]/70" />
                <p className="text-[14px] font-semibold text-[var(--md-on-surface)]">
                  {isEn ? 'No archived conversations' : 'Belum ada percakapan di arsip'}
                </p>
                <p className="mt-1 text-[12px] text-[var(--md-on-surface-variant)]">
                  {isEn
                    ? 'Incoming WhatsApp messages saved by WA AGENT will appear here automatically.'
                    : 'Pesan WhatsApp masuk yang disimpan WA AGENT akan muncul di sini otomatis.'}
                </p>
                {!demoMode && (
                  <button
                    type="button"
                    onClick={() => setDemoMode(true)}
                    className="mt-3 min-h-[38px] rounded-xl border border-[var(--md-primary)]/40 px-3 text-[12px] font-semibold text-[var(--md-primary)] hover:bg-[var(--md-primary)]/10"
                  >
                    {isEn ? 'Open Preview Demo' : 'Buka Demo Preview'}
                  </button>
                )}
              </div>
            )}

            {conversations.map((conv) => {
              const selected = conv.chatId === selectedChatId;
              const isGroupRow = conv.chatType === 'GROUP';
              const archivedMedia = conv.archivedMediaCount ?? 0;
              return (
                <button
                  key={conv.chatId}
                  type="button"
                  onClick={() => handleSelectConversation(conv)}
                  className={`flex min-h-[72px] w-full items-center gap-3 px-3.5 py-3 text-left transition-colors ${
                    selected
                      ? 'bg-[var(--md-primary)]/[0.10]'
                      : 'hover:bg-black/[0.03] dark:hover:bg-white/[0.04]'
                  }`}
                >
                  <div className="relative flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[var(--md-primary)]/14 text-[13px] font-bold text-[var(--md-primary)]">
                    {conv.avatarUrl ? (
                      <img
                        src={conv.avatarUrl}
                        alt={conv.displayName}
                        className="h-full w-full object-cover"
                        loading="lazy"
                      />
                    ) : isGroupRow ? (
                      <Users className="h-5 w-5" />
                    ) : (
                      getInitials(conv.displayName)
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="truncate text-[14px] font-semibold text-[var(--md-on-surface)]">
                        {conv.displayName}
                      </span>
                      <span className="shrink-0 text-[11px] text-[var(--md-on-surface-variant)] tabular-nums">
                        {formatListTime(conv.lastMessageAtMs)}
                      </span>
                    </div>
                    <div className="mt-0.5 flex items-center justify-between gap-2">
                      <p className="flex min-w-0 items-center gap-1 truncate text-[12.5px] text-[var(--md-on-surface-variant)]">
                        {conv.lastMessageKind === 'IMAGE' || conv.lastMessageKind === 'GIF' ? (
                          <ImageIcon className="h-3.5 w-3.5 shrink-0 opacity-75" />
                        ) : conv.lastMessageKind === 'VIDEO' ? (
                          <Film className="h-3.5 w-3.5 shrink-0 opacity-75" />
                        ) : conv.lastMessageKind === 'AUDIO' || conv.lastMessageKind === 'VOICE_NOTE' ? (
                          <Mic className="h-3.5 w-3.5 shrink-0 opacity-75" />
                        ) : conv.lastMessageKind === 'DOCUMENT' ? (
                          <FileText className="h-3.5 w-3.5 shrink-0 opacity-75" />
                        ) : conv.lastMessageKind === 'STICKER' ? (
                          <Smile className="h-3.5 w-3.5 shrink-0 opacity-75" />
                        ) : conv.lastMessageKind === 'LOCATION' ? (
                          <MapPin className="h-3.5 w-3.5 shrink-0 opacity-75" />
                        ) : conv.lastMessageKind === 'CONTACT' ? (
                          <UserRound className="h-3.5 w-3.5 shrink-0 opacity-75" />
                        ) : null}
                        <span className="truncate">{conv.lastMessagePreview}</span>
                      </p>
                      {conv.unopenedCount > 0 && (
                        <span className="shrink-0 text-[11px] font-bold text-[var(--md-primary)] tabular-nums">
                          {conv.unopenedCount}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 truncate text-[11px] text-[var(--md-on-surface-variant)]/75">
                      {isGroupRow
                        ? `${isEn ? 'Group' : 'Grup'}${typeof conv.groupSize === 'number' && conv.groupSize > 0 ? ` · ${conv.groupSize} ${isEn ? 'members' : 'anggota'}` : ''}`
                        : conv.identityLabel}
                      {archivedMedia > 0 ? ` · ${archivedMedia} media` : ''}
                      {conv.archived ? ` · ${isEn ? 'Archived' : 'Arsip'}` : ''}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Conversation viewer pane */}
        <section
          className={`flex min-h-0 flex-col overflow-hidden ${selectedChatId ? 'flex' : 'hidden lg:flex'}`}
        >
          {!activeConversation && !selectedChatId ? (
            <div className="flex h-full flex-col items-center justify-center px-6 text-center">
              <Inbox className="mb-3 h-10 w-10 text-[var(--md-on-surface-variant)]/50" />
              <p className="text-[15px] font-semibold text-[var(--md-on-surface)]">
                {isEn ? 'Select a conversation' : 'Pilih percakapan'}
              </p>
              <p className="mt-1 max-w-sm text-[12.5px] text-[var(--md-on-surface-variant)]">
                {isEn
                  ? 'Review saved texts, photos, videos, voice notes, stickers, documents, and RVO-linked View Once media locally without marking them read on WhatsApp.'
                  : 'Tinjau teks, foto, video, pesan suara, stiker, dokumen, dan media View Once tertaut RVO secara lokal tanpa menandai terbaca di WhatsApp.'}
              </p>
            </div>
          ) : (
            <>
              {/* Chat header */}
              <div className="flex items-center justify-between gap-2 border-b border-[var(--md-outline-variant)]/35 px-3.5 py-2.5">
                <div className="flex min-w-0 items-center gap-2.5">
                  <button
                    type="button"
                    onClick={resetActiveChatView}
                    className="inline-flex min-h-[40px] min-w-[40px] shrink-0 items-center justify-center rounded-xl text-[var(--md-on-surface)] hover:bg-black/[0.05] dark:hover:bg-white/[0.07] lg:hidden"
                    aria-label={isEn ? 'Back' : 'Kembali'}
                  >
                    <ArrowLeft className="h-5 w-5" />
                  </button>
                  <div className="min-w-0">
                    <h2 className="truncate text-[14.5px] font-bold text-[var(--md-on-surface)]">
                      {activeConversation?.displayName || selectedChatId}
                    </h2>
                    <p className="truncate text-[11.5px] text-[var(--md-on-surface-variant)]">
                      {activeConversation?.identityLabel || ''}
                      {activeConversation?.chatType === 'GROUP' &&
                      typeof (activeConversation.groupSize ?? activeConversation.groupParticipants?.length) === 'number' &&
                      (activeConversation.groupSize ?? activeConversation.groupParticipants?.length ?? 0) > 0
                        ? ` · ${activeConversation.groupSize ?? activeConversation.groupParticipants?.length} ${isEn ? 'members' : 'anggota'}`
                        : ''}{' '}
                      · {isEn ? 'Read-only local copy' : 'Salinan lokal baca-saja'}
                    </p>
                  </div>
                </div>

                {activeConversation && (
                  <div className="flex shrink-0 items-center gap-1">
                    {activeConversation.chatType === 'GROUP' && (
                      <button
                        type="button"
                        onClick={() => setShowGroupInfo((v) => !v)}
                        className={`inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl transition-colors ${
                          showGroupInfo
                            ? 'bg-[var(--md-primary)]/15 text-[var(--md-primary)]'
                            : 'text-[var(--md-on-surface-variant)] hover:bg-black/[0.05] dark:hover:bg-white/[0.07]'
                        }`}
                        title={isEn ? 'Group info & members' : 'Info grup & anggota'}
                        aria-label={isEn ? 'Group info & members' : 'Info grup & anggota'}
                      >
                        <Users className="h-4 w-4" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleToggleArchive(activeConversation)}
                      className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl text-[var(--md-on-surface-variant)] hover:bg-black/[0.05] dark:hover:bg-white/[0.07]"
                      title={
                        activeConversation.archived
                          ? isEn
                            ? 'Unarchive'
                            : 'Pulihkan'
                          : isEn
                            ? 'Archive'
                            : 'Arsipkan'
                      }
                    >
                      {activeConversation.archived ? (
                        <ArchiveRestore className="h-4 w-4" />
                      ) : (
                        <Archive className="h-4 w-4" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteChat(activeConversation)}
                      className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl text-rose-600 hover:bg-rose-500/10 dark:text-rose-400"
                      title={isEn ? 'Delete local copy' : 'Hapus salinan lokal'}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                )}
              </div>

              {/* Optional Group Info & Members panel */}
              {activeConversation?.chatType === 'GROUP' && showGroupInfo && (
                <div className="max-h-56 shrink-0 overflow-y-auto border-b border-[var(--md-outline-variant)]/35 bg-[var(--md-surface)]/70 px-4 py-3 text-[12px]">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 space-y-1">
                      <p className="font-semibold text-[var(--md-on-surface)]">
                        {isEn ? 'Group Details' : 'Detail Grup'}
                      </p>
                      <p className="break-all font-mono text-[11px] text-[var(--md-on-surface-variant)]">
                        {activeConversation.chatId}
                      </p>
                      {activeConversation.groupDescription ? (
                        <p className="whitespace-pre-wrap text-[12px] text-[var(--md-on-surface-variant)]">
                          {activeConversation.groupDescription}
                        </p>
                      ) : (
                        <p className="italic text-[11.5px] text-[var(--md-on-surface-variant)]/75">
                          {isEn
                            ? 'Group description unavailable.'
                            : 'Deskripsi grup belum tersedia.'}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowGroupInfo(false)}
                      className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[var(--md-on-surface-variant)] hover:bg-black/[0.06] dark:hover:bg-white/[0.08]"
                      aria-label={isEn ? 'Close group info' : 'Tutup info grup'}
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="mt-2.5 border-t border-[var(--md-outline-variant)]/25 pt-2">
                    <p className="mb-1.5 font-semibold text-[var(--md-on-surface)]">
                      {isEn ? 'Members' : 'Anggota'} (
                      {activeConversation.groupParticipants?.length ?? activeConversation.groupSize ?? 0}
                      )
                    </p>
                    {activeConversation.groupParticipants && activeConversation.groupParticipants.length > 0 ? (
                      <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
                        {activeConversation.groupParticipants.map((member) => (
                          <div
                            key={member.jid}
                            className="flex items-center justify-between gap-2 rounded-lg bg-black/[0.03] px-2.5 py-1.5 dark:bg-white/[0.04]"
                          >
                            <div className="min-w-0">
                              <p className="truncate font-medium text-[var(--md-on-surface)]">
                                {member.displayName}
                              </p>
                              <p className="truncate font-mono text-[10.5px] text-[var(--md-on-surface-variant)]">
                                {member.identityLabel}
                              </p>
                            </div>
                            {member.role !== 'MEMBER' && (
                              <span className="shrink-0 text-[10px] font-semibold uppercase tracking-wide text-[var(--md-primary)]">
                                {member.role === 'OWNER' ? 'Owner' : 'Admin'}
                              </span>
                            )}
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="italic text-[11.5px] text-[var(--md-on-surface-variant)]/80">
                        {isEn
                          ? 'Member list metadata is not available yet for this group.'
                          : 'Metadata daftar anggota belum tersedia untuk grup ini.'}
                      </p>
                    )}
                  </div>
                </div>
              )}

              {/* Messages stream */}
              <div className="relative flex min-h-0 flex-1 flex-col">
                <div
                  ref={messagesContainerRef}
                  onScroll={handleMessagesScroll}
                  onWheel={(e) => {
                    if (e.deltaY < 0) handleUserScrollUpIntent();
                  }}
                  onTouchMove={handleUserScrollUpIntent}
                  className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4"
                >
                  <div ref={messagesContentRef} className="space-y-2.5">
                    {hasMoreMessages && messages.length > 0 && selectedChatId && (
                      <div className="flex justify-center pb-1">
                        <button
                          type="button"
                          disabled={loadingMessages}
                          onClick={() =>
                            void loadMessagesForChat(
                              selectedChatId,
                              nextCursor ?? {
                                beforeTimestampMs: messages[0].timestampMs,
                                beforeArchivedAtMs: messages[0].archivedAtMs,
                                beforeMessageId: messages[0].messageId,
                              }
                            )
                          }
                          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[var(--md-outline-variant)]/50 px-3 text-[12px] font-medium text-[var(--md-on-surface-variant)] hover:bg-black/[0.04] disabled:opacity-50 dark:hover:bg-white/[0.06]"
                        >
                          <ChevronDown className="h-3.5 w-3.5 rotate-180" />
                          <span>{isEn ? 'Load older messages' : 'Muat pesan sebelumnya'}</span>
                        </button>
                      </div>
                    )}

                    {loadingMessages && messages.length === 0 ? (
                      <div className="py-12 text-center text-[13px] text-[var(--md-on-surface-variant)]">
                        {isEn ? 'Loading messages...' : 'Memuat pesan...'}
                      </div>
                    ) : (
                      messages.map((msg, idx) => {
                        const isOut = msg.direction === 'OUTGOING';
                        const currKey = getDateKey(msg.timestampMs);
                        const prevKey = idx > 0 ? getDateKey(messages[idx - 1].timestampMs) : '';
                        const showDateDivider = idx === 0 || currKey !== prevKey;
                        return (
                          <React.Fragment key={msg.id}>
                            {showDateDivider && (
                              <div className="my-3 flex justify-center">
                                <span className="rounded-full border border-[var(--md-outline-variant)]/40 bg-[var(--md-surface)]/80 px-3 py-1 text-[11px] font-medium text-[var(--md-on-surface-variant)] backdrop-blur-sm">
                                  {formatDateSeparator(msg.timestampMs, isEn)}
                                </span>
                              </div>
                            )}
                            {msg.isSystem ? (
                              <div className="my-1.5 flex justify-center">
                                <span className="max-w-[90%] rounded-lg border border-[var(--md-outline-variant)]/35 bg-black/[0.03] px-3 py-1 text-center text-[11.5px] text-[var(--md-on-surface-variant)] dark:bg-white/[0.05]">
                                  {msg.textContent}
                                </span>
                              </div>
                            ) : (
                            <div className={`flex ${isOut ? 'justify-end' : 'justify-start'}`}>
                              <div
                                className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 sm:max-w-[74%] ${
                                  isOut
                                    ? 'bg-[var(--md-primary)]/14 text-[var(--md-on-surface)]'
                                    : 'border border-[var(--md-outline-variant)]/35 bg-[var(--md-surface)]/85 text-[var(--md-on-surface)]'
                                }`}
                              >
                                {activeConversation?.chatType === 'GROUP' && !isOut && (
                                  <p className="mb-1 text-[11.5px] font-semibold text-[var(--md-primary)]">
                                    {msg.senderName}
                                    {msg.senderName === 'Anggota' &&
                                    msg.participantJid &&
                                    msg.participantJid !== activeConversation.chatId
                                      ? ` · ${msg.participantJid.split('@')[0]?.split(':')[0]?.slice(-6) || ''}`
                                      : ''}
                                  </p>
                                )}
                                {renderMessageBody(msg)}
                                {msg.reactions && msg.reactions.length > 0 && (
                                  <div className="mt-1.5 flex flex-wrap gap-1">
                                    {msg.reactions.map((rx, rIdx) => (
                                      <span
                                        key={`${rx.senderId}-${rIdx}`}
                                        className="inline-flex items-center rounded-full border border-[var(--md-outline-variant)]/40 bg-black/[0.04] px-1.5 py-0.5 text-[11px] dark:bg-white/[0.06]"
                                        title={rx.senderName || rx.senderId}
                                      >
                                        {rx.emoji}
                                      </span>
                                    ))}
                                  </div>
                                )}
                                <div className="mt-1 flex items-center justify-end gap-1.5 text-[10.5px] text-[var(--md-on-surface-variant)] tabular-nums">
                                  {msg.editedAtMs && (
                                    <span className="italic">{isEn ? 'edited' : 'diedit'}</span>
                                  )}
                                  <span>{formatClock(msg.timestampMs)}</span>
                                  {!isOut && (
                                    <span>
                                      · {isEn ? 'Local copy' : 'Salinan lokal'}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>
                            )}
                          </React.Fragment>
                        );
                      })
                    )}
                  </div>
                </div>

                {(showJumpToLatest || unreadNewCount > 0) && messages.length > 0 && (
                  <button
                    type="button"
                    onClick={() => scrollToLatestMessage('smooth')}
                    className={`absolute bottom-3 right-4 z-10 inline-flex min-h-[38px] items-center gap-1.5 rounded-full px-3.5 text-[12px] font-semibold shadow-md transition-colors focus:outline-none focus:ring-2 focus:ring-[var(--md-primary)] ${
                      unreadNewCount > 0
                        ? 'bg-[var(--md-primary)] text-[var(--md-on-primary)] hover:opacity-95'
                        : 'border border-[var(--md-outline-variant)]/60 bg-[var(--md-surface)]/95 text-[var(--md-on-surface)] backdrop-blur-sm hover:bg-[var(--md-surface)]'
                    }`}
                    aria-label={isEn ? 'Jump to latest messages' : 'Pesan Terbaru'}
                  >
                    <ChevronDown className="h-4 w-4 shrink-0" />
                    <span>
                      {isEn ? 'Latest Messages' : 'Pesan Terbaru'}
                      {unreadNewCount > 0 ? ` (${unreadNewCount})` : ''}
                    </span>
                  </button>
                )}
              </div>

              {/* Read-only footer notice (intentionally NO composer / send button) */}
              <div className="border-t border-[var(--md-outline-variant)]/30 px-4 py-2.5 text-center text-[11.5px] text-[var(--md-on-surface-variant)]">
                {isEn
                  ? 'Studio is strictly read-only. No messages or read receipts are sent to WhatsApp from this view.'
                  : 'Studio bersifat baca-saja. Tidak ada pesan atau read receipt yang dikirim ke WhatsApp dari halaman ini.'}
              </div>
            </>
          )}
        </section>
      </div>

      {/* Lightbox */}
      {lightboxUrl && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setLightboxUrl(null)}
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
        >
          <button
            type="button"
            onClick={() => setLightboxUrl(null)}
            className="mb-3 inline-flex min-h-[42px] min-w-[42px] items-center justify-center self-end rounded-full bg-white/15 text-white hover:bg-white/25"
            aria-label={isEn ? 'Close' : 'Tutup'}
          >
            <X className="h-5 w-5" />
          </button>
          <img
            src={lightboxUrl.url}
            alt={lightboxUrl.caption || 'Preview'}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[78vh] max-w-full rounded-xl object-contain"
          />
          {lightboxUrl.caption && (
            <p className="mt-3 max-w-2xl text-center text-[13.5px] text-white/90">
              {lightboxUrl.caption}
            </p>
          )}
        </div>
      )}

      {/* Retention settings modal */}
      {showRetentionModal && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setShowRetentionModal(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="lg-card w-full max-w-md space-y-4 rounded-2xl p-5"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-[16px] font-bold text-[var(--md-on-surface)]">
                {isEn ? 'Studio Retention & Cleanup' : 'Retensi & Pembersihan Studio'}
              </h3>
              <button
                type="button"
                onClick={() => setShowRetentionModal(false)}
                className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg text-[var(--md-on-surface-variant)] hover:bg-black/[0.06]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <label className="space-y-1 text-[12px]">
                <span className="text-[var(--md-on-surface-variant)]">
                  {isEn ? 'Max msgs/chat' : 'Maks pesan/chat'}
                </span>
                <input
                  type="number"
                  min={20}
                  max={2000}
                  value={retentionDraft.maxMessagesPerChat}
                  onChange={(e) =>
                    setRetentionDraft((prev) => ({
                      ...prev,
                      maxMessagesPerChat: Number(e.target.value) || 250,
                    }))
                  }
                  className="min-h-[40px] w-full rounded-xl border border-[var(--md-outline-variant)]/60 bg-transparent px-3 text-[13px] tabular-nums"
                />
              </label>
              <label className="space-y-1 text-[12px]">
                <span className="text-[var(--md-on-surface-variant)]">
                  {isEn ? 'Max chats' : 'Maks chat'}
                </span>
                <input
                  type="number"
                  min={10}
                  max={1000}
                  value={retentionDraft.maxConversations}
                  onChange={(e) =>
                    setRetentionDraft((prev) => ({
                      ...prev,
                      maxConversations: Number(e.target.value) || 200,
                    }))
                  }
                  className="min-h-[40px] w-full rounded-xl border border-[var(--md-outline-variant)]/60 bg-transparent px-3 text-[13px] tabular-nums"
                />
              </label>
              <label className="space-y-1 text-[12px]">
                <span className="text-[var(--md-on-surface-variant)]">
                  {isEn ? 'Max days' : 'Maks hari'}
                </span>
                <input
                  type="number"
                  min={1}
                  max={365}
                  value={retentionDraft.maxAgeDays}
                  onChange={(e) =>
                    setRetentionDraft((prev) => ({
                      ...prev,
                      maxAgeDays: Number(e.target.value) || 90,
                    }))
                  }
                  className="min-h-[40px] w-full rounded-xl border border-[var(--md-outline-variant)]/60 bg-transparent px-3 text-[13px] tabular-nums"
                />
              </label>
            </div>

            {/* Auto-archive normal media controls */}
            <div className="space-y-3 border-t border-[var(--md-outline-variant)]/35 pt-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-[13px] font-semibold text-[var(--md-on-surface)]">
                    {isEn ? 'Auto-archive normal media' : 'Arsip otomatis media normal'}
                  </p>
                  <p className="text-[11px] text-[var(--md-on-surface-variant)]">
                    {isEn
                      ? 'Save incoming/outgoing photos, videos, audio, stickers & docs locally.'
                      : 'Simpan otomatis foto, video, audio, stiker & dokumen ke arsip lokal.'}
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={mediaSettingsDraft.autoDownloadMedia}
                  onChange={(e) =>
                    setMediaSettingsDraft((prev) => ({
                      ...prev,
                      autoDownloadMedia: e.target.checked,
                    }))
                  }
                  className="h-4 w-4 accent-[var(--md-primary)]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="space-y-1 text-[12px]">
                  <span className="text-[var(--md-on-surface-variant)]">
                    {isEn ? 'Max file (MB)' : 'Maks file (MB)'}
                  </span>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={mediaSettingsDraft.maxMediaFileSizeMb}
                    onChange={(e) =>
                      setMediaSettingsDraft((prev) => ({
                        ...prev,
                        maxMediaFileSizeMb: Number(e.target.value) || 15,
                      }))
                    }
                    className="min-h-[38px] w-full rounded-xl border border-[var(--md-outline-variant)]/60 bg-transparent px-3 text-[13px] tabular-nums"
                  />
                </label>
                <label className="space-y-1 text-[12px]">
                  <span className="text-[var(--md-on-surface-variant)]">
                    {isEn ? 'Max storage (MB)' : 'Batas storage (MB)'}
                  </span>
                  <input
                    type="number"
                    min={10}
                    max={2048}
                    value={mediaSettingsDraft.maxMediaStorageMb}
                    onChange={(e) =>
                      setMediaSettingsDraft((prev) => ({
                        ...prev,
                        maxMediaStorageMb: Number(e.target.value) || 150,
                      }))
                    }
                    className="min-h-[38px] w-full rounded-xl border border-[var(--md-outline-variant)]/60 bg-transparent px-3 text-[13px] tabular-nums"
                  />
                </label>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {(['IMAGE', 'VIDEO', 'GIF', 'AUDIO', 'VOICE_NOTE', 'DOCUMENT', 'STICKER'] as StudioMessageKind[]).map(
                  (kind) => {
                    const active = mediaSettingsDraft.allowedMediaKinds.includes(kind);
                    return (
                      <button
                        key={kind}
                        type="button"
                        onClick={() =>
                          setMediaSettingsDraft((prev) => ({
                            ...prev,
                            allowedMediaKinds: active
                              ? prev.allowedMediaKinds.filter((k) => k !== kind)
                              : [...prev.allowedMediaKinds, kind],
                          }))
                        }
                        className={`rounded-lg border px-2 py-1 text-[11px] font-medium transition-colors ${
                          active
                            ? 'border-[var(--md-primary)] bg-[var(--md-primary)]/12 text-[var(--md-primary)]'
                            : 'border-[var(--md-outline-variant)]/50 text-[var(--md-on-surface-variant)]'
                        }`}
                      >
                        {kind.replace('_', ' ')}
                      </button>
                    );
                  }
                )}
              </div>

              {mediaStats && (
                <div className="space-y-2 rounded-xl border border-[var(--md-outline-variant)]/45 bg-black/[0.025] p-2.5 dark:bg-white/[0.03]">
                  <div className="flex items-center justify-between gap-2 text-[11px] tabular-nums">
                    <span className="inline-flex items-center gap-1.5 font-medium text-[var(--md-on-surface)]">
                      <HardDrive className="h-3.5 w-3.5 text-[var(--md-primary)]" />
                      {formatFileSize(mediaStats.usedBytes) || '0 B'} /{' '}
                      {formatFileSize(mediaStats.maxBytes) || `${mediaSettingsDraft.maxMediaStorageMb} MB`}
                    </span>
                    <button
                      type="button"
                      disabled={demoMode}
                      onClick={() => void openStorageReview()}
                      className="rounded-lg border border-[var(--md-primary)]/40 px-2 py-0.5 font-semibold text-[var(--md-primary)] hover:bg-[var(--md-primary)]/10 disabled:opacity-50"
                    >
                      {isEn ? 'Review Media' : 'Tinjau Media'}
                    </button>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/10 dark:bg-white/10">
                    <div
                      className={`h-full rounded-full transition-all ${
                        mediaStats.usageRatio >= 1
                          ? 'bg-rose-500'
                          : mediaStats.usageRatio >= 0.85
                            ? 'bg-amber-500'
                            : 'bg-[var(--md-primary)]'
                      }`}
                      style={{ width: `${Math.min(100, Math.round(mediaStats.usageRatio * 100))}%` }}
                    />
                  </div>
                  <p className="text-[11px] text-[var(--md-on-surface-variant)] tabular-nums">
                    {mediaStats.savedCount} {isEn ? 'saved' : 'tersimpan'} · {mediaStats.queuedCount}{' '}
                    {isEn ? 'queued' : 'antre'} · {mediaStats.failedCount} {isEn ? 'failed' : 'gagal'} ·{' '}
                    {mediaStats.retentionRemovedCount} {isEn ? 'cleaned' : 'retensi'}
                  </p>
                </div>
              )}

              {historySyncStatus && (
                <p className="text-[11px] text-[var(--md-on-surface-variant)]">
                  {historySyncStatus.note}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setShowRetentionModal(false);
                  setConfirmClearAll(true);
                }}
                className="min-h-[40px] rounded-xl px-3 text-[12.5px] font-semibold text-rose-600 hover:bg-rose-500/10 dark:text-rose-400"
              >
                {isEn ? 'Clear all archive' : 'Bersihkan semua arsip'}
              </button>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setShowRetentionModal(false)}
                  className="min-h-[40px] rounded-xl border border-[var(--md-outline-variant)]/60 px-3.5 text-[12.5px] font-medium"
                >
                  {isEn ? 'Cancel' : 'Batal'}
                </button>
                <button
                  type="button"
                  onClick={() => void handleSaveRetention()}
                  className="min-h-[40px] rounded-xl bg-[var(--md-primary)] px-4 text-[12.5px] font-semibold text-[var(--md-on-primary)]"
                >
                  {isEn ? 'Save' : 'Simpan'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showStorageReviewModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label={isEn ? 'Review Studio Media Storage' : 'Tinjau Penyimpanan Media Studio'}
        >
          <div className="liquid-card w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl p-5 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-[16px] font-semibold">
                  {isEn ? 'Review Media Storage' : 'Tinjau Media Studio'}
                </h3>
                <p className="mt-0.5 text-[12px] text-[var(--md-on-surface-variant)]">
                  {isEn
                    ? 'Only media files you approve will be removed. All message text, captions, senders, timestamps, and metadata stay preserved.'
                    : 'Hanya file media yang Anda setujui yang akan dihapus. Seluruh teks pesan, caption, pengirim, waktu, dan metadata tetap tersimpan.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleDismissStorageWarning()}
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg hover:bg-black/5 dark:hover:bg-white/10"
                aria-label={isEn ? 'Cancel' : 'Batalkan'}
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {storageReviewLoading || !mediaStats ? (
              <p className="py-6 text-center text-[12.5px] text-[var(--md-on-surface-variant)]">
                {isEn ? 'Loading storage details...' : 'Memuat rincian penyimpanan media...'}
              </p>
            ) : (
              <>
                <div className="space-y-2 rounded-xl border border-[var(--md-outline-variant)]/45 bg-black/[0.025] p-3 text-[12px] dark:bg-white/[0.03]">
                  <div className="flex items-center justify-between gap-2 tabular-nums">
                    <span className="font-medium">
                      {isEn ? 'Used / Capacity' : 'Terpakai / Kapasitas'}
                    </span>
                    <span className="font-semibold">
                      {formatFileSize(mediaStats.usedBytes) || '0 B'} /{' '}
                      {formatFileSize(mediaStats.maxBytes) || '0 B'}
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-black/10 dark:bg-white/10">
                    <div
                      className={`h-full rounded-full ${
                        mediaStats.usageRatio >= 1
                          ? 'bg-rose-500'
                          : mediaStats.usageRatio >= 0.85
                            ? 'bg-amber-500'
                            : 'bg-[var(--md-primary)]'
                      }`}
                      style={{ width: `${Math.min(100, Math.round(mediaStats.usageRatio * 100))}%` }}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 pt-1 text-[11.5px] text-[var(--md-on-surface-variant)] tabular-nums">
                    <span>
                      {isEn ? 'Saved media' : 'Media tersimpan'}: {mediaStats.savedCount}
                    </span>
                    <span>
                      {isEn ? 'Policy' : 'Kebijakan'}: {retention.maxAgeDays}{' '}
                      {isEn ? 'days' : 'hari'}
                    </span>
                    <span>
                      {isEn ? 'Oldest media' : 'Media tertua'}:{' '}
                      {mediaStats.oldestMediaAtMs
                        ? new Date(mediaStats.oldestMediaAtMs).toLocaleDateString()
                        : '-'}
                    </span>
                    <span>
                      {isEn ? 'Selected to free' : 'Estimasi ruang bebas'}:{' '}
                      {formatFileSize(
                        mediaStats.cleanupPreview.items
                          .filter((it) => selectedCleanupIds.includes(it.recordId))
                          .reduce((acc, it) => acc + it.sizeBytes, 0)
                      ) || '0 B'}
                    </span>
                  </div>
                  {mediaStats.breakdownByKind.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {mediaStats.breakdownByKind.map((b) => (
                        <span
                          key={b.kind}
                          className="rounded-md bg-black/[0.05] px-2 py-0.5 text-[10.5px] font-medium tabular-nums dark:bg-white/[0.07]"
                        >
                          {b.kind.replace('_', ' ')}: {b.count} ({formatFileSize(b.bytes) || '0 B'})
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {mediaStats.cleanupPreview.items.length === 0 ? (
                  <p className="py-4 text-center text-[12px] text-[var(--md-on-surface-variant)]">
                    {isEn
                      ? 'No Studio-owned media files available for cleanup.'
                      : 'Tidak ada file media milik Studio yang dapat dibersihkan.'}
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11.5px]">
                      <span className="font-medium text-[var(--md-on-surface-variant)]">
                        {isEn
                          ? `Oldest media first (${selectedCleanupIds.length}/${mediaStats.cleanupPreview.items.length} selected)`
                          : `Urutan terlama lebih dulu (${selectedCleanupIds.length}/${mediaStats.cleanupPreview.items.length} dipilih)`}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setSelectedCleanupIds((prev) =>
                            prev.length === mediaStats.cleanupPreview.items.length
                              ? []
                              : mediaStats.cleanupPreview.items.map((it) => it.recordId)
                          )
                        }
                        className="font-semibold text-[var(--md-primary)] hover:underline"
                      >
                        {selectedCleanupIds.length === mediaStats.cleanupPreview.items.length
                          ? isEn
                            ? 'Deselect all'
                            : 'Batal pilih semua'
                          : isEn
                            ? 'Select all'
                            : 'Pilih semua'}
                      </button>
                    </div>
                    <div className="max-h-56 space-y-1 overflow-y-auto rounded-xl border border-[var(--md-outline-variant)]/45 p-1.5">
                      {mediaStats.cleanupPreview.items.map((item) => {
                        const checked = selectedCleanupIds.includes(item.recordId);
                        return (
                          <button
                            key={item.recordId}
                            type="button"
                            onClick={() =>
                              setSelectedCleanupIds((prev) =>
                                checked
                                  ? prev.filter((id) => id !== item.recordId)
                                  : [...prev, item.recordId]
                              )
                            }
                            className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[12px] transition-colors ${
                              checked
                                ? 'bg-[var(--md-primary)]/10 text-[var(--md-on-surface)]'
                                : 'hover:bg-black/[0.03] dark:hover:bg-white/[0.04]'
                            }`}
                          >
                            {checked ? (
                              <CheckSquare className="h-4 w-4 shrink-0 text-[var(--md-primary)]" />
                            ) : (
                              <Square className="h-4 w-4 shrink-0 text-[var(--md-on-surface-variant)]" />
                            )}
                            <div className="min-w-0 flex-1">
                              <p className="truncate font-medium">
                                {item.fileName || item.messageKind.replace('_', ' ')}
                              </p>
                              <p className="truncate text-[11px] text-[var(--md-on-surface-variant)] tabular-nums">
                                {item.chatName} · {new Date(item.timestampMs).toLocaleDateString()} ·{' '}
                                {formatFileSize(item.sizeBytes) || '0 B'}
                                {item.olderThanRetention
                                  ? isEn
                                    ? ' · Past retention'
                                    : ' · Melewati retensi'
                                  : ''}
                              </p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={storageReviewSubmitting}
                onClick={() => void handleDismissStorageWarning()}
                className="min-h-[40px] rounded-xl border border-[var(--md-outline-variant)]/60 px-3.5 text-[12.5px] font-medium disabled:opacity-50"
              >
                {isEn ? 'Cancel' : 'Batalkan'}
              </button>
              <button
                type="button"
                disabled={
                  storageReviewLoading ||
                  storageReviewSubmitting ||
                  selectedCleanupIds.length === 0
                }
                onClick={() => void handleApproveMediaCleanup()}
                className="min-h-[40px] rounded-xl bg-rose-600 px-4 text-[12.5px] font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
              >
                {storageReviewSubmitting
                  ? isEn
                    ? 'Removing...'
                    : 'Membersihkan...'
                  : isEn
                    ? 'Approve Deletion'
                    : 'Setujui Penghapusan'}
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmActionModal
        open={Boolean(confirmDeleteChat)}
        title={isEn ? 'Delete conversation?' : 'Hapus percakapan?'}
        description={
          confirmDeleteChat
            ? isEn
              ? `Remove the local Studio copy for "${confirmDeleteChat.displayName}". This does not affect WhatsApp.`
              : `Hapus salinan lokal Studio untuk "${confirmDeleteChat.displayName}". Pesan di WhatsApp tidak terpengaruh.`
            : ''
        }
        confirmLabel={isEn ? 'Delete' : 'Hapus'}
        cancelLabel={isEn ? 'Cancel' : 'Batal'}
        confirmTone="danger"
        onCancel={() => setConfirmDeleteChat(null)}
        onConfirm={() => {
          if (confirmDeleteChat) void handleDeleteConversation(confirmDeleteChat);
        }}
      />

      <ConfirmActionModal
        open={confirmClearAll}
        title={isEn ? 'Clear entire Studio archive?' : 'Bersihkan seluruh arsip Studio?'}
        description={
          isEn
            ? 'All saved local conversations and Studio media files will be removed. WhatsApp messages remain untouched.'
            : 'Semua percakapan dan file media lokal Studio akan dihapus. Pesan WhatsApp tidak terpengaruh.'
        }
        confirmLabel={isEn ? 'Clear all' : 'Bersihkan'}
        cancelLabel={isEn ? 'Cancel' : 'Batal'}
        confirmTone="danger"
        onCancel={() => setConfirmClearAll(false)}
        onConfirm={() => void handleClearArchive()}
      />
    </div>
  );
};
