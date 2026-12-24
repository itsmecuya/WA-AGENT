import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useDialogAccessibility } from './components/LiquidGlass';
import type {
  AnalyticsSnapshot,
  AutoReadStoryConfig,
  BotLogEntry,
  BotRuntimeInfo,
  CapturedStatusMedia,
  MultiBotSnapshot,
  PairingMode,
  PluginRegistrySnapshot,
  PostStoryPayload,
  ServerAutoResponderRule,
  ServerPluginSnapshot,
  ServerScheduledTask,
  SyncedContact,
  SystemMonitorSnapshot,
} from './core/autoReadStoryTypes';
import {
  AUTOREADSTORY_SOURCE_REPO,
  createBotRuntimeBridge,
  DEFAULT_AUTOREADSTORY_CONFIG,
  formatPhoneWithSensor,
  sanitizeBotLogMessage,
} from './core/botBridge';
import { WebBackendBotBridge } from './core/webBackendBridge';
import { controlApiClient } from './core/controlApiClient';
import {
  clearOwnerSecurityTokens,
  ensureMediaTicket,
  getLocalRuntimeStatus,
  getPendingRemotePairingCode,
  getRemoteToken,
  isLocalEmbeddedAndroidMode,
  isRemoteBrowserClient,
  onDashboardTokenInvalid,
  onLocalRuntimeStatusChange,
  onMediaTicketChange,
  onOwnerLocked,
  onOwnerReauthRequired,
  onRemoteTokenInvalid,
  onUnauthorized,
  setOwnerToken,
  setRemoteToken,
  setSessionToken,
  updateLocalRuntimeStatusFromEvent,
  type AuthStatusPayload,
  type AuthUserAccount,
  type LocalOwnerStatusPayload,
  type LocalRuntimeStatusPayload,
} from './core/apiBase';
import {
  backendReliability,
  createInitialPluginRegistryLoadState,
  createLifecycleAbortReason,
  isLifecycleAbortError,
  StaleBotContextError,
  type BackendReliabilitySnapshot,
  type PluginRegistryLoadState,
} from './core/backendReliability';
import {
  hasPersistedBotSession,
  isStartBotButtonDisabled,
  resolveAuthSessionDisplay,
  shouldDisplayBackendStatusBanner,
} from './core/authSessionViewModel';
import {
  applyThemePreferencesToDocument,
  loadCorePreferences,
  resetCorePreferences,
  saveCorePreferences,
  type CoreUiPreferences,
  type ExperienceMode,
  type TechnicalDrawerTab,
} from './core/corePreferences';
import { UI_COPY } from './core/i18n';
import { AppMark } from './components/AppMark';
import { MaterialYouPalettePicker } from './components/MaterialYouPalettePicker';
import { MobileQuickActionsSheet } from './components/MobileQuickActionsSheet';
import { SplashGate } from './components/SplashGate';
import { AuthGate } from './components/AuthGate';
import { AdminUsersModal } from './components/AdminUsersModal';
import { ConfirmActionModal } from './components/ConfirmActionModal';
import { OnboardingGuideModal } from './components/OnboardingGuideModal';
import { OwnerReauthModal } from './components/OwnerReauthModal';
import { TechnicalDrawer } from './components/TechnicalDrawer';
import {
  BotConnectionStateBadge,
  PulseStatusDot,
  type PulseStatusTone,
} from './components/StatusPrimitives';
import { BotDashboardView } from './components/BotDashboardView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { RouteSuspenseGuard } from './components/RouteSuspenseGuard';
import { GitHubGlyph } from './components/GitHubRepoPreview';
import type { SystemControlTab } from './components/SystemControlView';
import { WelcomePopupModal } from './components/WelcomePopupModal';
import { UpdateAvailableModal } from './components/UpdateAvailableModal';
import { BackgroundSetupModal } from './components/BackgroundSetupModal';
import { MandatoryLocationPermissionPage } from './components/MandatoryLocationPermissionPage';
import {
  evaluateMandatoryLocationGate,
  openDeviceLocationSettings,
  syncMandatoryDeviceLocationToBackend,
  syncPermissionDeniedToBackend,
  verifyMandatoryLocationAndSync,
  type OnDemandLocationResult,
} from './core/onDemandLocation';
import {
  computeNextNavigationState,
  createRetryableLazyComponent,
} from './core/navigationRecovery';

const lazyNamed = createRetryableLazyComponent;

const PairingSessionView = lazyNamed(() => import('./components/PairingSessionView'), 'PairingSessionView');
const BotFeaturesView = lazyNamed(() => import('./components/BotFeaturesView'), 'BotFeaturesView');
const ListsFilterView = lazyNamed(() => import('./components/ListsFilterView'), 'ListsFilterView');
const PostStoryView = lazyNamed(() => import('./components/PostStoryView'), 'PostStoryView');
const ContactsMediaView = lazyNamed(() => import('./components/ContactsMediaView'), 'ContactsMediaView');
const LogsBridgeView = lazyNamed(() => import('./components/LogsBridgeView'), 'LogsBridgeView');
const DependenciesDocsView = lazyNamed(() => import('./components/DependenciesDocsView'), 'DependenciesDocsView');
const GitHubPage = lazyNamed(() => import('./components/GitHubPage'), 'GitHubPage');
const AboutView = lazyNamed(() => import('./components/AboutView'), 'AboutView');
const PluginEcosystemView = lazyNamed(() => import('./components/PluginEcosystemView'), 'PluginEcosystemView');
const AutomationStudioView = lazyNamed(() => import('./components/AutomationStudioView'), 'AutomationStudioView');
const ControlRoutingView = lazyNamed(() => import('./components/ControlRoutingView'), 'ControlRoutingView');
const PrivateChatForwarderPanel = lazyNamed(() => import('./components/PrivateChatForwarderPanel'), 'PrivateChatForwarderPanel');
const StudioInboxView = lazyNamed(() => import('./components/StudioInboxView'), 'StudioInboxView');
const SchedulerBroadcastView = lazyNamed(() => import('./components/SchedulerBroadcastView'), 'SchedulerBroadcastView');
const QrPdfAiToolsView = lazyNamed(() => import('./components/QrPdfAiToolsView'), 'QrPdfAiToolsView');
const SystemControlView = lazyNamed(() => import('./components/SystemControlView'), 'SystemControlView');
const MultiBotView = lazyNamed(() => import('./components/MultiBotView'), 'MultiBotView');
const PersonalReminderTodoView = lazyNamed(() => import('./components/PersonalReminderTodoView'), 'PersonalReminderTodoView');
const PersonalVaultView = lazyNamed(() => import('./components/PersonalVaultView'), 'PersonalVaultView');
import {
  createSystemReliabilityBridge,
  readAppPermissionsStatus,
  requestNativeLocationPermission,
  shouldShowMandatorySetupGate,
  subscribeAppPermissions,
  type AppPermissionsSnapshot,
  type BackgroundReliabilityStatus,
} from './core/reliabilityBridge';
import {
  buildDefaultWelcomeConfig,
  checkLatestGitHubRelease,
  dismissWelcomePopupForCurrentAppVersion,
  getInstalledAppVersionInfo,
  isReleaseSnoozed,
  loadGitHubWelcomeConfig,
  markReleaseSnoozed,
  mergeVersionWithWelcomeFallback,
  shouldShowWelcomePopup,
  type GitHubWelcomeConfig,
  type ReleaseCheckResult,
} from './core/releaseNotifier';
import {
  LayoutDashboard,
  QrCode,
  Sliders,
  ShieldBan,
  Send,
  Users,
  ScrollText,
  Package,
  User,
  Menu,
  X,
  Play,
  Square,
  RotateCw,
  AlertTriangle,
  Languages,
  BellRing,
  Sparkles,
  ShieldCheck,
  Blocks,
  Workflow,
  GitBranch,
  CalendarClock,
  FilePlus2,
  Cpu,
  Bot,
  BookOpen,
  Lock,
  LogOut,
  Wifi,
  Forward,
  AlarmClock,
  FolderArchive,
  Activity,
  Settings,
  KeyRound,
  Globe,
  Search,
  SlidersHorizontal,
  Sun,
  Moon,
  Inbox,
} from 'lucide-react';

type NavSectionId =
  | 'dashboard'
  | 'studio-inbox'
  | 'bots'
  | 'pairing'
  | 'features'
  | 'lists'
  | 'post-story'
  | 'contacts'
  | 'plugins-ecosystem'
  | 'automation-studio'
  | 'routing-control'
  | 'private-forwarder'
  | 'scheduler-broadcast'
  | 'personal-reminders'
  | 'personal-vault'
  | 'qr-pdf-tools'
  | 'system-control'
  | 'logs'
  | 'architecture'
  | 'github'
  | 'about';

interface NavItemConfig {
  id: NavSectionId;
  icon: React.ComponentType<{ className?: string }>;
  group: 'CORE' | 'PERSONAL' | 'STUDIO' | 'SYSTEM';
}

const NAV_ITEM_DEFINITIONS: NavItemConfig[] = [
  { id: 'dashboard', icon: LayoutDashboard, group: 'CORE' },
  { id: 'studio-inbox', icon: Inbox, group: 'CORE' },
  { id: 'bots', icon: Bot, group: 'CORE' },
  { id: 'pairing', icon: QrCode, group: 'CORE' },
  { id: 'features', icon: Sliders, group: 'CORE' },
  { id: 'lists', icon: ShieldBan, group: 'CORE' },
  { id: 'post-story', icon: Send, group: 'CORE' },
  { id: 'contacts', icon: Users, group: 'CORE' },
  { id: 'scheduler-broadcast', icon: CalendarClock, group: 'PERSONAL' },
  { id: 'personal-reminders', icon: AlarmClock, group: 'PERSONAL' },
  { id: 'personal-vault', icon: FolderArchive, group: 'PERSONAL' },
  { id: 'plugins-ecosystem', icon: Blocks, group: 'STUDIO' },
  { id: 'automation-studio', icon: Workflow, group: 'STUDIO' },
  { id: 'routing-control', icon: GitBranch, group: 'STUDIO' },
  { id: 'private-forwarder', icon: Forward, group: 'STUDIO' },
  { id: 'qr-pdf-tools', icon: FilePlus2, group: 'STUDIO' },
  { id: 'system-control', icon: Cpu, group: 'SYSTEM' },
  { id: 'logs', icon: ScrollText, group: 'SYSTEM' },
  { id: 'architecture', icon: Package, group: 'SYSTEM' },
  { id: 'github', icon: GitHubGlyph, group: 'SYSTEM' },
  { id: 'about', icon: User, group: 'SYSTEM' },
];

function getSafeLocalStorage(): Storage | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage ?? null;
  } catch {
    return null;
  }
}

export default function App() {
  const bridgeRef = useRef<ReturnType<typeof createBotRuntimeBridge> | null>(null);
  if (!bridgeRef.current) {
    bridgeRef.current = createBotRuntimeBridge();
  }
  const { bridge, isMock, mockController } = bridgeRef.current;

  const reliabilityAdapterRef = useRef<ReturnType<typeof createSystemReliabilityBridge> | null>(null);
  if (!reliabilityAdapterRef.current) {
    reliabilityAdapterRef.current = createSystemReliabilityBridge();
  }
  const reliabilityAdapter = reliabilityAdapterRef.current;

  const [config, setConfig] = useState<AutoReadStoryConfig>(DEFAULT_AUTOREADSTORY_CONFIG);
  const [info, setInfo] = useState<BotRuntimeInfo>(() => ({
    isMock,
    runtimeLabel: isMock
      ? 'MOCK ADAPTER (UI Preview · Bukan Koneksi WhatsApp Sungguhan)'
      : 'Node.js Backend · @whiskeysockets/baileys 7.0.2',
    runtimeEnvironment: isMock ? 'MOCK_PREVIEW' : 'NODE_BACKEND',
    sourceRepository: AUTOREADSTORY_SOURCE_REPO,
    connectionState: 'DISCONNECTED',
    connectedPhone: null,
    connectedName: null,
    connectedJid: null,
    sessionExists: false,
    sessionDirectory: 'data/auth_info_baileys',
    lastQrData: null,
    lastPairingCode: null,
    lastUpdatedAtMs: Date.now(),
    lastError: null,
    stats: {
      storiesRead: 0,
      storiesLiked: 0,
      mediaDownloaded: 0,
      viewOnceCaptured: 0,
      callsRejected: 0,
      groupKicks: 0,
      storiesPosted: 0,
      messagesIn: 0,
      messagesOut: 0,
    },
  }));
  const [qrData, setQrData] = useState<string | null>(null);
  const [contacts, setContacts] = useState<SyncedContact[]>([]);
  const [capturedMedia, setCapturedMedia] = useState<CapturedStatusMedia[]>([]);
  const [plugins, setPlugins] = useState<ServerPluginSnapshot | null>(null);
  const [logs, setLogs] = useState<BotLogEntry[]>(() =>
    mockController ? mockController.getInitialLogs() : []
  );
  const [botsSnapshot, setBotsSnapshot] = useState<MultiBotSnapshot | null>(null);
  const [activeBotId, setActiveBotId] = useState<string>('default');
  const activeBotIdRef = useRef<string>('default');
  const [reliabilitySnap, setReliabilitySnap] = useState<BackendReliabilitySnapshot>(() =>
    backendReliability.getSnapshot()
  );
  const [backendReachable, setBackendReachable] = useState<boolean>(
    () => backendReliability.getSnapshot().reachable
  );
  const [retryingBackend, setRetryingBackend] = useState<boolean>(false);
  const [wsConnected, setWsConnected] = useState<boolean>(false);

  const [systemMonitor, setSystemMonitor] = useState<SystemMonitorSnapshot | null>(null);
  const [analyticsSnapshot, setAnalyticsSnapshot] = useState<AnalyticsSnapshot | null>(null);
  const [pluginRegistry, setPluginRegistry] = useState<PluginRegistrySnapshot | null>(null);
  const [pluginRegistryState, setPluginRegistryState] = useState<PluginRegistryLoadState>(() =>
    createInitialPluginRegistryLoadState()
  );
  const pluginRegistryAbortRef = useRef<AbortController | null>(null);
  const [corePrefs, setCorePrefs] = useState<CoreUiPreferences>(() => loadCorePreferences());
  const logRetentionLimitRef = useRef<number>(corePrefs.logRetentionLimit);
  useEffect(() => {
    logRetentionLimitRef.current = corePrefs.logRetentionLimit;
  }, [corePrefs.logRetentionLimit]);

  useEffect(() => {
    applyThemePreferencesToDocument(corePrefs);
  }, [
    corePrefs.themeMode,
    corePrefs.materialYouSeed,
    corePrefs.glassBlurIntensity,
    corePrefs.ambientLightingIntensity,
  ]);

  const [technicalDrawerOpen, setTechnicalDrawerOpen] = useState(false);
  const [technicalDrawerTab, setTechnicalDrawerTab] = useState<TechnicalDrawerTab>(
    () => loadCorePreferences().technicalDrawerDefaultTab
  );
  const [systemControlTab, setSystemControlTab] = useState<SystemControlTab>('monitor');
  const [pendingRiskyAction, setPendingRiskyAction] = useState<{
    title: string;
    description: string;
    confirmLabel: string;
    onConfirm: () => Promise<void>;
  } | null>(null);

  const [busy, setBusy] = useState(false);
  const [infoHydrated, setInfoHydrated] = useState<boolean>(() => isMock);
  const [actionFeedback, setActionFeedback] = useState<{
    tone: 'error' | 'info' | 'success';
    message: string;
  } | null>(null);
  const [activeSection, setActiveSection] = useState<NavSectionId>('dashboard');
  const [navEpoch, setNavEpoch] = useState(0);
  const [qrToolsInitialTab, setQrToolsInitialTab] = useState<
    'qr' | 'pdf' | 'sticker-audio' | 'group' | 'ai' | undefined
  >(undefined);
  const activeSectionRef = useRef<NavSectionId>('dashboard');
  activeSectionRef.current = activeSection;
  const qrToolsInitialTabRef = useRef(qrToolsInitialTab);
  qrToolsInitialTabRef.current = qrToolsInitialTab;
  const navEpochRef = useRef(0);
  navEpochRef.current = navEpoch;
  const emptyBotsRedirectAppliedRef = useRef(false);

  const navigateToSection = useCallback(
    (
      targetSection: NavSectionId,
      options?: {
        qrToolsTab?: 'qr' | 'pdf' | 'sticker-audio' | 'group' | 'ai';
      }
    ) => {
      const next = computeNextNavigationState({
        currentSection: activeSectionRef.current,
        targetSection,
        currentEpoch: navEpochRef.current,
        currentQrInitialTab: qrToolsInitialTabRef.current,
        nextQrInitialTab: options?.qrToolsTab,
      });
      setActiveSection(next.activeSection);
      setNavEpoch(next.navEpoch);
      setMobileNavOpen(next.mobileNavOpen);
      setQrToolsInitialTab(next.qrToolsInitialTab);
      if (next.clearPendingRiskyAction) {
        setPendingRiskyAction(null);
      }
      if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
        try {
          window.scrollTo({ top: 0, behavior: 'auto' });
        } catch {
          // Ignore scroll error on embedded WebViews
        }
      }
    },
    []
  );

  const handleOpenGlobalAiSettings = useCallback(() => {
    navigateToSection('qr-pdf-tools', { qrToolsTab: 'ai' });
  }, [navigateToSection]);
  const handleUpdateCorePrefs = useCallback((patch: Partial<CoreUiPreferences>) => {
    setCorePrefs(saveCorePreferences(patch));
  }, []);
  const handleResetCorePrefs = useCallback(() => {
    setCorePrefs(resetCorePreferences());
  }, []);
  const handleOpenTechnicalDrawer = useCallback(
    (tab?: TechnicalDrawerTab) => {
      setTechnicalDrawerTab(tab ?? corePrefs.technicalDrawerDefaultTab);
      setTechnicalDrawerOpen(true);
    },
    [corePrefs.technicalDrawerDefaultTab]
  );
  const handleOpenSystemControlTab = useCallback(
    (tab: SystemControlTab) => {
      setSystemControlTab(tab);
      navigateToSection('system-control');
    },
    [navigateToSection]
  );
  const [pairingMode, setPairingMode] = useState<PairingMode>('QR');
  const [pairingPhoneNumber, setPairingPhoneNumber] = useState('');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [quickActionsOpen, setQuickActionsOpen] = useState(false);
  const mobileDrawerRef = useRef<HTMLElement | null>(null);
  const [splashDismissed, setSplashDismissed] = useState(() => {
    if (typeof window === 'undefined') return true;
    return new URLSearchParams(window.location.search).get('autostart') === '1';
  });
  const [appReady, setAppReady] = useState(false);

  const [welcomeConfig, setWelcomeConfig] = useState<GitHubWelcomeConfig>(() =>
    buildDefaultWelcomeConfig()
  );
  const [welcomeConfigLoaded, setWelcomeConfigLoaded] = useState(false);
  const [welcomeOpen, setWelcomeOpen] = useState(false);
  const [releaseStatus, setReleaseStatus] = useState<ReleaseCheckResult | null>(null);
  const [updateModalOpen, setUpdateModalOpen] = useState(false);
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const autoPromptedUpdateRef = useRef<string | null>(null);
  const [reliabilityStatus, setReliabilityStatus] = useState<BackgroundReliabilityStatus>(() =>
    reliabilityAdapter.getStatus()
  );
  const [reliabilityOpen, setReliabilityOpen] = useState(false);
  const [reliabilityChecked, setReliabilityChecked] = useState(false);
  const [authStatus, setAuthStatus] = useState<AuthStatusPayload | null>(null);
  const [authUser, setAuthUser] = useState<AuthUserAccount | null>(null);
  const [ownerSecurity, setOwnerSecurity] = useState<LocalOwnerStatusPayload | null>(null);
  const [lanTokenError, setLanTokenError] = useState<string | null>(null);
  const [remoteTokenError, setRemoteTokenError] = useState<string | null>(null);
  const [reauthModalOpen, setReauthModalOpen] = useState(false);
  const [reauthReason, setReauthReason] = useState<string | null>(null);
  const [authChecking, setAuthChecking] = useState(() => !isMock);
  const [localRuntimeStatus, setLocalRuntimeStatus] = useState<LocalRuntimeStatusPayload | null>(() =>
    getLocalRuntimeStatus()
  );
  const [adminUsersOpen, setAdminUsersOpen] = useState(false);
  const [onboardingOpen, setOnboardingOpen] = useState(false);
  const [pairingRedirectNotice, setPairingRedirectNotice] = useState<string | null>(null);
  const [pairingSuccessNotice, setPairingSuccessNotice] = useState<string | null>(null);
  const installedAppInfo = useMemo(() => getInstalledAppVersionInfo(), []);
  const prevConnectionStateRef = useRef<BotRuntimeInfo['connectionState']>(info.connectionState);
  const [, setMediaTicketVersion] = useState(0);
  const autoOpenedWelcomeRef = useRef(false);
  const autoCheckedReliabilityRef = useRef(false);
  const [appPermissions, setAppPermissions] = useState<AppPermissionsSnapshot>(() =>
    readAppPermissionsStatus()
  );
  const [locationVerifying, setLocationVerifying] = useState(false);
  const [locationVerifiedOnce, setLocationVerifiedOnce] = useState(false);
  const [lastLocationResult, setLastLocationResult] = useState<OnDemandLocationResult | null>(null);
  const [acknowledgedLocationHwError, setAcknowledgedLocationHwError] = useState(false);
  const locationVerifyInFlightRef = useRef(false);
  const lastSyncedDeniedStateRef = useRef<string | null>(null);
  const lastSyncedBackendResultRef = useRef<OnDemandLocationResult | null>(null);
  const [navSearchQuery, setNavSearchQuery] = useState('');

  // Enforce Session Security Rule: never store WhatsApp session/auth/QR in browser localStorage.
  useEffect(() => {
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        window.localStorage.removeItem('cuyara_console_state_v1');
      } catch {
        // Ignore storage restriction errors in sandboxed contexts.
      }
    }
  }, []);

  const handleCheckForUpdates = useCallback(async (openIfFound = false) => {
    setCheckingUpdate(true);
    try {
      const [releaseRes, nextWelcome] = await Promise.all([
        checkLatestGitHubRelease(),
        loadGitHubWelcomeConfig(),
      ]);
      const merged = mergeVersionWithWelcomeFallback(
        releaseRes,
        nextWelcome.latestAppVersion,
        releaseRes.currentVersion,
        nextWelcome.latestAppVersionCode
      );
      setWelcomeConfig(nextWelcome);
      setReleaseStatus(merged);
      setWelcomeConfigLoaded(true);
      if (openIfFound && merged.hasUpdate) {
        setUpdateModalOpen(true);
      }
    } finally {
      setCheckingUpdate(false);
    }
  }, []);

  useEffect(() => {
    void handleCheckForUpdates(false);
    const intervalId = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
        return;
      }
      void handleCheckForUpdates(false);
    }, 6 * 60 * 60 * 1000);
    return () => window.clearInterval(intervalId);
  }, [handleCheckForUpdates]);

  useEffect(() => {
    if (!splashDismissed || !releaseStatus?.hasUpdate) return;
    const key = `${releaseStatus.latestVersion ?? ''}#${releaseStatus.latestVersionCode ?? 0}`;
    if (autoPromptedUpdateRef.current === key) return;
    const storage = getSafeLocalStorage();
    if (!isReleaseSnoozed(storage, releaseStatus)) {
      autoPromptedUpdateRef.current = key;
      setUpdateModalOpen(true);
    }
  }, [splashDismissed, releaseStatus]);

  useEffect(() => {
    const unsubscribe = reliabilityAdapter.subscribe((nextStatus) => {
      setReliabilityStatus(nextStatus);
      if (nextStatus.isNativeAndroid && !nextStatus.allRequiredReady && splashDismissed) {
        setReliabilityOpen(true);
      }
    });
    const unsubPermissions = subscribeAppPermissions((nextPerms) => {
      setAppPermissions(nextPerms);
    });
    const syncOnReturn = () => {
      reliabilityAdapter.refreshStatus?.();
      setAppPermissions(readAppPermissionsStatus());
    };
    const handleVisibilityChange = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        syncOnReturn();
      }
    };
    if (typeof window !== 'undefined') {
      window.addEventListener('focus', syncOnReturn);
    }
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleVisibilityChange);
    }
    return () => {
      unsubscribe();
      unsubPermissions();
      if (typeof window !== 'undefined') {
        window.removeEventListener('focus', syncOnReturn);
      }
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleVisibilityChange);
      }
    };
  }, [reliabilityAdapter, splashDismissed]);

  const runMandatoryLocationVerification = useCallback(async () => {
    if (locationVerifyInFlightRef.current) return;
    const latestPerms = readAppPermissionsStatus();
    setAppPermissions(latestPerms);
    if (latestPerms.isNativeAndroid && !latestPerms.location.granted) {
      setLocationVerifiedOnce(false);
      setLastLocationResult(null);
      setAcknowledgedLocationHwError(false);
      return;
    }
    locationVerifyInFlightRef.current = true;
    setLocationVerifying(true);
    setAcknowledgedLocationHwError(false);
    try {
      const result = await verifyMandatoryLocationAndSync(10_000);
      setLastLocationResult(result);
      lastSyncedBackendResultRef.current = backendReachable ? result : null;
      setLocationVerifiedOnce(true);
    } catch {
      setLocationVerifiedOnce(true);
    } finally {
      locationVerifyInFlightRef.current = false;
      setLocationVerifying(false);
    }
  }, []);

  useEffect(() => {
    if (isMock || !appPermissions.isNativeAndroid) {
      return;
    }
    if (!appPermissions.location.granted) {
      setLocationVerifiedOnce(false);
      setLastLocationResult(null);
      setAcknowledgedLocationHwError(false);
      if (
        backendReachable &&
        lastSyncedDeniedStateRef.current !== appPermissions.location.state
      ) {
        lastSyncedDeniedStateRef.current = appPermissions.location.state;
        void syncPermissionDeniedToBackend(
          appPermissions.location.state === 'PERMANENTLY_DENIED'
        ).catch(() => undefined);
      }
      return;
    }
    lastSyncedDeniedStateRef.current = null;
    if (splashDismissed && !locationVerifiedOnce && !locationVerifyInFlightRef.current) {
      void runMandatoryLocationVerification();
    } else if (
      backendReachable &&
      locationVerifiedOnce &&
      lastLocationResult &&
      lastSyncedBackendResultRef.current !== lastLocationResult
    ) {
      lastSyncedBackendResultRef.current = lastLocationResult;
      void syncMandatoryDeviceLocationToBackend(lastLocationResult, {
        permissionGranted: true,
      }).catch(() => {
        lastSyncedBackendResultRef.current = null;
      });
    }
  }, [
    isMock,
    appPermissions,
    backendReachable,
    splashDismissed,
    locationVerifiedOnce,
    lastLocationResult,
    runMandatoryLocationVerification,
  ]);

  useEffect(() => {
    return backendReliability.subscribe((snap) => {
      setReliabilitySnap(snap);
      setBackendReachable(snap.reachable);
    });
  }, []);

  const refreshAuthStatus = useCallback(async () => {
    setLocalRuntimeStatus(getLocalRuntimeStatus());
    if (isMock || !(bridge instanceof WebBackendBotBridge)) {
      backendReliability.markReady();
      setAuthChecking(false);
      return;
    }
    setAuthChecking(true);
    const localEmbedded = isLocalEmbeddedAndroidMode();
    const waitResult = await backendReliability.waitForReady({
      timeoutMs: localEmbedded ? 8_000 : 3_000,
      forceProbe: true,
    });
    setLocalRuntimeStatus(getLocalRuntimeStatus());

    if (!waitResult.ok) {
      setAuthStatus(null);
      setAuthChecking(false);
      return;
    }

    try {
      const [status, ownerSec] = await Promise.all([
        controlApiClient.getAuthStatus(),
        controlApiClient.getOwnerSecurityStatus().catch(() => null),
      ]);
      setLanTokenError(null);
      setRemoteTokenError(null);
      setAuthStatus(status);
      setAuthUser(status.user ?? null);
      if (ownerSec) {
        setOwnerSecurity(ownerSec);
      }
      backendReliability.markReady();
      if (status.user) {
        await ensureMediaTicket(activeBotIdRef.current, { allowCookieSession: true });
      }
      if (
        (status.user || ownerSec?.isRemoteClient || ownerSec?.isLanClient) &&
        !ownerSec?.locked &&
        bridge instanceof WebBackendBotBridge &&
        !bridge.isWsConnected()
      ) {
        bridge.reconnectRealtime();
      }
    } catch (err) {
      const typedErr = err as Error & { code?: string; status?: number };
      if (typedErr?.code === 'DASHBOARD_TOKEN_REQUIRED') {
        backendReliability.markReady();
        setLanTokenError(
          typedErr.message || 'Token Local Web Dashboard diperlukan atau sudah kedaluwarsa.'
        );
      } else if (
        typedErr?.code === 'REMOTE_TOKEN_REQUIRED' ||
        typedErr?.code === 'REMOTE_TOKEN_INVALID'
      ) {
        backendReliability.markReady();
        setRemoteTokenError(
          typedErr.message || 'Token perangkat remote diperlukan, kedaluwarsa, atau telah dicabut.'
        );
      } else {
        setAuthStatus(null);
      }
    } finally {
      setAuthChecking(false);
    }
  }, [bridge, isMock]);

  const lastManualRestartClickRef = useRef<number>(0);

  const handleRestartLocalRuntime = useCallback(() => {
    const now = Date.now();
    if (
      now - lastManualRestartClickRef.current < 2_000 ||
      backendReliability.getSnapshot().lifecycleState === 'RESTARTING'
    ) {
      return;
    }
    lastManualRestartClickRef.current = now;
    const sys = (
      window as unknown as {
        __CuyaraCoreSystemBridge?: { restartLocalRuntime?: () => void };
      }
    ).__CuyaraCoreSystemBridge;
    backendReliability.markRestarting('Memulai ulang runtime Node.js lokal atas permintaan pengguna.');
    sys?.restartLocalRuntime?.();
    setLocalRuntimeStatus(getLocalRuntimeStatus());
    window.setTimeout(() => {
      void refreshAuthStatus();
    }, 1500);
  }, [refreshAuthStatus]);

  useEffect(() => {
    void refreshAuthStatus();
  }, [refreshAuthStatus]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const unsubLocalStatus = onLocalRuntimeStatusChange((next) => {
      setLocalRuntimeStatus(next);
    });
    const win = window as unknown as {
      __cuyaraOnLocalRuntimeChanged?: (status: Record<string, unknown>) => void;
    };
    const prev = win.__cuyaraOnLocalRuntimeChanged;
    win.__cuyaraOnLocalRuntimeChanged = (rawStatus) => {
      prev?.(rawStatus);
      const normalized = updateLocalRuntimeStatusFromEvent(
        rawStatus as Partial<LocalRuntimeStatusPayload>
      );
      if (normalized) {
        setLocalRuntimeStatus(normalized);
        if (normalized.state === 'LISTENING' && normalized.port > 0) {
          void refreshAuthStatus();
          if (bridge instanceof WebBackendBotBridge) {
            bridge.reconnectRealtime();
          }
        }
      }
    };
    return () => {
      unsubLocalStatus();
      win.__cuyaraOnLocalRuntimeChanged = prev;
    };
  }, [bridge, refreshAuthStatus]);

  useEffect(() => {
    const unsubUnauth = onUnauthorized(() => {
      setAuthUser(null);
      setAuthStatus((prev) => (prev ? { ...prev, authEnforced: true, user: null } : prev));
    });
    const unsubOwnerLocked = onOwnerLocked(() => {
      setOwnerSecurity((prev) =>
        prev ? { ...prev, locked: true, unlocked: false, reauthValid: false } : prev
      );
    });
    const unsubReauth = onOwnerReauthRequired((msg) => {
      setReauthReason(msg || null);
      setReauthModalOpen(true);
    });
    const unsubLanToken = onDashboardTokenInvalid((msg) => {
      setLanTokenError(msg || 'Token Local Web Dashboard kedaluwarsa atau telah dicabut.');
    });
    const unsubRemoteToken = onRemoteTokenInvalid((msg) => {
      setRemoteTokenError(msg || 'Token perangkat remote kedaluwarsa atau telah dicabut.');
    });
    const unsubTicket = onMediaTicketChange(() => {
      setMediaTicketVersion((v) => v + 1);
    });
    return () => {
      unsubUnauth();
      unsubOwnerLocked();
      unsubReauth();
      unsubLanToken();
      unsubRemoteToken();
      unsubTicket();
    };
  }, []);

  const closeMobileNav = useCallback(() => setMobileNavOpen(false), []);

  useDialogAccessibility({
    open: mobileNavOpen,
    onClose: closeMobileNav,
    containerRef: mobileDrawerRef,
  });

  useEffect(() => {
    if (
      isMock ||
      !ownerSecurity?.isRemoteClient ||
      !ownerSecurity.remoteTokenExpiresAtMs ||
      ownerSecurity.locked
    ) {
      return;
    }
    const remainingMs = ownerSecurity.remoteTokenExpiresAtMs - Date.now();
    if (remainingMs > 6 * 3600_000 || remainingMs <= 0) {
      return;
    }
    let cancelled = false;
    void controlApiClient
      .rotateRemoteToken()
      .then((res) => {
        if (cancelled) return;
        setRemoteToken(res.token);
        setOwnerSecurity((prev) =>
          prev
            ? {
                ...prev,
                remoteTokenExpiresAtMs: res.device.expiresAtMs,
                remoteTokenVersion: res.device.tokenVersion,
              }
            : prev
        );
        if (bridge instanceof WebBackendBotBridge) {
          bridge.reconnectRealtime();
        }
      })
      .catch(() => {
        // Non-fatal; existing token continues until expiry
      });
    return () => {
      cancelled = true;
    };
  }, [
    isMock,
    ownerSecurity?.isRemoteClient,
    ownerSecurity?.remoteTokenExpiresAtMs,
    ownerSecurity?.locked,
    bridge,
  ]);

  useEffect(() => {
    return () => {
      if (bridge instanceof WebBackendBotBridge) {
        bridge.dispose();
      }
    };
  }, [bridge]);

  useEffect(() => {
    if (isMock || !authUser) return;
    const timer = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
        return;
      }
      void ensureMediaTicket(activeBotIdRef.current, { allowCookieSession: true });
    }, 4 * 60_000);
    return () => window.clearInterval(timer);
  }, [isMock, authUser]);

  useEffect(() => {
    if (!splashDismissed || autoCheckedReliabilityRef.current) {
      return;
    }
    autoCheckedReliabilityRef.current = true;
    const latestStatus = reliabilityAdapter.getStatus();
    setReliabilityStatus(latestStatus);
    if (shouldShowMandatorySetupGate(latestStatus)) {
      setReliabilityOpen(true);
    }
    setReliabilityChecked(true);
  }, [splashDismissed, reliabilityAdapter]);

  useEffect(() => {
    if (
      !splashDismissed ||
      !reliabilityChecked ||
      reliabilityOpen ||
      !welcomeConfigLoaded ||
      autoOpenedWelcomeRef.current
    ) {
      return;
    }
    autoOpenedWelcomeRef.current = true;
    const storage = getSafeLocalStorage();
    if (shouldShowWelcomePopup(storage, welcomeConfig, installedAppInfo)) {
      setWelcomeOpen(true);
    }
  }, [
    splashDismissed,
    reliabilityChecked,
    reliabilityOpen,
    welcomeConfigLoaded,
    welcomeConfig,
    installedAppInfo,
  ]);

  useEffect(() => {
    let active = true;
    const waitFonts =
      typeof document !== 'undefined' && 'fonts' in document
        ? Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 250))])
        : Promise.resolve();
    waitFonts.then(() => {
      if (active) setAppReady(true);
    });
    return () => {
      active = false;
    };
  }, []);

  const refreshPluginRegistry = useCallback(async () => {
    if (isMock || !(bridge instanceof WebBackendBotBridge)) return;
    const targetBotId = activeBotIdRef.current;
    pluginRegistryAbortRef.current?.abort(
      createLifecycleAbortReason('Superseded by newer Plugin Registry refresh')
    );
    const controller = new AbortController();
    pluginRegistryAbortRef.current = controller;

    setPluginRegistryState((prev) => ({
      ...prev,
      status: 'LOADING',
      errorMessage: null,
      lastAttemptAtMs: Date.now(),
    }));

    try {
      const nextPluginRegistry = await controlApiClient.getPluginRegistry({
        signal: controller.signal,
      });
      if (controller.signal.aborted || activeBotIdRef.current !== targetBotId) {
        return;
      }
      const now = Date.now();
      setPluginRegistry(nextPluginRegistry);
      setPluginRegistryState({
        status: 'READY',
        errorMessage: null,
        lastAttemptAtMs: now,
        lastLoadedAtMs: now,
        retryCount: 0,
      });
    } catch (err) {
      if (
        controller.signal.aborted ||
        isLifecycleAbortError(err) ||
        err instanceof StaleBotContextError ||
        activeBotIdRef.current !== targetBotId
      ) {
        return;
      }
      const now = Date.now();
      const errMsg =
        err instanceof Error ? err.message : 'Gagal memuat Plugin Registry dari server.';
      setPluginRegistryState((prev) => ({
        status: 'ERROR',
        errorMessage: errMsg,
        lastAttemptAtMs: now,
        lastLoadedAtMs: prev.lastLoadedAtMs,
        retryCount: prev.retryCount + 1,
      }));
    } finally {
      if (pluginRegistryAbortRef.current === controller) {
        pluginRegistryAbortRef.current = null;
      }
    }
  }, [bridge, isMock]);

  useEffect(() => {
    return () => {
      pluginRegistryAbortRef.current?.abort(createLifecycleAbortReason('App unmounted'));
      pluginRegistryAbortRef.current = null;
    };
  }, []);

  const refreshCoreBridgeState = useCallback(async () => {
    const targetBotId = activeBotIdRef.current;
    try {
      const [nextConfig, nextInfo, nextLogs, nextPlugins] = await Promise.all([
        bridge.getBotConfig().catch(() => null),
        bridge.getBotInfo().catch(() => null),
        bridge.getLogs ? bridge.getLogs().catch(() => null) : Promise.resolve(null),
        bridge.getPlugins ? bridge.getPlugins().catch(() => null) : Promise.resolve(null),
      ]);
      if (activeBotIdRef.current !== targetBotId) {
        return;
      }
      if (nextConfig) {
        setConfig(nextConfig);
      }
      if (nextInfo) {
        setInfo(nextInfo);
        setInfoHydrated(true);
        setQrData(nextInfo.lastQrData ?? null);
      }
      if (nextPlugins) {
        setPlugins(nextPlugins);
      }
      if (Array.isArray(nextLogs)) {
        setLogs(
          nextLogs.slice(0, logRetentionLimitRef.current).map((entry) => ({
            ...entry,
            message: sanitizeBotLogMessage(entry.message),
          }))
        );
      }
    } catch (err) {
      if (err instanceof StaleBotContextError) {
        return;
      }
      // Keep last valid state on transient fetch error
    }
  }, [bridge]);

  const refreshAuxiliaryState = useCallback(async () => {
    const targetBotId = activeBotIdRef.current;
    try {
      const [contactsRes, mediaRes, monitorRes, analyticsRes] = await Promise.allSettled([
        bridge.getContactsPage
          ? bridge.getContactsPage({ limit: 100, offset: 0 }).then((r) => r.items)
          : bridge.getContacts(),
        bridge.getCapturedMediaPage
          ? bridge.getCapturedMediaPage({ limit: 30, offset: 0 }).then((r) => r.items)
          : bridge.getCapturedMedia(),
        !isMock && bridge instanceof WebBackendBotBridge
          ? controlApiClient.getSystemMonitor()
          : Promise.resolve(null),
        !isMock && bridge instanceof WebBackendBotBridge
          ? controlApiClient.getAnalytics()
          : Promise.resolve(null),
      ]);
      void refreshPluginRegistry();
      if (activeBotIdRef.current !== targetBotId) {
        return;
      }
      if (contactsRes.status === 'fulfilled' && Array.isArray(contactsRes.value)) {
        setContacts(contactsRes.value);
      }
      if (mediaRes.status === 'fulfilled' && Array.isArray(mediaRes.value)) {
        setCapturedMedia(mediaRes.value);
      }
      if (monitorRes.status === 'fulfilled' && monitorRes.value) {
        setSystemMonitor(monitorRes.value);
      }
      if (analyticsRes.status === 'fulfilled' && analyticsRes.value) {
        setAnalyticsSnapshot(analyticsRes.value);
      }
    } catch {
      // Auxiliary telemetry and plugin registry errors never interrupt core runtime
    }
  }, [bridge, isMock, refreshPluginRegistry]);

  const refreshBridgeState = useCallback(async () => {
    await refreshCoreBridgeState();
    void refreshAuxiliaryState();
  }, [refreshAuxiliaryState, refreshCoreBridgeState]);

  const refreshMultiBots = useCallback(async () => {
    if (isMock || !(bridge instanceof WebBackendBotBridge)) return;
    if (authStatus?.authEnforced && !authUser) return;
    try {
      const snap = await controlApiClient.getMultiBotsSnapshot();
      setBotsSnapshot(snap);
      if (snap.bots.length === 0) {
        if (!emptyBotsRedirectAppliedRef.current && activeSectionRef.current === 'dashboard') {
          emptyBotsRedirectAppliedRef.current = true;
          navigateToSection('bots');
        }
        return;
      }
      emptyBotsRedirectAppliedRef.current = false;
      if (snap.activeBotId) {
        activeBotIdRef.current = snap.activeBotId;
        setActiveBotId(snap.activeBotId);
        controlApiClient.setActiveBotContext(snap.activeBotId);
        bridge.setActiveBotId(snap.activeBotId);
        void ensureMediaTicket(snap.activeBotId, { allowCookieSession: true });
      }
    } catch {
      // Single-runtime mode or backend offline
    }
  }, [authStatus?.authEnforced, authUser, bridge, isMock, navigateToSection]);

  const handleRetryBackendConnection = useCallback(async () => {
    if (isMock || !(bridge instanceof WebBackendBotBridge)) return;
    setRetryingBackend(true);
    try {
      setLocalRuntimeStatus(getLocalRuntimeStatus());
      const probe = await backendReliability.waitForReady({
        forceProbe: true,
        timeoutMs: isLocalEmbeddedAndroidMode() ? 6_000 : 4_000,
      });
      if (probe.ok) {
        await refreshAuthStatus();
        bridge.reconnectRealtime();
        await refreshMultiBots();
        await refreshBridgeState();
      }
    } finally {
      setRetryingBackend(false);
    }
  }, [bridge, isMock, refreshAuthStatus, refreshBridgeState, refreshMultiBots]);

  // Recover seamlessly when returning from Android background, focus, or network restore
  useEffect(() => {
    if (isMock || !(bridge instanceof WebBackendBotBridge) || typeof window === 'undefined') {
      return;
    }
    let lastResumeProbeAt = 0;
    let lastHealthySyncAt = 0;
    const handleResumeRecovery = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      const now = Date.now();
      if (now - lastResumeProbeAt < 1000) return;
      lastResumeProbeAt = now;

      const isHealthy = bridge.isWsConnected() && bridge.isBackendReachable();
      if (isHealthy && now - lastHealthySyncAt < 15_000) {
        return;
      }
      lastHealthySyncAt = now;

      setLocalRuntimeStatus(getLocalRuntimeStatus());
      void backendReliability
        .waitForReady({ forceProbe: true, timeoutMs: 4_000 })
        .then((res) => {
          if (res.ok) {
            if (!bridge.isWsConnected()) {
              bridge.reconnectRealtime();
            }
            void refreshAuthStatus();
            void refreshBridgeState();
          }
        });
    };

    window.addEventListener('focus', handleResumeRecovery);
    window.addEventListener('online', handleResumeRecovery);
    document.addEventListener('visibilitychange', handleResumeRecovery);
    return () => {
      window.removeEventListener('focus', handleResumeRecovery);
      window.removeEventListener('online', handleResumeRecovery);
      document.removeEventListener('visibilitychange', handleResumeRecovery);
    };
  }, [bridge, isMock, refreshAuthStatus, refreshBridgeState]);

  // Bounded auto-recovery poll ONLY while transitional RESTARTING/STARTING or unreachable so the UI never sticks
  useEffect(() => {
    if (isMock || !(bridge instanceof WebBackendBotBridge) || typeof window === 'undefined') {
      return;
    }
    const transitional =
      !backendReachable ||
      reliabilitySnap.lifecycleState === 'STARTING' ||
      reliabilitySnap.lifecycleState === 'RESTARTING';
    if (!transitional) return;

    let cancelled = false;
    let inFlight = false;
    const timer = window.setInterval(() => {
      if (cancelled || inFlight) return;
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      inFlight = true;
      void backendReliability
        .waitForReady({ timeoutMs: 2500, forceProbe: true })
        .then(async (probe) => {
          if (cancelled || !probe.ok) return;
          setLocalRuntimeStatus(getLocalRuntimeStatus());
          await refreshAuthStatus();
          if (!bridge.isWsConnected()) {
            bridge.reconnectRealtime();
          }
          await refreshBridgeState();
        })
        .finally(() => {
          inFlight = false;
        });
    }, 2500);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [
    backendReachable,
    bridge,
    isMock,
    refreshAuthStatus,
    refreshBridgeState,
    reliabilitySnap.lifecycleState,
  ]);

  const handleSelectActiveBot = useCallback(
    async (botId: string) => {
      if (isMock || !(bridge instanceof WebBackendBotBridge)) return;
      const snap = await controlApiClient.setActiveBot(botId);
      const nextBotId = snap.activeBotId || botId;
      const changed = nextBotId !== activeBotIdRef.current;
      activeBotIdRef.current = nextBotId;
      setBotsSnapshot(snap);
      setActiveBotId(nextBotId);
      if (changed) {
        setLogs([]);
        setQrData(null);
        pluginRegistryAbortRef.current?.abort(
          createLifecycleAbortReason('Switched active bot context')
        );
        setPluginRegistry(null);
        setPluginRegistryState(createInitialPluginRegistryLoadState());
      }
      controlApiClient.setActiveBotContext(nextBotId);
      bridge.setActiveBotId(nextBotId);
      await refreshBridgeState();
    },
    [bridge, isMock, refreshBridgeState]
  );

  useEffect(() => {
    let mounted = true;

    const unsubQr = bridge.receiveQr((nextQr) => {
      if (mounted) setQrData(nextQr);
    });

    const unsubStatus = bridge.receiveConnectionStatus((_status, nextInfo) => {
      if (mounted) {
        setInfo(nextInfo);
        setInfoHydrated(true);
      }
    });

    const unsubLog = bridge.receiveBotLog((entry) => {
      if (!mounted) return;
      const cleanEntry: BotLogEntry = {
        ...entry,
        message: sanitizeBotLogMessage(entry.message),
      };
      setLogs((prev) => {
        if (prev.some((p) => p.id === cleanEntry.id)) return prev;
        return [cleanEntry, ...prev].slice(0, logRetentionLimitRef.current);
      });
    });

    let unsubBots: (() => void) | undefined;
    let unsubReach: (() => void) | undefined;
    let unsubWsConn: (() => void) | undefined;
    if (bridge instanceof WebBackendBotBridge) {
      unsubBots = bridge.onBotsSnapshot((snap) => {
        if (!mounted) return;
        setBotsSnapshot(snap);
        if (snap.activeBotId) {
          const changed = snap.activeBotId !== activeBotIdRef.current;
          activeBotIdRef.current = snap.activeBotId;
          setActiveBotId(snap.activeBotId);
          controlApiClient.setActiveBotContext(snap.activeBotId);
          if (changed) {
            setLogs([]);
            setQrData(null);
            bridge.setActiveBotId(snap.activeBotId);
            void refreshBridgeState();
          }
        }
      });
      unsubReach = bridge.onBackendReachability((reachable) => {
        if (mounted) setBackendReachable(reachable);
      });
      unsubWsConn = bridge.onWsConnectionChange((connected) => {
        if (mounted) setWsConnected(connected);
      });
    } else {
      setWsConnected(false);
    }

    const gateBlocked =
      Boolean(lanTokenError) ||
      Boolean(remoteTokenError) ||
      Boolean(!isMock && getPendingRemotePairingCode() && !getRemoteToken()) ||
      Boolean(isRemoteBrowserClient() && !getRemoteToken() && !ownerSecurity?.isRemoteClient) ||
      Boolean(authStatus?.authEnforced && !authUser) ||
      Boolean(
        ownerSecurity &&
          (ownerSecurity.lockFileUnreadable ||
            ownerSecurity.storageMode === 'KEYSTORE_FAILED' ||
            ownerSecurity.keystoreAvailable === false ||
            (ownerSecurity.configured && ownerSecurity.locked))
      );

    if (!isMock && (authChecking || gateBlocked)) {
      return () => {
        mounted = false;
        unsubQr();
        unsubStatus();
        unsubLog();
        unsubBots?.();
        unsubReach?.();
        unsubWsConn?.();
      };
    }

    void refreshMultiBots().then(() => refreshBridgeState());

    return () => {
      mounted = false;
      unsubQr();
      unsubStatus();
      unsubLog();
      unsubBots?.();
      unsubReach?.();
      unsubWsConn?.();
    };
  }, [
    authChecking,
    authStatus?.authEnforced,
    authUser,
    bridge,
    isMock,
    lanTokenError,
    ownerSecurity,
    refreshBridgeState,
    refreshMultiBots,
    remoteTokenError,
  ]);

  // Visibility-aware periodic dashboard & telemetry refresh when enabled
  useEffect(() => {
    if (!corePrefs.dashboardAutoRefresh || isMock || typeof window === 'undefined') {
      return;
    }
    if (authChecking || (authStatus?.authEnforced && !authUser) || ownerSecurity?.locked) return;
    const timer = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      if (!backendReachable) return;
      void refreshBridgeState();
    }, 20_000);
    return () => window.clearInterval(timer);
  }, [
    authChecking,
    authStatus?.authEnforced,
    authUser,
    backendReachable,
    corePrefs.dashboardAutoRefresh,
    isMock,
    ownerSecurity?.locked,
    refreshBridgeState,
  ]);

  useEffect(() => {
    const prev = prevConnectionStateRef.current;
    prevConnectionStateRef.current = info.connectionState;
    if (
      prev !== 'CONNECTED' &&
      info.connectionState === 'CONNECTED' &&
      info.sessionExists &&
      activeSection === 'pairing'
    ) {
      setPairingRedirectNotice(null);
      const formatted = info.connectedPhone
        ? formatPhoneWithSensor(info.connectedPhone, config.sensorNomor)
        : '';
      setPairingSuccessNotice(
        config.language === 'id'
          ? `WhatsApp berhasil terhubung${formatted ? ` (${formatted})` : ''}! Sesi disimpan aman dan bot siap digunakan.`
          : `WhatsApp connected${formatted ? ` (${formatted})` : ''}! Session saved securely and bot is ready.`
      );
      navigateToSection('dashboard');
    }
  }, [info.connectionState, info.sessionExists, info.connectedPhone, activeSection, config.sensorNomor, config.language, navigateToSection]);

  const handleStart = async () => {
    setActionFeedback(null);
    setBusy(true);
    try {
      let latestInfo = info;
      let probeSucceeded = false;
      try {
        latestInfo = await bridge.getBotInfo();
        setInfo(latestInfo);
        setInfoHydrated(true);
        probeSucceeded = true;
      } catch {
        probeSucceeded = false;
      }

      const freshLocalStatus = getLocalRuntimeStatus();
      if (freshLocalStatus) {
        setLocalRuntimeStatus(freshLocalStatus);
      }
      const hostUpper = String(freshLocalStatus?.state ?? localRuntimeStatus?.state ?? '').toUpperCase();
      const runtimeWarmingUp =
        hostUpper === 'EXTRACTING' || hostUpper === 'STARTING' || hostUpper === 'RESTARTING';
      const currentlyReachable = isMock || backendReliability.getSnapshot().reachable;

      if (!probeSucceeded || runtimeWarmingUp || !currentlyReachable) {
        await handleRetryBackendConnection();
        if (!isMock && !backendReliability.getSnapshot().reachable) {
          setActionFeedback({
            tone: 'error',
            message:
              config.language === 'id'
                ? 'Backend Node.js lokal belum siap merespons. Mohon tunggu sebentar lalu coba tekan Start Bot lagi.'
                : 'Local Node.js backend is not ready yet. Please wait a moment and tap Start Bot again.',
          });
          return;
        }
        try {
          latestInfo = await bridge.getBotInfo();
          setInfo(latestInfo);
          setInfoHydrated(true);
        } catch (err) {
          setActionFeedback({
            tone: 'error',
            message:
              err instanceof Error
                ? err.message
                : config.language === 'id'
                  ? 'Gagal membaca status sesi bot.'
                  : 'Failed to read bot session status.',
          });
          return;
        }
      }

      const hasSession = hasPersistedBotSession(latestInfo);
      if (
        !hasSession ||
        latestInfo.connectionState === 'LOGGED_OUT' ||
        latestInfo.unifiedConnectionState === 'SESSION_INVALID' ||
        latestInfo.authSessionStatus === 'AUTH_SESSION_INVALID'
      ) {
        setPairingSuccessNotice(null);
        setPairingRedirectNotice(
          config.language === 'id'
            ? 'Belum ada nomor WhatsApp yang tertaut. Pilih Scan QR Code atau Pairing Code di bawah untuk menghubungkan WhatsApp terlebih dahulu.'
            : 'No WhatsApp account is linked yet. Choose QR Code or Pairing Code below to link your account first.'
        );
        navigateToSection('pairing');
        return;
      }

      await bridge.startBot();
      setInfoHydrated(true);
      await Promise.all([refreshCoreBridgeState(), refreshMultiBots()]);
      void refreshAuxiliaryState();
      const postStartInfo = await bridge.getBotInfo().catch(() => null);
      if (postStartInfo) {
        setInfo(postStartInfo);
        if (postStartInfo.connectionState === 'NETWORK_OFFLINE') {
          setActionFeedback({
            tone: 'info',
            message:
              config.language === 'id'
                ? 'Jaringan internet sedang terputus. Sesi WhatsApp tersimpan aman dan bot akan menyambung otomatis begitu internet aktif.'
                : 'Device network is offline. Your WhatsApp session is preserved and the bot will reconnect automatically when internet returns.',
          });
        } else if (postStartInfo.connectionState === 'PAIRING_CODE_REQUIRED') {
          setActionFeedback({
            tone: 'info',
            message:
              config.language === 'id'
                ? 'Menunggu konfirmasi Pairing Code pada perangkat WhatsApp Anda.'
                : 'Waiting for Pairing Code confirmation on your WhatsApp device.',
          });
        }
      }
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : config.language === 'id'
            ? 'Gagal menjalankan bot WhatsApp.'
            : 'Failed to start WhatsApp bot.';
      setActionFeedback({ tone: 'error', message: msg });
    } finally {
      setBusy(false);
    }
  };

  const handleRequestQr = async (isRefresh = false) => {
    setActionFeedback(null);
    setBusy(true);
    try {
      if (bridge.requestQrPairing) {
        await bridge.requestQrPairing(isRefresh);
      } else {
        await bridge.startBot();
      }
      await Promise.all([refreshCoreBridgeState(), refreshMultiBots()]);
      void refreshAuxiliaryState();
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : config.language === 'id'
            ? 'Gagal meminta QR Code.'
            : 'Failed to request QR Code.';
      setActionFeedback({ tone: 'error', message: msg });
      throw err;
    } finally {
      setBusy(false);
    }
  };

  const handleStop = async () => {
    setActionFeedback(null);
    setBusy(true);
    try {
      await bridge.stopBot();
      setInfoHydrated(true);
      await Promise.all([refreshCoreBridgeState(), refreshMultiBots()]);
    } catch (err) {
      setActionFeedback({
        tone: 'error',
        message:
          err instanceof Error
            ? err.message
            : config.language === 'id'
              ? 'Gagal menghentikan bot.'
              : 'Failed to stop bot.',
      });
    } finally {
      setBusy(false);
    }
  };

  const requestStopWithConfirmation = () => {
    if (!corePrefs.confirmRiskyActions) {
      void handleStop();
      return;
    }
    setPendingRiskyAction({
      title: lang === 'id' ? 'Hentikan Bot WhatsApp?' : 'Stop WhatsApp Bot?',
      description:
        lang === 'id'
          ? 'Bot akan berhenti memproses pesan dan story sampai dijalankan kembali. Sesi login WhatsApp Anda tetap tersimpan aman.'
          : 'Bot will pause message and story processing until started again. Your WhatsApp session remains safely saved.',
      confirmLabel: lang === 'id' ? 'Ya, Hentikan Bot' : 'Yes, Stop Bot',
      onConfirm: async () => {
        setPendingRiskyAction(null);
        await handleStop();
      },
    });
  };

  const handleReconnect = async () => {
    setActionFeedback(null);
    setBusy(true);
    try {
      await bridge.reconnectBot();
      setInfoHydrated(true);
      await Promise.all([refreshCoreBridgeState(), refreshMultiBots()]);
      void refreshAuxiliaryState();
    } catch (err) {
      setActionFeedback({
        tone: 'error',
        message:
          err instanceof Error
            ? err.message
            : config.language === 'id'
              ? 'Gagal melakukan reconnect bot.'
              : 'Failed to reconnect bot.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleRequestPairingCode = async (phoneNumber: string) => {
    setActionFeedback(null);
    setBusy(true);
    try {
      await bridge.requestPairingCode(phoneNumber);
      await Promise.all([refreshCoreBridgeState(), refreshMultiBots()]);
      void refreshAuxiliaryState();
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : config.language === 'id'
            ? 'Gagal meminta Pairing Code.'
            : 'Failed to request Pairing Code.';
      setActionFeedback({ tone: 'error', message: msg });
      throw err;
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteSession = async () => {
    setActionFeedback(null);
    setBusy(true);
    try {
      await bridge.deleteSession();
      setInfoHydrated(true);
      await Promise.all([refreshCoreBridgeState(), refreshMultiBots()]);
    } catch (err) {
      setActionFeedback({
        tone: 'error',
        message:
          err instanceof Error
            ? err.message
            : config.language === 'id'
              ? 'Gagal menghapus sesi WhatsApp.'
              : 'Failed to delete WhatsApp session.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleUpdateConfig = async (patch: Partial<AutoReadStoryConfig>) => {
    const updated = await bridge.updateBotConfig(patch);
    setConfig(updated);
  };

  const handleSyncContacts = async () => {
    setBusy(true);
    try {
      const next = await bridge.syncContacts();
      setContacts(next);
    } finally {
      setBusy(false);
    }
  };

  const handlePostStory = async (payload: PostStoryPayload) => {
    setBusy(true);
    try {
      const res = await bridge.postStory(payload);
      await refreshBridgeState();
      return res;
    } finally {
      setBusy(false);
    }
  };

  const handleExecuteCommand = async (commandText: string) => {
    const res = await bridge.executeBotCommand(commandText);
    await refreshBridgeState();
    return res;
  };

  const handleUpsertAutoResponder = async (
    rule: Omit<ServerAutoResponderRule, 'id' | 'hitCount' | 'lastTriggeredAtMs'> & { id?: string }
  ) => {
    if (!bridge.upsertAutoResponder) return;
    const next = await bridge.upsertAutoResponder(rule);
    setPlugins(next);
  };

  const handleDeleteAutoResponder = async (id: string) => {
    if (!bridge.deleteAutoResponder) return;
    const next = await bridge.deleteAutoResponder(id);
    setPlugins(next);
  };

  const handleUpsertScheduledTask = async (
    task: Omit<ServerScheduledTask, 'id' | 'lastExecutedAtMs' | 'lastResultNote'> & { id?: string }
  ) => {
    if (!bridge.upsertScheduledTask) return;
    const next = await bridge.upsertScheduledTask(task);
    setPlugins(next);
  };

  const handleDeleteScheduledTask = async (id: string) => {
    if (!bridge.deleteScheduledTask) return;
    const next = await bridge.deleteScheduledTask(id);
    setPlugins(next);
  };

  const lang = config.language;
  const copy = UI_COPY[lang];

  const getNavLabel = (id: NavSectionId): string => {
    switch (id) {
      case 'dashboard':
        return copy.nav.dashboard;
      case 'studio-inbox':
        return copy.nav.studioInbox;
      case 'bots':
        return copy.nav.bots;
      case 'pairing':
        return copy.nav.pairing;
      case 'features':
        return copy.nav.features;
      case 'lists':
        return copy.nav.lists;
      case 'post-story':
        return copy.nav.postStory;
      case 'contacts':
        return copy.nav.contacts;
      case 'plugins-ecosystem':
        return copy.nav.pluginsEcosystem;
      case 'automation-studio':
        return copy.nav.automationStudio;
      case 'routing-control':
        return copy.nav.routingControl;
      case 'private-forwarder':
        return copy.nav.privateForwarder;
      case 'scheduler-broadcast':
        return copy.nav.messageScheduler;
      case 'personal-reminders':
        return copy.nav.personalReminders;
      case 'personal-vault':
        return copy.nav.personalVault;
      case 'qr-pdf-tools':
        return copy.nav.qrPdfTools;
      case 'system-control':
        return copy.nav.systemControl;
      case 'logs':
        return copy.nav.logs;
      case 'architecture':
        return copy.nav.architecture;
      case 'github':
        return copy.nav.github;
      case 'about':
        return copy.nav.aboutMe;
    }
  };

  const isRunning =
    info.connectionState === 'CONNECTED' ||
    info.connectionState === 'CONNECTING' ||
    info.connectionState === 'QR_REQUIRED' ||
    info.connectionState === 'PAIRING_CODE_REQUIRED' ||
    info.connectionState === 'RECONNECTING' ||
    info.connectionState === 'NETWORK_OFFLINE' ||
    info.unifiedConnectionState === 'SESSION_RESTORING';

  const getNavPulse = (
    id: NavSectionId
  ): { active: boolean; tone: PulseStatusTone; label: string } | null => {
    if (id === 'pairing') {
      if (info.connectionState === 'CONNECTED') {
        return {
          active: true,
          tone: info.isMock ? 'warning' : 'success',
          label: info.isMock ? 'Mock connected' : 'Connected',
        };
      }
      if (
        info.connectionState === 'QR_REQUIRED' ||
        info.connectionState === 'PAIRING_CODE_REQUIRED'
      ) {
        return {
          active: true,
          tone: 'warning',
          label: 'Pairing required',
        };
      }
    }
    if (id === 'features' && config.autoReadStatus) {
      return {
        active: true,
        tone: 'success',
        label: 'Auto Read Status active',
      };
    }
    if (id === 'lists' && (config.blackList.length > 0 || config.whiteList.length > 0)) {
      return {
        active: true,
        tone: 'cyan',
        label: 'List filter active',
      };
    }
    if (id === 'github' && releaseStatus?.hasUpdate) {
      return {
        active: true,
        tone: 'warning',
        label: `Update ${releaseStatus.latestVersion ?? 'available'}`,
      };
    }
    return null;
  };

  const currentNavLabel = getNavLabel(activeSection);

  const handleLogout = async () => {
    try {
      await controlApiClient.logoutAccount();
    } catch {
      // Ignore offline logout error
    }
    setSessionToken(null);
    clearOwnerSecurityTokens();
    setAuthUser(null);
    setBotsSnapshot(null);
    setQrData(null);
    setLogs([]);
    setAuthStatus((prev) => (prev ? { ...prev, user: null } : prev));
    setOwnerSecurity((prev) =>
      prev && prev.configured ? { ...prev, locked: true, unlocked: false, reauthValid: false } : prev
    );
    if (bridge instanceof WebBackendBotBridge) {
      bridge.reconnectRealtime();
    }
    void refreshAuthStatus();
  };

  const handleLockLocalOwner = async () => {
    try {
      await controlApiClient.lockLocalOwner();
    } catch {
      // Ignore network error during lock
    }
    clearOwnerSecurityTokens();
    setOwnerSecurity((prev) =>
      prev ? { ...prev, locked: true, unlocked: false, reauthValid: false } : prev
    );
  };

  const requiresLocalOwnerGate =
    !isMock &&
    Boolean(
      ownerSecurity &&
        (ownerSecurity.lockFileUnreadable ||
          ownerSecurity.storageMode === 'KEYSTORE_FAILED' ||
          ownerSecurity.keystoreAvailable === false ||
          (ownerSecurity.configured && ownerSecurity.locked))
    );

  const pendingRemotePairingGate = Boolean(
    !isMock && getPendingRemotePairingCode() && !getRemoteToken()
  );

  const requiresLoginGate =
    !isMock &&
    (Boolean(lanTokenError) ||
      Boolean(remoteTokenError) ||
      pendingRemotePairingGate ||
      (isRemoteBrowserClient() && !getRemoteToken() && !ownerSecurity?.isRemoteClient) ||
      Boolean(authStatus?.authEnforced && !authUser) ||
      requiresLocalOwnerGate);

  if (!isMock && requiresLoginGate) {
    return (
      <>
        {!splashDismissed && (
          <SplashGate ready={appReady} onComplete={() => setSplashDismissed(true)} />
        )}
        <AuthGate
          authStatus={authStatus}
          ownerSecurity={ownerSecurity}
          lanTokenError={lanTokenError}
          remoteTokenError={remoteTokenError}
          checking={authChecking}
          backendOnline={backendReachable}
          reliabilitySnap={reliabilitySnap}
          localRuntimeStatus={localRuntimeStatus}
          onRestartLocalRuntime={
            isLocalEmbeddedAndroidMode() ? handleRestartLocalRuntime : undefined
          }
          onRefreshStatus={refreshAuthStatus}
          onOwnerUnlocked={() => {
            setOwnerSecurity((prev) =>
              prev ? { ...prev, locked: false, unlocked: true } : prev
            );
            void refreshAuthStatus().then(async () => {
              await ensureMediaTicket(activeBotIdRef.current, { allowCookieSession: true });
              if (bridge instanceof WebBackendBotBridge) {
                bridge.reconnectRealtime();
              }
              void refreshMultiBots().then(() => refreshBridgeState());
            });
          }}
          onAuthenticated={(user, token, ownerTok) => {
            setSessionToken(token);
            if (ownerTok) {
              setOwnerToken(ownerTok);
            }
            setAuthUser(user);
            setAuthStatus((prev) => (prev ? { ...prev, hasUsers: true, authEnforced: true, user } : prev));
            setOwnerSecurity((prev) =>
              prev && (ownerTok || prev.unlocked)
                ? { ...prev, locked: false, unlocked: true }
                : prev
            );
            void refreshAuthStatus().then(() =>
              ensureMediaTicket(activeBotIdRef.current, { allowCookieSession: true }).then(() => {
                if (bridge instanceof WebBackendBotBridge) {
                  bridge.reconnectRealtime();
                }
                void refreshMultiBots().then(() => refreshBridgeState());
              })
            );
          }}
        />
      </>
    );
  }

  const locationGateEvaluation = evaluateMandatoryLocationGate({
    permissions: appPermissions,
    verifying: locationVerifying,
    verifiedOnce: locationVerifiedOnce,
    lastResult: lastLocationResult,
    acknowledgedHardwareFailure: acknowledgedLocationHwError,
  });

  if (!isMock && appPermissions.isNativeAndroid && locationGateEvaluation.shouldBlockDashboard) {
    return (
      <>
        {!splashDismissed && (
          <SplashGate ready={appReady} onComplete={() => setSplashDismissed(true)} />
        )}
        <MandatoryLocationPermissionPage
          language={lang}
          permissions={appPermissions}
          evaluation={locationGateEvaluation}
          verifying={locationVerifying}
          onRequestLocationPermission={() => {
            requestNativeLocationPermission();
          }}
          onOpenAppSettings={() => {
            reliabilityAdapter.openAppPermissionsSettings();
          }}
          onOpenLocationSettings={() => {
            openDeviceLocationSettings();
          }}
          onReverify={() => {
            const latestPerms = readAppPermissionsStatus();
            setAppPermissions(latestPerms);
            if (latestPerms.location.granted) {
              setLocationVerifiedOnce(false);
              void runMandatoryLocationVerification();
            }
          }}
          onContinueWithRecordedHardwareStatus={
            appPermissions.location.granted
              ? () => setAcknowledgedLocationHwError(true)
              : undefined
          }
        />
      </>
    );
  }

  return (
    <div className="min-h-screen bg-transparent text-[var(--md-on-surface)] flex">
      {!splashDismissed && (
        <SplashGate ready={appReady} onComplete={() => setSplashDismissed(true)} />
      )}

      <AdminUsersModal open={adminUsersOpen} onClose={() => setAdminUsersOpen(false)} />

      <MobileQuickActionsSheet
        open={quickActionsOpen}
        onClose={() => setQuickActionsOpen(false)}
        language={lang}
        experienceMode={corePrefs.experienceMode}
        themeMode={corePrefs.themeMode}
        materialYouSeed={corePrefs.materialYouSeed}
        backgroundGuardReady={reliabilityStatus.allRequiredReady}
        backgroundGuardLabel={copy.controls.backgroundGuard}
        hasUpdate={Boolean(releaseStatus?.hasUpdate)}
        latestVersion={releaseStatus?.latestVersion ?? null}
        checkingUpdate={checkingUpdate}
        isAdmin={authUser?.role === 'ADMIN'}
        sessionLabel={
          ownerSecurity?.isRemoteClient
            ? ownerSecurity.remoteTransport === 'REMOTE_DIRECT'
              ? 'REMOTE DIRECT'
              : 'REMOTE TUNNEL'
            : ownerSecurity?.isLanClient
              ? 'LAN #DASBOR'
              : 'LOKAL'
        }
        sessionKind={
          ownerSecurity?.isRemoteClient
            ? 'remote'
            : ownerSecurity?.isLanClient
              ? 'lan'
              : 'local'
        }
        canLockOwner={Boolean(
          ownerSecurity?.configured &&
            !ownerSecurity?.isLanClient &&
            !ownerSecurity?.isRemoteClient &&
            !authUser
        )}
        authUsername={authUser?.username ?? null}
        onChangeSeed={(seed) => handleUpdateCorePrefs({ materialYouSeed: seed })}
        onChangeMode={(mode) => handleUpdateCorePrefs({ experienceMode: mode })}
        onChangeThemeMode={(mode) => handleUpdateCorePrefs({ themeMode: mode })}
        onChangeLanguage={(nextLang) => void handleUpdateConfig({ language: nextLang })}
        onOpenInspector={() => handleOpenTechnicalDrawer()}
        onOpenSettings={() => handleOpenSystemControlTab('settings')}
        onOpenBackgroundGuard={() => {
          setReliabilityStatus(reliabilityAdapter.getStatus());
          setReliabilityOpen(true);
        }}
        onCheckUpdate={() => {
          if (releaseStatus?.hasUpdate) {
            setUpdateModalOpen(true);
          } else {
            void handleCheckForUpdates(true);
            navigateToSection('github');
          }
        }}
        onOpenGuide={() => setOnboardingOpen(true)}
        onOpenAdminUsers={() => setAdminUsersOpen(true)}
        onLockOwner={() => void handleLockLocalOwner()}
        onLogout={() => void handleLogout()}
      />

      <ConfirmActionModal
        open={Boolean(pendingRiskyAction)}
        title={pendingRiskyAction?.title ?? ''}
        description={pendingRiskyAction?.description ?? ''}
        confirmLabel={pendingRiskyAction?.confirmLabel ?? (lang === 'id' ? 'Lanjutkan' : 'Proceed')}
        cancelLabel={lang === 'id' ? 'Batal' : 'Cancel'}
        busy={busy}
        onCancel={() => setPendingRiskyAction(null)}
        onConfirm={() => (pendingRiskyAction ? pendingRiskyAction.onConfirm() : undefined)}
      />

      <TechnicalDrawer
        open={technicalDrawerOpen}
        initialTab={technicalDrawerTab}
        language={lang}
        experienceMode={corePrefs.experienceMode}
        onChangeExperienceMode={(mode: ExperienceMode) =>
          handleUpdateCorePrefs({ experienceMode: mode })
        }
        onClose={() => setTechnicalDrawerOpen(false)}
        botInfo={info}
        systemMonitor={systemMonitor}
        pluginSnapshot={pluginRegistry}
        localRuntimeStatus={localRuntimeStatus}
        reliabilitySnap={reliabilitySnap}
        isMockMode={info.isMock}
        onRefreshMonitor={refreshBridgeState}
      />

      <OwnerReauthModal
        open={reauthModalOpen}
        reason={reauthReason}
        onClose={() => setReauthModalOpen(false)}
        onVerified={(expiresAtMs) => {
          setReauthModalOpen(false);
          setReauthReason(null);
          setOwnerSecurity((prev) =>
            prev ? { ...prev, reauthValid: true, reauthExpiresAtMs: expiresAtMs } : prev
          );
        }}
      />

      <OnboardingGuideModal
        open={onboardingOpen}
        language={lang}
        onClose={() => setOnboardingOpen(false)}
        onJumpToSection={(sec) => navigateToSection(sec)}
      />

      <BackgroundSetupModal
        open={reliabilityOpen}
        language={lang}
        status={reliabilityStatus}
        adapter={reliabilityAdapter}
        onClosePreviewOrCompleted={() => {
          setReliabilityStatus(reliabilityAdapter.getStatus());
          setReliabilityOpen(false);
        }}
      />

      <WelcomePopupModal
        open={welcomeOpen}
        config={welcomeConfig}
        hasAppUpdate={Boolean(releaseStatus?.hasUpdate)}
        latestAppVersion={releaseStatus?.latestVersion ?? null}
        releaseUrl={releaseStatus?.releaseUrl ?? null}
        onClose={() => setWelcomeOpen(false)}
        onDismissForever={() => {
          const storage = getSafeLocalStorage();
          dismissWelcomePopupForCurrentAppVersion(storage, installedAppInfo);
          setWelcomeOpen(false);
        }}
      />

      <UpdateAvailableModal
        open={updateModalOpen}
        language={lang}
        releaseStatus={releaseStatus}
        onClose={() => setUpdateModalOpen(false)}
        onRemindLater={() => {
          markReleaseSnoozed(getSafeLocalStorage(), releaseStatus);
          setUpdateModalOpen(false);
        }}
      />

      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:border-r lg:border-[var(--md-outline-variant)] lg-nav-glass">
        <div className="flex h-16 items-center justify-between border-b border-[var(--md-outline-variant)] px-5">
          <div className="flex items-center gap-2.5 min-w-0">
            <AppMark
              size={28}
              pulseActive={isRunning}
              pulseTone={info.connectionState === 'CONNECTED' && !info.isMock ? 'success' : 'warning'}
            />
            <span className="truncate font-display text-base font-bold tracking-tight text-[var(--md-on-surface)]">
              WA <span className="text-[var(--md-primary)]">AGENT</span>
            </span>
          </div>
          <span className="text-[11px] font-medium text-[var(--md-on-surface-muted)]">
            {corePrefs.experienceMode === 'BEGINNER' ? 'Guide' : 'Tech'}
          </span>
        </div>

        {/* Searchable Navigation Filter */}
        <div className="px-4 pt-3 pb-1">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--md-on-surface-muted)]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={navSearchQuery}
              onChange={(e) => setNavSearchQuery(e.target.value)}
              placeholder={lang === 'id' ? 'Cari menu…' : 'Search menu…'}
              aria-label={lang === 'id' ? 'Cari menu navigasi' : 'Search navigation menu'}
              className="w-full min-h-[38px] rounded-full border border-[var(--md-outline-variant)] bg-[var(--md-surface-container-low)]/85 pl-9 pr-3 text-xs text-[var(--md-on-surface)] placeholder:text-[var(--md-on-surface-muted)] focus:border-[var(--md-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--md-primary)]/20"
            />
          </div>
        </div>

        <nav aria-label="Primary Navigation" className="flex-1 overflow-y-auto space-y-4 p-4">
          {(['CORE', 'PERSONAL', 'STUDIO', 'SYSTEM'] as const).map((groupKey) => {
            const q = navSearchQuery.trim().toLowerCase();
            const groupItems = NAV_ITEM_DEFINITIONS.filter((i) => {
              if (i.group !== groupKey) return false;
              if (!q) return true;
              return (
                getNavLabel(i.id).toLowerCase().includes(q) ||
                i.id.toLowerCase().includes(q) ||
                groupKey.toLowerCase().includes(q)
              );
            });
            if (groupItems.length === 0) return null;
            const groupTitle =
              groupKey === 'CORE'
                ? 'WA AGENT'
                : groupKey === 'PERSONAL'
                ? 'Personal Tools'
                : groupKey === 'STUDIO'
                ? 'Studio & Ecosystem'
                : 'System & Docs';
            return (
              <div key={groupKey} className="space-y-1">
                <p className="px-3 pb-1 text-[11px] font-semibold tracking-wide text-[var(--md-on-surface-muted)]">
                  {groupTitle}
                </p>
                {groupItems.map((item) => {
                  const Icon = item.icon;
                  const active = activeSection === item.id;
                  const navPulse = getNavPulse(item.id);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      aria-current={active ? 'page' : undefined}
                      onClick={() => navigateToSection(item.id)}
                      className={`flex w-full min-h-[40px] items-center gap-3 rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-primary)] ${
                        active
                          ? 'm3-active-pill font-semibold'
                          : 'text-[var(--md-on-surface-variant)] hover:bg-black/[0.045] dark:hover:bg-white/[0.06] hover:text-[var(--md-on-surface)] border border-transparent'
                      }`}
                    >
                      <Icon
                        className={`h-4 w-4 shrink-0 ${active ? 'text-[var(--md-primary)]' : 'text-[var(--md-on-surface-muted)]'}`}
                        aria-hidden="true"
                      />
                      <span className="truncate">{getNavLabel(item.id)}</span>
                      {navPulse && (
                        <PulseStatusDot
                          active={navPulse.active}
                          tone={navPulse.tone}
                          label={navPulse.label}
                          className="ml-auto"
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            );
          })}
        </nav>

        <div className="border-t border-[var(--md-outline-variant)] p-4 space-y-2.5">
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => handleOpenSystemControlTab('migration')}
              className="inline-flex items-center justify-center gap-1.5 rounded-full border border-[var(--md-outline-variant)] bg-[var(--md-surface-container-low)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--md-primary)] hover:border-[var(--md-outline)]"
            >
              <KeyRound className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span className="truncate">{lang === 'id' ? 'Migrasi' : 'Migrate'}</span>
            </button>
            <button
              type="button"
              onClick={() => handleOpenSystemControlTab('settings')}
              className="inline-flex items-center justify-center gap-1.5 rounded-full border border-[var(--md-outline-variant)] bg-[var(--md-surface-container-low)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--md-primary)] hover:border-[var(--md-outline)]"
            >
              <Settings className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span className="truncate">{lang === 'id' ? 'Setelan' : 'Settings'}</span>
            </button>
          </div>
          <div className="text-[11px] text-[var(--md-on-surface-muted)] px-1 space-y-0.5 tabular-nums">
            <p className="font-medium text-[var(--md-on-surface-variant)] truncate">
              {installedAppInfo.packageName} · arm64-v8a
            </p>
            <p className="truncate">
              v{installedAppInfo.versionName} (Build {installedAppInfo.versionCode})
            </p>
            <p className="truncate opacity-80">itsmecuya/CUYARA-Core</p>
          </div>
        </div>
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/65 backdrop-blur-[6px]"
            onClick={closeMobileNav}
            aria-hidden="true"
          />
          <aside
            id="mobile-nav-drawer"
            ref={mobileDrawerRef}
            role="dialog"
            aria-modal="true"
            aria-label={lang === 'id' ? 'Menu navigasi' : 'Navigation menu'}
            tabIndex={-1}
            className="relative z-10 flex h-dvh max-h-dvh w-72 max-w-[85vw] flex-col rounded-r-[28px] border-r border-[var(--md-outline-variant)] lg-modal-glass focus:outline-none"
          >
            <div className="flex h-16 items-center justify-between border-b border-[var(--md-outline-variant)] px-5">
              <div className="flex items-center gap-2.5">
                <AppMark
                  size={28}
                  pulseActive={isRunning}
                  pulseTone={
                    info.connectionState === 'CONNECTED' && !info.isMock ? 'success' : 'warning'
                  }
                />
                <span className="font-display text-base font-extrabold text-[var(--md-on-surface)]">
                  WA <span className="text-[var(--md-primary)]">AGENT</span>
                </span>
              </div>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                aria-label="Close navigation menu"
                className="inline-flex h-10 w-10 items-center justify-center rounded-full text-[var(--md-on-surface-variant)] hover:bg-black/[0.045] dark:hover:bg-white/[0.06] hover:text-[var(--md-on-surface)]"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            <div className="px-4 pt-3 pb-1">
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--md-on-surface-muted)]"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={navSearchQuery}
                  onChange={(e) => setNavSearchQuery(e.target.value)}
                  placeholder={lang === 'id' ? 'Cari menu…' : 'Search menu…'}
                  aria-label={lang === 'id' ? 'Cari menu navigasi' : 'Search navigation menu'}
                  className="w-full min-h-[40px] rounded-full border border-[var(--md-outline-variant)] bg-[var(--md-surface-container-low)]/85 pl-9 pr-3 text-xs text-[var(--md-on-surface)] placeholder:text-[var(--md-on-surface-muted)] focus:border-[var(--md-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--md-primary)]/20"
                />
              </div>
            </div>
            <nav aria-label="Mobile Navigation" className="flex-1 space-y-4 p-4 overflow-y-auto">
              {(['CORE', 'PERSONAL', 'STUDIO', 'SYSTEM'] as const).map((groupKey) => {
                const q = navSearchQuery.trim().toLowerCase();
                const groupItems = NAV_ITEM_DEFINITIONS.filter((i) => {
                  if (i.group !== groupKey) return false;
                  if (!q) return true;
                  return (
                    getNavLabel(i.id).toLowerCase().includes(q) ||
                    i.id.toLowerCase().includes(q) ||
                    groupKey.toLowerCase().includes(q)
                  );
                });
                if (groupItems.length === 0) return null;
                const groupTitle =
                  groupKey === 'CORE'
                    ? 'WA AGENT'
                    : groupKey === 'PERSONAL'
                    ? 'Personal Tools'
                    : groupKey === 'STUDIO'
                    ? 'Studio & Ecosystem'
                    : 'System & Docs';
                return (
                  <div key={groupKey} className="space-y-1">
                    <p className="px-3 pb-1 text-[11px] font-semibold tracking-wide text-[var(--md-on-surface-muted)]">
                      {groupTitle}
                    </p>
                    {groupItems.map((item) => {
                      const Icon = item.icon;
                      const active = activeSection === item.id;
                      const navPulse = getNavPulse(item.id);
                      return (
                        <button
                          key={item.id}
                          type="button"
                          aria-current={active ? 'page' : undefined}
                          onClick={() => navigateToSection(item.id)}
                          className={`flex w-full min-h-[44px] items-center gap-3 rounded-full px-3.5 py-2 text-sm font-medium ${
                            active
                              ? 'm3-active-pill font-semibold'
                              : 'text-[var(--md-on-surface-variant)] hover:bg-black/[0.045] dark:hover:bg-white/[0.06] hover:text-[var(--md-on-surface)] border border-transparent'
                          }`}
                        >
                          <Icon
                            className={`h-4 w-4 shrink-0 ${active ? 'text-[var(--md-primary)]' : 'text-[var(--md-on-surface-muted)]'}`}
                            aria-hidden="true"
                          />
                          <span className="truncate">{getNavLabel(item.id)}</span>
                          {navPulse && (
                            <PulseStatusDot
                              active={navPulse.active}
                              tone={navPulse.tone}
                              label={navPulse.label}
                              className="ml-auto"
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>
                );
              })}
            </nav>
            <div className="border-t border-[var(--md-outline-variant)] p-4 pb-[calc(1rem+env(safe-area-inset-bottom,0px))] grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  handleOpenSystemControlTab('migration');
                  setMobileNavOpen(false);
                }}
                className="inline-flex items-center justify-center gap-1.5 rounded-full border border-[var(--md-outline-variant)] bg-[var(--md-surface-container-low)] px-2.5 py-2 text-xs font-medium text-[var(--md-primary)]"
              >
                <KeyRound className="h-3.5 w-3.5 shrink-0" />
                <span>{lang === 'id' ? 'Migrasi' : 'Migrate'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  handleOpenSystemControlTab('settings');
                  setMobileNavOpen(false);
                }}
                className="inline-flex items-center justify-center gap-1.5 rounded-full border border-[var(--md-outline-variant)] bg-[var(--md-surface-container-low)] px-2.5 py-2 text-xs font-medium text-[var(--md-primary)]"
              >
                <Settings className="h-3.5 w-3.5 shrink-0" />
                <span>{lang === 'id' ? 'Setelan' : 'Settings'}</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 sm:h-16 items-center justify-between gap-3 border-b border-[var(--md-outline-variant)] lg-nav-glass px-3.5 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation menu"
              aria-expanded={mobileNavOpen}
              aria-controls="mobile-nav-drawer"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--md-surface-container-high)]/80 text-[var(--md-on-surface)] lg:hidden active:scale-[0.96]"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
            <h1 className="truncate font-display text-[17px] sm:text-lg font-bold tracking-tight text-[var(--md-on-surface)]">
              {currentNavLabel}
            </h1>
          </div>

          {/* Mobile-only minimal status pill + quick controls sheet trigger */}
          <div className="flex items-center gap-2 shrink-0 lg:hidden">
            <button
              type="button"
              onClick={() =>
                navigateToSection(
                  info.connectionState === 'CONNECTED' && !info.isMock ? 'dashboard' : 'pairing'
                )
              }
              aria-label={
                info.connectionState === 'CONNECTED' && !info.isMock
                  ? lang === 'id'
                    ? 'Bot terhubung'
                    : 'Bot connected'
                  : lang === 'id'
                    ? 'Buka pairing bot'
                    : 'Open bot pairing'
              }
              className={`inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-xs font-semibold whitespace-nowrap ${
                info.connectionState === 'CONNECTED' && !info.isMock
                  ? 'bg-[#10B981]/15 text-[#065F46] dark:text-[#34D399]'
                  : info.connectionState === 'ERROR' || info.connectionState === 'LOGGED_OUT'
                    ? 'bg-[#F43F5E]/15 text-[#9F1239] dark:text-[#FB7185]'
                    : 'bg-[#F59E0B]/15 text-[#92400E] dark:text-[#FBBF24]'
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  info.connectionState === 'CONNECTED' && !info.isMock
                    ? 'bg-[#10B981]'
                    : info.connectionState === 'ERROR' || info.connectionState === 'LOGGED_OUT'
                      ? 'bg-[#F43F5E]'
                      : 'bg-[#F59E0B]'
                }`}
                aria-hidden="true"
              />
              <span>
                {info.connectionState === 'CONNECTED' && !info.isMock
                  ? 'ON'
                  : info.connectionState === 'CONNECTING' || info.connectionState === 'RECONNECTING'
                    ? '...'
                    : 'OFF'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setQuickActionsOpen(true)}
              aria-label={lang === 'id' ? 'Buka kontrol cepat & tema' : 'Open quick controls & theme'}
              className="relative inline-flex h-10 w-10 items-center justify-center rounded-full bg-[var(--md-surface-container-high)]/85 text-[var(--md-on-surface)] hover:text-[var(--md-primary)] active:scale-[0.96]"
            >
              <SlidersHorizontal className="h-[18px] w-[18px]" aria-hidden="true" />
              {(releaseStatus?.hasUpdate || !reliabilityStatus.allRequiredReady) && (
                <span
                  aria-hidden="true"
                  className="absolute right-1.5 top-1.5 h-2.5 w-2.5 rounded-full border-2 border-[var(--md-surface-container-high)] bg-[#F59E0B]"
                />
              )}
            </button>
          </div>

          {/* Desktop restrained rounded-full header controls */}
          <div className="hidden lg:flex items-center gap-2 shrink-0">
            <div className="hidden xl:block">
              <BotConnectionStateBadge
                state={info.connectionState}
                isMock={info.isMock}
                language={lang}
                sessionExists={hasPersistedBotSession(info)}
                authSessionStatus={info.authSessionStatus}
                runtimeState={info.runtimeState}
                unifiedConnectionState={info.unifiedConnectionState}
                stoppedByUser={info.stoppedByUser}
                desiredState={info.desiredState}
              />
            </div>

            <MaterialYouPalettePicker
              value={corePrefs.materialYouSeed}
              language={lang}
              onChange={(seed) => handleUpdateCorePrefs({ materialYouSeed: seed })}
            />

            <button
              type="button"
              onClick={() =>
                handleUpdateCorePrefs({
                  themeMode: corePrefs.themeMode === 'dark' ? 'light' : 'dark',
                })
              }
              aria-label={
                corePrefs.themeMode === 'dark'
                  ? lang === 'id'
                    ? 'Beralih ke mode terang'
                    : 'Switch to light mode'
                  : lang === 'id'
                    ? 'Beralih ke mode gelap'
                    : 'Switch to dark mode'
              }
              title={
                corePrefs.themeMode === 'dark'
                  ? lang === 'id'
                    ? 'Mode Terang (Porcelain Glass)'
                    : 'Light Mode (Porcelain Glass)'
                  : lang === 'id'
                    ? 'Mode Gelap (Slate)'
                    : 'Dark Mode (Slate)'
              }
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--md-outline-variant)] bg-[var(--md-surface-container-high)]/75 text-[var(--md-on-surface-variant)] hover:border-[var(--md-outline)] hover:text-[var(--md-primary)] transition-colors"
            >
              {corePrefs.themeMode === 'dark' ? (
                <Sun className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Moon className="h-4 w-4" aria-hidden="true" />
              )}
            </button>

            {/* Experience Mode Switcher */}
            <div
              className="inline-flex items-center rounded-full border border-[var(--md-outline-variant)] bg-[var(--md-surface-container-low)]/85 p-0.5 text-[11px]"
              aria-label={lang === 'id' ? 'Mode Pengalaman Control Center' : 'Control Center Mode'}
            >
              <button
                type="button"
                onClick={() => handleUpdateCorePrefs({ experienceMode: 'BEGINNER' })}
                className={`rounded-full px-2.5 py-1 font-medium transition-colors whitespace-nowrap ${
                  corePrefs.experienceMode === 'BEGINNER'
                    ? 'bg-[var(--md-primary)] text-[var(--md-on-primary)] font-semibold'
                    : 'text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]'
                }`}
              >
                {lang === 'id' ? 'Pemula' : 'Guided'}
              </button>
              <button
                type="button"
                onClick={() => handleUpdateCorePrefs({ experienceMode: 'ADVANCED' })}
                className={`rounded-full px-2.5 py-1 font-medium transition-colors whitespace-nowrap ${
                  corePrefs.experienceMode === 'ADVANCED'
                    ? 'bg-[var(--md-primary)] text-[var(--md-on-primary)] font-semibold'
                    : 'text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]'
                }`}
              >
                {lang === 'id' ? 'Teknis' : 'Advanced'}
              </button>
            </div>

            {/* Technical Drawer Trigger */}
            <button
              type="button"
              onClick={() => handleOpenTechnicalDrawer()}
              aria-label={lang === 'id' ? 'Buka Technical Inspector Drawer' : 'Open Technical Inspector Drawer'}
              title={lang === 'id' ? 'Inspector Teknis Core' : 'Core Technical Inspector'}
              className="inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-full border border-[var(--md-outline)] bg-[var(--md-secondary-container)] px-3 py-1.5 text-xs font-medium text-[var(--md-on-secondary-container)] hover:brightness-110 whitespace-nowrap"
            >
              <Activity className="h-3.5 w-3.5 text-[var(--md-primary)]" aria-hidden="true" />
              <span>Inspector</span>
            </button>

            {/* Quick Settings Trigger */}
            <button
              type="button"
              onClick={() => handleOpenSystemControlTab('settings')}
              aria-label={lang === 'id' ? 'Pengaturan Control Center' : 'Control Center Settings'}
              title={lang === 'id' ? 'Pengaturan & Blur' : 'Settings & Blur'}
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--md-outline-variant)] bg-[var(--md-surface-container-high)]/75 text-[var(--md-on-surface-variant)] hover:border-[var(--md-outline)] hover:text-[var(--md-primary)]"
            >
              <Settings className="h-4 w-4" aria-hidden="true" />
            </button>

            {/* Global Language Toggle (id / en) */}
            <div
              className="inline-flex items-center gap-0.5 rounded-full border border-[var(--md-outline-variant)] bg-[var(--md-surface-container-low)]/85 p-0.5 text-xs"
              aria-label={copy.controls.languageLabel}
            >
              <Languages className="ml-1.5 h-3.5 w-3.5 text-[var(--md-primary)]" aria-hidden="true" />
              <button
                type="button"
                onClick={() => void handleUpdateConfig({ language: 'id' })}
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                  lang === 'id'
                    ? 'bg-[var(--md-primary)] text-[var(--md-on-primary)]'
                    : 'text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]'
                }`}
              >
                ID
              </button>
              <button
                type="button"
                onClick={() => void handleUpdateConfig({ language: 'en' })}
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                  lang === 'en'
                    ? 'bg-[var(--md-primary)] text-[var(--md-on-primary)]'
                    : 'text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]'
                }`}
              >
                EN
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                setReliabilityStatus(reliabilityAdapter.getStatus());
                setReliabilityOpen(true);
              }}
              aria-label={copy.controls.backgroundGuard}
              title={copy.controls.backgroundGuard}
              className={`inline-flex h-9 w-9 items-center justify-center rounded-full border transition-all ${
                reliabilityStatus.allRequiredReady
                  ? 'border-[#10B981]/35 bg-[#10B981]/12 text-[#065F46] dark:text-[#34D399]'
                  : 'border-[#F59E0B]/55 bg-[#F59E0B]/15 text-[#92400E] dark:text-[#FBBF24]'
              }`}
            >
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => {
                if (releaseStatus?.hasUpdate) {
                  setUpdateModalOpen(true);
                } else {
                  void handleCheckForUpdates(true);
                  navigateToSection('github');
                }
              }}
              aria-label={
                releaseStatus?.hasUpdate
                  ? `${copy.controls.updateAvailable} ${releaseStatus.latestVersion}`
                  : checkingUpdate
                  ? copy.controls.checkingUpdate
                  : copy.controls.checkUpdate
              }
              title={
                releaseStatus?.hasUpdate
                  ? `${copy.controls.updateAvailable}: ${releaseStatus.latestVersion} (rilis publik itsmecuya/CUYARA-Core)`
                  : checkingUpdate
                  ? copy.controls.checkingUpdate
                  : `${copy.controls.checkUpdate} · itsmecuya/CUYARA-Core`
              }
              className={`cuyara-btn-interactive relative inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border transition-all ${
                releaseStatus?.hasUpdate
                  ? 'border-[#F59E0B]/75 bg-[#F59E0B]/15 text-[#92400E] dark:text-[#FBBF24]'
                  : 'border-[var(--md-outline-variant)] bg-[var(--md-surface-container-high)]/75 text-[var(--md-on-surface)] hover:border-[var(--md-outline)]'
              }`}
            >
              <BellRing
                className={`h-4 w-4 ${
                  checkingUpdate
                    ? 'animate-pulse text-[var(--md-primary)]'
                    : releaseStatus?.hasUpdate
                    ? 'text-[#92400E] dark:text-[#FBBF24]'
                    : 'text-[var(--md-primary)]'
                }`}
                aria-hidden="true"
              />
              {releaseStatus?.hasUpdate && (
                <span
                  aria-hidden="true"
                  className="absolute -right-0.5 -top-0.5 flex h-3 w-3 items-center justify-center"
                >
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#F59E0B] opacity-75" />
                  <span className="relative inline-flex h-2.5 w-2.5 rounded-full border border-[var(--md-surface-container)] bg-[#F43F5E]" />
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setOnboardingOpen(true)}
              aria-label="Panduan Cepat Pengguna Baru"
              title="Panduan Cepat"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--md-outline-variant)] bg-[var(--md-surface-container-high)]/75 text-[var(--md-primary)] hover:border-[var(--md-outline)]"
            >
              <BookOpen className="h-4 w-4" aria-hidden="true" />
            </button>

            {authUser?.role === 'ADMIN' && (
              <button
                type="button"
                onClick={() => setAdminUsersOpen(true)}
                aria-label="Kelola Akun Pengguna"
                title="Kelola Akun Teman"
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-[var(--md-outline)] bg-[var(--md-secondary-container)] px-3 py-1.5 text-xs font-semibold text-[var(--md-on-secondary-container)] hover:brightness-110 whitespace-nowrap"
              >
                <Users className="h-3.5 w-3.5 text-[var(--md-primary)]" aria-hidden="true" />
                <span>{lang === 'id' ? 'Akun' : 'Users'}</span>
              </button>
            )}

            {ownerSecurity?.isRemoteClient ? (
              <span
                title={`Sesi Remote Internet (${ownerSecurity.remoteTransport || 'REMOTE_TUNNEL'})${ownerSecurity.remoteDeviceName ? ` · ${ownerSecurity.remoteDeviceName}` : ''}${ownerSecurity.remoteScope ? ` · ${ownerSecurity.remoteScope}` : ''}`}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-[var(--md-outline)] bg-[var(--md-secondary-container)] px-3 py-1.5 text-[11px] font-semibold text-[var(--md-primary)] whitespace-nowrap"
              >
                <Globe className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {ownerSecurity.remoteTransport === 'REMOTE_DIRECT'
                    ? 'REMOTE DIRECT'
                    : 'REMOTE TUNNEL'}
                </span>
              </span>
            ) : ownerSecurity?.isLanClient ? (
              <span
                title={`Sesi Local Web Dashboard (#DASBOR)${ownerSecurity.lanTokenLabel ? ` · ${ownerSecurity.lanTokenLabel}` : ''}`}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-[var(--md-outline)] bg-[var(--md-secondary-container)] px-3 py-1.5 text-[11px] font-semibold text-[var(--md-primary)] whitespace-nowrap"
              >
                <Wifi className="h-3.5 w-3.5" aria-hidden="true" />
                <span>LAN</span>
              </span>
            ) : null}

            {ownerSecurity?.configured &&
              !ownerSecurity?.isLanClient &&
              !ownerSecurity?.isRemoteClient &&
              !authUser && (
                <button
                  type="button"
                  onClick={() => void handleLockLocalOwner()}
                  aria-label="Kunci aplikasi WA AGENT"
                  title="Kunci Aplikasi (PIN Owner Lokal)"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--md-outline-variant)] bg-[var(--md-surface-container-high)]/75 text-[var(--md-on-surface-variant)] hover:border-[#F59E0B]/60 hover:text-[#92400E] dark:hover:text-[#FBBF24]"
                >
                  <Lock className="h-4 w-4" aria-hidden="true" />
                </button>
              )}

            {authUser && (
              <button
                type="button"
                onClick={() => void handleLogout()}
                aria-label={`Keluar dari ${authUser.username}`}
                title={`Masuk sebagai @${authUser.username} · Klik untuk Keluar`}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-[var(--md-outline-variant)] bg-[var(--md-surface-container-high)]/75 px-3 py-1.5 text-xs font-medium text-[var(--md-on-surface-variant)] hover:border-[#F43F5E]/60 hover:text-[#9F1239] dark:hover:text-[#FB7185] whitespace-nowrap"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="font-mono">@{authUser.username}</span>
              </button>
            )}
          </div>
        </header>

        {/* Compact Global Quick Bot Runtime Control Strip (1-row slim on mobile, full on desktop) */}
        <div className="border-b border-[var(--md-outline-variant)] bg-[var(--md-surface)]/75 px-3.5 py-2 sm:px-6 lg:px-8">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-2.5">
            <div className="flex min-w-0 flex-1 items-center gap-2.5 text-xs">
              {!info.isMock && botsSnapshot && botsSnapshot.bots.length > 0 && (
                <label className="inline-flex min-w-0 max-w-[220px] sm:max-w-none items-center gap-1.5 text-[var(--md-on-surface-variant)]">
                  <Bot className="h-3.5 w-3.5 shrink-0 text-[var(--md-primary)]" aria-hidden="true" />
                  <select
                    aria-label="Pilih Bot Aktif"
                    value={activeBotId}
                    onChange={(e) => void handleSelectActiveBot(e.target.value)}
                    className="min-w-0 truncate rounded-full border border-[var(--md-outline-variant)] bg-[var(--md-surface-container)] px-3 py-1.5 sm:py-1 text-xs font-semibold text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
                  >
                    {botsSnapshot.bots.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.label} ({b.info.connectedPhone ? b.info.connectedPhone : b.info.connectionState})
                      </option>
                    ))}
                  </select>
                </label>
              )}

              <div className="hidden md:flex items-center gap-3 min-w-0">
                <span className="truncate text-[var(--md-on-surface-variant)]">
                  {copy.dashboard.connectedNumberLabel}:{' '}
                  <strong className="font-mono text-[var(--md-on-surface)]">
                    {info.connectedPhone
                      ? formatPhoneWithSensor(info.connectedPhone, config.sensorNomor)
                      : copy.dashboard.notConnected}
                  </strong>
                </span>
                <span className="text-black/15 dark:text-white/15">•</span>
                {(() => {
                  const authDisplay = resolveAuthSessionDisplay({
                    info,
                    hydrated: infoHydrated,
                    language: lang,
                  });
                  return (
                    <span className="truncate text-[var(--md-on-surface-variant)]">
                      {copy.dashboard.sessionStatusLabel}:{' '}
                      <strong className={authDisplay.toneClass}>{authDisplay.label}</strong>
                    </span>
                  );
                })()}
              </div>

              {/* Compact mobile phone number summary when no multi-bot select is shown */}
              {(!(!info.isMock && botsSnapshot && botsSnapshot.bots.length > 0)) && (
                <span className="md:hidden truncate font-mono text-xs font-medium text-[var(--md-on-surface-variant)]">
                  {info.connectedPhone
                    ? formatPhoneWithSensor(info.connectedPhone, config.sensorNomor)
                    : copy.dashboard.notConnected}
                </span>
              )}
            </div>

            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                disabled={isStartBotButtonDisabled(info, busy)}
                onClick={() => void handleStart()}
                aria-label={copy.controls.start}
                title={copy.controls.start}
                className="inline-flex h-9 w-9 sm:h-auto sm:w-auto sm:min-h-[32px] items-center justify-center gap-1.5 rounded-full bg-[var(--md-primary-container)] sm:px-3.5 sm:py-1 text-xs font-semibold text-[var(--md-on-primary-container)] hover:brightness-110 disabled:opacity-40"
              >
                <Play className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">{copy.controls.start}</span>
              </button>

              <button
                type="button"
                disabled={
                  busy ||
                  (info.connectionState === 'DISCONNECTED' &&
                    info.unifiedConnectionState !== 'SESSION_RESTORING')
                }
                onClick={requestStopWithConfirmation}
                aria-label={copy.controls.stop}
                title={copy.controls.stop}
                className="inline-flex h-9 w-9 sm:h-auto sm:w-auto sm:min-h-[32px] items-center justify-center gap-1.5 rounded-full bg-[var(--md-surface-container-high)] sm:px-3.5 sm:py-1 text-xs font-medium text-[var(--md-on-surface)] hover:bg-[#F43F5E]/20 hover:text-[#9F1239] dark:hover:text-[#FB7185] disabled:opacity-40"
              >
                <Square className="h-3.5 w-3.5 text-[#9F1239] dark:text-[#FB7185]" aria-hidden="true" />
                <span className="hidden sm:inline">{copy.controls.stop}</span>
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={() => void handleReconnect()}
                aria-label={copy.controls.reconnect}
                title={copy.controls.reconnect}
                className="inline-flex h-9 w-9 sm:h-auto sm:w-auto sm:min-h-[32px] items-center justify-center gap-1.5 rounded-full bg-[var(--md-surface-container-high)] sm:px-3.5 sm:py-1 text-xs font-medium text-[var(--md-on-surface)] hover:bg-[var(--md-secondary-container)] hover:text-[var(--md-on-secondary-container)] disabled:opacity-40"
              >
                <RotateCw className="h-3.5 w-3.5 text-[var(--md-primary)]" aria-hidden="true" />
                <span className="hidden sm:inline">{copy.controls.reconnect}</span>
              </button>
            </div>
          </div>

          {actionFeedback && (
            <div
              role="alert"
              className={`mx-auto mt-2 flex max-w-7xl items-center justify-between gap-2 rounded-2xl border px-3.5 py-2 text-xs ${
                actionFeedback.tone === 'error'
                  ? 'border-[#F43F5E]/40 bg-[#F43F5E]/12 text-[#9F1239] dark:text-[#FB7185]'
                  : actionFeedback.tone === 'success'
                    ? 'border-[#10B981]/40 bg-[#10B981]/12 text-[#065F46] dark:text-[#34D399]'
                    : 'border-[var(--md-outline)] bg-[var(--md-secondary-container)] text-[var(--md-on-secondary-container)]'
              }`}
            >
              <span className="min-w-0 break-words">{actionFeedback.message}</span>
              <button
                type="button"
                onClick={() => setActionFeedback(null)}
                aria-label="Tutup pesan"
                className="shrink-0 rounded-full p-1 hover:bg-black/[0.07] dark:hover:bg-white/10"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>

        {/* Public Release Update Warning Banner */}
        {releaseStatus?.hasUpdate && (
          <div
            role="status"
            aria-live="polite"
            className="border-b border-[#F59E0B]/45 bg-[#F59E0B]/12 px-4 py-2.5 sm:px-8"
          >
            <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2.5 text-xs text-[#92400E] dark:text-[#FBBF24]">
              <div className="flex items-center gap-2 min-w-0">
                <BellRing className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="font-medium leading-snug">
                  {lang === 'id'
                    ? `Update tersedia: versi ${releaseStatus.latestVersion} (terpasang ${releaseStatus.currentVersion}).`
                    : `Update available: version ${releaseStatus.latestVersion} (installed ${releaseStatus.currentVersion}).`}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setUpdateModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#F59E0B]/50 bg-[var(--md-surface-dim)]/60 px-3.5 py-1.5 text-xs font-semibold text-[#92400E] dark:text-[#FBBF24] hover:bg-[#F59E0B]/15 whitespace-nowrap"
              >
                <span>{lang === 'id' ? 'Download Update' : 'Download Update'}</span>
              </button>
            </div>
          </div>
        )}

        {/* Backend Lifecycle / Unreachable Banner */}
        {shouldDisplayBackendStatusBanner({
          isMock: info.isMock,
          hydrated: infoHydrated,
          backendReachable,
          reliabilitySnap,
          localRuntimeStatus,
        }) &&
          (() => {
            const isStarting = reliabilitySnap.lifecycleState === 'STARTING';
            const isRestarting = reliabilitySnap.lifecycleState === 'RESTARTING';
            const isErrorState = reliabilitySnap.lifecycleState === 'ERROR';
            const isTransitional = isStarting || isRestarting;
            const diag = reliabilitySnap.lastError;
            const restartDetail = reliabilitySnap.restartReason || localRuntimeStatus?.restartReason;
            const bannerMsg = isStarting
              ? lang === 'id'
                ? 'Backend Node.js lokal sedang memulai layanan (STARTING). Mohon tunggu sebentar...'
                : 'Local Node.js backend is starting (STARTING). Please wait a moment...'
              : isRestarting
                ? lang === 'id'
                  ? `Backend Node.js sedang restart terkoordinasi dan memulihkan koneksi otomatis (RESTARTING)${restartDetail ? ` · ${restartDetail}` : ''}...`
                  : `Node.js backend is restarting safely and recovering connection automatically (RESTARTING)${restartDetail ? ` · ${restartDetail}` : ''}...`
                : isErrorState && (localRuntimeStatus?.lastError || diag?.message)
                  ? lang === 'id'
                    ? `Runtime Node.js lokal berhenti karena error fatal: ${localRuntimeStatus?.lastError || diag?.message}`
                    : `Local Node.js runtime stopped due to fatal error: ${localRuntimeStatus?.lastError || diag?.message}`
                  : isLocalEmbeddedAndroidMode() && localRuntimeStatus?.lastError
                    ? lang === 'id'
                      ? `Runtime Node.js lokal Android error: ${localRuntimeStatus.lastError}`
                      : `Local Android Node.js runtime error: ${localRuntimeStatus.lastError}`
                    : diag?.message
                      ? diag.message
                      : lang === 'id'
                        ? 'Backend Node.js (/api/bot/*) belum terjangkau. Pastikan server WA AGENT aktif atau coba hubungkan ulang.'
                        : 'Node.js backend (/api/bot/*) is unreachable. Ensure the WA AGENT server is active or retry connection.';
            return (
              <div
                role="status"
                aria-live="polite"
                className={`border-b px-4 py-2 sm:px-8 ${
                  isTransitional
                    ? 'border-[#F59E0B]/45 bg-[#F59E0B]/10 text-[#92400E] dark:text-[#FBBF24]'
                    : 'border-[#F43F5E]/45 bg-[#F43F5E]/10 text-[#9F1239] dark:text-[#FB7185]'
                }`}
              >
                <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-start sm:items-center gap-2 min-w-0">
                    <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 sm:mt-0" aria-hidden="true" />
                    <div className="min-w-0 space-y-0.5">
                      <p className="font-medium leading-snug">{bannerMsg}</p>
                      {diag && !isTransitional && (
                        <p className="font-mono text-[11px] opacity-85">
                          [{diag.localTime}] {reliabilitySnap.lifecycleState} · {diag.category}
                          {diag.httpStatus !== null ? ` · HTTP ${diag.httpStatus}` : ''}
                          {diag.correlationId ? ` · id:${diag.correlationId}` : ''}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={retryingBackend}
                      onClick={() => void handleRetryBackendConnection()}
                      className="inline-flex items-center gap-1.5 rounded-full border border-current/35 bg-[var(--md-surface-dim)]/65 px-3 py-1 text-xs font-semibold text-[var(--md-on-surface)] hover:bg-[var(--md-surface-container-high)] disabled:opacity-50"
                    >
                      <RotateCw
                        className={`h-3 w-3 ${retryingBackend ? 'animate-spin' : ''}`}
                        aria-hidden="true"
                      />
                      <span>
                        {retryingBackend
                          ? lang === 'id'
                            ? 'Memulihkan...'
                            : 'Recovering...'
                          : lang === 'id'
                            ? 'Coba Lagi'
                            : 'Retry'}
                      </span>
                    </button>
                    {isLocalEmbeddedAndroidMode() ? (
                      <button
                        type="button"
                        onClick={handleRestartLocalRuntime}
                        className="rounded-full border border-current/35 bg-[var(--md-surface-dim)]/65 px-3 py-1 text-xs font-semibold"
                      >
                        Restart Runtime Lokal
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleOpenSystemControlTab('recovery')}
                        className="rounded-full border border-current/35 bg-[var(--md-surface-dim)]/65 px-3 py-1 text-xs font-semibold"
                      >
                        {lang === 'id' ? 'Pusat Pemulihan' : 'Recovery Center'}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })()}

        <main className="mx-auto w-full min-w-0 max-w-7xl flex-1 px-4 pt-6 pb-[calc(5.75rem+env(safe-area-inset-bottom,0px))] sm:px-8 sm:pt-8 lg:pb-8">
          <ErrorBoundary
            resetKey={`${activeSection}:${activeBotId}:${navEpoch}`}
            title={
              lang === 'id'
                ? 'Halaman gagal ditampilkan'
                : 'Failed to render page'
            }
            description={
              lang === 'id'
                ? 'Terjadi kesalahan saat memuat atau merender halaman ini. Sesi WhatsApp dan data Anda tetap aman.'
                : 'An error occurred while loading or rendering this section. Your WhatsApp session remains safe.'
            }
            retryLabel={lang === 'id' ? 'Muat Ulang Halaman' : 'Reload Page'}
            backToDashboardLabel={lang === 'id' ? 'Kembali ke Dashboard' : 'Back to Dashboard'}
            onReset={() => setNavEpoch((prev) => prev + 1)}
            onBackToDashboard={() => navigateToSection('dashboard')}
          >
            <Suspense
              fallback={
                <RouteSuspenseGuard
                  key={`suspense-${activeSection}-${navEpoch}`}
                  language={lang}
                  onRetry={() => setNavEpoch((prev) => prev + 1)}
                  onBackToDashboard={() => navigateToSection('dashboard')}
                />
              }
            >
              <div
                key={`${activeSection}:${activeBotId}`}
                data-active-section={activeSection}
                className="min-w-0 w-full space-y-6"
              >
              {activeSection === 'dashboard' && (
                <ErrorBoundary resetKey={`${activeBotId}:${navEpoch}`}>
                  <BotDashboardView
                    info={info}
                    infoHydrated={infoHydrated}
                    config={config}
                    logs={logs}
                    busy={busy}
                    backendReachable={backendReachable}
                    wsConnected={!info.isMock && wsConnected}
                    localRuntimeStatus={localRuntimeStatus}
                    systemMonitor={systemMonitor}
                    analyticsSnapshot={analyticsSnapshot}
                    pluginSnapshot={pluginRegistry}
                    pluginRegistryState={pluginRegistryState}
                    onRetryPluginRegistry={() => void refreshPluginRegistry()}
                    preferences={corePrefs}
                    onChangeExperienceMode={(mode) => handleUpdateCorePrefs({ experienceMode: mode })}
                    onOpenTechnicalDrawer={handleOpenTechnicalDrawer}
                    onOpenSystemControlTab={handleOpenSystemControlTab}
                    onRestartLocalRuntime={
                      isLocalEmbeddedAndroidMode() ? handleRestartLocalRuntime : undefined
                    }
                    onStart={() => void handleStart()}
                    onStop={requestStopWithConfirmation}
                    onReconnect={() => void handleReconnect()}
                    pairingSuccessNotice={pairingSuccessNotice}
                    onDismissPairingSuccessNotice={() => setPairingSuccessNotice(null)}
                    releaseStatus={releaseStatus}
                    reliabilityStatus={reliabilityStatus}
                    onOpenWelcome={() => setWelcomeOpen(true)}
                    onOpenBackgroundSetup={() => {
                      setReliabilityStatus(reliabilityAdapter.getStatus());
                      setReliabilityOpen(true);
                    }}
                    onNavigate={(section) => navigateToSection(section)}
                  />
                </ErrorBoundary>
              )}

              {activeSection === 'bots' && (
                <MultiBotView
                  language={lang}
                  isMock={info.isMock}
                  userRole={authUser?.role ?? 'ADMIN'}
                  activeBotId={activeBotId}
                  botsSnapshot={botsSnapshot}
                  sensorNomor={config.sensorNomor}
                  onRefreshMultiBots={refreshMultiBots}
                  onSelectActiveBot={handleSelectActiveBot}
                  onNavigatePairing={() => navigateToSection('pairing')}
                />
              )}

              {activeSection === 'pairing' && (
                <PairingSessionView
                  key={activeBotId}
                  info={info}
                  infoHydrated={infoHydrated}
                  config={config}
                  qrData={qrData}
                  busy={busy}
                  pairingMode={pairingMode}
                  onPairingModeChange={setPairingMode}
                  phoneNumber={pairingPhoneNumber}
                  onPhoneNumberChange={setPairingPhoneNumber}
                  onStart={() => void handleStart()}
                  onRequestQr={handleRequestQr}
                  onStop={() => void handleStop()}
                  onReconnect={() => void handleReconnect()}
                  onRequestPairingCode={handleRequestPairingCode}
                  onDeleteSession={handleDeleteSession}
                  redirectNotice={pairingRedirectNotice}
                  onDismissRedirectNotice={() => setPairingRedirectNotice(null)}
                  onBackToDashboard={() => {
                    setPairingRedirectNotice(null);
                    navigateToSection('dashboard');
                  }}
                />
              )}

              {activeSection === 'features' && (
                <BotFeaturesView
                  key={activeBotId}
                  config={config}
                  onUpdateConfig={handleUpdateConfig}
                  onExecuteCommand={handleExecuteCommand}
                  plugins={plugins}
                  onUpsertAutoResponder={
                    bridge.upsertAutoResponder ? handleUpsertAutoResponder : undefined
                  }
                  onDeleteAutoResponder={
                    bridge.deleteAutoResponder ? handleDeleteAutoResponder : undefined
                  }
                  onUpsertScheduledTask={
                    bridge.upsertScheduledTask ? handleUpsertScheduledTask : undefined
                  }
                  onDeleteScheduledTask={
                    bridge.deleteScheduledTask ? handleDeleteScheduledTask : undefined
                  }
                  onOpenAiSettings={handleOpenGlobalAiSettings}
                />
              )}

              {activeSection === 'lists' && (
                <ListsFilterView
                  key={activeBotId}
                  config={config}
                  contacts={contacts}
                  onUpdateConfig={handleUpdateConfig}
                />
              )}

              {activeSection === 'post-story' && (
                <PostStoryView
                  key={activeBotId}
                  info={info}
                  config={config}
                  contacts={contacts}
                  busy={busy}
                  onPostStory={handlePostStory}
                />
              )}

              {activeSection === 'contacts' && (
                <ErrorBoundary
                  key={`err-contacts-${activeBotId}`}
                  resetKey={activeBotId}
                  title={
                    lang === 'id'
                      ? 'Menu Media & Kontak gagal ditampilkan'
                      : 'Failed to render Media & Contacts'
                  }
                  description={
                    lang === 'id'
                      ? 'Terjadi kesalahan saat merender daftar media atau kontak. Data WhatsApp Anda tetap aman.'
                      : 'An error occurred while rendering media or contacts. Your WhatsApp data remains safe.'
                  }
                  retryLabel={lang === 'id' ? 'Coba Lagi' : 'Retry'}
                  onReset={() => void refreshBridgeState()}
                >
                  <ContactsMediaView
                    key={activeBotId}
                    botId={activeBotId}
                    config={config}
                    contacts={contacts}
                    capturedMedia={capturedMedia}
                    busy={busy}
                    onSyncContacts={handleSyncContacts}
                    onUpdateConfig={handleUpdateConfig}
                    getMediaFileUrl={
                      bridge.getMediaFileUrl
                        ? (mediaId, download) => bridge.getMediaFileUrl!(mediaId, download)
                        : undefined
                    }
                    getMediaThumbnailUrl={
                      bridge.getMediaThumbnailUrl
                        ? (mediaId, width) => bridge.getMediaThumbnailUrl!(mediaId, width)
                        : undefined
                    }
                    fetchContactsPage={
                      bridge.getContactsPage
                        ? (query, signal) => bridge.getContactsPage!(query, signal)
                        : undefined
                    }
                    fetchMediaPage={
                      bridge.getCapturedMediaPage
                        ? (query, signal) => bridge.getCapturedMediaPage!(query, signal)
                        : undefined
                    }
                  />
                </ErrorBoundary>
              )}

              {activeSection === 'plugins-ecosystem' && (
                <PluginEcosystemView
                  key={activeBotId}
                  language={lang}
                  isMock={info.isMock}
                  userRole={authUser?.role ?? 'ADMIN'}
                  onSyncConfigState={refreshBridgeState}
                />
              )}

              {activeSection === 'automation-studio' && (
                <AutomationStudioView key={activeBotId} language={lang} isMock={info.isMock} />
              )}

              {activeSection === 'routing-control' && (
                <ControlRoutingView
                  key={activeBotId}
                  language={lang}
                  isMock={info.isMock}
                  sensorNomor={config.sensorNomor}
                  contacts={contacts}
                  botInfo={info}
                  onSyncConfigState={refreshBridgeState}
                />
              )}

              {activeSection === 'studio-inbox' && (
                <ErrorBoundary
                  resetKey={`studio-inbox:${activeBotId}`}
                  title={lang === 'id' ? 'Kendala tampilan Studio Inbox' : 'Studio Inbox display issue'}
                  description={
                    lang === 'id'
                      ? 'Terjadi kesalahan saat menampilkan arsip percakapan lokal. Data WhatsApp Anda tetap aman.'
                      : 'An error occurred while rendering the local conversation archive. Your WhatsApp data remains safe.'
                  }
                  retryLabel={lang === 'id' ? 'Coba Lagi' : 'Retry'}
                  onReset={() => void refreshBridgeState()}
                >
                  <StudioInboxView
                    key={activeBotId}
                    language={lang}
                    isMock={info.isMock}
                    onOpenForwarder={() => navigateToSection('private-forwarder')}
                  />
                </ErrorBoundary>
              )}
              {activeSection === 'private-forwarder' && (
                <PrivateChatForwarderPanel
                  key={activeBotId}
                  language={lang}
                  isMock={info.isMock}
                  sensorNomor={config.sensorNomor}
                  contacts={contacts}
                  botInfo={info}
                />
              )}

              {activeSection === 'scheduler-broadcast' && (
                <SchedulerBroadcastView
                  key={activeBotId}
                  language={lang}
                  isMock={info.isMock}
                  contacts={contacts}
                  reliabilityAdapter={reliabilityAdapterRef.current ?? undefined}
                  onSyncConfigState={refreshBridgeState}
                />
              )}

              {activeSection === 'personal-reminders' && (
                <PersonalReminderTodoView
                  key={activeBotId}
                  language={lang}
                  isMock={info.isMock}
                  botId={activeBotId}
                  contacts={contacts}
                  reliabilityAdapter={reliabilityAdapterRef.current ?? undefined}
                />
              )}

              {activeSection === 'personal-vault' && (
                <PersonalVaultView
                  key={activeBotId}
                  language={lang}
                  isMock={info.isMock}
                  botId={activeBotId}
                  sensorNomor={config.sensorNomor}
                />
              )}

              {activeSection === 'qr-pdf-tools' && (
                <QrPdfAiToolsView
                  key={activeBotId}
                  language={lang}
                  isMock={info.isMock}
                  initialTab={qrToolsInitialTab}
                />
              )}

              {activeSection === 'system-control' && (
                <SystemControlView
                  key={activeBotId}
                  language={lang}
                  isMock={info.isMock}
                  info={info}
                  logs={logs}
                  activeTab={systemControlTab}
                  onTabChange={setSystemControlTab}
                  systemMonitorProp={systemMonitor}
                  analyticsProp={analyticsSnapshot}
                  pluginSnapshot={pluginRegistry}
                  localRuntimeStatus={localRuntimeStatus}
                  reliabilitySnap={reliabilitySnap}
                  preferences={corePrefs}
                  onUpdatePreferences={handleUpdateCorePrefs}
                  onResetPreferences={handleResetCorePrefs}
                  config={config}
                  onUpdateConfig={handleUpdateConfig}
                  onOpenTechnicalDrawer={handleOpenTechnicalDrawer}
                  onProbeBackend={handleRetryBackendConnection}
                  onReconnectWhatsApp={handleReconnect}
                  onRestartLocalRuntime={
                    isLocalEmbeddedAndroidMode() ? handleRestartLocalRuntime : undefined
                  }
                  onOpenDiagnostics={() => {
                    setReliabilityStatus(reliabilityAdapter.getStatus());
                    setReliabilityOpen(true);
                  }}
                  onOpenAbout={() => navigateToSection('about')}
                  batteryMode={config.batteryMode ?? 'BALANCED'}
                  onChangeBatteryMode={(batteryMode) => handleUpdateConfig({ batteryMode })}
                  onSyncConfigState={refreshBridgeState}
                  onOwnerStatusChanged={refreshAuthStatus}
                  onOpenAiSettings={handleOpenGlobalAiSettings}
                  onOwnerLocked={() => {
                    setOwnerSecurity((prev) =>
                      prev ? { ...prev, locked: true, unlocked: false, reauthValid: false } : prev
                    );
                  }}
                />
              )}

              {activeSection === 'logs' && (
                <LogsBridgeView
                  key={activeBotId}
                  info={info}
                  config={config}
                  logs={logs}
                  wsConnected={!info.isMock && wsConnected}
                  reliabilitySnap={reliabilitySnap}
                  onRetryBackend={handleRetryBackendConnection}
                  onExecuteCommand={handleExecuteCommand}
                  mockController={mockController}
                  defaultAutoScroll={corePrefs.logAutoScroll}
                  retentionLimit={corePrefs.logRetentionLimit}
                  onClearLogs={() => {
                    void bridge.clearLogs?.();
                    setLogs([]);
                  }}
                  onRefreshState={refreshBridgeState}
                />
              )}

              {activeSection === 'architecture' && (
                <DependenciesDocsView config={config} isMock={info.isMock} />
              )}

              {activeSection === 'github' && (
                <GitHubPage
                  releaseStatus={releaseStatus}
                  checkingUpdate={checkingUpdate}
                  welcomeConfig={welcomeConfig}
                  onRefreshUpdateCheck={() => void handleCheckForUpdates(true)}
                  onOpenUpdateModal={() => setUpdateModalOpen(true)}
                  onPreviewWelcome={() => setWelcomeOpen(true)}
                />
              )}

              {activeSection === 'about' && (
                <AboutView
                  language={lang}
                  reliabilityStatus={reliabilityStatus}
                  reliabilityAdapter={reliabilityAdapter}
                  onOpenBackgroundSetup={() => {
                    setReliabilityStatus(reliabilityAdapter.getStatus());
                    setReliabilityOpen(true);
                  }}
                />
              )}
              </div>
            </Suspense>
          </ErrorBoundary>
        </main>

        {/* Floating Android Material You × Liquid Glass Bottom Pill Dock */}
        <nav
          aria-label="Quick Mobile Navigation"
          className="fixed inset-x-3 bottom-[calc(0.65rem+env(safe-area-inset-bottom,0px))] z-30 mx-auto grid max-w-md grid-cols-5 items-center rounded-full border border-[var(--md-outline-variant)] lg-nav-glass px-1.5 py-1 shadow-[0_14px_40px_rgba(0,0,0,0.48)] lg:hidden"
        >
          {(
            [
              { id: 'dashboard', label: lang === 'id' ? 'Home' : 'Home', icon: LayoutDashboard },
              { id: 'studio-inbox', label: 'Studio', icon: Inbox },
              { id: 'bots', label: lang === 'id' ? 'Bots' : 'Bots', icon: Bot },
              { id: 'pairing', label: lang === 'id' ? 'Pair' : 'Pair', icon: QrCode },
            ] as const
          ).map((dockItem) => {
            const DockIcon = dockItem.icon;
            const active = activeSection === dockItem.id;
            return (
              <button
                key={dockItem.id}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => navigateToSection(dockItem.id)}
                className={`flex min-h-[54px] flex-col items-center justify-center gap-0.5 rounded-full px-1 text-[11px] font-medium transition-colors ${
                  active
                    ? 'text-[var(--md-on-secondary-container)] font-semibold'
                    : 'text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]'
                }`}
              >
                <span
                  className={`flex h-7 w-12 items-center justify-center rounded-full transition-colors ${
                    active ? 'm3-active-pill text-[var(--md-primary)]' : 'border border-transparent'
                  }`}
                >
                  <DockIcon className="h-[18px] w-[18px]" aria-hidden="true" />
                </span>
                <span className="truncate">{dockItem.label}</span>
              </button>
            );
          })}
          {(() => {
            const isDrawerSectionActive =
              mobileNavOpen ||
              (activeSection !== 'dashboard' &&
                activeSection !== 'studio-inbox' &&
                activeSection !== 'bots' &&
                activeSection !== 'pairing');
            return (
              <button
                type="button"
                onClick={() => setMobileNavOpen(true)}
                aria-expanded={mobileNavOpen}
                aria-controls="mobile-nav-drawer"
                aria-label={lang === 'id' ? 'Buka semua menu' : 'Open all menus'}
                className={`flex min-h-[54px] flex-col items-center justify-center gap-0.5 rounded-full px-1 text-[11px] font-medium transition-colors ${
                  isDrawerSectionActive
                    ? 'text-[var(--md-on-secondary-container)] font-semibold'
                    : 'text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]'
                }`}
              >
                <span
                  className={`flex h-7 w-12 items-center justify-center rounded-full transition-colors ${
                    isDrawerSectionActive
                      ? 'm3-active-pill text-[var(--md-primary)]'
                      : 'border border-transparent'
                  }`}
                >
                  <Menu className="h-[18px] w-[18px]" aria-hidden="true" />
                </span>
                <span className="truncate">{lang === 'id' ? 'Menu' : 'Menu'}</span>
              </button>
            );
          })()}
        </nav>
      </div>
    </div>
  );
}
