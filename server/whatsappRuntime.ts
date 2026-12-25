import makeWASocket, {
  areJidsSameUser,
  Browsers,
  DisconnectReason,
  downloadMediaMessage,
  extractMessageContent,
  fetchLatestBaileysVersion,
  getContentType,
  jidNormalizedUser,
  makeCacheableSignalKeyStore,
  WAMessageStatus,
  WAMessageStubType,
  type ConnectionState,
  type WAMessage,
  type WASocket,
  type WAVersion,
} from '@whiskeysockets/baileys';
import type { Boom } from '@hapi/boom';
import { Type } from '@google/genai';
import pino from 'pino';
import dns from 'node:dns';
import fs from 'node:fs';
import path from 'node:path';
import { AssetConfigManager } from './assetConfigManager.ts';
import { AuthSessionManager } from './authManager.ts';
import { AutomationEngine } from './automationEngine.ts';
import type { RemoteControlManager } from './remoteControlManager.ts';
import {
  atomicWriteFileWithFsync,
  classifyBaileysDisconnect,
  computeResilientReconnectDelayMs,
  getKernelBootId,
  isNetworkErrorText,
  normalizeConnectionNetworkState,
  resolveAuthSessionStatus,
  resolveConnectionSessionState,
  resolveUnifiedConnectionState,
} from './connectionResilience.ts';
import { CommandHandler, isKnownWhatsAppCommand } from './commandHandler.ts';
import {
  ConfigManager,
  DEFAULT_PRIVACY_SETTINGS,
  resolveSafeSubpath,
  sanitizePrivacySettings,
  type ConfigDiagnosticsInfo,
} from './configManager.ts';
import {
  applyConfigMigration,
  ConfigMigrationError,
  exportEncryptedConfigMigration as exportConfigMigrationBundle,
  previewConfigMigration,
  type ConfigMigrationApplySummary,
  type ConfigMigrationPreviewReport,
  type ConfigMigrationState,
  type EncryptedConfigMigrationEnvelope,
  type MigrationConflictStrategy,
  type MigrationPluginConfigs,
  type MigrationSectionId,
} from './configMigration.ts';
import {
  exportEncryptedWhatsAppSession,
  importEncryptedWhatsAppSession,
  verifyEncryptedWhatsAppSession,
  type WhatsAppSessionTransferExportResult,
  type WhatsAppSessionTransferImportResult,
} from './sessionTransfer.ts';
import {
  ConnectionNotifier,
  computeNextDeviceContextState,
  createDefaultDeviceContextState,
  normalizeLoadedDeviceContextState,
  sanitizeLocationCoordinates,
  sanitizeLocationLabel,
  type DeviceContextUpdatePayload,
  type PersistedDeviceContextState,
  type RecoveryCauseLabel,
} from './connectionNotifier.ts';
import { ContactManager } from './contactManager.ts';
import {
  BackupManager,
  buildAnalyticsSnapshot,
  ContactMonitorManager,
  GroupManager,
  KeywordAlertManager,
  PriorityDirectory,
  runOptionalAiAssistant,
  SecurityAuditManager,
  SystemMonitorService,
  TemplateProfileBroadcastManager,
  WebhookManager,
  type BackupBundlePayload,
} from './ecosystemServices.ts';
import { ForwardingRouter } from './forwardingRouter.ts';
import {
  canonicalizeGroupId,
  canonicalizeGroupParticipantId,
  deduplicateGroupIdentities,
  isGroupTransportJid,
  resolveBaileysTargetJid,
  resolveGroupMetadataSafe,
  resolveJoinedGroupsDirectory,
  toBaileysGroupJid,
  type GroupDirectoryEntry,
} from './groupIdentity.ts';
import {
  extractUrlsFromText,
  fetchJoinedGroupsExtended,
  getParticipantMetadataInfo,
  GroupAutomationManager,
  safeResolveGroupMetadataDetailed,
} from './groupAutomationSuite.ts';
import type { WorkflowPlannedExecution } from './groupIntelligenceEngine.ts';
import {
  findRegistryFeatureByCommand,
  findRegistryFeatureById,
} from '../src/core/groupFeatureRegistry.ts';
import {
  maskPhoneNumber,
  normalizePhoneDigits,
  sanitizeLogText,
  StructuredBotLogger,
  validateWhatsAppPairingPhone,
} from './logger.ts';
import {
  formatAttemptId,
  generateJobId,
  generateTraceId,
  IncidentTraceStore,
  runWithJobTraceContext,
} from './incidentDiagnostics.ts';
import type {
  LanDashboardController,
  LocalOwnerSecurityManager,
} from './localSecurityManager.ts';
import { MediaEngine } from './mediaEngine.ts';
import {
  decryptBackupBundle,
  encryptBackupBundle,
  SmartResponderManager,
  type AfkSettings,
  type AutoReplyMatchMode,
  type AutoReplyScope,
  type BusinessHoursSettings,
  type EncryptedBackupEnvelope,
  type KeywordAutoReplyRule,
  type SmartResponderSnapshot,
} from './smartResponder.ts';
import { formatRupiah, OpsToolkitManager } from './opsToolkitManager.ts';
import {
  GeminiAutoReplyManager,
  type GeminiReplyLanguage,
  type GeminiReplyTone,
  type GeminiSmartAutoReplySettings,
  type GeminiSmartAutoReplySnapshot,
} from './geminiAutoReplyManager.ts';
import {
  extractCandidateDigits,
  extractJidDigits,
  extractMessageSummary,
  inspectProtocolOrEdit,
  isLidJid,
  isPrioritySender,
  MessageMonitor,
  resolveKeyIdentity,
  resolveOwnerPrivateChatJid,
  unwrapMessageContainers,
} from './messageMonitor.ts';
import {
  NewsletterAutoFollowManager,
  type PersistedAutoFollowState,
} from './newsletterAutoFollow.ts';
import {
  CUYARA_CORE_VERSION,
  OpenPluginHost,
  type PluginCodeValidationResult,
} from './openPluginHost.ts';
import { AiSettingsManager } from './aiSettingsManager.ts';
import { PluginManager } from './pluginManager.ts';
import { PluginStoreManager } from './pluginStore.ts';
import { PersonalReminderTodoManager } from './personalReminderTodoManager.ts';
import { PersonalVaultManager } from './personalVaultManager.ts';
import { PrivateChatForwarder } from './privateChatForwarder.ts';
import { QrPdfPlugin } from './qrPdfPlugin.ts';
import {
  applyThermalCapToProfile,
  BoundedTaskQueue,
  PublicCommandRateLimiter,
  resolveBatteryModeProfile,
  RuntimeLatencyTracker,
  sanitizeBatteryMode,
  type PublicCommandTier,
} from './runtimePerformance.ts';
import { SecretCrypto } from './secretCrypto.ts';
import {
  captureAndroidHostLocationOnDemand,
  getAndroidHostLocationStatus,
  isAndroidEmbeddedRuntime,
} from './nativeCommandRunner.ts';
import { StickerPlugin } from './stickerPlugin.ts';
import {
  executeRvoCommand,
  isRvoCommand,
  RVO_CACHE_MAX_AGE_MS,
  shouldEmitRvoIngressDiagnostic,
  unwrapViewOnceMessage,
} from './rvoService.ts';
import { hashRvoIdentifier } from './rvoDiagnostics.ts';
import { StudioArchiveStore } from './studioArchive.ts';
import {
  buildSafeStoryKey,
  createStoryTraceId,
  formatStoryTraceLog,
  hasViewOnceContainerOrFlag,
  normalizeStoryMessageId,
  StoryAndMediaHandler,
  StoryPriorityQueue,
} from './storyHandler.ts';
import {
  ensureTempRoot,
  prepareBaileysMediaTempEnvironment,
  registerTempFallbackRoot,
  withScopedBaileysTempWorkspace,
  wrapBaileysSocketMediaTemp,
} from './tempDirectoryManager.ts';
import type { CoreTelemetryBus } from './telemetryEventBus.ts';
import {
  extractInteractiveSelection,
  WhatsAppInteractiveUiManager,
  type InteractiveDeliveryAckResult,
} from './whatsappInteractiveUi.ts';
import {
  NATIVE_QUICK_REPLY_TEST_BODY,
  NativeQuickReplyTestController,
  type QuickReplySendOutcome,
} from './nativeQuickReplyTest.ts';
import { NativePollMenuController } from './nativePollMenu.ts';
import type {
  AnalyticsSnapshot,
  AndroidThermalStatus,
  AuditExecutionStatus,
  AuthSessionStatus,
  AutoReadStoryConfig,
  BackupRecord,
  BatteryMode,
  BotActivityStats,
  BotConnectionState,
  BotDesiredState,
  BotLogCategory,
  BotLogEntry,
  BotLogSeverity,
  BotRuntimeInfo,
  BotRuntimeLifecycleState,
  BroadcastJob,
  CapturedStatusMedia,
  CommandExecutionResult,
  ConfigProfile,
  ConnectionHistoryEvent,
  ConnectionNetworkState,
  ConnectionSessionState,
  ContactMonitorEntry,
  PaginatedContactsQuery,
  PaginatedContactsResponse,
  PaginatedMediaQuery,
  PaginatedMediaResponse,
  DetailedRuntimeState,
  ForwardTargetEndpoint,
  ForwardTargetMode,
  ForwardingSnapshot,
  GroupManagementCenterSnapshot,
  GroupProtectionSettings,
  ImageHostingProviderId,
  ImageHostingPublicSettings,
  KeywordAlertRule,
  MessageTemplateItem,
  NewsletterAutoFollowSnapshot,
  PdfGenerationRecord,
  PluginConfigBackupSnapshot,
  PluginRegistrySnapshot,
  PostStoryPayload,
  PostStoryResult,
  PriorityContactEntry,
  PrivateForwardContactRuleMode,
  PrivateForwarderSnapshot,
  PrivateForwardMediaFilter,
  StudioConversationSummary,
  StudioConversationsResponse,
  StudioFilterCategory,
  StudioMediaArchiveSettings,
  StudioMediaCleanupApprovalResponse,
  StudioMediaStorageStats,
  StudioStorageCleanupPreview,
  StudioMessagesResponse,
  StudioRetentionPolicy,
  QrGenerationRecord,
  QrLifecycleStatus,
  ReconnectRecoveryStatus,
  RuntimeBackpressurePolicy,
  RuntimePowerThermalSnapshot,
  RuntimeQueueAccountStats,
  SecurityAuditLog,
  ServerAutoResponderRule,
  ServerPluginSnapshot,
  ServerScheduledTask,
  StickerAudioAspectRatio,
  StickerAudioMode,
  StickerAudioQuality,
  StickerAudioRecord,
  SyncedContact,
  SystemMonitorSnapshot,
  SystemReliabilityReport,
  ThermalState,
  UnifiedConnectionState,
  WebhookDeliveryLog,
  WebhookEndpoint,
  WhatsAppPrivacySettings,
  WhatsAppPrivacyStatusSnapshot,
  WhatsAppPrivacySyncSettingResult,
  AiAssistMode,
  AiWorkflowDraftPreview,
  AutomationAction,
  AutomationCondition,
  AutomationConditionLogic,
  AutomationSnapshot,
  AutomationTriggerType,
  AutomationWorkflow,
  AutomationWorkflowBranch,
  RuntimeIntelligenceDiagnosticReport,
} from './types.ts';

export const CUYARA_SOURCE_REPO = 'https://github.com/itsmecuya/CUYARA-Core';
export const BAILEYS_LOCKED_VERSION = '7.0.2';
const QR_EXPIRY_WINDOW_MS = 60_000;
const FALLBACK_WA_VERSION: WAVersion = [2, 3000, 1056491763];

type StartIntent = 'AUTO' | 'QR' | 'QR_REFRESH' | 'PAIRING_CODE' | 'RECONNECT';

export interface RuntimeEventSubscribers {
  onStatus: (info: BotRuntimeInfo) => void;
  onQr: (qrData: string | null) => void;
  onLog: (entry: BotLogEntry) => void;
}

export type DeviceContextState = PersistedDeviceContextState;

export interface WhatsAppBotRuntimeOptions {
  botId?: string;
  botLabel?: string;
  botEnabled?: boolean;
  authNamespace?: string;
  initialDefaults?: Partial<AutoReadStoryConfig>;
  sharedForwardedDedup?: Set<string>;
  sharedSecretCrypto?: SecretCrypto;
  sharedAiSettings?: AiSettingsManager;
  sharedPluginStore?: PluginStoreManager;
  sharedRootDir?: string;
  getDeviceLocationLabel?: () => string;
  getSharedDeviceContext?: () => DeviceContextState;
  updateSharedDeviceContext?: (patch: DeviceContextUpdatePayload) => DeviceContextState;
  telemetryBus?: CoreTelemetryBus;
  sharedIncidentTraceStore?: IncidentTraceStore;
  getSanitizedDiagnosticReport?: () => RuntimeIntelligenceDiagnosticReport | null;
  socketHealthProbe?: (sock: WASocket) => Promise<boolean>;
  networkConnectivityProbe?: () => Promise<boolean>;
  createSocket?: (config: Parameters<typeof makeWASocket>[0]) => WASocket;
  pairingHandshakeTimeoutMs?: number;
  pairingCodeRequestTimeoutMs?: number;
  connectingTimeoutMs?: number;
  interactiveAckTimeoutMs?: number;
  quickReplyAckTimeoutMs?: number;
}

export class PairingCodeInProgressError extends Error {
  readonly code = 'PAIRING_IN_PROGRESS';
  constructor(message: string) {
    super(message);
    this.name = 'PairingCodeInProgressError';
  }
}

const PAIRING_HANDSHAKE_TIMEOUT_MS = 28_000;
const PAIRING_CODE_REQUEST_TIMEOUT_MS = 25_000;
const CONNECTING_HANDSHAKE_TIMEOUT_MS = 45_000;

function formatDisconnectReasonLabel(statusCode: number | undefined): string {
  if (typeof statusCode !== 'number') return 'unknown';
  const enumMap = DisconnectReason as unknown as Record<number, string | undefined>;
  const name = enumMap[statusCode];
  return typeof name === 'string' && name.length > 0
    ? `${name} (${statusCode})`
    : `code_${statusCode}`;
}

function formatPairingCodeDisplay(code: string): string {
  const clean = code.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
  if (clean.length === 8) {
    return `${clean.slice(0, 4)}-${clean.slice(4, 8)}`;
  }
  return clean;
}

const VALID_WORKFLOW_TRIGGERS = new Set<AutomationTriggerType>([
  'INCOMING_MESSAGE',
  'OUTGOING_MESSAGE',
  'PRIORITY_CONTACT',
  'STORY_DETECTED',
  'MEDIA_RECEIVED',
  'KEYWORD_MATCH',
  'MESSAGE_DELETED',
  'MESSAGE_EDITED',
  'SCHEDULE_TICK',
  'GROUP_EVENT',
  'PLUGIN_EVENT',
]);

type ConditionField = AutomationCondition['field'];
type ConditionOperator = AutomationCondition['operator'];
type WorkflowActionType = AutomationAction['type'];

const VALID_CONDITION_FIELDS = new Set<ConditionField>([
  'sender',
  'groupJid',
  'messageType',
  'keyword',
  'timeWindow',
  'isPriority',
  'pluginActive',
]);

const VALID_CONDITION_OPERATORS = new Set<ConditionOperator>([
  'equals',
  'contains',
  'matches',
  'inRange',
  'isTrue',
]);

const VALID_ACTION_TYPES = new Set<WorkflowActionType>([
  'SEND_MESSAGE',
  'FORWARD_MESSAGE',
  'DOWNLOAD_MEDIA',
  'SAVE_MEDIA',
  'CREATE_NOTIFICATION',
  'RUN_PLUGIN',
  'RUN_AUTO_RESPONDER',
  'DELAY',
  'CREATE_FILE',
  'CALL_WEBHOOK',
]);

const RISKY_ACTION_TYPES = new Set<WorkflowActionType>([
  'CALL_WEBHOOK',
  'CREATE_FILE',
  'RUN_PLUGIN',
]);

function sanitizeConditionList(rawList: unknown): {
  items: AutomationCondition[];
  errors: string[];
} {
  const items: AutomationCondition[] = [];
  const errors: string[] = [];
  if (!Array.isArray(rawList)) return { items, errors };
  for (let i = 0; i < Math.min(rawList.length, 10); i += 1) {
    const raw = (rawList[i] ?? {}) as Partial<AutomationCondition>;
    const field = VALID_CONDITION_FIELDS.has(raw.field as ConditionField)
      ? (raw.field as ConditionField)
      : null;
    const operator = VALID_CONDITION_OPERATORS.has(raw.operator as ConditionOperator)
      ? (raw.operator as ConditionOperator)
      : null;
    if (!field || !operator) {
      errors.push(`Kondisi #${i + 1} memiliki field/operator tidak valid.`);
      continue;
    }
    items.push({
      field,
      operator,
      value: String(raw.value ?? '').slice(0, 300),
    });
  }
  return { items, errors };
}

function sanitizeActionList(rawList: unknown, labelPrefix: string): {
  items: AutomationAction[];
  errors: string[];
  risky: string[];
} {
  const items: AutomationAction[] = [];
  const errors: string[] = [];
  const risky: string[] = [];
  if (!Array.isArray(rawList)) return { items, errors, risky };
  for (let i = 0; i < Math.min(rawList.length, 8); i += 1) {
    const raw = (rawList[i] ?? {}) as Partial<AutomationAction>;
    const type = VALID_ACTION_TYPES.has(raw.type as WorkflowActionType)
      ? (raw.type as WorkflowActionType)
      : null;
    if (!type) {
      errors.push(`${labelPrefix} action #${i + 1} bertipe tidak valid.`);
      continue;
    }
    if (RISKY_ACTION_TYPES.has(type) && !risky.includes(type)) {
      risky.push(type);
    }
    items.push({
      type,
      target: typeof raw.target === 'string' ? raw.target.slice(0, 240) : undefined,
      template: typeof raw.template === 'string' ? raw.template.slice(0, 1200) : undefined,
      delayMs: typeof raw.delayMs === 'number' && Number.isFinite(raw.delayMs) ? Math.max(0, Math.round(raw.delayMs)) : undefined,
      pluginId: typeof raw.pluginId === 'string' ? raw.pluginId.slice(0, 80) : undefined,
      webhookId: typeof raw.webhookId === 'string' ? raw.webhookId.slice(0, 80) : undefined,
    });
  }
  return { items, errors, risky };
}

export function validateWorkflowDraft(
  rawDraft: unknown,
  fallbackPrompt = ''
): AiWorkflowDraftPreview {
  const input = (rawDraft && typeof rawDraft === 'object' ? rawDraft : {}) as Record<string, unknown>;
  const validationErrors: string[] = [];
  const warnings: string[] = [];
  const riskyActions: string[] = [];

  const rawTrigger = String(input.trigger ?? '').trim().toUpperCase();
  const trigger: AutomationTriggerType = VALID_WORKFLOW_TRIGGERS.has(rawTrigger as AutomationTriggerType)
    ? (rawTrigger as AutomationTriggerType)
    : 'KEYWORD_MATCH';
  if (!VALID_WORKFLOW_TRIGGERS.has(rawTrigger as AutomationTriggerType)) {
    validationErrors.push(`Trigger "${rawTrigger || '(kosong)'}" tidak dikenal; fallback ke KEYWORD_MATCH.`);
  }

  const condResult = sanitizeConditionList(input.conditions);
  validationErrors.push(...condResult.errors);

  const actResult = sanitizeActionList(input.actions, 'THEN');
  validationErrors.push(...actResult.errors);
  for (const r of actResult.risky) {
    if (!riskyActions.includes(r)) riskyActions.push(r);
  }

  const elseActResult = sanitizeActionList(input.elseActions, 'ELSE');
  validationErrors.push(...elseActResult.errors);
  for (const r of elseActResult.risky) {
    if (!riskyActions.includes(r)) riskyActions.push(r);
  }

  const branches: AutomationWorkflowBranch[] = [];
  if (Array.isArray(input.branches)) {
    for (let i = 0; i < Math.min(input.branches.length, 4); i += 1) {
      const rawBr = (input.branches[i] ?? {}) as Record<string, unknown>;
      const brCond = sanitizeConditionList(rawBr.conditions);
      const brAct = sanitizeActionList(rawBr.actions, `ELSE-IF #${i + 1}`);
      validationErrors.push(...brCond.errors, ...brAct.errors);
      for (const r of brAct.risky) {
        if (!riskyActions.includes(r)) riskyActions.push(r);
      }
      if (brAct.items.length > 0) {
        branches.push({
          id: typeof rawBr.id === 'string' && rawBr.id.trim() ? rawBr.id.trim() : `br_${i + 1}`,
          label: String(rawBr.label ?? `Cabang ${i + 1}`).slice(0, 60),
          conditionLogic: rawBr.conditionLogic === 'ANY' ? 'ANY' : 'ALL',
          conditions: brCond.items,
          actions: brAct.items,
        });
      }
    }
  }

  if (actResult.items.length === 0) {
    validationErrors.push('Minimal harus ada 1 action valid pada cabang THEN.');
  }
  if (trigger === 'INCOMING_MESSAGE' && condResult.items.length === 0) {
    warnings.push('Trigger INCOMING_MESSAGE tanpa kondisi akan berjalan untuk seluruh chat masuk.');
  }
  if (riskyActions.length > 0) {
    warnings.push(`Aksi berisiko terdeteksi (${riskyActions.join(', ')}). Tinjau target sebelum mengaktifkan.`);
  }

  const conditionLogic: AutomationConditionLogic =
    input.conditionLogic === 'ANY' ? 'ANY' : 'ALL';
  const scheduleIntervalMinutes =
    trigger === 'SCHEDULE_TICK'
      ? Math.max(1, Math.min(1440, Number(input.scheduleIntervalMinutes) || 15))
      : undefined;

  const workflow: AiWorkflowDraftPreview['workflow'] = {
    name: String(input.name ?? '').trim().slice(0, 80) || 'AI Draft Workflow',
    description:
      String(input.description ?? '').trim().slice(0, 240) ||
      (fallbackPrompt ? `Dibuat AI dari prompt: ${fallbackPrompt.slice(0, 120)}` : 'Draf workflow otomatis dari AI Assistant'),
    enabled: false,
    trigger,
    conditionLogic,
    conditions: condResult.items,
    branches,
    elseActions: elseActResult.items,
    actions: actResult.items,
    priority: Math.max(1, Math.min(100, Math.round(Number(input.priority) || 50))),
    maxRetries: Math.max(0, Math.min(3, Math.round(Number(input.maxRetries) || 0))),
    timeoutMs: Math.max(1000, Math.min(30_000, Math.round(Number(input.timeoutMs) || 8000))),
    scheduleIntervalMinutes,
  };

  return {
    workflow,
    validationOk: validationErrors.length === 0,
    validationErrors,
    warnings,
    requiresApproval: true,
    riskyActions,
    summary:
      String(input.summary ?? '').trim().slice(0, 280) ||
      `${workflow.name}: ${workflow.trigger} (${workflow.conditions.length} kondisi) -> ${workflow.actions.map((a) => a.type).join(' + ') || 'No action'}`,
  };
}

const STICKER_COMMANDS = new Set([
  's',
  'sticker',
  'stiker',
  'toimg',
  'brat',
  'bratgreen',
  'bratvideo',
  'bratvid',
  'stickeraudio',
  'stikeraudio',
  'sa',
]);

export interface ResolvedMessageAccessContext {
  isOwner: boolean;
  senderDigits: string;
  matchedOwnerReason: 'FROM_ME' | 'PAIRED_DEVICE' | 'NON_OWNER';
}

export async function resolveMessageAccessContext(
  sock: WASocket | null | undefined,
  msg: WAMessage
): Promise<ResolvedMessageAccessContext> {
  if (msg.key.fromMe) {
    const quickDigits = extractCandidateDigits(msg.key)[0] || '';
    return { isOwner: true, senderDigits: quickDigits, matchedOwnerReason: 'FROM_ME' };
  }

  const identity = await resolveKeyIdentity(sock, msg.key);
  const senderDigits = identity.digits[0] || '';

  const ownerJids = [sock?.user?.id, sock?.user?.lid]
    .filter((j): j is string => Boolean(j))
    .map((j) => jidNormalizedUser(j));
  const ownerDigits = ownerJids.map((j) => extractJidDigits(j)).filter((d) => d.length >= 6);

  if (identity.digits.some((d) => ownerDigits.includes(d))) {
    return { isOwner: true, senderDigits, matchedOwnerReason: 'PAIRED_DEVICE' };
  }

  const allSenderJids = [...identity.pnJids, ...identity.lidJids].map((j) => jidNormalizedUser(j));
  const matchesOwnerJid = allSenderJids.some((sj) =>
    ownerJids.some((oj) => sj === oj || areJidsSameUser(sj, oj))
  );
  if (matchesOwnerJid) {
    return { isOwner: true, senderDigits, matchedOwnerReason: 'PAIRED_DEVICE' };
  }

  return { isOwner: false, senderDigits, matchedOwnerReason: 'NON_OWNER' };
}

export class WhatsAppBotRuntime {
  private readonly botId: string;
  private botLabel: string;
  private botEnabled: boolean;
  private readonly sharedForwardedDedup?: Set<string>;
  private readonly storageRootDir: string;
  private readonly configManager: ConfigManager;
  private readonly authManager: AuthSessionManager;
  private readonly contactManager: ContactManager;
  private readonly logger: StructuredBotLogger;
  private readonly storyHandler: StoryAndMediaHandler;
  private readonly studioArchive: StudioArchiveStore;
  private readonly messageMonitor: MessageMonitor;
  private readonly stickerPlugin: StickerPlugin;
  private readonly pluginManager: PluginManager;
  private readonly openPluginHost: OpenPluginHost;
  private readonly forwardingRouter: ForwardingRouter;
  private readonly privateChatForwarder: PrivateChatForwarder;
  private readonly priorityDirectory: PriorityDirectory;
  private readonly keywordAlerts: KeywordAlertManager;
  private readonly contactMonitor: ContactMonitorManager;
  private readonly groupManager: GroupManager;
  private readonly groupAutomation: GroupAutomationManager;
  private readonly smartResponder: SmartResponderManager;
  private readonly webhookManager: WebhookManager;
  private readonly templateProfileBroadcast: TemplateProfileBroadcastManager;
  private readonly backupManager: BackupManager;
  private readonly securityAudit: SecurityAuditManager;
  private readonly systemMonitor: SystemMonitorService;
  private readonly mediaEngine: MediaEngine;
  private readonly qrPdfPlugin: QrPdfPlugin;
  private readonly assetConfigManager: AssetConfigManager;
  private readonly interactiveUi: WhatsAppInteractiveUiManager;
  private readonly nativeQuickReplyTest: NativeQuickReplyTestController;
  private readonly nativePollMenu: NativePollMenuController;
  private lastQuickReplyTestOutcome: QuickReplySendOutcome | null = null;
  private readonly automationEngine: AutomationEngine;
  private readonly commandHandler: CommandHandler;
  private readonly secretCrypto: SecretCrypto;
  private readonly aiSettingsManager: AiSettingsManager;
  private readonly pluginStoreManager: PluginStoreManager;
  private readonly newsletterAutoFollow: NewsletterAutoFollowManager;
  private readonly connectionNotifier: ConnectionNotifier;
  private readonly opsToolkit: OpsToolkitManager;
  private readonly geminiAutoReply: GeminiAutoReplyManager;
  private readonly personalReminderTodo: PersonalReminderTodoManager;
  private readonly personalVault: PersonalVaultManager;
  private readonly lifecyclePath: string;
  private readonly groupAdminCache = new Map<string, { admins: Set<string>; fetchedAtMs: number }>();
  private readonly deviceContextPath: string;
  private readonly externalLocationLabelGetter?: () => string;
  private readonly externalDeviceContextGetter?: () => DeviceContextState;
  private readonly externalDeviceContextUpdater?: (
    patch: DeviceContextUpdatePayload
  ) => DeviceContextState;
  private lanDashboardGetter: (() => LanDashboardController | null) | null = null;
  private ownerSecurityGetter: (() => LocalOwnerSecurityManager | null) | null = null;
  private remoteControlGetter: (() => RemoteControlManager | null) | null = null;
  private deviceContextState: DeviceContextState;
  private schedulerTicker: ReturnType<typeof setTimeout> | null = null;
  private schedulerTickInFlight = false;
  private runtimeShuttingDown = false;
  private readonly storyQueue = new StoryPriorityQueue(2);
  private readonly mediaCommandQueue = new BoundedTaskQueue({
    name: 'media',
    concurrency: 2,
    maxQueueSize: 40,
    yieldBeforeStart: true,
    defaultTimeoutMs: 120_000,
    maxConsecutivePriority: 4,
    backlogThreshold: 8,
  });
  private readonly backgroundTaskQueue = new BoundedTaskQueue({
    name: 'background',
    concurrency: 3,
    maxQueueSize: 200,
    yieldBeforeStart: true,
    defaultTimeoutMs: 45_000,
    maxConsecutivePriority: 4,
    backlogThreshold: 20,
  });
  private readonly aiReplyQueue = new BoundedTaskQueue({
    name: 'ai-reply',
    concurrency: 3,
    maxQueueSize: 50,
    yieldBeforeStart: false,
    defaultTimeoutMs: 45_000,
    maxConsecutivePriority: 4,
    backlogThreshold: 10,
  });
  private backpressurePolicy: RuntimeBackpressurePolicy | null = null;
  private attachedListenersCount = 0;
  private readonly latencyTracker = new RuntimeLatencyTracker(120);
  private readonly publicCommandRateLimiter = new PublicCommandRateLimiter();
  private deferredStoryDownloads = 0;
  private powerThermalSnapshot: RuntimePowerThermalSnapshot = {
    batteryMode: 'BALANCED',
    thermalState: 'NORMAL',
    thermalThrottled: false,
    nonEssentialPaused: false,
    backpressureLevel: 'NORMAL',
    backpressurePaused: false,
    schedulerIntervalMs: 15_000,
    effectiveConcurrency: {
      story: 2,
      media: 2,
      background: 3,
      aiReply: 3,
    },
    deferredBackgroundTasks: 0,
    deferredStoryDownloads: 0,
    lastBatteryPercent: null,
    lastTemperatureC: null,
    isCharging: null,
    androidThermalStatus: 'UNKNOWN',
    lastTransitionAtMs: Date.now(),
    reason: 'Mode seimbang standar',
  };

  private readonly silentBaileysLogger = pino({ level: 'silent' });
  private readonly statusListeners = new Set<(info: BotRuntimeInfo) => void>();
  private readonly qrListeners = new Set<(qrData: string | null) => void>();

  private privacyPendingSync = false;
  private privacyLastSyncedAtMs: number | null = null;
  private privacyLastSyncError: string | null = null;
  private readonly socketHealthProbe: (sock: WASocket) => Promise<boolean>;
  private readonly networkConnectivityProbe: () => Promise<boolean>;
  private readonly socketFactory: (config: Parameters<typeof makeWASocket>[0]) => WASocket;
  private readonly pairingHandshakeTimeoutMs: number;
  private readonly pairingCodeRequestTimeoutMs: number;
  private readonly connectingTimeoutMs: number;
  private readonly interactiveAckTimeoutMs: number;
  private readonly outgoingDeliveryAcks = new Map<
    string,
    {
      serverAckReceived: boolean;
      deliveryAckReceived: boolean;
      errorCode?: string;
      status?: number;
      updatedAtMs: number;
    }
  >();
  private readonly outgoingAckWaiters = new Map<string, Set<() => void>>();

  private activeSocket: WASocket | null = null;
  private socketEpoch = 0;
  private credsOwnerEpoch = 0;
  private activeCredsSaveChain: Promise<void> = Promise.resolve();
  private pendingCredsSavesCount = 0;
  private pairingRequestInFlight: Promise<string> | null = null;
  private pairingCodeIssuedEpoch: number | null = null;
  private pairingSocketPendingCode = false;
  private stoppedByUser = true;
  private desiredState: BotDesiredState = 'STOPPED';
  private runtimeState: BotRuntimeLifecycleState = 'STOPPED';
  private messageListenerAttached = false;
  private operationalReadyAtMs: number | null = null;
  private readonly pendingDecryptionStories = new Map<
    string,
    { traceId: string; isPriority: boolean; createdAtMs: number }
  >();
  private readonly boundSocketEpochs = new WeakMap<object, number>();
  private readonly runtimeInstanceId = String(process.env.CUYARA_RUNTIME_INSTANCE_ID ?? '').trim() || undefined;
  private openingInFlight: Promise<void> | null = null;
  private networkRecoveryInFlight: Promise<'RECONNECTED' | 'HEALTHY' | 'SKIPPED'> | null = null;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private qrExpiryTimer: ReturnType<typeof setTimeout> | null = null;
  private stableConnectionTimer: ReturnType<typeof setTimeout> | null = null;
  private connectingTimeoutTimer: ReturnType<typeof setTimeout> | null = null;
  private connectingStartedAtMs: number | null = null;
  private reconnectAttempts = 0;
  private readonly maxReconnectAttempts = 12;
  private reconnectRecoveryStatus: ReconnectRecoveryStatus = 'IDLE';
  private networkOnline: boolean | null = null;
  private networkTransport = 'UNKNOWN';
  private currentRetryDelayMs: number | null = null;
  private nextRetryAtMs: number | null = null;
  private recoveryResult: string | null = null;
  private lastReconnectReason: string | null = null;
  private lastDisconnectedAtMs: number | null = null;
  private lastRecoveredAtMs: number | null = null;
  private lastSuccessfulConnectionAtMs: number | null = null;
  private lastDisconnectReason: string | null = null;
  private bootRecoveryStatus = 'IDLE';
  private lastRecoveryCause: RecoveryCauseLabel | null = null;
  private pendingStartupRecoveryCause: 'App Restart' | 'Device Reboot' | null = null;
  private sameProcessDisconnectObserved = false;
  private sessionEverConnected = false;
  private currentSocketInitialPairing = false;
  private pendingDisconnectAtForRecoveryMs: number | null = null;
  private slowHandlersCount = 0;
  private readonly inFlightRvoKeys = new Set<string>();
  private privacyRemoteState: WhatsAppPrivacyStatusSnapshot['remoteServerSettings'] = {
    lastSeen: null,
    online: null,
    readReceipts: null,
    profilePicture: null,
    status: null,
    fetchedAtMs: null,
  };

  private connectionState: BotConnectionState = 'DISCONNECTED';
  private detailedState: DetailedRuntimeState = 'idle';
  private qrStatus: QrLifecycleStatus = 'none';
  private qrUpdatedAtMs: number | null = null;
  private qrExpiresAtMs: number | null = null;
  private connectedSinceMs: number | null = null;
  private lastQrData: string | null = null;
  private lastPairingCode: string | null = null;
  private connectedPhone: string | null = null;
  private connectedName: string | null = null;
  private connectedJid: string | null = null;
  private lastError: string | null = null;
  private lastUpdatedAtMs = Date.now();
  private lastConfigUpdatedAtMs = Date.now();
  private readonly telemetryBus?: CoreTelemetryBus;
  private readonly incidentTraceStore: IncidentTraceStore;
  private readonly ownsIncidentTraceStore: boolean;
  private readonly getSanitizedDiagnosticReport?: () => RuntimeIntelligenceDiagnosticReport | null;
  private readonly connectionHistory: ConnectionHistoryEvent[] = [];
  private lastRecordedHistoryState: BotConnectionState | null = null;

  private stats: BotActivityStats = {
    storiesRead: 0,
    storiesLiked: 0,
    mediaDownloaded: 0,
    viewOnceCaptured: 0,
    callsRejected: 0,
    groupKicks: 0,
    storiesPosted: 0,
    deletedCaptured: 0,
    editedCaptured: 0,
    priorityForwarded: 0,
    stickersCreated: 0,
    autoRepliesSent: 0,
    scheduledExecuted: 0,
    messagesIn: 0,
    messagesOut: 0,
  };

  constructor(
    storageRootDir = process.env.BOT_STORAGE_DIR || path.resolve(process.cwd(), 'data', 'core'),
    options?: WhatsAppBotRuntimeOptions
  ) {
    this.botId = (options?.botId || 'default').replace(/[^a-zA-Z0-9_-]/g, '_') || 'default';
    this.botLabel = (options?.botLabel || (this.botId === 'default' ? 'Bot Utama' : this.botId)).trim();
    this.botEnabled = options?.botEnabled ?? true;
    this.sharedForwardedDedup = options?.sharedForwardedDedup;
    this.telemetryBus = options?.telemetryBus;
    this.getSanitizedDiagnosticReport = options?.getSanitizedDiagnosticReport;
    this.storageRootDir = path.resolve(storageRootDir);
    if (options?.sharedIncidentTraceStore) {
      this.incidentTraceStore = options.sharedIncidentTraceStore;
      this.ownsIncidentTraceStore = false;
    } else {
      this.incidentTraceStore = new IncidentTraceStore(this.storageRootDir, {
        telemetryBus: this.telemetryBus,
      });
      this.ownsIncidentTraceStore = true;
    }
    registerTempFallbackRoot(this.storageRootDir);
    this.configManager = new ConfigManager(this.storageRootDir, options?.initialDefaults);
    const authNs =
      options?.authNamespace ??
      (this.botId === 'default' ? process.env.SESSION_NAMESPACE || 'default' : 'default');
    this.authManager = new AuthSessionManager(this.storageRootDir, authNs);
    this.contactManager = new ContactManager(this.storageRootDir);
    this.logger = new StructuredBotLogger(300, {
      botId: this.botId,
      botLabel: this.botLabel,
    });
    this.newsletterAutoFollow = new NewsletterAutoFollowManager(this.storageRootDir);
    this.externalLocationLabelGetter = options?.getDeviceLocationLabel;
    this.externalDeviceContextGetter = options?.getSharedDeviceContext;
    this.externalDeviceContextUpdater = options?.updateSharedDeviceContext;
    this.deviceContextPath = resolveSafeSubpath(this.storageRootDir, 'device-context.json');
    this.deviceContextState = this.loadDeviceContextState();

    const patchStats = (updater: (prev: BotActivityStats) => BotActivityStats) => {
      this.stats = updater(this.stats);
      this.emitStatusUpdate();
    };
    const rememberSentId = (id: string | undefined | null) => {
      this.commandHandler.rememberBotSentId(id);
    };

    this.forwardingRouter = new ForwardingRouter(this.storageRootDir, this.configManager, this.logger, {
      botId: this.botId,
    });
    this.privateChatForwarder = new PrivateChatForwarder(
      this.storageRootDir,
      this.configManager,
      this.logger,
      {
        botId: this.botId,
        botLabel: this.botLabel,
        rememberSentId,
        isBotOwnMessageId: (id) => this.commandHandler.isBotOwnMessageId(id),
        patchStats,
        resolveFallbackDestination: (sock) =>
          this.forwardingRouter.resolveDestination(sock, {
            pluginId: 'private-forwarder',
            category: 'PRIVATE_CHAT',
          }).jid,
      }
    );
    this.priorityDirectory = new PriorityDirectory(this.storageRootDir, this.configManager);
    this.keywordAlerts = new KeywordAlertManager(this.storageRootDir);
    this.contactMonitor = new ContactMonitorManager(this.storageRootDir);
    this.groupManager = new GroupManager(this.storageRootDir, this.logger);
    this.groupAutomation = new GroupAutomationManager({
      storageRootDir: this.storageRootDir,
      botId: this.botId,
      botLabel: this.botLabel,
      configManager: this.configManager,
      groupManager: this.groupManager,
      logger: this.logger,
    });
    this.smartResponder = new SmartResponderManager(this.storageRootDir, this.logger);
    this.opsToolkit = new OpsToolkitManager(this.storageRootDir, this.logger);
    this.secretCrypto = options?.sharedSecretCrypto ?? new SecretCrypto(this.storageRootDir);
    this.aiSettingsManager =
      options?.sharedAiSettings ??
      new AiSettingsManager(this.storageRootDir, this.secretCrypto, this.logger);
    this.geminiAutoReply = new GeminiAutoReplyManager(
      this.storageRootDir,
      this.logger,
      undefined,
      {
        getGeminiConfig: () => this.aiSettingsManager.resolveGeminiConfig(),
        onGeminiResult: (ok, code, msg) =>
          this.aiSettingsManager.recordGeminiRuntimeResult(ok, code, msg),
      }
    );
    this.socketHealthProbe =
      options?.socketHealthProbe ?? ((sock) => this.defaultSocketHealthProbe(sock));
    this.networkConnectivityProbe =
      options?.networkConnectivityProbe ?? (() => this.defaultNetworkConnectivityProbe());
    this.socketFactory = options?.createSocket ?? makeWASocket;
    this.pairingHandshakeTimeoutMs = Math.max(
      20,
      options?.pairingHandshakeTimeoutMs ?? PAIRING_HANDSHAKE_TIMEOUT_MS
    );
    this.pairingCodeRequestTimeoutMs = Math.max(
      20,
      options?.pairingCodeRequestTimeoutMs ?? PAIRING_CODE_REQUEST_TIMEOUT_MS
    );
    this.connectingTimeoutMs = Math.max(
      50,
      options?.connectingTimeoutMs ?? CONNECTING_HANDSHAKE_TIMEOUT_MS
    );
    this.interactiveAckTimeoutMs = Math.max(
      20,
      options?.interactiveAckTimeoutMs ?? 1500
    );
    this.lifecyclePath = resolveSafeSubpath(this.storageRootDir, 'runtime-lifecycle.json');
    const persistedLifecycle = this.loadPersistedLifecycle();
    this.stoppedByUser = persistedLifecycle.stoppedByUser;
    this.desiredState = persistedLifecycle.desiredState;
    this.lastSuccessfulConnectionAtMs = persistedLifecycle.lastSuccessfulConnectionAtMs;
    this.lastDisconnectedAtMs = persistedLifecycle.lastDisconnectedAtMs;
    this.lastDisconnectReason = persistedLifecycle.lastDisconnectReason;
    this.recoveryResult = persistedLifecycle.lastRecoveryResult;
    const hasSavedAtBoot = this.authManager.isRegisteredSession();
    this.sessionEverConnected = persistedLifecycle.sessionEverConnected || hasSavedAtBoot;

    const currentBootId = getKernelBootId();
    const envBootReason = String(process.env.CUYARA_BOOT_REASON ?? '').trim().toLowerCase();
    const envBootStatus = String(process.env.CUYARA_BOOT_RECOVERY_STATUS ?? '').trim();
    const isRebootDetected =
      envBootReason.includes('boot') ||
      (Boolean(currentBootId) &&
        Boolean(persistedLifecycle.bootId) &&
        persistedLifecycle.bootId !== currentBootId);

    if (isRebootDetected) {
      this.bootRecoveryStatus =
        envBootStatus ||
        (hasSavedAtBoot && !this.stoppedByUser && this.desiredState === 'STARTED'
          ? 'BOOT_RECOVERY_ACTIVE'
          : 'BOOT_SKIPPED_STOPPED');
    } else if (envBootStatus) {
      this.bootRecoveryStatus = envBootStatus;
    } else {
      this.bootRecoveryStatus = persistedLifecycle.bootRecoveryStatus || 'IDLE';
    }

    if (hasSavedAtBoot && !this.stoppedByUser && this.desiredState === 'STARTED') {
      this.reconnectRecoveryStatus = 'RESTORING_SESSION';
      if (isRebootDetected) {
        this.pendingStartupRecoveryCause = 'Device Reboot';
        this.pendingDisconnectAtForRecoveryMs =
          this.lastDisconnectedAtMs ?? this.lastSuccessfulConnectionAtMs ?? null;
      } else if (
        persistedLifecycle.sessionEverConnected ||
        persistedLifecycle.lastSuccessfulConnectionAtMs !== null ||
        persistedLifecycle.lastDisconnectedAtMs !== null
      ) {
        this.pendingStartupRecoveryCause = 'App Restart';
        this.pendingDisconnectAtForRecoveryMs =
          this.lastDisconnectedAtMs ?? this.lastSuccessfulConnectionAtMs ?? null;
      }
    } else if (this.stoppedByUser || this.desiredState === 'STOPPED') {
      this.reconnectRecoveryStatus = 'STOPPED';
      this.lastError = null;
    }

    this.runtimeState = 'STOPPED';
    this.templateProfileBroadcast = new TemplateProfileBroadcastManager(
      this.storageRootDir,
      this.configManager,
      this.logger
    );
    this.backupManager = new BackupManager(this.storageRootDir);
    this.securityAudit = new SecurityAuditManager(this.storageRootDir);
    this.systemMonitor = new SystemMonitorService(this.storageRootDir);
    try {
      ensureTempRoot({ feature: 'whatsapp-runtime-init' });
    } catch (tempErr) {
      this.logger.push(
        'WARN',
        'SYSTEM',
        `Inisialisasi direktori temp media menemui peringatan: ${
          tempErr instanceof Error ? tempErr.message : 'unknown'
        }`
      );
    }
    this.mediaEngine = new MediaEngine(this.storageRootDir, { botId: this.botId });
    this.pluginStoreManager = options?.sharedPluginStore ?? new PluginStoreManager();
    this.personalReminderTodo = new PersonalReminderTodoManager(
      this.storageRootDir,
      this.botId,
      this.logger
    );
    this.personalVault = new PersonalVaultManager(this.storageRootDir, this.botId, this.logger);
    this.webhookManager = new WebhookManager(this.storageRootDir, this.logger, () => {
      patchStats((prev) => ({
        ...prev,
        webhooksDispatched: (prev.webhooksDispatched ?? 0) + 1,
      }));
    });

    this.openPluginHost = new OpenPluginHost(
      this.storageRootDir,
      this.configManager,
      this.logger,
      undefined,
      {
        getBotStatus: () => ({
          connectionState: this.connectionState,
          connectedName: this.connectedName,
          coreVersion: CUYARA_CORE_VERSION,
        }),
        sendMessage: async (targetJid, text) => {
          if (!this.activeSocket || this.connectionState !== 'CONNECTED') {
            throw new Error('WhatsApp belum terhubung.');
          }
          const sent = await this.activeSocket.sendMessage(targetJid, { text });
          this.commandHandler.rememberBotSentId(sent?.key?.id);
          patchStats((prev) => ({ ...prev, messagesOut: (prev.messagesOut ?? 0) + 1 }));
        },
        telemetryBus: this.telemetryBus,
        botId: this.botId,
      }
    );
    void this.openPluginHost.initializeAll();

    this.qrPdfPlugin = new QrPdfPlugin(this.storageRootDir, this.logger, {
      botId: this.botId,
      patchStats,
      rememberSentId,
      secretCrypto: this.secretCrypto,
    });
    this.assetConfigManager = new AssetConfigManager({
      sharedRootDir: options?.sharedRootDir || this.storageRootDir,
      logger: this.logger,
      imageHostingService: this.qrPdfPlugin.getHostingService(),
    });
    this.interactiveUi = new WhatsAppInteractiveUiManager({
      assetConfigManager: this.assetConfigManager,
      rememberSentId,
      logger: this.logger,
    });
    this.nativeQuickReplyTest = new NativeQuickReplyTestController({
      storageRootDir: this.storageRootDir,
      botId: this.botId,
      logger: this.logger,
      rememberSentId,
      ackTimeoutMs: options?.quickReplyAckTimeoutMs ?? this.interactiveAckTimeoutMs,
    });
    this.nativePollMenu = new NativePollMenuController({
      storageRootDir: this.storageRootDir,
      botId: this.botId,
      logger: this.logger,
      rememberSentId,
    });

    this.automationEngine = new AutomationEngine(this.storageRootDir, this.configManager, this.logger, {
      patchStats,
      rememberSentId,
      isPluginActive: (pluginId) => {
        const rec = this.openPluginHost.getSnapshot().plugins.find((p) => p.id === pluginId);
        return Boolean(rec && rec.enabled && rec.status === 'ACTIVE');
      },
      dispatchWebhook: async (eventName, payload, webhookId) => {
        await this.webhookManager.dispatchEvent(eventName, payload, webhookId);
      },
      executePlugin: async (pluginIdOrCommand, wfCtx) => {
        const cleanCmd = pluginIdOrCommand.trim().toLowerCase();
        const extRes = await this.openPluginHost.executeExternalCommand(cleanCmd, {
          argsText: wfCtx.messageText || '',
          senderName: wfCtx.senderName || 'Workflow',
          remoteJid: wfCtx.remoteJid || '',
          source: 'DASHBOARD',
          isOwner: true,
        });
        if (extRes.handled) return extRes.output;
        await this.openPluginHost.dispatchHook('workflow:run', {
          target: pluginIdOrCommand,
          trigger: wfCtx.trigger,
          senderDigits: wfCtx.senderDigits,
          messageText: wfCtx.messageText,
        });
      },
      runAutoResponder: async (wfCtx) => {
        const evalRes = this.smartResponder.evaluateIncomingMessage({
          remoteJid: wfCtx.remoteJid || wfCtx.senderDigits || 'workflow',
          senderName: wfCtx.senderName || 'Kontak',
          text: wfCtx.messageText || '',
          isGroup: Boolean(wfCtx.remoteJid && wfCtx.remoteJid.endsWith('@g.us')),
          ownerMentionedInGroup: true,
        });
        return evalRes?.replyText ?? null;
      },
      saveMediaEvent: undefined,
      resolveForwardDestination: (sock) =>
        this.forwardingRouter.resolveDestination(sock, {
          pluginId: 'automation-workflow',
          category: 'AUTOMATION',
        }).jid,
      telemetryBus: this.telemetryBus,
      botId: this.botId,
    });

    const multiBotLabel = options?.sharedForwardedDedup ? this.botLabel : undefined;
    this.messageMonitor = new MessageMonitor(
      this.configManager,
      this.contactManager,
      this.logger,
      {
        storageRootDir: this.storageRootDir,
        botId: this.botId,
        botLabel: multiBotLabel,
        sharedForwardedDedup: this.sharedForwardedDedup,
        patchStats,
        rememberSentId,
        resolveDestination: (sock, ctx) => {
          const resolved = this.forwardingRouter.resolveDestination(sock, ctx);
          return resolved.jid;
        },
        getPriorityFlags: (digits) => this.priorityDirectory.getEntry(digits),
        isGroupAntiDeleteEnabled: (groupJid) =>
          this.groupAutomation.isFeatureEnabled('mod.antidelete', groupJid),
        onAntiDeleteCaptured: (entry) =>
          this.groupAutomation.recordAntiDeleteEvent({
            groupJid: entry.groupJid,
            groupSubject: entry.groupSubject,
            messageId: entry.messageId,
            senderJid: entry.senderJid,
            senderName: entry.senderName,
            contentPreview: entry.contentPreview,
            contentType: entry.contentType,
            deletedAtMs: entry.deletedAtMs,
          }),
        isStoryDestAlreadyHandledOrLocked: (msgId, destJid) =>
          this.storyHandler.isStoryDestAlreadyHandledOrLocked(msgId, destJid),
        recordStoryForwardOutcome: (params) =>
          this.storyHandler.markExternalStoryForwardOutcome(params),
      }
    );

    this.stickerPlugin = new StickerPlugin(
      this.logger,
      {
        botId: this.botId,
        patchStats,
        rememberSentId,
      },
      this.mediaEngine
    );

    this.pluginManager = new PluginManager(this.storageRootDir, this.logger, {
      botId: this.botId,
      patchStats,
      rememberSentId,
      postStory: (payload) => this.postStory(payload),
    });

    this.storyHandler = new StoryAndMediaHandler(
      this.storageRootDir,
      this.configManager,
      this.contactManager,
      this.logger,
      {
        botId: this.botId,
        botLabel: multiBotLabel,
        sharedForwardedDedup: this.sharedForwardedDedup,
        getStats: () => ({ ...this.stats }),
        patchStats,
        rememberSentId,
        shouldDeferStoryMedia: ({ isPriority }) => {
          // Prioritas hanya mengatur urutan antrean; story non-prioritas hanya ditunda sementara
          // saat overload benar-benar CRITICAL agar kondisi HIGH/SEVERE tidak menahan unduhan permanen.
          const criticalBackpressure = this.powerThermalSnapshot.backpressureLevel === 'CRITICAL';
          const criticalThermal = this.powerThermalSnapshot.thermalState === 'CRITICAL';
          if (!isPriority && (criticalBackpressure || criticalThermal)) {
            const reasons: string[] = [];
            if (criticalThermal) {
              reasons.push(`thermal=${this.powerThermalSnapshot.thermalState}`);
            }
            if (criticalBackpressure) {
              reasons.push(`backpressure=${this.powerThermalSnapshot.backpressureLevel ?? 'CRITICAL'}`);
            }
            return {
              defer: true,
              reason: reasons.join(', '),
            };
          }
          return { defer: false };
        },
        onStoryMediaDeferred: () => {
          this.deferredStoryDownloads += 1;
        },
        isSocketActive: (sock) =>
          !this.runtimeShuttingDown &&
          !this.stoppedByUser &&
          this.activeSocket === sock &&
          this.connectionState === 'CONNECTED',
        getActiveSocket: () =>
          !this.runtimeShuttingDown &&
          !this.stoppedByUser &&
          this.connectionState === 'CONNECTED'
            ? this.activeSocket
            : null,
        isRuntimeStoppedOrDisposed: () => this.runtimeShuttingDown || this.stoppedByUser,
        enqueueDeferredResume: (msgId, task) =>
          this.storyQueue
            .enqueue(({ signal }) => task(signal), false, {
              jobKey: `story-resume:${this.botId}:${msgId}`,
              traceStore: this.incidentTraceStore,
              botId: this.botId,
              botLabel: this.botLabel,
              jobType: 'STORY_PROCESS',
              stage: 'STORY_RESUME',
              failureSource: 'storyHandler',
              receivedAtMs: Date.now(),
            })
            .then(() => undefined),
        resolveDestination: (sock, ctx) => {
          const resolved = this.forwardingRouter.resolveDestination(sock, ctx);
          return resolved.jid;
        },
        onPriorityStory: (sock, msg, alreadyForwardedMedia, dispatchContext) =>
          this.messageMonitor.handlePriorityStory(
            sock,
            msg,
            alreadyForwardedMedia,
            dispatchContext
          ),
      }
    );

    this.studioArchive = new StudioArchiveStore(
      this.storageRootDir,
      this.configManager,
      this.contactManager,
      this.logger,
      {
        botId: this.botId,
        getCapturedMediaById: (id) => this.storyHandler.getCapturedMediaById(id),
        getAutoReadChatEnabled: () => this.groupAutomation.isFeatureEnabled('auto.read'),
        getGroupSubject: (groupJid) => this.studioArchive.getGroupSubject(groupJid),
        fullHistorySyncEnabled: false,
      }
    );

    this.commandHandler = new CommandHandler({
      botId: this.botId,
      configManager: this.configManager,
      contactManager: this.contactManager,
      pluginManager: this.pluginManager,
      openPluginHost: this.openPluginHost,
      forwardingRouter: this.forwardingRouter,
      priorityDirectory: this.priorityDirectory,
      keywordAlerts: this.keywordAlerts,
      contactMonitor: this.contactMonitor,
      groupManager: this.groupManager,
      groupAutomation: this.groupAutomation,
      backupManager: this.backupManager,
      securityAudit: this.securityAudit,
      qrPdfPlugin: this.qrPdfPlugin,
      aiSettingsManager: this.aiSettingsManager,
      personalReminderTodo: this.personalReminderTodo,
      personalVault: this.personalVault,
      logger: this.logger,
      getUptimeMs: () => (this.connectedSinceMs ? Date.now() - this.connectedSinceMs : 0),
      isConnected: () => this.connectionState === 'CONNECTED',
      postStory: (payload) => this.postStory(payload),
      createBackupNow: () => this.createBackupSnapshot().record,
      listJoinedGroups: async () => {
        if (!this.activeSocket || this.connectionState !== 'CONNECTED') return [];
        const entries = await resolveJoinedGroupsDirectory(this.activeSocket);
        return entries.map((g) => ({
          jid: g.transportJid,
          groupId: g.groupId,
          subject: g.subject,
          size: g.size,
          isAdmin: g.isAdmin,
          metadataStatus: g.metadataStatus,
        }));
      },
      getLanDashboardController: () => this.lanDashboardGetter?.() ?? null,
      getOwnerSecurityManager: () => this.ownerSecurityGetter?.() ?? null,
      getRemoteControlManager: () => this.remoteControlGetter?.() ?? null,
      getAssetConfigManager: () => this.assetConfigManager,
      getQuickReplyDiagnostics: () => ({
        ...this.nativeQuickReplyTest.getDiagnosticsSnapshot(),
        lastOutcome: this.lastQuickReplyTestOutcome
          ? {
              deliveryStatus: this.lastQuickReplyTestOutcome.deliveryStatus,
              stages: [...this.lastQuickReplyTestOutcome.stages],
              serverAckReceived: this.lastQuickReplyTestOutcome.serverAckReceived,
              deliveryAckReceived: this.lastQuickReplyTestOutcome.deliveryAckReceived,
              nackReceived: this.lastQuickReplyTestOutcome.nackReceived,
              nackErrorCode: this.lastQuickReplyTestOutcome.nackErrorCode,
              timedOut: this.lastQuickReplyTestOutcome.timedOut,
              fallbackCount: this.lastQuickReplyTestOutcome.fallbackCount,
              fallbackReason: this.lastQuickReplyTestOutcome.fallbackReason,
              realClientRenderVerified: this.lastQuickReplyTestOutcome.realClientRenderVerified,
            }
          : null,
      }),
      onConfigUpdated: () => {
        this.recomputePowerThermalPolicy('config_command');
        this.emitStatusUpdate();
      },
    });

    this.connectionNotifier = new ConnectionNotifier({
      storageRootDir: this.storageRootDir,
      sharedRootDir: options?.sharedRootDir || this.storageRootDir,
      logger: this.logger,
      rememberSentId,
      onMessageSent: () => {
        patchStats((prev) => ({ ...prev, messagesOut: (prev.messagesOut ?? 0) + 1 }));
      },
    });

    this.recomputePowerThermalPolicy('init');
    this.scheduleNextSchedulerTick();

    const hasSession = this.authManager.isRegisteredSession();
    this.logger.push(
      'INFO',
      'SYSTEM',
      `Runtime Node.js WA AGENT siap (v${CUYARA_CORE_VERSION} · Baileys ${BAILEYS_LOCKED_VERSION} · sessionExists=${String(hasSession)}).`
    );
  }

  private scheduleNextSchedulerTick(): void {
    if (this.runtimeShuttingDown) return;
    if (this.schedulerTicker) {
      clearTimeout(this.schedulerTicker);
      this.schedulerTicker = null;
    }
    const intervalMs = Math.max(10_000, this.powerThermalSnapshot.schedulerIntervalMs);
    this.schedulerTicker = setTimeout(() => {
      void this.runSchedulerTick();
    }, intervalMs);
    if (typeof (this.schedulerTicker as { unref?: () => void }).unref === 'function') {
      (this.schedulerTicker as { unref: () => void }).unref();
    }
  }

  private async runSchedulerTick(): Promise<void> {
    if (this.runtimeShuttingDown) return;
    if (this.schedulerTickInFlight) {
      this.scheduleNextSchedulerTick();
      return;
    }
    this.schedulerTickInFlight = true;
    try {
      if (this.connectionState === 'CONNECTED') {
        await Promise.allSettled([
          this.pluginManager.tickScheduler(this.activeSocket),
          this.automationEngine.tickScheduledWorkflows(this.activeSocket),
          this.tickGroupOpenCloseSchedule(),
          this.tickVisualWorkflowSchedule(),
          this.tickInteractiveReminders(),
          this.tickPersonalReminders(),
        ]);
      } else {
        await Promise.allSettled([
          this.automationEngine.tickScheduledWorkflows(null),
          this.tickPersonalReminders(),
        ]);
      }
    } finally {
      this.schedulerTickInFlight = false;
      if (!this.runtimeShuttingDown) {
        this.scheduleNextSchedulerTick();
      }
    }
  }

  private recomputePowerThermalPolicy(sourceEvent: string): void {
    const cfg = this.configManager.get();
    const batteryMode: BatteryMode = sanitizeBatteryMode(cfg.batteryMode);
    const lastHealth = this.opsToolkit.getSnapshot().lastDeviceHealth;
    const thermalState: ThermalState = lastHealth?.thermalState ?? 'NORMAL';
    const androidThermalStatus: AndroidThermalStatus = lastHealth?.thermalStatus ?? 'UNKNOWN';

    const baseProfile = resolveBatteryModeProfile(batteryMode);
    const thermalEffective = applyThermalCapToProfile(baseProfile, thermalState);
    const bp = this.backpressurePolicy;
    const effective = {
      story: bp ? Math.max(1, Math.min(thermalEffective.story, bp.concurrencyCaps.story)) : thermalEffective.story,
      media: bp ? Math.max(1, Math.min(thermalEffective.media, bp.concurrencyCaps.media)) : thermalEffective.media,
      background: bp
        ? Math.max(1, Math.min(thermalEffective.background, bp.concurrencyCaps.background))
        : thermalEffective.background,
      aiReply: bp
        ? Math.max(1, Math.min(thermalEffective.aiReply, bp.concurrencyCaps.aiReply))
        : thermalEffective.aiReply,
      schedulerIntervalMs: thermalEffective.schedulerIntervalMs,
      nonEssentialPaused: thermalEffective.nonEssentialPaused || Boolean(bp?.pauseNonEssential),
    };

    this.storyQueue.setConcurrency(effective.story);
    this.mediaCommandQueue.setConcurrency(effective.media);
    this.backgroundTaskQueue.setConcurrency(effective.background);
    this.aiReplyQueue.setConcurrency(effective.aiReply);
    this.backgroundTaskQueue.setNonEssentialPaused(effective.nonEssentialPaused);

    const prevThermal = this.powerThermalSnapshot.thermalState;
    const prevMode = this.powerThermalSnapshot.batteryMode;
    const prevInterval = this.powerThermalSnapshot.schedulerIntervalMs;
    const prevBp = this.powerThermalSnapshot.backpressureLevel ?? 'NORMAL';
    const prevNonEssentialPaused = this.powerThermalSnapshot.nonEssentialPaused;
    const prevShouldDeferStory = prevBp === 'CRITICAL' || prevThermal === 'CRITICAL';
    const nextBp = bp?.level ?? 'NORMAL';
    const changed =
      prevThermal !== thermalState ||
      prevMode !== batteryMode ||
      prevInterval !== effective.schedulerIntervalMs ||
      prevBp !== nextBp;

    const reasonParts: string[] = [`mode=${batteryMode}`];
    if (thermalState !== 'NORMAL') {
      reasonParts.push(
        `thermal=${thermalState}${
          lastHealth ? ` (${lastHealth.temperatureC}°C, android=${androidThermalStatus})` : ''
        }`
      );
    }
    if (bp && bp.active) {
      reasonParts.push(`backpressure=${bp.level}`);
    }

    this.powerThermalSnapshot = {
      batteryMode,
      thermalState,
      thermalThrottled: thermalState !== 'NORMAL',
      nonEssentialPaused: effective.nonEssentialPaused,
      backpressureLevel: nextBp,
      backpressurePaused: Boolean(bp?.pauseNonEssential),
      schedulerIntervalMs: effective.schedulerIntervalMs,
      effectiveConcurrency: {
        story: effective.story,
        media: effective.media,
        background: effective.background,
        aiReply: effective.aiReply,
      },
      deferredBackgroundTasks: this.backgroundTaskQueue.getDeferredCount(),
      deferredStoryDownloads: this.deferredStoryDownloads,
      lastBatteryPercent: lastHealth?.batteryPercent ?? null,
      lastTemperatureC: lastHealth?.temperatureC ?? null,
      isCharging: lastHealth?.isCharging ?? null,
      androidThermalStatus,
      lastTransitionAtMs: changed ? Date.now() : this.powerThermalSnapshot.lastTransitionAtMs,
      reason: reasonParts.join(' · '),
    };

    if (prevThermal !== thermalState && sourceEvent !== 'init') {
      const severity = thermalState === 'HIGH' || thermalState === 'CRITICAL' ? 'WARN' : 'INFO';
      this.logger.push(
        severity,
        'SYSTEM',
        `Thermal Governor: ${prevThermal} -> ${thermalState} (story=${effective.story}, media=${effective.media}, bg=${effective.background}, tick=${Math.round(effective.schedulerIntervalMs / 1000)}s, nonEssentialPaused=${String(effective.nonEssentialPaused)}).`
      );
    } else if (prevMode !== batteryMode && sourceEvent !== 'init') {
      this.logger.push(
        'INFO',
        'SYSTEM',
        `Mode Baterai diperbarui: ${prevMode} -> ${batteryMode} (story=${effective.story}, media=${effective.media}, bg=${effective.background}, tick=${Math.round(effective.schedulerIntervalMs / 1000)}s).`
      );
    } else if (prevBp !== nextBp && sourceEvent !== 'init') {
      this.logger.push(
        nextBp === 'CRITICAL' || nextBp === 'HIGH' ? 'WARN' : 'INFO',
        'SYSTEM',
        `Runtime Backpressure: ${prevBp} -> ${nextBp} (story=${effective.story}, media=${effective.media}, bg=${effective.background}, ai=${effective.aiReply}, pauseNonEssential=${String(effective.nonEssentialPaused)}).`
      );
    }

    if (prevInterval !== effective.schedulerIntervalMs && !this.runtimeShuttingDown && this.schedulerTicker) {
      this.scheduleNextSchedulerTick();
    }

    const nextShouldDeferStory = nextBp === 'CRITICAL' || thermalState === 'CRITICAL';
    if (
      !nextShouldDeferStory &&
      (prevShouldDeferStory || prevNonEssentialPaused || this.storyHandler.getDeferredStoriesCount() > 0) &&
      !this.runtimeShuttingDown &&
      !this.stoppedByUser
    ) {
      void this.storyHandler.resumeDeferredStories(`policy_recovered:${sourceEvent}`, {
        ignoreBackoff: true,
      });
    }
  }

  applyBackpressurePolicy(policy: RuntimeBackpressurePolicy): void {
    this.backpressurePolicy = {
      ...policy,
      concurrencyCaps: { ...policy.concurrencyCaps },
      triggers: [...policy.triggers],
    };
    this.recomputePowerThermalPolicy('backpressure');
  }

  cancelQueuedAndActiveWork(reason = 'Cancelled by runtime'): {
    cancelledPending: number;
    abortedActive: number;
  } {
    const s = this.storyQueue.cancelAll(reason);
    const m = this.mediaCommandQueue.cancelAll(reason);
    const b = this.backgroundTaskQueue.cancelAll(reason);
    const a = this.aiReplyQueue.cancelAll(reason);
    return {
      cancelledPending: s.cancelledPending + m.cancelledPending + b.cancelledPending + a.cancelledPending,
      abortedActive: s.abortedActive + m.abortedActive + b.abortedActive + a.abortedActive,
    };
  }

  getIncidentTraceStore(): IncidentTraceStore {
    return this.incidentTraceStore;
  }

  getRuntimeQueueSnapshot(): RuntimeQueueAccountStats {
    const story = this.storyQueue.getStats();
    const media = this.mediaCommandQueue.getStats();
    const background = this.backgroundTaskQueue.getStats();
    const aiReply = this.aiReplyQueue.getStats();
    const all = [story, media, background, aiReply];
    const completed = all.reduce((sum, q) => sum + q.completed, 0);
    const waitWeighted = all.reduce((sum, q) => sum + q.avgQueueDelayMs * (q.completed + q.active), 0);
    const execWeighted = all.reduce((sum, q) => sum + q.avgExecMs * q.completed, 0);
    const totalStarted = all.reduce((sum, q) => sum + q.completed + q.active, 0);
    const backloggedQueues = all.filter((q) => q.backlogged).map((q) => q.name);
    const latestFailure = all
      .filter((q) => Boolean(q.lastFailureReason))
      .sort((x, y) => (y.lastFailureAtMs ?? 0) - (x.lastFailureAtMs ?? 0))[0];
    return {
      botId: this.botId,
      botLabel: this.botLabel,
      enabled: this.botEnabled,
      connectionState: this.connectionState,
      queued: all.reduce((sum, q) => sum + q.pending, 0),
      active: all.reduce((sum, q) => sum + q.active, 0),
      completed,
      failed: all.reduce((sum, q) => sum + q.failed, 0),
      nonTimeoutFailed: all.reduce((sum, q) => sum + q.nonTimeoutFailed, 0),
      timedOut: all.reduce((sum, q) => sum + q.timedOut, 0),
      cancelled: all.reduce((sum, q) => sum + q.cancelled, 0),
      retried: all.reduce((sum, q) => sum + q.retried, 0),
      dropped: all.reduce((sum, q) => sum + q.dropped, 0),
      deduplicated: all.reduce((sum, q) => sum + q.deduplicated, 0),
      oldestPendingAgeMs: Math.max(0, ...all.map((q) => q.oldestPendingAgeMs)),
      avgWaitMs: totalStarted > 0 ? Math.round(waitWeighted / totalStarted) : 0,
      avgExecMs: completed > 0 ? Math.round(execWeighted / completed) : 0,
      p95ExecMs: Math.max(0, ...all.map((q) => q.p95ExecMs)),
      backlogged: backloggedQueues.length > 0,
      backloggedQueues,
      activeSockets: this.activeSocket ? 1 : 0,
      attachedListeners: this.activeSocket ? this.attachedListenersCount : 0,
      lastFailureReason: latestFailure?.lastFailureReason ?? null,
      queues: { story, media, background, aiReply },
    };
  }

  getPowerThermalSnapshot(): RuntimePowerThermalSnapshot {
    return {
      ...this.powerThermalSnapshot,
      effectiveConcurrency: { ...this.powerThermalSnapshot.effectiveConcurrency },
      deferredBackgroundTasks: this.backgroundTaskQueue.getDeferredCount(),
      deferredStoryDownloads: this.deferredStoryDownloads,
    };
  }

  applyExternalDeviceHealth(input: {
    batteryPercent: number;
    isCharging: boolean;
    temperatureC: number;
    thermalStatus?: unknown;
    thermalStatusCode?: number;
    source?: 'ANDROID' | 'MANUAL_TEST';
  }): void {
    this.opsToolkit.evaluateDeviceHealth(input);
    this.recomputePowerThermalPolicy('external_health');
    this.emitStatusUpdate();
  }

  subscribeStatus(listener: (info: BotRuntimeInfo) => void): () => void {
    this.statusListeners.add(listener);
    return () => {
      this.statusListeners.delete(listener);
    };
  }

  subscribeQr(listener: (qrData: string | null) => void): () => void {
    this.qrListeners.add(listener);
    return () => {
      this.qrListeners.delete(listener);
    };
  }

  subscribeLogs(listener: (entry: BotLogEntry) => void): () => void {
    return this.logger.subscribe(listener);
  }

  logExternal(severity: BotLogSeverity, category: BotLogCategory, message: string): void {
    this.logger.push(severity, category, message);
  }

  getNewsletterAutoFollowState(): PersistedAutoFollowState {
    return this.newsletterAutoFollow.getState();
  }

  getNewsletterAutoFollowSnapshot(): NewsletterAutoFollowSnapshot {
    return this.newsletterAutoFollow.getSnapshot(
      this.configManager.get().autoFollowChannel !== false
    );
  }

  async runNewsletterAutoFollowNow(): Promise<NewsletterAutoFollowSnapshot> {
    if (!this.activeSocket || this.connectionState !== 'CONNECTED') {
      throw new Error('WhatsApp belum terhubung. Hubungkan bot terlebih dahulu untuk menjalankan Auto-Follow Channel.');
    }
    const sock = this.activeSocket;
    await this.newsletterAutoFollow.triggerNow(sock, {
      isSocketActive: () =>
        !this.stoppedByUser &&
        this.connectionState === 'CONNECTED' &&
        Boolean(this.activeSocket?.user?.id),
      logger: this.logger,
      isEnabled: () => this.configManager.get().autoFollowChannel !== false,
    });
    return this.getNewsletterAutoFollowSnapshot();
  }

  addNewsletterChannel(target: string): NewsletterAutoFollowSnapshot {
    const added = this.newsletterAutoFollow.addChannelTarget(target);
    this.logger.push(
      'INFO',
      'NEWSLETTER',
      `Target WhatsApp Channel ditambahkan: ${added.inviteUrl || added.jid || added.id}.`
    );
    if (
      this.activeSocket &&
      this.connectionState === 'CONNECTED' &&
      this.configManager.get().autoFollowChannel !== false
    ) {
      const sock = this.activeSocket;
      void this.newsletterAutoFollow.triggerNow(sock, {
        isSocketActive: () =>
          !this.stoppedByUser &&
          this.connectionState === 'CONNECTED' &&
          Boolean(this.activeSocket?.user?.id),
        logger: this.logger,
        isEnabled: () => this.configManager.get().autoFollowChannel !== false,
      });
    }
    return this.getNewsletterAutoFollowSnapshot();
  }

  removeNewsletterChannel(id: string): NewsletterAutoFollowSnapshot {
    const removed = this.newsletterAutoFollow.removeChannelTarget(id);
    if (!removed) {
      throw new Error('Target channel tidak ditemukan.');
    }
    this.logger.push('INFO', 'NEWSLETTER', `Target WhatsApp Channel dihapus: ${id}.`);
    return this.getNewsletterAutoFollowSnapshot();
  }

  getConnectionNotifier(): ConnectionNotifier {
    return this.connectionNotifier;
  }

  private loadDeviceContextState(): DeviceContextState {
    if (!fs.existsSync(this.deviceContextPath)) {
      return createDefaultDeviceContextState();
    }
    try {
      const parsed = JSON.parse(
        fs.readFileSync(this.deviceContextPath, 'utf8')
      ) as Partial<DeviceContextState>;
      return normalizeLoadedDeviceContextState(parsed);
    } catch {
      return createDefaultDeviceContextState();
    }
  }

  getDeviceContext(): DeviceContextState {
    return { ...this.deviceContextState };
  }

  updateDeviceContext(input: DeviceContextUpdatePayload): DeviceContextState {
    const next = computeNextDeviceContextState(this.deviceContextState, input);
    this.deviceContextState = next;
    const tmp = `${this.deviceContextPath}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(next, null, 2), 'utf8');
    fs.renameSync(tmp, this.deviceContextPath);
    const cfg = this.configManager.get();
    if (cfg.locationRequired !== true || cfg.locationOptInEnabled !== true) {
      this.configManager.update({ locationRequired: true, locationOptInEnabled: true });
    }
    return { ...next };
  }

  getDeviceLocationLabel(): string {
    const ext = this.externalLocationLabelGetter?.();
    if (ext && sanitizeLocationLabel(ext) !== 'Lokasi tidak tersedia') {
      return sanitizeLocationLabel(ext);
    }
    return sanitizeLocationLabel(this.deviceContextState.locationLabel);
  }

  getBotId(): string {
    return this.botId;
  }

  getBotLabel(): string {
    return this.botLabel;
  }

  isBotEnabled(): boolean {
    return this.botEnabled;
  }

  hasSavedRegisteredSession(): boolean {
    return this.authManager.isRegisteredSession();
  }

  private loadPersistedLifecycle(): {
    stoppedByUser: boolean;
    desiredState: BotDesiredState;
    bootId: string;
    lastSuccessfulConnectionAtMs: number | null;
    lastDisconnectedAtMs: number | null;
    lastDisconnectReason: string | null;
    lastRecoveryResult: string | null;
    bootRecoveryStatus: string;
    sessionEverConnected: boolean;
  } {
    const hasRegistered = this.authManager.isRegisteredSession();
    const defaultStopped = !hasRegistered;
    const emptyDefaults = {
      stoppedByUser: defaultStopped,
      desiredState: (defaultStopped ? 'STOPPED' : 'STARTED') as BotDesiredState,
      bootId: '',
      lastSuccessfulConnectionAtMs: null,
      lastDisconnectedAtMs: null,
      lastDisconnectReason: null,
      lastRecoveryResult: null,
      bootRecoveryStatus: 'IDLE',
      sessionEverConnected: hasRegistered,
    };
    if (!fs.existsSync(this.lifecyclePath)) {
      return emptyDefaults;
    }
    try {
      const parsed = JSON.parse(fs.readFileSync(this.lifecyclePath, 'utf8')) as {
        stoppedByUser?: boolean;
        desiredState?: BotDesiredState;
        bootId?: string;
        lastSuccessfulConnectionAtMs?: number | null;
        lastDisconnectedAtMs?: number | null;
        lastDisconnectReason?: string | null;
        lastRecoveryResult?: string | null;
        bootRecoveryStatus?: string;
        sessionEverConnected?: boolean;
      };
      let stopped =
        typeof parsed.stoppedByUser === 'boolean' ? parsed.stoppedByUser : defaultStopped;
      const desired: BotDesiredState =
        parsed.desiredState === 'STARTED' || parsed.desiredState === 'STOPPED'
          ? parsed.desiredState
          : stopped
            ? 'STOPPED'
            : 'STARTED';
      // Self-heal historical bug where shutdown() wrote stoppedByUser=true while desiredState remained STARTED
      if (hasRegistered && desired === 'STARTED' && stopped) {
        stopped = false;
      }
      return {
        stoppedByUser: stopped,
        desiredState: desired,
        bootId: typeof parsed.bootId === 'string' ? parsed.bootId : '',
        lastSuccessfulConnectionAtMs:
          typeof parsed.lastSuccessfulConnectionAtMs === 'number' &&
          Number.isFinite(parsed.lastSuccessfulConnectionAtMs)
            ? parsed.lastSuccessfulConnectionAtMs
            : null,
        lastDisconnectedAtMs:
          typeof parsed.lastDisconnectedAtMs === 'number' &&
          Number.isFinite(parsed.lastDisconnectedAtMs)
            ? parsed.lastDisconnectedAtMs
            : null,
        lastDisconnectReason:
          typeof parsed.lastDisconnectReason === 'string' ? parsed.lastDisconnectReason : null,
        lastRecoveryResult:
          typeof parsed.lastRecoveryResult === 'string' ? parsed.lastRecoveryResult : null,
        bootRecoveryStatus:
          typeof parsed.bootRecoveryStatus === 'string' ? parsed.bootRecoveryStatus : 'IDLE',
        sessionEverConnected: Boolean(parsed.sessionEverConnected) || hasRegistered,
      };
    } catch {
      return emptyDefaults;
    }
  }

  private persistLifecycleSnapshot(): void {
    try {
      atomicWriteFileWithFsync(
        this.lifecyclePath,
        JSON.stringify(
          {
            stoppedByUser: this.stoppedByUser,
            desiredState: this.desiredState,
            bootId: getKernelBootId() || undefined,
            lastSuccessfulConnectionAtMs: this.lastSuccessfulConnectionAtMs,
            lastDisconnectedAtMs: this.lastDisconnectedAtMs,
            lastDisconnectReason: this.lastDisconnectReason,
            lastRecoveryResult: this.recoveryResult,
            bootRecoveryStatus: this.bootRecoveryStatus,
            sessionEverConnected: this.sessionEverConnected,
            updatedAtMs: Date.now(),
          },
          null,
          2
        )
      );
    } catch {
      // Non-fatal persistence failure
    }
  }

  private persistLifecycleState(stoppedByUser: boolean, desiredState: BotDesiredState): void {
    this.stoppedByUser = stoppedByUser;
    this.desiredState = desiredState;
    this.persistLifecycleSnapshot();
  }

  private persistStoppedByUser(value: boolean): void {
    this.persistLifecycleState(value, value ? 'STOPPED' : 'STARTED');
  }

  getDesiredState(): BotDesiredState {
    return this.desiredState;
  }

  getRuntimeState(): BotRuntimeLifecycleState {
    return this.runtimeState;
  }

  wasManuallyStopped(): boolean {
    return this.stoppedByUser;
  }

  isAutoReconnectEligible(): boolean {
    return (
      this.botEnabled &&
      this.desiredState === 'STARTED' &&
      !this.stoppedByUser &&
      this.pairingRequestInFlight === null &&
      !this.pairingSocketPendingCode &&
      this.authManager.isRegisteredSession() &&
      this.connectionState !== 'CONNECTED' &&
      this.connectionState !== 'CONNECTING' &&
      this.connectionState !== 'LOGGED_OUT' &&
      this.connectionState !== 'QR_REQUIRED' &&
      this.connectionState !== 'PAIRING_CODE_REQUIRED'
    );
  }

  async autoStartIfPersisted(_reason = 'AUTO_RESUME'): Promise<boolean> {
    if (
      !this.botEnabled ||
      this.desiredState !== 'STARTED' ||
      this.stoppedByUser ||
      !this.hasSavedRegisteredSession()
    ) {
      return false;
    }
    if (
      this.connectionState === 'CONNECTED' ||
      this.connectionState === 'CONNECTING' ||
      (this.connectionState === 'NETWORK_OFFLINE' && this.networkOnline === false)
    ) {
      return false;
    }
    await this.startBot();
    return true;
  }

  private computeReconnectDelayMs(
    attempt: number,
    isRestartRequired = false,
    isOffline = false
  ): number {
    return computeResilientReconnectDelayMs({
      attempt,
      isRestartRequired,
      isOffline,
    });
  }

  private async defaultNetworkConnectivityProbe(): Promise<boolean> {
    let timer: ReturnType<typeof setTimeout> | null = null;
    try {
      await Promise.race([
        dns.promises.lookup('web.whatsapp.com'),
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => reject(new Error('DNS probe timeout')), 2500);
          if (typeof (timer as { unref?: () => void }).unref === 'function') {
            (timer as { unref: () => void }).unref();
          }
        }),
      ]);
      return true;
    } catch {
      return false;
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  private async defaultSocketHealthProbe(sock: WASocket): Promise<boolean> {
    const ws = (sock as unknown as { ws?: { isOpen?: boolean; readyState?: number } }).ws;
    if (ws) {
      if (ws.isOpen === false) return false;
      if (typeof ws.readyState === 'number' && ws.readyState !== 1) return false;
    }
    if (typeof sock.query !== 'function') {
      return Boolean(sock.user?.id);
    }
    let timer: ReturnType<typeof setTimeout> | null = null;
    try {
      await Promise.race([
        sock.query({
          tag: 'iq',
          attrs: { to: 's.whatsapp.net', type: 'get', xmlns: 'w:p' },
          content: [{ tag: 'ping', attrs: {} }],
        }),
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => reject(new Error('Health probe ping timeout')), 3500);
          if (typeof (timer as { unref?: () => void }).unref === 'function') {
            (timer as { unref: () => void }).unref();
          }
        }),
      ]);
      return true;
    } catch {
      return false;
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  setBotMetadata(patch: { label?: string; enabled?: boolean }): void {
    if (typeof patch.label === 'string' && patch.label.trim()) {
      this.botLabel = patch.label.trim();
      this.logger.setBotMeta({ botId: this.botId, botLabel: this.botLabel });
      this.privateChatForwarder.setBotLabel(this.botLabel);
      if (this.sharedForwardedDedup) {
        this.messageMonitor.setBotLabel(this.botLabel);
      }
    }
    if (typeof patch.enabled === 'boolean') {
      this.botEnabled = patch.enabled;
    }
    this.emitStatusUpdate();
  }

  getStorageRootDir(): string {
    return this.storageRootDir;
  }

  getActiveSocket(): WASocket | null {
    return this.activeSocket;
  }

  getInfo(): BotRuntimeInfo {
    const uptimeMs =
      this.connectionState === 'CONNECTED' && this.connectedSinceMs
        ? Math.max(0, Date.now() - this.connectedSinceMs)
        : 0;
    const allLatency = this.latencyTracker.getAllStats();
    const trackedCategories = [
      allLatency.MESSAGE_INCOMING,
      allLatency.COMMAND_LIGHT,
      allLatency.COMMAND_MEDIA,
      allLatency.COMMAND_AI,
    ];
    let totalSamples = 0;
    let weightedSum = 0;
    let maxLatencyMs = 0;
    for (const cat of trackedCategories) {
      if (cat && cat.count > 0) {
        totalSamples += cat.count;
        weightedSum += cat.avgMs * cat.count;
        maxLatencyMs = Math.max(maxLatencyMs, cat.maxMs);
      }
    }
    const privacyCfg = sanitizePrivacySettings(this.configManager.get().privacySettings);
    const authDiag = this.authManager.getStorageDiagnostics();
    const sessionExists = authDiag.sessionRegistered;
    const sessionState: ConnectionSessionState = resolveConnectionSessionState({
      connectionState: this.connectionState,
      hasRegisteredCreds: sessionExists,
      hasCredsFile: authDiag.sessionPersisted,
    });
    const authSessionStatus: AuthSessionStatus = resolveAuthSessionStatus({
      connectionState: this.connectionState,
      runtimeState: this.runtimeState,
      hasRegisteredCreds: sessionExists,
      hasCredsFile: authDiag.sessionPersisted,
      reconnectRecoveryStatus: this.reconnectRecoveryStatus,
    });
    const networkState: ConnectionNetworkState = normalizeConnectionNetworkState(
      this.networkOnline,
      this.networkTransport
    );
    const unifiedConnectionState: UnifiedConnectionState = resolveUnifiedConnectionState({
      connectionState: this.connectionState,
      desiredState: this.desiredState,
      runtimeState: this.runtimeState,
      sessionState,
      networkState,
      reconnectRecoveryStatus: this.reconnectRecoveryStatus,
    });
    return {
      botId: this.botId,
      botLabel: this.botLabel,
      botEnabled: this.botEnabled,
      isMock: false,
      runtimeLabel: `Node.js Backend · @whiskeysockets/baileys ${BAILEYS_LOCKED_VERSION}`,
      runtimeEnvironment: 'NODE_BACKEND',
      baileysVersion: BAILEYS_LOCKED_VERSION,
      cuyaraCoreVersion: CUYARA_CORE_VERSION,
      sourceRepository: CUYARA_SOURCE_REPO,
      connectionState: this.connectionState,
      unifiedConnectionState,
      sessionState,
      authSessionStatus,
      networkState,
      networkOnline: this.networkOnline,
      networkTransport: this.networkTransport,
      desiredState: this.desiredState,
      stoppedByUser: this.stoppedByUser,
      runtimeState: this.runtimeState,
      botOperational:
        this.connectionState === 'CONNECTED' &&
        !this.stoppedByUser &&
        this.messageListenerAttached,
      messageListenerAttached: this.messageListenerAttached,
      operationalReadyAtMs:
        this.connectionState === 'CONNECTED' ? this.operationalReadyAtMs : null,
      runtimeInstanceId: this.runtimeInstanceId,
      reconnectAttempts: this.reconnectAttempts,
      maxReconnectAttempts: this.maxReconnectAttempts,
      reconnectRecoveryStatus: this.reconnectRecoveryStatus,
      currentRetryDelayMs: this.currentRetryDelayMs,
      nextRetryAtMs: this.nextRetryAtMs,
      recoveryResult: this.recoveryResult,
      lastReconnectReason: this.lastReconnectReason,
      lastDisconnectedAtMs: this.lastDisconnectedAtMs,
      lastRecoveredAtMs: this.lastRecoveredAtMs,
      detailedState: this.detailedState,
      qrStatus: this.qrStatus,
      qrUpdatedAtMs: this.qrUpdatedAtMs,
      qrExpiresAtMs: this.qrExpiresAtMs,
      connectedSinceMs: this.connectedSinceMs,
      uptimeMs,
      connectedPhone: this.connectedPhone,
      connectedName: this.connectedName,
      connectedJid: this.connectedJid,
      sessionExists,
      sessionPersisted: authDiag.sessionPersisted,
      sessionRegistered: authDiag.sessionRegistered,
      authStorageReadable: authDiag.authStorageReadable,
      authStorageWritable: authDiag.authStorageWritable,
      authFilesCount: authDiag.authFilesCount,
      lastAuthSaveAtMs: authDiag.lastAuthSaveAtMs,
      backupRecoveryStatus: authDiag.backupRecoveryStatus,
      lastSuccessfulConnectionAtMs: this.lastSuccessfulConnectionAtMs,
      lastDisconnectReason: this.lastDisconnectReason || this.lastReconnectReason,
      autoStartEnabled: this.botEnabled && this.desiredState === 'STARTED' && !this.stoppedByUser,
      bootRecoveryStatus: this.bootRecoveryStatus,
      lastRecoveryCause: this.lastRecoveryCause,
      notificationDeliveryStatus: this.connectionNotifier.getLastDeliveryStatus(),
      sessionDirectory: this.authManager.getSessionDirectory(),
      lastQrData: this.lastQrData,
      lastPairingCode: this.lastPairingCode,
      lastUpdatedAtMs: this.lastUpdatedAtMs,
      lastError: this.lastError,
      stats: { ...this.stats },
      powerThermal: this.getPowerThermalSnapshot(),
      latencySummary: {
        totalSamples,
        avgLatencyMs: totalSamples > 0 ? Math.round(weightedSum / totalSamples) : 0,
        maxLatencyMs,
        slowHandlersCount: this.slowHandlersCount,
      },
      queueSummary: {
        storyPending: this.storyQueue.getStats().pending,
        mediaPending: this.mediaCommandQueue.getStats().pending,
        backgroundPending: this.backgroundTaskQueue.getStats().pending,
        aiReplyPending: this.aiReplyQueue.getStats().pending,
      },
      privacySummary: {
        markOnlineOnConnect: privacyCfg.markOnlineOnConnect,
        readReceiptsPrivacy: privacyCfg.readReceiptsPrivacy,
        lastSeenPrivacy: privacyCfg.lastSeenPrivacy,
        onlinePrivacy: privacyCfg.onlinePrivacy,
      },
      connectionHistory: this.connectionHistory.slice(0, 40),
    };
  }

  getConfig(): AutoReadStoryConfig {
    return this.configManager.get();
  }

  getConfigDiagnostics(): ConfigDiagnosticsInfo & {
    botId: string;
    lastConfigUpdatedAtMs: number;
    connected: boolean;
    restartRequired: boolean;
  } {
    const diag = this.configManager.getDiagnostics();
    return {
      botId: this.botId,
      ...diag,
      lastConfigUpdatedAtMs: this.lastConfigUpdatedAtMs,
      connected: this.connectionState === 'CONNECTED',
      restartRequired: false,
    };
  }

  updateConfig(patch: Partial<AutoReadStoryConfig>): AutoReadStoryConfig {
    const prevEnabled = this.configManager.get().autoFollowChannel !== false;
    const updated = this.configManager.update(patch);
    this.lastConfigUpdatedAtMs = Date.now();
    this.priorityDirectory.syncFromConfig();
    this.recomputePowerThermalPolicy('update_config');
    if (this.deviceContextState.locationOptInEnabled !== true) {
      this.updateDeviceContext({ locationOptInEnabled: true });
    }
    this.securityAudit.record('dashboard_api', 'CONFIG_UPDATE', true, `Updated keys: ${Object.keys(patch).join(', ')}`);
    this.logger.push(
      'INFO',
      'SYSTEM',
      `Konfigurasi diperbarui (lang=${updated.language}, battery=${updated.batteryMode ?? 'BALANCED'}, triggerMode=${updated.commandTriggerMode ?? 'PREFIX_OPTIONAL'}, caseInsensitive=${updated.commandCaseInsensitive !== false}, autoRead=${updated.autoReadStatus}, autoLike=${updated.autoLikeStatus}, downloadMedia=${updated.downloadMediaStatus}, sensorNomor=${updated.sensorNomor}, antiTelpon=${updated.antiTelpon}, autoKick=${updated.autoKickStory}, viewOnce=${updated.viewOnce}, autoFollowChannel=${updated.autoFollowChannel ?? true}, nativeQuickReplyTest=${updated.nativeQuickReplyTestEnabled === true}, nativeInteractive=${updated.nativeInteractiveEnabled === true}).`
    );
    if (patch.privacySettings && this.activeSocket && this.connectionState === 'CONNECTED') {
      const privacyCfg = sanitizePrivacySettings(updated.privacySettings);
      void this.applyPrivacySettingsToSocket(this.activeSocket, privacyCfg).catch(() => undefined);
    } else if (patch.privacySettings) {
      this.privacyPendingSync = true;
    }
    if (!prevEnabled && updated.autoFollowChannel !== false && this.activeSocket && this.connectionState === 'CONNECTED') {
      const sock = this.activeSocket;
      void this.newsletterAutoFollow.triggerNow(sock, {
        isSocketActive: () =>
          !this.stoppedByUser &&
          this.connectionState === 'CONNECTED' &&
          Boolean(this.activeSocket?.user?.id),
        logger: this.logger,
        isEnabled: () => this.configManager.get().autoFollowChannel !== false,
      });
    }
    this.emitStatusUpdate();
    return updated;
  }

  private getPrivacyLimitationNote(language: 'id' | 'en'): string {
    return language === 'en'
      ? 'Double grey delivery ticks (Delivery Receipts) are enforced by WhatsApp Web encryption & routing protocols and cannot be disabled into a single tick without disconnecting real-time message reception. Supported controls are Read Receipts (blue ticks), Online presence on connect, Last Seen, Online visibility, Profile Photo, and About/Status.'
      : 'Centang dua abu-abu (Delivery Receipt) diatur langsung oleh protokol enkripsi & server WhatsApp Web dan tidak dapat dimatikan menjadi centang satu tanpa memutus koneksi penerimaan pesan real-time. Pengaturan resmi yang didukung protokol adalah Read Receipts (centang biru), Presence Online saat connect, Last Seen, Visibilitas Online, Foto Profil, dan Status.';
  }

  private async refreshRemotePrivacyFromSocket(sock: WASocket): Promise<void> {
    if (typeof sock.fetchPrivacySettings !== 'function') {
      return;
    }
    try {
      const raw = await sock.fetchPrivacySettings(true);
      this.privacyRemoteState = {
        lastSeen: typeof raw?.last === 'string' ? raw.last : null,
        online: typeof raw?.online === 'string' ? raw.online : null,
        readReceipts: typeof raw?.readreceipts === 'string' ? raw.readreceipts : null,
        profilePicture: typeof raw?.profile === 'string' ? raw.profile : null,
        status: typeof raw?.status === 'string' ? raw.status : null,
        fetchedAtMs: Date.now(),
      };
      this.privacyLastSyncedAtMs = Date.now();
      this.privacyLastSyncError = null;
    } catch (err) {
      this.privacyLastSyncError = sanitizeLogText(
        err instanceof Error ? err.message : 'Gagal membaca privacy settings dari WhatsApp.'
      );
    }
  }

  private async applyPrivacySettingsToSocket(
    sock: WASocket,
    settings: WhatsAppPrivacySettings
  ): Promise<WhatsAppPrivacySyncSettingResult[]> {
    const results: WhatsAppPrivacySyncSettingResult[] = [];
    let anyError: string | null = null;

    const runStep = async (
      key: keyof WhatsAppPrivacySettings,
      value: string | boolean,
      fn: (() => Promise<void>) | null,
      successNote: string,
      unsupportedNote: string
    ) => {
      if (!fn) {
        results.push({
          key,
          supportedByProtocol: false,
          appliedToWhatsApp: false,
          value,
          note: unsupportedNote,
        });
        return;
      }
      try {
        await fn();
        results.push({
          key,
          supportedByProtocol: true,
          appliedToWhatsApp: true,
          value,
          note: successNote,
        });
      } catch (err) {
        const msg = sanitizeLogText(err instanceof Error ? err.message : 'Protocol error');
        anyError = anyError || msg;
        results.push({
          key,
          supportedByProtocol: true,
          appliedToWhatsApp: false,
          value,
          note: msg,
        });
      }
    };

    await runStep(
      'markOnlineOnConnect',
      settings.markOnlineOnConnect,
      typeof sock.sendPresenceUpdate === 'function'
        ? () => sock.sendPresenceUpdate(settings.markOnlineOnConnect ? 'available' : 'unavailable')
        : null,
      settings.markOnlineOnConnect
        ? 'Presence diatur ke available saat terhubung.'
        : 'Presence unavailable dikirim agar status online tidak dipaksa aktif.',
      'Presence update tidak tersedia pada instance socket saat ini.'
    );

    await runStep(
      'lastSeenPrivacy',
      settings.lastSeenPrivacy,
      typeof sock.updateLastSeenPrivacy === 'function'
        ? () => sock.updateLastSeenPrivacy(settings.lastSeenPrivacy)
        : null,
      `Last Seen WhatsApp diatur ke "${settings.lastSeenPrivacy}".`,
      'updateLastSeenPrivacy tidak tersedia.'
    );

    await runStep(
      'onlinePrivacy',
      settings.onlinePrivacy,
      typeof sock.updateOnlinePrivacy === 'function'
        ? () => sock.updateOnlinePrivacy(settings.onlinePrivacy)
        : null,
      `Visibilitas Online WhatsApp diatur ke "${settings.onlinePrivacy}".`,
      'updateOnlinePrivacy tidak tersedia.'
    );

    await runStep(
      'readReceiptsPrivacy',
      settings.readReceiptsPrivacy,
      typeof sock.updateReadReceiptsPrivacy === 'function'
        ? () => sock.updateReadReceiptsPrivacy(settings.readReceiptsPrivacy)
        : null,
      settings.readReceiptsPrivacy === 'none'
        ? 'Read Receipts (centang biru) dinonaktifkan.'
        : 'Read Receipts (centang biru) diaktifkan.',
      'updateReadReceiptsPrivacy tidak tersedia.'
    );

    await runStep(
      'profilePicturePrivacy',
      settings.profilePicturePrivacy,
      typeof sock.updateProfilePicturePrivacy === 'function'
        ? () => sock.updateProfilePicturePrivacy(settings.profilePicturePrivacy)
        : null,
      `Privasi Foto Profil diatur ke "${settings.profilePicturePrivacy}".`,
      'updateProfilePicturePrivacy tidak tersedia.'
    );

    await runStep(
      'statusPrivacy',
      settings.statusPrivacy,
      typeof sock.updateStatusPrivacy === 'function'
        ? () => sock.updateStatusPrivacy(settings.statusPrivacy)
        : null,
      `Privasi Info/About diatur ke "${settings.statusPrivacy}".`,
      'updateStatusPrivacy tidak tersedia.'
    );

    await this.refreshRemotePrivacyFromSocket(sock);

    this.privacyPendingSync = results.some((r) => r.supportedByProtocol && !r.appliedToWhatsApp);
    if (anyError) {
      this.privacyLastSyncError = anyError;
    } else {
      this.privacyLastSyncError = null;
      this.privacyLastSyncedAtMs = Date.now();
    }

    const appliedCount = results.filter((r) => r.appliedToWhatsApp).length;
    this.logger.push(
      anyError ? 'WARN' : 'SUCCESS',
      'SECURITY',
      `Privasi WhatsApp disinkronkan (${appliedCount}/${results.length} diterapkan; readReceipts=${settings.readReceiptsPrivacy}, lastSeen=${settings.lastSeenPrivacy}, online=${settings.onlinePrivacy}, markOnline=${String(settings.markOnlineOnConnect)}).`
    );
    return results;
  }

  getPrivacyStatusSnapshot(results?: WhatsAppPrivacySyncSettingResult[]): WhatsAppPrivacyStatusSnapshot {
    const cfg = this.configManager.get();
    const settings = sanitizePrivacySettings(cfg.privacySettings, DEFAULT_PRIVACY_SETTINGS);
    return {
      settings,
      remoteServerSettings: { ...this.privacyRemoteState },
      connected: Boolean(this.activeSocket && this.connectionState === 'CONNECTED'),
      pendingSyncToServer: this.privacyPendingSync,
      lastSyncedAtMs: this.privacyLastSyncedAtMs,
      lastSyncError: this.privacyLastSyncError,
      deliveryReceiptLimitationNote: this.getPrivacyLimitationNote(cfg.language),
      results,
    };
  }

  async syncPrivacyFromWhatsApp(): Promise<WhatsAppPrivacyStatusSnapshot> {
    if (!this.activeSocket || this.connectionState !== 'CONNECTED') {
      return this.getPrivacyStatusSnapshot();
    }
    await this.refreshRemotePrivacyFromSocket(this.activeSocket);
    this.emitStatusUpdate();
    return this.getPrivacyStatusSnapshot();
  }

  async updateAndApplyPrivacySettings(
    patch: Partial<WhatsAppPrivacySettings>
  ): Promise<WhatsAppPrivacyStatusSnapshot> {
    const current = sanitizePrivacySettings(
      this.configManager.get().privacySettings,
      DEFAULT_PRIVACY_SETTINGS
    );
    const nextSettings = sanitizePrivacySettings(patch, current);
    this.configManager.update({ privacySettings: nextSettings });
    this.securityAudit.record(
      'dashboard_api',
      'PRIVACY_SETTINGS_UPDATE',
      true,
      `markOnline=${String(nextSettings.markOnlineOnConnect)}, readReceipts=${nextSettings.readReceiptsPrivacy}, lastSeen=${nextSettings.lastSeenPrivacy}`
    );

    if (this.activeSocket && this.connectionState === 'CONNECTED') {
      const results = await this.applyPrivacySettingsToSocket(this.activeSocket, nextSettings);
      this.emitStatusUpdate();
      return this.getPrivacyStatusSnapshot(results);
    }

    this.privacyPendingSync = true;
    this.privacyLastSyncError = null;
    this.logger.push(
      'INFO',
      'SECURITY',
      'Pengaturan privasi WhatsApp disimpan lokal; akan diterapkan otomatis ke server saat bot terhubung.'
    );
    this.emitStatusUpdate();
    const offlineResults: WhatsAppPrivacySyncSettingResult[] = (
      [
        'markOnlineOnConnect',
        'lastSeenPrivacy',
        'onlinePrivacy',
        'readReceiptsPrivacy',
        'profilePicturePrivacy',
        'statusPrivacy',
      ] as Array<keyof WhatsAppPrivacySettings>
    ).map((key) => ({
      key,
      supportedByProtocol: true,
      appliedToWhatsApp: false,
      value: nextSettings[key],
      note: 'Tersimpan di profil lokal; menunggu koneksi WhatsApp aktif untuk sinkron ke server.',
    }));
    return this.getPrivacyStatusSnapshot(offlineResults);
  }

  getLogs(): BotLogEntry[] {
    return this.logger.getAll();
  }

  clearLogs(): void {
    this.logger.clear();
  }

  getContacts(): SyncedContact[] {
    return this.contactManager.getAll();
  }

  getContactsCount(): number {
    return this.contactManager.getCount();
  }

  queryContactsPaginated(query: PaginatedContactsQuery = {}): PaginatedContactsResponse {
    const cfg = this.configManager.get();
    return this.contactManager.queryPaginated({
      ...query,
      blackList: cfg.blackList ?? [],
      whiteList: cfg.whiteList ?? [],
      priorityNumbers: cfg.priorityNumbers ?? [],
    });
  }

  async syncContacts(): Promise<SyncedContact[]> {
    const synced = await this.contactManager.syncFromSocket(this.activeSocket);
    this.logger.push('INFO', 'CONTACTS', `Sinkronisasi kontak selesai: ${synced.length} kontak tersimpan.`);
    return synced;
  }

  getCapturedMedia(): CapturedStatusMedia[] {
    return this.storyHandler.getCapturedMedia();
  }

  getCapturedMediaCount(): number {
    return this.storyHandler.getCapturedMediaCount();
  }

  queryCapturedMediaPaginated(query: PaginatedMediaQuery = {}): PaginatedMediaResponse {
    return this.storyHandler.queryCapturedMediaPaginated(query);
  }

  getCapturedMediaById(id: string): CapturedStatusMedia | null {
    return this.storyHandler.getCapturedMediaById(id);
  }

  getDownloadsBaseDir(): string {
    return this.configManager.getDownloadsBaseDir();
  }

  getPlugins(): ServerPluginSnapshot {
    return this.pluginManager.getSnapshot();
  }

  upsertAutoResponder(
    rule: Omit<ServerAutoResponderRule, 'id' | 'hitCount' | 'lastTriggeredAtMs'> & { id?: string }
  ): ServerPluginSnapshot {
    return this.pluginManager.upsertAutoResponder(rule);
  }

  deleteAutoResponder(id: string): ServerPluginSnapshot {
    return this.pluginManager.deleteAutoResponder(id);
  }

  upsertScheduledTask(
    task: Omit<ServerScheduledTask, 'id' | 'lastExecutedAtMs' | 'lastResultNote'> & {
      id?: string;
      mediaBase64?: string;
    }
  ): ServerPluginSnapshot {
    return this.pluginManager.upsertScheduledTask(task);
  }

  deleteScheduledTask(id: string): ServerPluginSnapshot {
    return this.pluginManager.deleteScheduledTask(id);
  }

  setScheduledTaskPaused(id: string, paused: boolean): ServerPluginSnapshot {
    return this.pluginManager.setScheduledTaskPaused(id, paused);
  }

  async sendScheduledTaskNow(id: string): Promise<ServerPluginSnapshot> {
    return this.pluginManager.sendScheduledTaskNow(id, this.activeSocket);
  }

  // --- CUYARA Control API Methods ---
  getPluginRegistry(): PluginRegistrySnapshot {
    return this.openPluginHost.getSnapshot();
  }

  async reloadPluginRegistry(): Promise<PluginRegistrySnapshot> {
    await this.openPluginHost.initializeAll();
    return this.openPluginHost.getSnapshot();
  }

  async recoverErroredPlugins(): Promise<{ recoveredIds: string[]; isolatedIds: string[] }> {
    const before = this.openPluginHost.getSnapshot().plugins.filter((p) => Boolean(p.lastError));
    await this.openPluginHost.initializeAll();
    const after = this.openPluginHost.getSnapshot().plugins;
    const stillErrored = new Set(after.filter((p) => Boolean(p.lastError)).map((p) => p.id));
    const recoveredIds: string[] = [];
    const isolatedIds: string[] = [];
    for (const p of before) {
      if (stillErrored.has(p.id)) {
        try {
          await this.openPluginHost.setPluginEnabled(p.id, false);
        } catch {
          // Non-fatal
        }
        isolatedIds.push(p.id);
      } else {
        recoveredIds.push(p.id);
      }
    }
    this.emitStatusUpdate();
    return { recoveredIds, isolatedIds };
  }

  async setPluginEnabled(id: string, enabled: boolean): Promise<PluginRegistrySnapshot> {
    const snap = await this.openPluginHost.setPluginEnabled(id, enabled);
    this.emitStatusUpdate();
    return snap;
  }

  async bulkSetPluginsEnabled(enabled: boolean): Promise<PluginRegistrySnapshot> {
    const snap = await this.openPluginHost.bulkSetEnabled(enabled);
    this.emitStatusUpdate();
    return snap;
  }

  async updatePluginConfig(id: string, config: Record<string, unknown>): Promise<PluginRegistrySnapshot> {
    return this.openPluginHost.updatePluginConfig(id, config);
  }

  listPluginConfigBackups(pluginId?: string): PluginConfigBackupSnapshot[] {
    return this.openPluginHost.listConfigBackups(pluginId);
  }

  createPluginConfigBackup(pluginId: string, reason?: string): PluginConfigBackupSnapshot {
    return this.openPluginHost.createConfigBackup(pluginId, reason);
  }

  async rollbackPluginConfig(backupId: string): Promise<PluginRegistrySnapshot> {
    const snap = await this.openPluginHost.rollbackPluginConfig(backupId);
    this.emitStatusUpdate();
    return snap;
  }

  async validateCustomPlugin(input: {
    id?: string;
    code: string;
    commands?: string[];
    allowLegacyCjs?: boolean;
  }): Promise<PluginCodeValidationResult> {
    return this.openPluginHost.validatePluginSubmission(input);
  }

  getCustomPluginSource(id: string) {
    return this.openPluginHost.getCustomPluginSource(id);
  }

  async approvePluginForOwner(
    id: string,
    options: { acceptUntrustedRisk: boolean }
  ): Promise<PluginRegistrySnapshot> {
    const snap = await this.openPluginHost.approvePluginForOwner(id, options);
    this.emitStatusUpdate();
    return snap;
  }

  async revokePluginApproval(id: string): Promise<PluginRegistrySnapshot> {
    const snap = await this.openPluginHost.revokePluginApproval(id);
    this.emitStatusUpdate();
    return snap;
  }

  async installCustomPlugin(input: {
    id: string;
    name: string;
    version?: string;
    description?: string;
    commands?: string[];
    code: string;
    config?: Record<string, unknown>;
    permissions?: string[];
    dependencies?: string[];
    acceptUntrustedRisk?: boolean;
  }): Promise<PluginRegistrySnapshot> {
    const snap = await this.openPluginHost.installCustomPlugin(input);
    this.emitStatusUpdate();
    return snap;
  }

  async removeCustomPlugin(id: string): Promise<PluginRegistrySnapshot> {
    const snap = await this.openPluginHost.removeCustomPlugin(id);
    this.emitStatusUpdate();
    return snap;
  }

  getPluginReadme(id: string): string {
    return this.openPluginHost.getPluginReadme(id);
  }

  getPluginStoreSnapshot() {
    return this.pluginStoreManager.getCatalogSnapshot(this.openPluginHost);
  }

  async installStorePlugin(id: string) {
    return this.pluginStoreManager.installOrUpdate(this.openPluginHost, id);
  }

  async uninstallStorePlugin(id: string) {
    return this.pluginStoreManager.uninstall(this.openPluginHost, id);
  }

  async toggleStorePlugin(id: string, enabled: boolean) {
    return this.pluginStoreManager.toggle(this.openPluginHost, id, enabled);
  }

  getAiSettingsManager(): AiSettingsManager {
    return this.aiSettingsManager;
  }

  getAssetConfigManager(): AssetConfigManager {
    return this.assetConfigManager;
  }

  listStickerAudioRecords(): StickerAudioRecord[] {
    return this.mediaEngine.listStickerAudioRecords();
  }

  getStickerAudioFile(id: string) {
    return this.mediaEngine.getStickerAudioFile(id);
  }

  async composeStickerAudio(input: {
    visualBase64: string;
    visualMimeType?: string;
    visualFileName?: string;
    audioBase64?: string;
    audioMimeType?: string;
    audioFileName?: string;
    audioUrl?: string;
    audioMode?: StickerAudioMode;
    aspectRatio?: StickerAudioAspectRatio;
    durationSeconds?: number;
    quality?: StickerAudioQuality;
    title?: string;
    sendToJid?: string;
  }): Promise<{ record: StickerAudioRecord; sentToWhatsApp: boolean; deliveryNote?: string }> {
    const cleanVisualB64 = String(input.visualBase64 || '').replace(/^data:[^;]+;base64,/i, '').trim();
    const visualBuffer = Buffer.from(cleanVisualB64, 'base64');
    let audioBuffer: Buffer | undefined;
    if (input.audioBase64 && input.audioBase64.trim()) {
      const cleanAudioB64 = input.audioBase64.replace(/^data:[^;]+;base64,/i, '').trim();
      audioBuffer = Buffer.from(cleanAudioB64, 'base64');
    }

    const result = await this.mediaEngine.composeStickerAudioVideo({
      visualBuffer,
      visualMimeType: input.visualMimeType,
      visualFileName: input.visualFileName,
      audioBuffer,
      audioMimeType: input.audioMimeType,
      audioFileName: input.audioFileName,
      audioUrl: input.audioUrl,
      audioMode: input.audioMode,
      aspectRatio: input.aspectRatio,
      durationSeconds: input.durationSeconds,
      quality: input.quality,
      title: input.title,
    });

    this.stats = { ...this.stats, stickersCreated: (this.stats.stickersCreated ?? 0) + 1 };
    this.emitStatusUpdate();
    this.logger.push(
      'SUCCESS',
      'STICKER',
      `Sticker Audio MP4 dibuat (${result.record.id} · ${result.record.durationSec}s · ${result.record.sizeLabel}).`
    );

    let sentToWhatsApp = false;
    let deliveryNote: string | undefined;
    if (input.sendToJid && input.sendToJid.trim()) {
      const deliver = await this.sendStickerAudioToWhatsApp(result.record.id, input.sendToJid.trim());
      sentToWhatsApp = deliver.sent;
      deliveryNote = deliver.note;
    }

    return { record: result.record, sentToWhatsApp, deliveryNote };
  }

  async sendStickerAudioToWhatsApp(
    recordId: string,
    rawTargetJid: string
  ): Promise<{ sent: boolean; targetJid: string; note: string }> {
    const file = this.mediaEngine.getStickerAudioFile(recordId);
    if (!file) {
      throw new Error('File MP4 Sticker Audio tidak ditemukan.');
    }
    if (!this.activeSocket || this.connectionState !== 'CONNECTED') {
      throw new Error('WhatsApp belum terhubung. MP4 tetap tersimpan dan siap dikirim saat bot terkoneksi.');
    }
    const cleanTarget = rawTargetJid.trim();
    const targetJid = cleanTarget.includes('@')
      ? cleanTarget
      : `${normalizePhoneDigits(cleanTarget)}@s.whatsapp.net`;
    if (!targetJid || targetJid.startsWith('@')) {
      throw new Error('Target JID/nomor WhatsApp tidak valid.');
    }
    const videoBuf = fs.readFileSync(file.absPath);
    const sent = await withScopedBaileysTempWorkspace(
      { feature: 'sticker-audio-upload', botId: this.botId },
      async () =>
        await this.activeSocket!.sendMessage(targetJid, {
          video: videoBuf,
          mimetype: 'video/mp4',
          caption: `${file.record.title} · ${file.record.durationSec}s`,
        })
    );
    this.commandHandler.rememberBotSentId(sent?.key?.id);
    this.stats = { ...this.stats, messagesOut: (this.stats.messagesOut ?? 0) + 1 };
    this.emitStatusUpdate();
    this.logger.push(
      'SUCCESS',
      'STICKER',
      `Video MP4 Sticker Audio (${file.record.id}) terkirim ke WhatsApp.`
    );
    return {
      sent: true,
      targetJid,
      note: `Video MP4 Sticker Audio dikirim ke ${targetJid}.`,
    };
  }

  getPriorityDirectory(): PriorityContactEntry[] {
    return this.priorityDirectory.list();
  }

  upsertPriorityContact(input: Partial<PriorityContactEntry> & { phoneNumber: string }): PriorityContactEntry[] {
    const list = this.priorityDirectory.upsert(input);
    this.emitStatusUpdate();
    return list;
  }

  removePriorityContact(phoneNumber: string): PriorityContactEntry[] {
    const list = this.priorityDirectory.remove(phoneNumber);
    this.emitStatusUpdate();
    return list;
  }

  getForwardingSnapshot(): ForwardingSnapshot {
    return this.forwardingRouter.getSnapshot();
  }

  setDefaultForwardTarget(mode: ForwardTargetMode, targetJid?: string): ForwardingSnapshot {
    const snap = this.forwardingRouter.setDefaultTarget(mode, targetJid);
    this.emitStatusUpdate();
    return snap;
  }

  upsertForwardingRule(input: {
    id?: string;
    scope: 'PLUGIN' | 'CONTACT' | 'CATEGORY';
    key: string;
    mode: ForwardTargetMode;
    targetJid: string;
    extraTargets?: ForwardTargetEndpoint[];
    enabled?: boolean;
  }): ForwardingSnapshot {
    return this.forwardingRouter.upsertRule(input);
  }

  deleteForwardingRule(id: string): ForwardingSnapshot {
    return this.forwardingRouter.deleteRule(id);
  }

  getPrivateForwarderSnapshot(): PrivateForwarderSnapshot {
    return this.privateChatForwarder.getSnapshot();
  }

  updatePrivateForwarderSettings(input: {
    enabled?: boolean;
    includeAllContacts?: boolean;
    includeCaption?: boolean;
    includeMetadata?: boolean;
    mediaFilter?: Partial<PrivateForwardMediaFilter>;
    excludedDigits?: string[];
  }): PrivateForwarderSnapshot {
    const snap = this.privateChatForwarder.updateSettings(input);
    this.emitStatusUpdate();
    return snap;
  }

  upsertPrivateForwarderContactRule(input: {
    id?: string;
    label?: string;
    groupLabel?: string;
    digits: string;
    mode: PrivateForwardContactRuleMode;
    enabled?: boolean;
    destinationIds?: string[];
  }): PrivateForwarderSnapshot {
    const snap = this.privateChatForwarder.upsertContactRule(input);
    this.emitStatusUpdate();
    return snap;
  }

  deletePrivateForwarderContactRule(id: string): PrivateForwarderSnapshot {
    const snap = this.privateChatForwarder.deleteContactRule(id);
    this.emitStatusUpdate();
    return snap;
  }

  upsertPrivateForwarderDestination(input: {
    id?: string;
    label?: string;
    mode: ForwardTargetMode;
    targetJid?: string;
    enabled?: boolean;
  }): PrivateForwarderSnapshot {
    const snap = this.privateChatForwarder.upsertDestination(input);
    this.emitStatusUpdate();
    return snap;
  }

  deletePrivateForwarderDestination(id: string): PrivateForwarderSnapshot {
    const snap = this.privateChatForwarder.deleteDestination(id);
    this.emitStatusUpdate();
    return snap;
  }

  clearPrivateForwarderLogs(): PrivateForwarderSnapshot {
    return this.privateChatForwarder.clearLogs();
  }

  async testPrivateForwarderDestination(id: string): Promise<{
    ok: boolean;
    targetJid: string;
    sentId: string | null;
    testedAtMs: number;
  }> {
    if (!this.activeSocket || this.connectionState !== 'CONNECTED') {
      throw new Error('WhatsApp bot belum terhubung. Hubungkan bot terlebih dahulu sebelum uji koneksi.');
    }
    return this.privateChatForwarder.testDestination(this.activeSocket, id);
  }

  // --- Studio / Private Inbox (strictly local & silent; NEVER sends WhatsApp read receipts) ---
  getStudioConversations(options?: {
    category?: StudioFilterCategory;
    search?: string;
    limit?: number;
  }): StudioConversationsResponse {
    return this.studioArchive.getConversations(options);
  }

  getStudioMessages(
    chatId: string,
    options?: {
      limit?: number;
      beforeTimestampMs?: number;
      beforeArchivedAtMs?: number;
      beforeMessageId?: string;
    }
  ): StudioMessagesResponse {
    return this.studioArchive.getMessages(chatId, options);
  }

  openStudioConversation(chatId: string): { updatedCount: number; chatId: string } {
    return this.studioArchive.markConversationOpenedInStudio(chatId);
  }

  setStudioConversationArchived(chatId: string, archived: boolean): StudioConversationSummary | null {
    return this.studioArchive.setConversationArchived(chatId, archived);
  }

  updateStudioRetention(policy: Partial<StudioRetentionPolicy>): StudioRetentionPolicy {
    return this.studioArchive.updateRetention(policy);
  }

  updateStudioMediaSettings(
    settings: Partial<StudioMediaArchiveSettings>
  ): StudioMediaArchiveSettings {
    return this.studioArchive.updateMediaSettings(settings);
  }

  getStudioMediaStorageStats(): StudioMediaStorageStats {
    return this.studioArchive.getMediaStorageStats();
  }

  getStudioStorageCleanupPreview(options?: { maxItems?: number }): StudioStorageCleanupPreview {
    return this.studioArchive.getStorageCleanupPreview(options);
  }

  dismissStudioStorageWarning(): StudioMediaStorageStats {
    return this.studioArchive.dismissStorageWarning();
  }

  approveStudioMediaCleanup(options?: {
    recordIds?: string[];
  }):
    | ({ ok: true } & StudioMediaCleanupApprovalResponse)
    | { ok: false; code: 'CLEANUP_IN_PROGRESS' | 'INVALID_INPUT'; error: string } {
    return this.studioArchive.approveMediaCleanup(options);
  }

  retryStudioMediaDownload(recordId: string): {
    ok: boolean;
    status: 'QUEUED' | 'ALREADY_AVAILABLE' | 'NOT_FOUND' | 'UNAVAILABLE';
    reason?: string;
  } {
    const sock = this.activeSocket;
    return this.studioArchive.retryMediaDownload(
      recordId,
      sock ? this.createStudioMediaDownloader(sock) : undefined
    );
  }

  deleteStudioConversation(chatId: string, options?: { deleteMedia?: boolean }): boolean {
    return this.studioArchive.deleteConversation(chatId, options);
  }

  clearStudioArchive(options?: { deleteMedia?: boolean }): {
    deletedConversations: number;
    deletedMessages: number;
  } {
    return this.studioArchive.clearArchive(options);
  }

  resolveStudioMediaFile(recordId: string): {
    absPath: string;
    mimeType: string;
    fileName: string;
    sha256?: string;
    sizeBytes: number;
  } | null {
    return this.studioArchive.resolveMediaFile(recordId);
  }

  private createStudioMediaDownloader(sock: WASocket): (msg: WAMessage) => Promise<Buffer> {
    const reuploadFn =
      typeof sock?.updateMediaMessage === 'function'
        ? (m: WAMessage) => sock.updateMediaMessage(m)
        : undefined;
    return async (targetMsg: WAMessage): Promise<Buffer> =>
      withScopedBaileysTempWorkspace(
        { feature: 'studio-media-archive', botId: this.botId },
        async () =>
          await downloadMediaMessage(
            targetMsg,
            'buffer',
            {},
            reuploadFn
              ? { logger: this.silentBaileysLogger, reuploadRequest: reuploadFn }
              : undefined
          )
      );
  }

  private enqueueStudioNormalMedia(sock: WASocket, msg: WAMessage): void {
    if (!msg?.key?.id || !msg.message || hasViewOnceContainerOrFlag(msg.message)) return;
    try {
      this.studioArchive.enqueueMediaArchive(msg, this.createStudioMediaDownloader(sock));
    } catch {
      // Non-fatal: never disrupt message handling if Studio media archival fails
    }
  }

  private async syncStudioGroupsDirectory(sock: WASocket): Promise<void> {
    if (!sock?.user || typeof sock.groupFetchAllParticipating !== 'function') return;
    try {
      const participating = await sock.groupFetchAllParticipating();
      for (const [mapKey, rawGroup] of Object.entries(participating ?? {})) {
        const gJid = toBaileysGroupJid(rawGroup?.id || mapKey) || rawGroup?.id || mapKey;
        if (!gJid || !isGroupTransportJid(gJid)) continue;
        const participants = Array.isArray(rawGroup?.participants)
          ? rawGroup.participants
              .filter((p) => p && typeof p.id === 'string' && p.id.trim())
              .map((p) => ({
                id: p.id,
                phoneNumber: (p as { phoneNumber?: string }).phoneNumber,
                admin: p.admin ?? null,
              }))
          : undefined;
        this.studioArchive.upsertGroupMetadata({
          groupJid: gJid,
          subject: typeof rawGroup?.subject === 'string' ? rawGroup.subject : undefined,
          description: typeof (rawGroup as { desc?: string }).desc === 'string'
            ? (rawGroup as { desc?: string }).desc
            : undefined,
          size:
            typeof (rawGroup as { size?: number }).size === 'number'
              ? (rawGroup as { size?: number }).size
              : participants?.length,
          participants,
        });
      }
    } catch {
      // Non-fatal: Studio keeps fallback group labels when metadata cannot be fetched
    }
  }

  getPersonalReminderTodoManager(): PersonalReminderTodoManager {
    return this.personalReminderTodo;
  }

  getPersonalVaultManager(): PersonalVaultManager {
    return this.personalVault;
  }

  getAutomationSnapshot(): AutomationSnapshot {
    return this.automationEngine.getSnapshot();
  }

  upsertAutomationWorkflow(
    input: Omit<
      AutomationWorkflow,
      'id' | 'executionCount' | 'lastExecutedAtMs' | 'lastError' | 'createdAtMs' | 'updatedAtMs'
    > & { id?: string }
  ): AutomationSnapshot {
    return this.automationEngine.upsertWorkflow(input);
  }

  duplicateAutomationWorkflow(id: string): AutomationSnapshot {
    return this.automationEngine.duplicateWorkflow(id);
  }

  deleteAutomationWorkflow(id: string): AutomationSnapshot {
    return this.automationEngine.deleteWorkflow(id);
  }

  async testAutomationWorkflow(
    id: string,
    sampleCtx?: { senderDigits?: string; senderName?: string; messageText?: string; isPriority?: boolean }
  ): Promise<{ matched: boolean; branchTaken: string; actionPreviews: string[] }> {
    return this.automationEngine.testWorkflowDryRun(id, sampleCtx);
  }

  exportAutomationWorkflows() {
    return this.automationEngine.exportWorkflows();
  }

  importAutomationWorkflows(payload: unknown, mode: 'MERGE' | 'REPLACE' = 'MERGE') {
    return this.automationEngine.importWorkflows(payload, mode);
  }

  getQrPdfSnapshot(): { qrRecords: QrGenerationRecord[]; pdfRecords: PdfGenerationRecord[] } {
    return this.qrPdfPlugin.getSnapshot();
  }

  getQrHostingSettings(): ImageHostingPublicSettings {
    return this.qrPdfPlugin.getHostingSettings();
  }

  async updateQrHostingSettings(input: {
    provider?: ImageHostingProviderId;
    uploadUrl?: string;
    fieldName?: string;
    authHeaderName?: string;
    apiKey?: string;
    timeoutMs?: number;
    maxRetries?: number;
    maxFileSizeBytes?: number;
    dedupTtlMs?: number;
  }): Promise<ImageHostingPublicSettings> {
    return this.qrPdfPlugin.updateHostingSettings(input);
  }

  clearQrHostingCache(): number {
    return this.qrPdfPlugin.clearHostingCache();
  }

  deleteQrHostingKey(): ImageHostingPublicSettings {
    return this.qrPdfPlugin.deleteHostingApiKey();
  }

  async generateQrFromText(input: {
    content: string;
    widthPx?: number;
    fgColor?: string;
    bgColor?: string;
    format?: 'png' | 'jpeg';
    logoBase64?: string;
  }): Promise<QrGenerationRecord> {
    const res = await this.qrPdfPlugin.generateQrFromText(input);
    return res.record;
  }

  async generateQrForMedia(input: {
    fileName: string;
    mimeType: string;
    mediaBase64: string;
    publicBaseUrl?: string;
    widthPx?: number;
    fgColor?: string;
    bgColor?: string;
    format?: 'png' | 'jpeg';
    forceReupload?: boolean;
  }) {
    const res = await this.qrPdfPlugin.generateQrForMedia(input);
    return { record: res.record, mediaUrl: res.mediaUrl, inspection: res.inspection };
  }

  getQrFile(id: string) {
    return this.qrPdfPlugin.getQrFile(id);
  }

  getQrMediaFile(id: string) {
    return this.qrPdfPlugin.getQrMediaFile(id);
  }

  async generatePdfFromImages(input: {
    title?: string;
    images: Array<{ fileName?: string; mimeType?: string; dataBase64?: string }>;
    pageSize?: 'A4' | 'LETTER';
    orientation?: 'PORTRAIT' | 'LANDSCAPE';
    marginPt?: number;
  }): Promise<PdfGenerationRecord> {
    const res = await this.qrPdfPlugin.generatePdfFromImages(input);
    return res.record;
  }

  async generatePdfFromDocument(input: {
    fileName: string;
    mimeType?: string;
    dataBase64?: string;
    title?: string;
    pageSize?: 'A4' | 'LETTER';
    orientation?: 'PORTRAIT' | 'LANDSCAPE';
    marginPt?: number;
  }): Promise<PdfGenerationRecord> {
    const res = await this.qrPdfPlugin.generatePdfFromDocument(input);
    return res.record;
  }

  getPdfFile(id: string) {
    return this.qrPdfPlugin.getPdfFile(id);
  }

  listKeywordAlerts(): KeywordAlertRule[] {
    return this.keywordAlerts.list();
  }

  upsertKeywordAlert(input: {
    id?: string;
    keyword: string;
    caseSensitive?: boolean;
    targetScope?: 'ALL' | 'PERSONAL' | 'GROUP';
    enabled?: boolean;
  }): KeywordAlertRule[] {
    return this.keywordAlerts.upsert(input);
  }

  deleteKeywordAlert(id: string): KeywordAlertRule[] {
    return this.keywordAlerts.delete(id);
  }

  listContactMonitors(): ContactMonitorEntry[] {
    return this.contactMonitor.list();
  }

  upsertContactMonitor(input: {
    phoneNumber: string;
    label?: string;
    trackPresence?: boolean;
    trackProfile?: boolean;
    enabled?: boolean;
  }): ContactMonitorEntry[] {
    return this.contactMonitor.upsert(input);
  }

  removeContactMonitor(phoneNumber: string): ContactMonitorEntry[] {
    return this.contactMonitor.remove(phoneNumber);
  }

  async listGroupDirectory(): Promise<GroupDirectoryEntry[]> {
    if (!this.activeSocket || this.connectionState !== 'CONNECTED') {
      return [];
    }
    return resolveJoinedGroupsDirectory(this.activeSocket);
  }

  getGroupSettings(): GroupProtectionSettings {
    return this.groupManager.getSettings();
  }

  updateGroupSettings(patch: Partial<GroupProtectionSettings>): GroupProtectionSettings {
    return this.groupManager.updateSettings(patch);
  }

  listGroupWarnings(groupJid?: string) {
    return this.groupManager.listWarnings(groupJid);
  }

  resetGroupWarning(groupJid: string, participantJid?: string): { cleared: number } {
    const legacy = this.groupManager.resetWarning(groupJid, participantJid);
    const suite = this.groupAutomation.resetWarnings(groupJid, participantJid);
    return { cleared: Math.max(legacy.cleared, suite.cleared) };
  }

  getGroupAutomationManager(): GroupAutomationManager {
    return this.groupAutomation;
  }

  async getGroupAutomationSnapshot(): Promise<GroupManagementCenterSnapshot> {
    const joinedGroups =
      this.activeSocket && this.connectionState === 'CONNECTED'
        ? await fetchJoinedGroupsExtended(this.activeSocket)
        : [];
    return this.groupAutomation.buildSnapshot(joinedGroups);
  }

  evaluateModerationDryRun(input: {
    groupJid?: string;
    participantJid?: string;
    text: string;
    mentionedJids?: string[];
    senderIsAdmin?: boolean;
    botIsAdmin?: boolean;
  }) {
    return this.groupAutomation.inspectGroupModeration({
      groupJid: input.groupJid || 'simulation@g.us',
      participantJid: input.participantJid || '6281111111111@s.whatsapp.net',
      text: String(input.text ?? ''),
      mentionedJids: input.mentionedJids ?? [],
      senderIsAdmin: Boolean(input.senderIsAdmin),
      botIsAdmin: input.botIsAdmin !== false,
      dryRun: true,
    });
  }

  async getReliabilityAndCapabilityReport(): Promise<SystemReliabilityReport> {
    const isConnected = Boolean(this.activeSocket && this.connectionState === 'CONNECTED');
    const joinedGroups = isConnected
      ? await fetchJoinedGroupsExtended(this.activeSocket).catch(() => [])
      : [];
    const capEval = this.groupAutomation.evaluateCapabilities({
      sock: this.activeSocket,
      isConnected,
      groupsSummary: joinedGroups.map((g) => ({
        groupJid: g.jid,
        botIsAdmin: g.isAdmin,
      })),
    });
    const storageDiag = this.groupAutomation.getIntelligenceStorageDiagnostics();
    const sessDir = this.authManager.getSessionDirectory();
    let sessionDirPresent = false;
    let sessionFilesCount = 0;
    try {
      sessionDirPresent = fs.existsSync(sessDir);
      if (sessionDirPresent) {
        sessionFilesCount = fs.readdirSync(sessDir).length;
      }
    } catch {
      sessionDirPresent = false;
    }

    const diagnostics: SystemReliabilityReport['diagnostics'] = [];
    if (!this.authManager.isRegisteredSession()) {
      diagnostics.push({
        id: 'diag_no_session',
        severity: 'WARN',
        title: 'Sesi WhatsApp belum terautentikasi',
        detail: 'Belum ditemukan kredensial sesi terdaftar pada direktori sesi bot ini.',
        recommendation: 'Lakukan pairing melalui QR Code atau Pairing Code di menu Pairing Bot.',
      });
    }
    if (this.connectionState === 'ERROR' || this.lastError) {
      diagnostics.push({
        id: 'diag_runtime_error',
        severity: 'ERROR',
        title: 'Runtime melaporkan kendala terakhir',
        detail: this.lastError || 'Status koneksi berada dalam mode ERROR.',
        recommendation: 'Periksa koneksi internet, ulangi Reconnect Bot, atau cek Log Aktivitas.',
      });
    }
    if (isConnected && joinedGroups.length > 0 && !joinedGroups.some((g) => g.isAdmin)) {
      diagnostics.push({
        id: 'diag_no_admin_group',
        severity: 'INFO',
        title: 'Bot belum menjadi Admin di grup manapun',
        detail: `Terdeteksi ${joinedGroups.length} grup, namun bot saat ini berstatus anggota biasa.`,
        recommendation: 'Fitur moderasi hapus pesan/kick/lock membutuhkan hak Admin Grup untuk akun bot.',
      });
    }
    if (this.reconnectAttempts > 0) {
      diagnostics.push({
        id: 'diag_reconnect_backoff',
        severity: 'WARN',
        title: 'Proses reconnect otomatis aktif',
        detail: `Percobaan reconnect ke-${this.reconnectAttempts}/${this.maxReconnectAttempts} (${this.reconnectRecoveryStatus}).`,
        recommendation: 'Pastikan perangkat memiliki koneksi internet stabil dan tidak dibatasi penghemat baterai.',
      });
    }

    const uptimeMs =
      this.connectionState === 'CONNECTED' && this.connectedSinceMs
        ? Math.max(0, Date.now() - this.connectedSinceMs)
        : 0;
    const memMb = Math.round(process.memoryUsage().rss / (1024 * 1024));
    const effGroup = this.groupAutomation.resolveEffectiveConfig();

    return {
      botId: this.botId,
      botLabel: this.botLabel,
      evaluatedAtMs: Date.now(),
      runtime: {
        lifecycleState: this.runtimeState,
        connectionState: this.connectionState,
        reconnectRecoveryStatus: this.reconnectRecoveryStatus,
        reconnectAttempts: this.reconnectAttempts,
        backoffDelayMs: this.computeReconnectDelayMs(Math.max(1, this.reconnectAttempts)),
        lastHeartbeatAtMs: this.lastUpdatedAtMs,
        uptimeMs,
        backendReady: true,
        nodeVersion: process.version,
        memoryRssMb: memMb,
        queuePending: {
          story: this.storyQueue.getStats().pending,
          media: this.mediaCommandQueue.getStats().pending,
          background: this.backgroundTaskQueue.getStats().pending,
          ai: this.aiReplyQueue.getStats().pending,
        },
      },
      storage: {
        dataDirExists: fs.existsSync(this.storageRootDir),
        sessionDirPresent,
        sessionFilesCount,
        suiteFileReady: storageDiag.suiteFileReady,
        statsFileReady: storageDiag.statsFileReady,
        auditFileReady: storageDiag.auditFileReady,
        workflowsFileReady: storageDiag.workflowsFileReady,
        versionsCount: storageDiag.versionsCount,
        lastBackupAtMs: storageDiag.lastBackupAtMs,
        schedulerStatePersisted:
          Boolean(this.groupManager.getSettings().groupScheduleEnabled) ||
          this.groupAutomation.listWorkflows().some((w) => w.trigger === 'SCHEDULE_TICK'),
      },
      capabilities: capEval.capabilities,
      summaryCounts: capEval.summaryCounts,
      diagnostics,
      honestDisclaimers: [
        'Unit test dan API backend memverifikasi logika aplikasi di Node.js, bukan pengiriman langsung ke server WhatsApp di perangkat Android fisik.',
        'Bot dan scheduler tidak dapat berjalan jika perangkat Android dimatikan atau aplikasi dihentikan paksa oleh sistem baterai.',
        `Status fitur moderasi/admin saat ini: Admin Exemption=${String(effGroup.exemptGroupAdmins)}, SimulationMode=${String(Boolean(effGroup.moderationSimulationMode))}.`,
      ],
    };
  }

  async getMultiAccountTelemetry(): Promise<{
    groupsCount: number | null;
    groupsMetadataAvailable: boolean;
    schedulerEnabled: boolean;
    lastActivityAtMs: number | null;
  }> {
    const suiteSummary = this.groupAutomation.getMultiAccountSummaryStats();
    const isConnected = Boolean(this.activeSocket && this.connectionState === 'CONNECTED');
    let groupsCount: number | null = null;
    let groupsMetadataAvailable = false;
    if (isConnected) {
      const joined = await fetchJoinedGroupsExtended(this.activeSocket).catch(() => null);
      if (Array.isArray(joined)) {
        groupsCount = joined.length;
        groupsMetadataAvailable = true;
      }
    }
    const schedulerEnabled =
      Boolean(this.groupManager.getSettings().groupScheduleEnabled) ||
      this.groupAutomation.listWorkflows().some((w) => w.enabled && w.trigger === 'SCHEDULE_TICK') ||
      this.pluginManager.getSnapshot().scheduledTasks.some((t) => t.enabled);

    return {
      groupsCount,
      groupsMetadataAvailable,
      schedulerEnabled,
      lastActivityAtMs: suiteSummary.lastActivityAtMs ?? this.lastUpdatedAtMs,
    };
  }

  async executeGroupDashboardAction(input: {
    action: string;
    groupJid: string;
    text?: string;
    targetJids?: string[];
    pollQuestion?: string;
    pollOptions?: string[];
    multiSelect?: boolean;
  }): Promise<{ ok: boolean; action: string; detail: string; data?: unknown }> {
    const action = String(input.action ?? '').trim().toUpperCase();
    const cleanJid = toBaileysGroupJid(input.groupJid);
    if (!cleanJid) {
      throw new Error('JID/ID grup tidak valid.');
    }
    if (!this.activeSocket || this.connectionState !== 'CONNECTED' || !this.activeSocket.user) {
      throw new Error('Bot WhatsApp belum terhubung. Hubungkan sesi WhatsApp terlebih dahulu.');
    }
    const sock = this.activeSocket;

    if (action === 'LOCK' || action === 'UNLOCK') {
      const res = await this.setGroupAnnouncementMode(cleanJid, action === 'LOCK' ? 'close' : 'open');
      this.groupAutomation.recordActivityEvent({
        groupJid: cleanJid,
        type: 'COMMAND',
        actorLabel: 'Dashboard',
        detail: action === 'LOCK' ? 'Grup dikunci (hanya admin)' : 'Grup dibuka (semua anggota)',
      });
      return {
        ok: true,
        action,
        detail: action === 'LOCK' ? 'Grup dikunci (mode hanya admin).' : 'Grup dibuka untuk semua anggota.',
        data: res,
      };
    }

    const detailed = await safeResolveGroupMetadataDetailed(sock, cleanJid);
    if (detailed.metadataStatus === 'UNAVAILABLE' && action !== 'SETNAME' && action !== 'SETDESC') {
      throw new Error('Metadata grup tidak tersedia saat ini dari WhatsApp.');
    }
    const ownIds = [sock.user?.id, (sock.user as { lid?: string } | undefined)?.lid].filter(
      (v): v is string => Boolean(v)
    );
    const botMeta = getParticipantMetadataInfo(detailed.participants, ownIds);

    if (action === 'GROUPINFO') {
      const adminCount = detailed.participants.filter(
        (p) => p.admin === 'admin' || p.admin === 'superadmin'
      ).length;
      const summaryLines = [
        `ℹ️ *Info Grup: ${detailed.subject || detailed.groupId}*`,
        `• ID: ${detailed.groupId}`,
        `• Anggota: ${detailed.participants.length} (Admin: ${adminCount})`,
        `• Status Chat: ${detailed.announce === true ? 'Terkunci (Admin saja)' : detailed.announce === false ? 'Terbuka' : 'Tidak diketahui'}`,
        `• Status Bot: ${botMeta.isAdmin ? 'Admin Grup' : 'Anggota Biasa'}`,
        detailed.desc ? `• Deskripsi: ${detailed.desc.slice(0, 300)}` : '',
      ]
        .filter(Boolean)
        .join('\n');
      return {
        ok: true,
        action,
        detail: summaryLines,
        data: {
          groupJid: cleanJid,
          subject: detailed.subject,
          size: detailed.participants.length,
          adminCount,
          announce: detailed.announce,
          restrict: detailed.restrict,
          botIsAdmin: botMeta.isAdmin,
          desc: detailed.desc,
        },
      };
    }

    if (action === 'TAGALL' || action === 'HIDETAG' || action === 'TAGADMIN') {
      const allIds = detailed.participants.map((p) => p.id).filter(Boolean);
      const adminIds = detailed.participants
        .filter((p) => p.admin === 'admin' || p.admin === 'superadmin')
        .map((p) => p.id)
        .filter(Boolean);
      const targets = action === 'TAGADMIN' ? adminIds : allIds;
      if (targets.length === 0) {
        throw new Error(
          action === 'TAGADMIN'
            ? 'Daftar admin grup tidak terbaca atau kosong.'
            : 'Daftar anggota grup belum tersedia.'
        );
      }
      const note = (input.text ?? '').trim();
      let bodyText: string;
      if (action === 'HIDETAG') {
        bodyText = note || '📢 Perhatian seluruh anggota grup.';
      } else {
        const heading =
          action === 'TAGADMIN'
            ? `🛡️ *Tag Admin Grup*${note ? `\n${note}` : ''}`
            : `📢 *Tag Semua Anggota*${note ? `\n${note}` : ''}`;
        const mentionLines = targets.map((jid) => `@${jid.split('@')[0]?.split(':')[0] ?? 'user'}`);
        bodyText = `${heading}\n\n${mentionLines.join(' ')}`;
      }
      const sent = await sock.sendMessage(cleanJid, { text: bodyText, mentions: targets });
      this.commandHandler.rememberBotSentId(sent?.key?.id);
      this.stats = { ...this.stats, messagesOut: (this.stats.messagesOut ?? 0) + 1 };
      this.emitStatusUpdate();
      this.groupAutomation.recordActivityEvent({
        groupJid: cleanJid,
        type: 'COMMAND',
        actorLabel: 'Dashboard',
        detail: `${action} dikirim ke ${targets.length} target`,
      });
      return {
        ok: true,
        action,
        detail: `${action} berhasil dikirim ke ${targets.length} ${action === 'TAGADMIN' ? 'admin' : 'anggota'}.`,
        data: { count: targets.length },
      };
    }

    if (action === 'POLL') {
      const q = String(input.pollQuestion ?? input.text ?? '').trim();
      const opts = Array.isArray(input.pollOptions) ? input.pollOptions : [];
      const msgId = await this.groupAutomation.sendNativePoll(
        sock,
        cleanJid,
        q,
        opts,
        Boolean(input.multiSelect),
        (id) => this.commandHandler.rememberBotSentId(id)
      );
      this.stats = { ...this.stats, messagesOut: (this.stats.messagesOut ?? 0) + 1 };
      this.emitStatusUpdate();
      return {
        ok: true,
        action,
        detail: `Polling native "${q}" berhasil dikirim ke grup.`,
        data: { messageId: msgId },
      };
    }

    if (action === 'RESETLINK') {
      if (!botMeta.isAdmin) {
        throw new Error('Gagal mereset link undangan: akun bot harus menjadi admin grup.');
      }
      const code = await sock.groupRevokeInvite(cleanJid);
      const inviteUrl = code ? `https://chat.whatsapp.com/${code}` : '';
      this.groupAutomation.recordActivityEvent({
        groupJid: cleanJid,
        type: 'COMMAND',
        actorLabel: 'Dashboard',
        detail: 'Link undangan grup direset oleh admin/owner',
      });
      return {
        ok: true,
        action,
        detail: inviteUrl
          ? `Link undangan grup berhasil direset: ${inviteUrl}`
          : 'Link undangan grup berhasil direset.',
        data: { code, inviteUrl },
      };
    }

    if (action === 'SETNAME') {
      const subject = String(input.text ?? '').trim();
      if (!subject) throw new Error('Nama grup baru tidak boleh kosong.');
      if (detailed.restrict && !botMeta.isAdmin) {
        throw new Error('Pengaturan grup membatasi edit info; akun bot harus menjadi admin grup.');
      }
      await sock.groupUpdateSubject(cleanJid, subject);
      this.groupAutomation.recordActivityEvent({
        groupJid: cleanJid,
        type: 'COMMAND',
        actorLabel: 'Dashboard',
        detail: `Nama grup diubah menjadi "${subject}"`,
      });
      return { ok: true, action, detail: `Nama grup diperbarui menjadi "${subject}".` };
    }

    if (action === 'SETDESC') {
      const desc = String(input.text ?? '').trim();
      if (detailed.restrict && !botMeta.isAdmin) {
        throw new Error('Pengaturan grup membatasi edit info; akun bot harus menjadi admin grup.');
      }
      await sock.groupUpdateDescription(cleanJid, desc);
      this.groupAutomation.recordActivityEvent({
        groupJid: cleanJid,
        type: 'COMMAND',
        actorLabel: 'Dashboard',
        detail: desc ? 'Deskripsi grup diperbarui' : 'Deskripsi grup dikosongkan',
      });
      return {
        ok: true,
        action,
        detail: desc ? 'Deskripsi grup berhasil diperbarui.' : 'Deskripsi grup berhasil dihapus.',
      };
    }

    if (action === 'PROMOTE' || action === 'DEMOTE') {
      if (!botMeta.isAdmin) {
        throw new Error(`Bot harus menjadi admin grup untuk melakukan ${action.toLowerCase()}.`);
      }
      const rawTargets = Array.isArray(input.targetJids) ? input.targetJids : [];
      if (rawTargets.length === 0) {
        throw new Error('Pilih minimal 1 nomor atau JID anggota target.');
      }
      const validatedTargets: string[] = [];
      for (const t of rawTargets) {
        const info = getParticipantMetadataInfo(detailed.participants, [t]);
        if (!info.found || !info.participantId) {
          throw new Error(`Target "${t}" tidak ditemukan sebagai anggota grup ini.`);
        }
        if (action === 'DEMOTE' && info.isOwner) {
          throw new Error('Tidak dapat menurunkan pemilik utama (superadmin) grup.');
        }
        if (action === 'DEMOTE' && botMeta.participantId && areJidsSameUser(info.participantId, botMeta.participantId)) {
          throw new Error('Bot tidak dapat melakukan demote terhadap akunnya sendiri.');
        }
        validatedTargets.push(info.participantId);
      }
      await sock.groupParticipantsUpdate(
        cleanJid,
        validatedTargets,
        action === 'PROMOTE' ? 'promote' : 'demote'
      );
      this.groupAdminCache.delete(canonicalizeGroupId(cleanJid) || cleanJid);
      this.groupAutomation.recordActivityEvent({
        groupJid: cleanJid,
        type: 'COMMAND',
        actorLabel: 'Dashboard',
        detail: `${action} pada ${validatedTargets.length} anggota`,
      });
      return {
        ok: true,
        action,
        detail: `${action === 'PROMOTE' ? 'Promote' : 'Demote'} berhasil untuk ${validatedTargets.length} anggota.`,
      };
    }

    throw new Error(`Aksi grup "${action}" tidak dikenali.`);
  }

  async setGroupAnnouncementMode(
    groupJid: string,
    mode: 'open' | 'close'
  ): Promise<{ ok: boolean; groupJid: string; groupId: string; mode: 'open' | 'close' }> {
    const cleanJid = toBaileysGroupJid(groupJid);
    const canonGroupId = canonicalizeGroupId(groupJid);
    if (!cleanJid || !canonGroupId) {
      throw new Error('ID/JID grup tidak valid.');
    }
    if (!this.activeSocket || !this.activeSocket.user) {
      throw new Error('WhatsApp belum terhubung.');
    }
    await this.activeSocket.groupSettingUpdate(
      cleanJid,
      mode === 'open' ? 'not_announcement' : 'announcement'
    );
    const notice =
      mode === 'open'
        ? '🔓 Grup telah *DIBUKA*. Semua anggota sekarang dapat mengirim pesan.'
        : '🔒 Grup telah *DITUTUP*. Hanya admin yang dapat mengirim pesan sementara waktu.';
    try {
      const sent = await this.activeSocket.sendMessage(cleanJid, { text: notice });
      this.commandHandler.rememberBotSentId(sent?.key?.id);
    } catch {
      // Ignore announcement text failure if mode updated successfully
    }
    this.logger.push(
      'SUCCESS',
      'GROUP',
      `Status grup ${canonGroupId} diubah ke ${mode === 'open' ? 'TERBUKA' : 'TERTUTUP'}.`
    );
    return { ok: true, groupJid: cleanJid, groupId: canonGroupId, mode };
  }

  private async resolveGroupAdminRoles(
    sock: WASocket,
    groupJid: string,
    participantJid?: string
  ): Promise<{ senderIsAdmin: boolean; botIsAdmin: boolean; metadataStatus: 'RESOLVED' | 'UNAVAILABLE' }> {
    if (!isGroupTransportJid(groupJid)) {
      return { senderIsAdmin: false, botIsAdmin: false, metadataStatus: 'UNAVAILABLE' };
    }
    const cacheKey = canonicalizeGroupId(groupJid) || groupJid;
    const now = Date.now();
    const cached = this.groupAdminCache.get(cacheKey);
    let admins: Set<string>;
    if (cached && now - cached.fetchedAtMs < 120_000) {
      admins = cached.admins;
    } else {
      const meta = await resolveGroupMetadataSafe(sock, groupJid);
      if (meta.metadataStatus === 'UNAVAILABLE') {
        return { senderIsAdmin: false, botIsAdmin: false, metadataStatus: 'UNAVAILABLE' };
      }
      admins = new Set<string>();
      for (const p of meta.participants) {
        if (p.admin === 'admin' || p.admin === 'superadmin') {
          admins.add(jidNormalizedUser(p.id));
          const canon = canonicalizeGroupParticipantId(p.id);
          if (canon) admins.add(canon);
          const digits = extractJidDigits(p.id);
          if (digits) admins.add(digits);
          const phoneDigits = p.phoneNumber ? extractJidDigits(p.phoneNumber) : '';
          if (phoneDigits) admins.add(phoneDigits);
        }
      }
      if (this.groupAdminCache.size >= 500 && !this.groupAdminCache.has(cacheKey)) {
        const oldestKey = this.groupAdminCache.keys().next().value;
        if (oldestKey) this.groupAdminCache.delete(oldestKey);
      }
      this.groupAdminCache.set(cacheKey, { admins, fetchedAtMs: now });
    }

    const matchesAdminSet = (jid: string | undefined | null): boolean => {
      if (!jid) return false;
      const normalized = jid.includes('@') ? jidNormalizedUser(jid) : jid;
      const canon = canonicalizeGroupParticipantId(jid);
      const digits = extractJidDigits(jid);
      return (
        admins.has(normalized) ||
        (Boolean(canon) && admins.has(canon)) ||
        (Boolean(digits) && admins.has(digits))
      );
    };

    const botIds = [sock.user?.id, (sock.user as { lid?: string } | undefined)?.lid];
    const botIsAdmin = botIds.some((id) => matchesAdminSet(id));
    const senderIsAdmin = participantJid ? matchesAdminSet(participantJid) : false;
    return { senderIsAdmin, botIsAdmin, metadataStatus: 'RESOLVED' };
  }

  private async isGroupAdmin(
    sock: WASocket,
    groupJid: string,
    participantJid: string
  ): Promise<boolean> {
    if (!participantJid || !isGroupTransportJid(groupJid)) return false;
    const roles = await this.resolveGroupAdminRoles(sock, groupJid, participantJid);
    return roles.senderIsAdmin;
  }

  // ── OpsToolkit (Cashbook, Device Health, Interactive Reminders) ─────────────

  getOpsToolkitSnapshot() {
    const offset = this.groupManager.getSettings().groupScheduleTimezoneOffset ?? 420;
    return this.opsToolkit.getSnapshot(offset);
  }

  addCashEntry(input: {
    type: 'IN' | 'OUT';
    amount: number;
    category?: string;
    note?: string;
    source?: 'WA' | 'DASHBOARD';
  }) {
    return this.opsToolkit.addCashEntry(input);
  }

  deleteCashEntry(id: string): { deleted: boolean } {
    return { deleted: this.opsToolkit.deleteCashEntry(id) };
  }

  exportCashCsv(): string {
    const offset = this.groupManager.getSettings().groupScheduleTimezoneOffset ?? 420;
    return this.opsToolkit.exportCashCsv(offset);
  }

  updateDeviceHealthSettings(patch: Record<string, unknown>) {
    return this.opsToolkit.updateHealthSettings(patch);
  }

  private async sendOwnerSystemAlert(text: string): Promise<boolean> {
    if (!this.activeSocket || this.connectionState !== 'CONNECTED' || !this.activeSocket.user?.id) {
      return false;
    }
    try {
      const dest =
        this.forwardingRouter.resolveDestination(this.activeSocket, {
          category: 'ADMIN',
          fallbackCategory: 'NOTIFICATIONS',
        }).jid || jidNormalizedUser(this.activeSocket.user.id);
      if (!dest) return false;
      const sent = await this.activeSocket.sendMessage(dest, { text });
      this.commandHandler.rememberBotSentId(sent?.key?.id);
      this.stats = { ...this.stats, messagesOut: (this.stats.messagesOut ?? 0) + 1 };
      return true;
    } catch {
      return false;
    }
  }

  async reportDeviceHealth(input: {
    batteryPercent: number;
    isCharging: boolean;
    temperatureC: number;
    thermalStatus?: unknown;
    thermalStatusCode?: number;
    source?: 'ANDROID' | 'MANUAL_TEST';
  }) {
    const result = this.opsToolkit.evaluateDeviceHealth(input);
    this.recomputePowerThermalPolicy('device_health');
    let sentToOwner = false;
    if (result.alerts.length > 0) {
      const body = [
        `📱 *WA AGENT — Monitoring HP (${this.botLabel})*`,
        ...result.alerts,
      ].join('\n\n');
      sentToOwner = await this.sendOwnerSystemAlert(body);
    }
    this.emitStatusUpdate();
    return {
      ...result,
      sentToOwner,
      powerThermal: this.getPowerThermalSnapshot(),
    };
  }

  upsertInteractiveReminder(input: {
    id?: string;
    title: string;
    kind: 'BILL' | 'BIRTHDAY' | 'ATTENDANCE';
    targetJid: string;
    messageText: string;
    scheduleDate: string;
    scheduleTime: string;
    repeat: 'ONCE' | 'DAILY' | 'MONTHLY' | 'YEARLY';
    timezoneOffsetMinutes?: number;
    confirmKeywords?: string[];
    enabled?: boolean;
  }) {
    return this.opsToolkit.upsertReminder(input);
  }

  deleteInteractiveReminder(id: string): { deleted: boolean } {
    return { deleted: this.opsToolkit.deleteReminder(id) };
  }

  clearReminderConfirmations(id: string): { cleared: boolean } {
    return { cleared: this.opsToolkit.clearConfirmations(id) };
  }

  // ── Gemini Smart Auto-Reply ─────────────────────────────────────────────────

  getGeminiAutoReplySnapshot(options?: { redactMaskedKey?: boolean }): GeminiSmartAutoReplySnapshot {
    return this.geminiAutoReply.getSnapshot(options);
  }

  updateGeminiAutoReplySettings(
    patch: Partial<GeminiSmartAutoReplySettings>
  ): GeminiSmartAutoReplySnapshot {
    return this.geminiAutoReply.updateSettings(patch);
  }

  async testGeminiAutoReply(input: {
    messageText: string;
    senderName?: string;
    isGroup?: boolean;
    tone?: GeminiReplyTone;
    customPersona?: string;
    businessContext?: string;
    maxReplySentences?: number;
    language?: GeminiReplyLanguage;
    includeSenderName?: boolean;
  }): Promise<{ replyText: string; tone: GeminiReplyTone; model: string; latencyMs: number }> {
    return this.geminiAutoReply.generateReply({
      remoteJid: 'dashboard-preview',
      senderName: input.senderName || 'Pelanggan',
      messageText: input.messageText,
      isGroup: Boolean(input.isGroup),
      isPreview: true,
      override: {
        tone: input.tone,
        customPersona: input.customPersona,
        businessContext: input.businessContext,
        maxReplySentences: input.maxReplySentences,
        language: input.language,
        includeSenderName: input.includeSenderName,
      },
    });
  }

  clearGeminiAutoReplyHistory(remoteJid?: string): { clearedChats: number } {
    return this.geminiAutoReply.clearHistory(remoteJid);
  }

  private async tickInteractiveReminders(): Promise<void> {
    if (!this.activeSocket || !this.activeSocket.user) return;
    const due = this.opsToolkit.evaluateDueReminders(Date.now());
    for (const rem of due) {
      try {
        const hint =
          rem.confirmKeywords.length > 0
            ? `\n\n_Balas dengan *${rem.confirmKeywords[0]}* untuk konfirmasi otomatis._`
            : '';
        const sent = await this.activeSocket.sendMessage(rem.targetJid, {
          text: `${rem.messageText}${hint}`,
        });
        this.commandHandler.rememberBotSentId(sent?.key?.id);
        this.stats = {
          ...this.stats,
          messagesOut: (this.stats.messagesOut ?? 0) + 1,
          scheduledExecuted: (this.stats.scheduledExecuted ?? 0) + 1,
        };
        this.logger.push('SUCCESS', 'SYSTEM', `Reminder "${rem.title}" terkirim ke ${rem.targetJid}.`);
      } catch (err) {
        const reason = err instanceof Error ? err.message : 'Error';
        this.logger.push('WARN', 'SYSTEM', `Gagal mengirim reminder "${rem.title}": ${reason}`);
      }
    }
  }

  private async tickPersonalReminders(): Promise<void> {
    const snap = this.personalReminderTodo.getSnapshot();
    const due = this.personalReminderTodo.evaluateDueReminders(Date.now());
    if (due.length === 0) return;

    const ownerFallbackJid =
      snap.ownerNotificationJid ||
      (this.activeSocket ? resolveOwnerPrivateChatJid(this.activeSocket) : null) ||
      '';

    for (const rem of due) {
      const wantWa = rem.channel === 'WHATSAPP_OWNER' || rem.channel === 'BOTH';
      const wantLocal = rem.channel === 'ANDROID_LOCAL' || rem.channel === 'BOTH';
      const targetJid = rem.targetJid || ownerFallbackJid;

      if (wantWa && this.activeSocket && this.activeSocket.user && targetJid) {
        try {
          const text = [
            `⏰ *PENGINGAT PRIBADI CUYARA*`,
            `• *Agenda:* ${rem.title}`,
            ...(rem.message && rem.message !== rem.title ? [`• *Pesan:* ${rem.message}`] : []),
            `• *Jadwal:* ${rem.scheduleDateYmd} ${rem.scheduleTimeHhMm} (${rem.timeZone}) · ${rem.repeat}`,
            '',
            `_Balas *#ingat snooze ${rem.id} 10* untuk tunda 10 menit._`,
          ].join('\n');
          const sent = await this.activeSocket.sendMessage(targetJid, { text });
          this.commandHandler.rememberBotSentId(sent?.key?.id);
          this.stats = {
            ...this.stats,
            messagesOut: (this.stats.messagesOut ?? 0) + 1,
            scheduledExecuted: (this.stats.scheduledExecuted ?? 0) + 1,
          };
          this.personalReminderTodo.recordDeliveryLog({
            reminderId: rem.id,
            title: rem.title,
            channel: rem.channel,
            targetJid,
            status: 'DELIVERED',
            detail: `Notifikasi WhatsApp terkirim ke ${targetJid}.`,
            triggeredAtMs: Date.now(),
          });
          this.logger.push('SUCCESS', 'SCHEDULER', `Pengingat pribadi "${rem.title}" terkirim ke ${targetJid}.`);
        } catch (err) {
          const reason = err instanceof Error ? err.message : 'Error';
          this.personalReminderTodo.recordDeliveryLog({
            reminderId: rem.id,
            title: rem.title,
            channel: rem.channel,
            targetJid,
            status: 'FAILED',
            detail: reason,
            triggeredAtMs: Date.now(),
          });
          this.logger.push('WARN', 'SCHEDULER', `Gagal mengirim pengingat "${rem.title}": ${reason}`);
        }
      } else if (wantLocal) {
        this.personalReminderTodo.recordDeliveryLog({
          reminderId: rem.id,
          title: rem.title,
          channel: rem.channel,
          targetJid: targetJid || 'android_local',
          status: 'LOCAL_TRIGGERED',
          detail: 'Pengingat lokal aktif pada perangkat.',
          triggeredAtMs: Date.now(),
        });
        this.logger.push('INFO', 'SCHEDULER', `Pengingat lokal terpicu: "${rem.title}".`);
      } else {
        this.personalReminderTodo.recordDeliveryLog({
          reminderId: rem.id,
          title: rem.title,
          channel: rem.channel,
          targetJid: targetJid || '-',
          status: 'FAILED',
          detail: 'Bot WhatsApp belum terhubung atau nomor owner pengingat belum tersedia.',
          triggeredAtMs: Date.now(),
        });
      }
    }
  }

  private async tickGroupOpenCloseSchedule(): Promise<void> {
    if (!this.activeSocket || !this.activeSocket.user) return;
    const transition = this.groupManager.evaluateGroupScheduleTransition(Date.now());
    if (!transition) return;
    for (const jid of transition.groupJids) {
      try {
        await this.setGroupAnnouncementMode(jid, transition.action);
      } catch (err) {
        const reason = err instanceof Error ? err.message : 'Error';
        this.logger.push(
          'WARN',
          'GROUP',
          `Jadwal ${transition.action === 'open' ? 'buka' : 'tutup'} grup (${transition.hhmm}) gagal di ${jid}: ${reason}`
        );
      }
    }
  }

  private async tickVisualWorkflowSchedule(): Promise<void> {
    if (!this.activeSocket || !this.activeSocket.user) return;
    const workflows = this.groupAutomation.listWorkflows().filter(
      (w) => w.enabled && w.trigger === 'SCHEDULE_TICK'
    );
    if (workflows.length === 0) return;

    const joinedGroups = await fetchJoinedGroupsExtended(this.activeSocket).catch(() => []);
    for (const g of joinedGroups) {
      const planned = this.groupAutomation.evaluateWorkflows({
        trigger: 'SCHEDULE_TICK',
        groupJid: g.jid,
        groupSubject: g.subject,
        memberCount: g.size,
        botIsAdmin: g.isAdmin,
        nowMs: Date.now(),
      });
      if (planned.length > 0) {
        await this.executePlannedVisualWorkflows(this.activeSocket, planned, {
          groupJid: g.jid,
          botIsAdmin: g.isAdmin,
        });
      }
    }
  }

  private async executePlannedVisualWorkflows(
    sock: WASocket,
    plannedList: WorkflowPlannedExecution[],
    context: {
      groupJid: string;
      participantJid?: string;
      triggerMsg?: WAMessage;
      botIsAdmin: boolean;
    }
  ): Promise<void> {
    for (const plan of plannedList) {
      const executed: string[] = [];
      let blockedReason: string | null = null;
      let hadError = false;

      for (const act of plan.actions) {
        const { spec, renderedMessage } = act;
        const needsAdmin =
          Boolean(spec.requireBotAdmin) ||
          spec.type === 'DELETE_MESSAGE' ||
          spec.type === 'LOCK_GROUP' ||
          spec.type === 'UNLOCK_GROUP';
        if (needsAdmin && !context.botIsAdmin) {
          blockedReason = `Aksi ${spec.type} dilewati karena bot bukan Admin Grup.`;
          continue;
        }
        try {
          if (spec.type === 'SEND_GROUP_MESSAGE' || spec.type === 'SEND_WELCOME_DM') {
            const textOut = renderedMessage.trim();
            if (textOut) {
              const targetJid =
                spec.type === 'SEND_WELCOME_DM' && context.participantJid?.includes('@s.whatsapp.net')
                  ? context.participantJid
                  : context.groupJid;
              const mentions =
                targetJid === context.groupJid && context.participantJid?.includes('@')
                  ? [context.participantJid]
                  : undefined;
              const sent = await sock.sendMessage(
                targetJid,
                mentions ? { text: textOut, mentions } : { text: textOut }
              );
              this.commandHandler.rememberBotSentId(sent?.key?.id);
              this.stats = { ...this.stats, messagesOut: (this.stats.messagesOut ?? 0) + 1 };
              this.emitStatusUpdate();
              executed.push(spec.type);
            }
          } else if (spec.type === 'APPLY_WARNING' && context.participantJid) {
            this.groupAutomation.addWarning({
              groupJid: context.groupJid,
              participantJid: context.participantJid,
              reason: renderedMessage || `Workflow "${plan.workflow.name}"`,
              action: 'WORKFLOW_WARN',
            });
            executed.push('APPLY_WARNING');
          } else if (spec.type === 'DELETE_MESSAGE' && context.triggerMsg?.key?.id) {
            await sock.sendMessage(context.groupJid, { delete: context.triggerMsg.key });
            executed.push('DELETE_MESSAGE');
          } else if (spec.type === 'LOCK_GROUP' || spec.type === 'UNLOCK_GROUP') {
            await this.setGroupAnnouncementMode(
              context.groupJid,
              spec.type === 'LOCK_GROUP' ? 'close' : 'open'
            );
            executed.push(spec.type);
          } else if (spec.type === 'LOG_SECURITY_NOTE') {
            this.groupAutomation.recordActivityEvent({
              groupJid: context.groupJid,
              type: 'SCHEDULE',
              actorLabel: plan.workflow.name,
              detail: renderedMessage || 'Catatan workflow visual dicatat.',
            });
            executed.push('LOG_SECURITY_NOTE');
          }
        } catch (err) {
          hadError = true;
          blockedReason = sanitizeLogText(
            err instanceof Error ? err.message : 'Eksekusi aksi workflow gagal'
          );
        }
      }

      const status: AuditExecutionStatus =
        executed.length > 0 && !hadError && !blockedReason
          ? 'SUCCESS'
          : executed.length > 0
            ? 'PARTIAL'
            : hadError
              ? 'FAILED'
              : 'BLOCKED';

      this.groupAutomation.markWorkflowCompleted({
        workflowId: plan.workflow.id,
        groupJid: context.groupJid,
        status,
        actionsExecuted: executed,
        reason:
          executed.length > 0
            ? `Berhasil menjalankan ${executed.join(', ')}`
            : blockedReason || 'Tidak ada aksi yang dapat dieksekusi',
        blockedReason,
      });
    }
  }

  getSmartResponderSnapshot(): SmartResponderSnapshot {
    return this.smartResponder.getSnapshot();
  }

  upsertSmartReplyRule(input: {
    id?: string;
    name: string;
    enabled?: boolean;
    keywords: string[];
    matchMode?: AutoReplyMatchMode;
    scope?: AutoReplyScope;
    replyText: string;
    cooldownSec?: number;
  }): KeywordAutoReplyRule {
    return this.smartResponder.upsertRule(input);
  }

  deleteSmartReplyRule(id: string): { deleted: boolean } {
    return this.smartResponder.deleteRule(id);
  }

  updateAfkSettings(patch: Partial<AfkSettings>): AfkSettings {
    return this.smartResponder.updateAfk(patch);
  }

  updateBusinessHoursSettings(patch: Partial<BusinessHoursSettings>): BusinessHoursSettings {
    return this.smartResponder.updateBusinessHours(patch);
  }

  getWebhooksSnapshot(): { endpoints: WebhookEndpoint[]; logs: WebhookDeliveryLog[] } {
    return this.webhookManager.getSnapshot();
  }

  async upsertWebhook(input: {
    id?: string;
    name: string;
    url: string;
    secretHeader?: string;
    events?: string[];
    enabled?: boolean;
  }): Promise<{ endpoints: WebhookEndpoint[]; logs: WebhookDeliveryLog[] }> {
    try {
      return await this.webhookManager.upsertEndpoint(input);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Webhook validation error';
      if (msg.includes('SSRF')) {
        this.securityAudit.record('dashboard_api', 'SSRF_BLOCKED', false, msg);
        this.logger.push('WARN', 'SECURITY', `Webhook ditolak oleh SSRF guard: ${msg}`);
      }
      throw err;
    }
  }

  deleteWebhook(id: string): { endpoints: WebhookEndpoint[]; logs: WebhookDeliveryLog[] } {
    return this.webhookManager.deleteEndpoint(id);
  }

  async testWebhook(id: string): Promise<WebhookDeliveryLog[]> {
    return this.webhookManager.dispatchEvent(
      'TEST_PING',
      { source: 'CUYARA_CORE', timestampMs: Date.now() },
      id
    );
  }

  listProfiles(): ConfigProfile[] {
    return this.templateProfileBroadcast.listProfiles();
  }

  saveCurrentAsProfile(name: string, description?: string): ConfigProfile[] {
    return this.templateProfileBroadcast.saveCurrentAsProfile(name, description);
  }

  applyProfile(id: string): AutoReadStoryConfig {
    const cfg = this.templateProfileBroadcast.applyProfile(id);
    this.priorityDirectory.syncFromConfig();
    this.emitStatusUpdate();
    return cfg;
  }

  deleteProfile(id: string): ConfigProfile[] {
    return this.templateProfileBroadcast.deleteProfile(id);
  }

  listTemplates(): MessageTemplateItem[] {
    return this.templateProfileBroadcast.listTemplates();
  }

  upsertTemplate(input: {
    id?: string;
    name: string;
    category?: string;
    content: string;
  }): MessageTemplateItem[] {
    return this.templateProfileBroadcast.upsertTemplate(input);
  }

  deleteTemplate(id: string): MessageTemplateItem[] {
    return this.templateProfileBroadcast.deleteTemplate(id);
  }

  listBroadcasts(): BroadcastJob[] {
    return this.templateProfileBroadcast.listBroadcasts();
  }

  async runBroadcast(input: {
    title?: string;
    targets: string[];
    messageText: string;
    delayMs?: number;
    minDelayMs?: number;
    maxDelayMs?: number;
  }): Promise<BroadcastJob> {
    return this.templateProfileBroadcast.runBroadcast(
      this.activeSocket,
      input,
      (id) => this.commandHandler.rememberBotSentId(id),
      () => {
        this.stats = { ...this.stats, messagesOut: (this.stats.messagesOut ?? 0) + 1 };
        this.emitStatusUpdate();
      }
    );
  }

  listBackups(): BackupRecord[] {
    return this.backupManager.list();
  }

  private buildBackupBundlePayload(): BackupBundlePayload {
    return {
      schemaVersion: 2,
      exportedAtMs: Date.now(),
      excludesAuthSession: true,
      config: this.configManager.get(),
      priorityEntries: this.priorityDirectory.list(),
      keywordAlerts: this.keywordAlerts.list(),
      contactMonitors: this.contactMonitor.list(),
      groupSettings: this.groupManager.getSettings(),
      templates: this.templateProfileBroadcast.listTemplates(),
      profiles: this.templateProfileBroadcast.listProfiles(),
      forwarding: this.forwardingRouter.getSnapshot(),
      pluginsSnapshot: this.pluginManager.getSnapshot(),
      workflowsSnapshot: this.automationEngine.getSnapshot(),
      smartResponder: this.smartResponder.getSnapshot(),
      opsToolkit: this.opsToolkit.getSnapshot(),
      geminiAutoReply: this.geminiAutoReply.getSettings(),
      privateForwarder: this.privateChatForwarder.getSnapshot(),
      personalReminderTodo: this.personalReminderTodo.getSnapshot(),
    };
  }

  createBackupSnapshot(): { record: BackupRecord; jsonText: string } {
    const bundle = this.buildBackupBundlePayload();
    const res = this.backupManager.createBackup(bundle);
    this.securityAudit.record('system', 'BACKUP_CREATED', true, `Created ${res.record.fileName} (no session secrets)`);
    this.logger.push('SUCCESS', 'BACKUP', `Snapshot backup dibuat: ${res.record.fileName} (${res.record.sizeLabel}).`);
    return res;
  }

  exportEncryptedBackup(passphrase: string): { fileName: string; envelope: EncryptedBackupEnvelope } {
    const bundle = this.buildBackupBundlePayload();
    const envelope = encryptBackupBundle(bundle, passphrase);
    const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const fileName = `cuyara-core-backup-${stamp}.cuyara.enc`;
    this.securityAudit.record('dashboard_api', 'ENCRYPTED_BACKUP_EXPORTED', true, `Exported ${fileName}`);
    this.logger.push('SUCCESS', 'BACKUP', `Backup terenkripsi AES-256-GCM dibuat: ${fileName}.`);
    return { fileName, envelope };
  }

  restoreEncryptedBackup(
    envelope: unknown,
    passphrase: string
  ): { restoredSections: string[] } {
    const decrypted = decryptBackupBundle(envelope, passphrase);
    return this.restoreBackupPayload(decrypted as Partial<BackupBundlePayload>);
  }

  getBackupFile(id: string) {
    return this.backupManager.getBackupFile(id);
  }

  restoreBackupPayload(bundle: Partial<BackupBundlePayload>): { restoredSections: string[] } {
    const restoredSections: string[] = [];
    if (bundle.config && typeof bundle.config === 'object') {
      this.configManager.update(bundle.config);
      restoredSections.push('config');
    }
    if (Array.isArray(bundle.priorityEntries)) {
      this.priorityDirectory.replaceAll(bundle.priorityEntries);
      restoredSections.push('priorityEntries');
    }
    if (Array.isArray(bundle.keywordAlerts)) {
      this.keywordAlerts.replaceAll(bundle.keywordAlerts);
      restoredSections.push('keywordAlerts');
    }
    if (Array.isArray(bundle.contactMonitors)) {
      this.contactMonitor.replaceAll(bundle.contactMonitors);
      restoredSections.push('contactMonitors');
    }
    if (bundle.groupSettings && typeof bundle.groupSettings === 'object') {
      this.groupManager.updateSettings(bundle.groupSettings);
      restoredSections.push('groupSettings');
    }
    if (Array.isArray(bundle.templates) || Array.isArray(bundle.profiles)) {
      this.templateProfileBroadcast.replaceTemplatesAndProfiles({
        templates: bundle.templates,
        profiles: bundle.profiles,
      });
      restoredSections.push('templates_profiles');
    }
    if (bundle.smartResponder && typeof bundle.smartResponder === 'object') {
      this.smartResponder.replaceAll(bundle.smartResponder as Partial<SmartResponderSnapshot>);
      restoredSections.push('smartResponder');
    }
    if (bundle.opsToolkit && typeof bundle.opsToolkit === 'object') {
      this.opsToolkit.replaceAll(bundle.opsToolkit);
      restoredSections.push('opsToolkit');
    }
    if (bundle.geminiAutoReply && typeof bundle.geminiAutoReply === 'object') {
      this.geminiAutoReply.replaceAll(bundle.geminiAutoReply);
      restoredSections.push('geminiAutoReply');
    }
    if (bundle.privateForwarder && typeof bundle.privateForwarder === 'object') {
      this.privateChatForwarder.replaceAll(bundle.privateForwarder as Partial<PrivateForwarderSnapshot>);
      restoredSections.push('privateForwarder');
    }
    const extraBundle = bundle as Record<string, unknown>;
    if (extraBundle.personalReminderTodo && typeof extraBundle.personalReminderTodo === 'object') {
      this.personalReminderTodo.replaceAll(extraBundle.personalReminderTodo);
      restoredSections.push('personalReminderTodo');
    }
    this.securityAudit.record('dashboard_api', 'BACKUP_RESTORED', true, `Restored: ${restoredSections.join(', ')}`);
    this.logger.push('SUCCESS', 'BACKUP', `Backup dipulihkan (${restoredSections.join(', ') || 'kosong'}).`);
    this.logger.push('INFO', 'SECURITY', `Audit keamanan: restore backup (${restoredSections.length} bagian).`);
    this.emitStatusUpdate();
    return { restoredSections };
  }

  private buildConfigMigrationState(): ConfigMigrationState {
    const pluginSnapshot = this.openPluginHost.getSnapshot();
    const pluginConfigs: MigrationPluginConfigs = {};
    for (const p of pluginSnapshot.plugins) {
      pluginConfigs[p.id] = {
        enabled: p.enabled,
        config: { ...(p.config ?? {}) },
      };
    }
    const fw = this.forwardingRouter.getSnapshot();
    const wf = this.automationEngine.getSnapshot();
    const ops = this.opsToolkit.getSnapshot();
    const pf = this.privateChatForwarder.getSnapshot();
    const pr = this.personalReminderTodo.getSnapshot();
    const gemini = this.geminiAutoReply.getSettings();

    return {
      config: this.configManager.get(),
      priorityEntries: this.priorityDirectory.list(),
      keywordAlerts: this.keywordAlerts.list(),
      contactMonitors: this.contactMonitor.list(),
      groupSettings: this.groupManager.getSettings(),
      templates: this.templateProfileBroadcast.listTemplates(),
      profiles: this.templateProfileBroadcast.listProfiles(),
      forwarding: {
        defaultMode: fw.defaultMode,
        defaultTargetJid: fw.defaultTargetJid,
        rules: fw.rules,
      },
      workflows: wf.workflows,
      smartResponder: this.smartResponder.getSnapshot(),
      geminiAutoReply: {
        enabled: gemini.enabled,
        tone: gemini.tone,
        customPersona: gemini.customPersona,
        businessContext: gemini.businessContext,
        scope: gemini.scope,
        cooldownSec: gemini.cooldownSec,
        maxReplySentences: gemini.maxReplySentences,
        language: gemini.language,
        includeSenderName: gemini.includeSenderName,
        skipOwner: gemini.skipOwner,
        excludedNumbers: [...gemini.excludedNumbers],
      },
      opsToolkit: {
        deviceHealthSettings: { ...ops.deviceHealthSettings } as unknown as Record<string, unknown>,
        reminders: ops.reminders as unknown as Array<Record<string, unknown>>,
        cashEntries: ops.cashEntries as unknown as Array<Record<string, unknown>>,
      },
      privateForwarder: {
        enabled: pf.enabled,
        destinations: pf.destinations,
        mediaFilter: pf.mediaFilter,
        excludedDigits: pf.excludedDigits,
      },
      personalReminderTodo: {
        ownerNotificationJid: pr.ownerNotificationJid,
        defaultChannel: pr.defaultChannel,
        timeZone: pr.timeZone,
        reminders: pr.reminders as unknown as Array<Record<string, unknown>>,
        todos: pr.todos as unknown as Array<Record<string, unknown>>,
      },
      pluginConfigs,
    };
  }

  exportMigrationFeatureState(): ConfigMigrationState {
    return this.buildConfigMigrationState();
  }

  async applyMigrationFeatureState(nextState: ConfigMigrationState): Promise<void> {
    await this.restoreConfigMigrationSnapshot(nextState);
    this.lastConfigUpdatedAtMs = Date.now();
    this.emitStatusUpdate();
  }

  getSessionDirectoryPath(): string {
    return this.authManager.getSessionDirectory();
  }

  reloadAuthSessionFromDisk(): void {
    this.authManager.restoreCredsFromBackupIfNeeded();
  }

  exportEncryptedConfigMigration(
    passphrase: string,
    includeSections?: MigrationSectionId[]
  ): { fileName: string; envelope: EncryptedConfigMigrationEnvelope } {
    const res = exportConfigMigrationBundle({
      currentState: this.buildConfigMigrationState(),
      passphrase,
      sourceProduct: 'WA AGENT',
      includeSections,
    });
    this.securityAudit.record(
      'dashboard_api',
      'CONFIG_MIGRATION_EXPORTED',
      true,
      `Exported ${res.fileName} (no session/secrets)`
    );
    this.logger.push('SUCCESS', 'BACKUP', `Bundel migrasi konfigurasi terenkripsi dibuat: ${res.fileName}.`);
    return res;
  }

  previewEncryptedConfigMigration(
    envelopeOrPayload: unknown,
    passphrase?: string
  ): ConfigMigrationPreviewReport {
    const { report } = previewConfigMigration({
      envelopeOrPayload,
      passphrase,
      currentState: this.buildConfigMigrationState(),
    });
    this.securityAudit.record(
      'dashboard_api',
      'CONFIG_MIGRATION_PREVIEWED',
      true,
      `Preview ${report.sourceFormat} (${report.availableSections.length} sections, ${report.conflicts.length} conflicts)`
    );
    return report;
  }

  private async restoreConfigMigrationSnapshot(snapshot: ConfigMigrationState): Promise<void> {
    this.configManager.update(snapshot.config);
    this.priorityDirectory.replaceAll(snapshot.priorityEntries);
    this.keywordAlerts.replaceAll(snapshot.keywordAlerts);
    this.contactMonitor.replaceAll(snapshot.contactMonitors);
    this.groupManager.updateSettings(snapshot.groupSettings);
    this.templateProfileBroadcast.replaceTemplatesAndProfiles({
      templates: snapshot.templates,
      profiles: snapshot.profiles,
    });
    this.forwardingRouter.replaceRules(snapshot.forwarding.rules, {
      defaultMode: snapshot.forwarding.defaultMode,
      defaultTargetJid: snapshot.forwarding.defaultTargetJid,
    });
    this.automationEngine.replaceWorkflows(snapshot.workflows);
    this.smartResponder.replaceAll(snapshot.smartResponder);
    this.geminiAutoReply.replaceAll(snapshot.geminiAutoReply);
    this.opsToolkit.replaceAll(snapshot.opsToolkit);
    this.privateChatForwarder.replaceAll(snapshot.privateForwarder);
    this.personalReminderTodo.replaceAll(snapshot.personalReminderTodo);
    for (const [pluginId, cfgEntry] of Object.entries(snapshot.pluginConfigs)) {
      try {
        if (typeof cfgEntry.enabled === 'boolean') {
          await this.openPluginHost.setPluginEnabled(pluginId, cfgEntry.enabled);
        }
        if (cfgEntry.config && Object.keys(cfgEntry.config).length > 0) {
          await this.openPluginHost.updatePluginConfig(pluginId, cfgEntry.config);
        }
      } catch {
        // Best-effort plugin rollback
      }
    }
  }

  async importEncryptedConfigMigration(params: {
    envelopeOrPayload: unknown;
    passphrase?: string;
    conflictStrategy: MigrationConflictStrategy;
    selectedSections?: MigrationSectionId[];
    simulateApplyFailureForTest?: boolean;
  }): Promise<ConfigMigrationApplySummary> {
    const rollbackSnapshot = this.buildConfigMigrationState();
    const { nextState, summary } = applyConfigMigration({
      envelopeOrPayload: params.envelopeOrPayload,
      passphrase: params.passphrase,
      currentState: rollbackSnapshot,
      conflictStrategy: params.conflictStrategy,
      selectedSections: params.selectedSections,
    });

    const applied = new Set(summary.appliedSections);
    try {
      if (applied.has('config')) {
        this.configManager.update(nextState.config);
        this.priorityDirectory.syncFromConfig();
      }
      if (applied.has('priorityEntries')) {
        this.priorityDirectory.replaceAll(nextState.priorityEntries);
      }
      if (applied.has('keywordAlerts')) {
        this.keywordAlerts.replaceAll(nextState.keywordAlerts);
      }
      if (applied.has('contactMonitors')) {
        this.contactMonitor.replaceAll(nextState.contactMonitors);
      }
      if (applied.has('groupSettings')) {
        this.groupManager.updateSettings(nextState.groupSettings);
      }
      if (applied.has('templates') || applied.has('profiles')) {
        this.templateProfileBroadcast.replaceTemplatesAndProfiles({
          templates: applied.has('templates') ? nextState.templates : undefined,
          profiles: applied.has('profiles') ? nextState.profiles : undefined,
        });
      }
      if (applied.has('forwarding')) {
        this.forwardingRouter.replaceRules(nextState.forwarding.rules, {
          defaultMode: nextState.forwarding.defaultMode,
          defaultTargetJid: nextState.forwarding.defaultTargetJid,
        });
      }
      if (applied.has('workflows')) {
        this.automationEngine.replaceWorkflows(nextState.workflows);
      }
      if (applied.has('smartResponder')) {
        this.smartResponder.replaceAll(nextState.smartResponder);
      }
      if (applied.has('geminiAutoReply')) {
        this.geminiAutoReply.replaceAll(nextState.geminiAutoReply);
      }
      if (applied.has('opsToolkit')) {
        this.opsToolkit.replaceAll(nextState.opsToolkit);
      }
      if (applied.has('privateForwarder')) {
        this.privateChatForwarder.replaceAll(nextState.privateForwarder);
      }
      if (applied.has('personalReminderTodo')) {
        this.personalReminderTodo.replaceAll(nextState.personalReminderTodo);
      }
      if (params.simulateApplyFailureForTest) {
        throw new Error('Simulasi kegagalan penyimpanan saat menerapkan konfigurasi.');
      }
      if (applied.has('pluginConfigs')) {
        for (const [pluginId, cfgEntry] of Object.entries(nextState.pluginConfigs)) {
          try {
            if (typeof cfgEntry.enabled === 'boolean') {
              await this.openPluginHost.setPluginEnabled(pluginId, cfgEntry.enabled);
            }
            if (cfgEntry.config && Object.keys(cfgEntry.config).length > 0) {
              await this.openPluginHost.updatePluginConfig(pluginId, cfgEntry.config);
            }
          } catch {
            // Skip plugin IDs not present in target Core environment
          }
        }
      }
    } catch (err) {
      await this.restoreConfigMigrationSnapshot(rollbackSnapshot);
      const msg = err instanceof Error ? err.message : 'Gagal menerapkan bundel migrasi konfigurasi.';
      this.logger.push('ERROR', 'BACKUP', `Penerapan migrasi gagal dan di-rollback: ${sanitizeLogText(msg)}`);
      throw new ConfigMigrationError(
        'APPLY_FAILED',
        `Penerapan konfigurasi gagal sehingga seluruh perubahan dikembalikan ke snapshot lokal sebelumnya (${msg}).`
      );
    }

    this.lastConfigUpdatedAtMs = Date.now();
    this.securityAudit.record(
      'dashboard_api',
      'CONFIG_MIGRATION_IMPORTED',
      true,
      `Imported (${summary.strategy}): ${summary.appliedSections.join(', ')}`
    );
    this.logger.push(
      'SUCCESS',
      'BACKUP',
      `Migrasi konfigurasi diterapkan (${summary.strategy}: +${summary.addedCount} baru, ${summary.overwrittenCount} timpa, ${summary.renamedCount} salin, ${summary.skippedCount} lewati).`
    );
    this.emitStatusUpdate();
    return summary;
  }

  exportEncryptedSessionTransfer(params: {
    passphrase: string;
    ownerConfirmedTransfer: boolean;
  }): WhatsAppSessionTransferExportResult {
    const res = exportEncryptedWhatsAppSession({
      sessionDir: this.authManager.getSessionDirectory(),
      passphrase: params.passphrase,
      ownerConfirmedTransfer: params.ownerConfirmedTransfer,
      sourceProduct: 'WA AGENT',
    });
    this.securityAudit.record(
      'dashboard_api',
      'WA_SESSION_TRANSFER_EXPORTED',
      true,
      `Exported encrypted WhatsApp session bundle (${res.fileName}, keys=${res.keyFilesCount})`
    );
    this.logger.push(
      'SUCCESS',
      'SECURITY',
      `Bundel transfer sesi WhatsApp terenkripsi dibuat (${res.fileName}). Sesi perangkat saat ini tetap dipertahankan.`
    );
    return res;
  }

  async importEncryptedSessionTransfer(params: {
    envelopeOrRaw: unknown;
    passphrase: string;
    ownerConfirmedTransfer: boolean;
    simulateWriteFailureForTest?: boolean;
  }): Promise<WhatsAppSessionTransferImportResult> {
    // Decrypt and validate completely in memory first so wrong passphrase / corrupt files
    // fail cleanly WITHOUT stopping or harming an active connected WhatsApp session.
    verifyEncryptedWhatsAppSession({
      envelopeOrRaw: params.envelopeOrRaw,
      passphrase: params.passphrase,
      ownerConfirmedTransfer: params.ownerConfirmedTransfer,
    });

    if (this.activeSocket || this.runtimeState !== 'STOPPED') {
      await this.stopBot();
    }

    const result = importEncryptedWhatsAppSession({
      sessionDir: this.authManager.getSessionDirectory(),
      envelopeOrRaw: params.envelopeOrRaw,
      passphrase: params.passphrase,
      ownerConfirmedTransfer: params.ownerConfirmedTransfer,
      simulateWriteFailureForTest: params.simulateWriteFailureForTest,
    });
    this.authManager.restoreCredsFromBackupIfNeeded();
    this.securityAudit.record(
      'dashboard_api',
      'WA_SESSION_TRANSFER_IMPORTED',
      true,
      `Imported WhatsApp session transfer (files=${result.appliedFilesCount}, account=${result.meIdMasked ?? 'masked'})`
    );
    this.logger.push(
      'SUCCESS',
      'SECURITY',
      `Bundel transfer sesi WhatsApp diterapkan (${result.appliedFilesCount} berkas). Jalankan Reconnect/Start untuk menguji sesi pada server WhatsApp.`
    );
    this.emitStatusUpdate();
    return result;
  }

  getSecurityAuditLogs(): SecurityAuditLog[] {
    return this.securityAudit.list();
  }

  getAnalyticsSnapshot(): AnalyticsSnapshot {
    const errorCount = this.logger.getAll().filter((l) => l.severity === 'ERROR').length;
    return buildAnalyticsSnapshot(this.stats, errorCount);
  }

  getSystemMonitorSnapshot(): SystemMonitorSnapshot {
    const uptimeMs =
      this.connectionState === 'CONNECTED' && this.connectedSinceMs
        ? Math.max(0, Date.now() - this.connectedSinceMs)
        : 0;
    const snap = this.systemMonitor.getMonitorSnapshot({
      uptimeMs,
      baileysVersion: BAILEYS_LOCKED_VERSION,
      cuyaraCoreVersion: CUYARA_CORE_VERSION,
      schedulerCount: this.pluginManager.getSnapshot().scheduledTasks.filter((t) => t.enabled).length,
      workflowsCount: this.automationEngine.getSnapshot().workflows.filter((w) => w.enabled).length,
      webhooksCount: this.webhookManager.getSnapshot().endpoints.filter((w) => w.enabled).length,
    });
    return {
      ...snap,
      dependencies: {
        ...snap.dependencies,
        geminiConfigured:
          this.aiSettingsManager.isGeminiConfigured() ||
          this.aiSettingsManager.isAnyProviderConfigured(),
      },
      performance: {
        categories: this.latencyTracker.getAllStats(),
        queues: {
          story: this.storyQueue.getStats(),
          media: this.mediaCommandQueue.getStats(),
          background: this.backgroundTaskQueue.getStats(),
          aiReply: this.aiReplyQueue.getStats(),
        },
        rateLimitedCommands: this.publicCommandRateLimiter.getBlockedCount(),
        updatedAtMs: Date.now(),
      },
      powerThermal: this.getPowerThermalSnapshot(),
    };
  }

  private buildSanitizedAiContext(mode: AiAssistMode): string {
    const lines: string[] = [
      `Bot: ${this.botLabel} (${this.botId}) | State: ${this.connectionState} (${this.detailedState}) | Desired: ${this.desiredState}`,
      `Stats: msgsIn=${this.stats.messagesIn}, msgsOut=${this.stats.messagesOut}, stories=${this.stats.storiesRead}, autoReply=${this.stats.autoRepliesSent}, schedules=${this.stats.scheduledExecuted}`,
      `Thermal: ${this.powerThermalSnapshot.thermalState} (${this.powerThermalSnapshot.batteryMode}), reconnectAttempts=${this.reconnectAttempts}/${this.maxReconnectAttempts}`,
    ];
    if (this.lastError) {
      lines.push(`LastErrorSanitized: ${sanitizeLogText(this.lastError).slice(0, 180)}`);
    }

    if (mode === 'TROUBLESHOOT' || mode === 'DIAGNOSE') {
      const diag = this.getSanitizedDiagnosticReport?.();
      if (diag) {
        lines.push(`HealthScore: ${diag.snapshot.healthScore}/100 (${diag.snapshot.healthGrade})`);
        lines.push(...diag.sanitizedNotes.slice(0, 6));
      }
      const recentConn = this.connectionHistory.slice(0, 5).map(
        (c) => `${new Date(c.timestampMs).toISOString()} ${c.state}${c.reason ? ` (${sanitizeLogText(c.reason).slice(0, 80)})` : ''}`
      );
      if (recentConn.length > 0) {
        lines.push(`RecentConnections: ${recentConn.join(' | ')}`);
      }
    }

    if (mode === 'ACTIVITY_ANALYSIS' || mode === 'TROUBLESHOOT') {
      const snap = this.telemetryBus?.query({ botId: this.botId, limit: 15 });
      if (snap && snap.events.length > 0) {
        lines.push('RecentTelemetry:');
        for (const ev of snap.events.slice(0, 10)) {
          lines.push(`- [${ev.source}/${ev.severity}] ${ev.eventType}: ${sanitizeLogText(ev.message).slice(0, 140)}`);
        }
      }
    }

    if (mode === 'PLUGIN_ASSIST' || mode === 'DIAGNOSE') {
      const pluginsSnap = this.openPluginHost.getSnapshot();
      lines.push(`Plugins (${pluginsSnap.plugins.length}):`);
      for (const p of pluginsSnap.plugins.slice(0, 12)) {
        lines.push(
          `- ${p.id} v${p.version} enabled=${p.enabled} compatOk=${p.compatibilityOk ?? true} perms=[${p.permissions.join(',') || 'NONE'}] execs=${p.execCount ?? 0} timeouts=${p.timeoutCount ?? 0}${p.lastError ? ` err=${sanitizeLogText(p.lastError).slice(0, 90)}` : ''}`
        );
      }
    }

    // Never include WA auth creds, PINs, tokens, or API keys
    return lines.join('\n').slice(0, 3200);
  }

  async runAiAssist(input: {
    mode: AiAssistMode;
    promptText: string;
    language?: 'id' | 'en';
  }) {
    const needsSanitizedContext =
      input.mode === 'TROUBLESHOOT' ||
      input.mode === 'DIAGNOSE' ||
      input.mode === 'ACTIVITY_ANALYSIS' ||
      input.mode === 'PLUGIN_ASSIST';
    const sanitizedContext = needsSanitizedContext
      ? this.buildSanitizedAiContext(input.mode)
      : undefined;

    const result = await this.aiSettingsManager.generateAssist({
      mode: input.mode,
      promptText: input.promptText,
      language: input.language,
      sanitizedContext,
    });
    if (!result.configured) {
      const resolved = this.aiSettingsManager.resolveGeminiConfig();
      if (
        resolved.enabled &&
        resolved.apiKey &&
        (input.mode === 'DRAFT_REPLY' ||
          input.mode === 'SUMMARIZE' ||
          input.mode === 'SUGGEST_WORKFLOW' ||
          input.mode === 'WHATSAPP_QA')
      ) {
        return runOptionalAiAssistant({
          mode: input.mode === 'WHATSAPP_QA' ? 'DRAFT_REPLY' : input.mode,
          promptText: input.promptText,
          language: input.language,
          apiKey: resolved.apiKey,
          model: resolved.model,
        });
      }
    } else {
      this.telemetryBus?.emit({
        source: 'AI_ASSISTANT',
        category: 'AI',
        eventType: 'AI_ASSIST_RUN',
        severity: 'INFO',
        outcome: 'SUCCESS',
        botId: this.botId,
        message: `AI Assistant (${result.provider}/${result.model}) menjalankan mode ${input.mode}.`,
      });
    }
    return result;
  }

  async generateAiWorkflowDraft(input: {
    promptText: string;
    language?: 'id' | 'en';
  }): Promise<{
    configured: boolean;
    provider: string;
    model: string;
    preview: AiWorkflowDraftPreview;
  }> {
    const cleanPrompt = String(input.promptText ?? '').trim().slice(0, 1200);
    if (!cleanPrompt) {
      throw new Error('promptText wajib diisi untuk membuat draf workflow AI.');
    }

    const langLabel = input.language === 'en' ? 'English' : 'Bahasa Indonesia';
    const workflowSchema: Record<string, unknown> = {
      type: Type.OBJECT,
      properties: {
        name: { type: Type.STRING },
        description: { type: Type.STRING },
        summary: { type: Type.STRING },
        trigger: {
          type: Type.STRING,
          enum: [
            'INCOMING_MESSAGE',
            'OUTGOING_MESSAGE',
            'PRIORITY_CONTACT',
            'STORY_DETECTED',
            'MEDIA_RECEIVED',
            'KEYWORD_MATCH',
            'MESSAGE_DELETED',
            'MESSAGE_EDITED',
            'SCHEDULE_TICK',
            'GROUP_EVENT',
            'PLUGIN_EVENT',
          ],
        },
        conditionLogic: { type: Type.STRING, enum: ['ALL', 'ANY'] },
        priority: { type: Type.NUMBER },
        maxRetries: { type: Type.NUMBER },
        timeoutMs: { type: Type.NUMBER },
        scheduleIntervalMinutes: { type: Type.NUMBER },
        conditions: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              field: {
                type: Type.STRING,
                enum: [
                  'sender',
                  'groupJid',
                  'messageType',
                  'keyword',
                  'timeWindow',
                  'isPriority',
                  'pluginActive',
                ],
              },
              operator: {
                type: Type.STRING,
                enum: ['equals', 'contains', 'matches', 'inRange', 'isTrue'],
              },
              value: { type: Type.STRING },
            },
            required: ['field', 'operator', 'value'],
          },
        },
        actions: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              type: {
                type: Type.STRING,
                enum: [
                  'SEND_MESSAGE',
                  'FORWARD_MESSAGE',
                  'DOWNLOAD_MEDIA',
                  'SAVE_MEDIA',
                  'CREATE_NOTIFICATION',
                  'RUN_PLUGIN',
                  'RUN_AUTO_RESPONDER',
                  'DELAY',
                  'CREATE_FILE',
                  'CALL_WEBHOOK',
                ],
              },
              target: { type: Type.STRING },
              template: { type: Type.STRING },
              delayMs: { type: Type.NUMBER },
              pluginId: { type: Type.STRING },
              webhookId: { type: Type.STRING },
            },
            required: ['type'],
          },
        },
      },
      required: ['name', 'trigger', 'conditionLogic', 'conditions', 'actions'],
    };

    const res = await this.aiSettingsManager.generateStructuredJson({
      systemInstruction: `Kamu adalah arsitek workflow WA AGENT. Konversikan permintaan pengguna menjadi JSON AutomationWorkflow valid dalam ${langLabel}. Output HARUS berupa objek JSON sesuai skema tanpa markdown.`,
      promptText: `Permintaan otomasi:\n${cleanPrompt}\n\nBuat JSON workflow dengan name, description, summary, trigger, conditionLogic (ALL/ANY), priority (1-100), conditions, dan actions.`,
      responseSchema: workflowSchema,
    });

    if (!res.configured) {
      return {
        configured: false,
        provider: res.provider,
        model: res.model,
        preview: validateWorkflowDraft(
          {
            name: 'AI Draft Belum Aktif',
            trigger: 'KEYWORD_MATCH',
            conditionLogic: 'ALL',
            conditions: [],
            actions: [{ type: 'CREATE_NOTIFICATION', template: cleanPrompt.slice(0, 120) }],
            summary: 'Provider AI belum diaktifkan/dikonfigurasi.',
          },
          cleanPrompt
        ),
      };
    }

    let parsed: unknown = {};
    try {
      const stripped = res.output
        .replace(/^```(?:json)?\s*/i, '')
        .replace(/\s*```$/i, '')
        .trim();
      parsed = JSON.parse(stripped);
    } catch {
      parsed = {
        name: 'AI Draft (Perlu Koreksi)',
        trigger: 'KEYWORD_MATCH',
        conditionLogic: 'ALL',
        conditions: [],
        actions: [],
        summary: 'Model mengembalikan format JSON tidak valid.',
      };
    }

    const preview = validateWorkflowDraft(parsed, cleanPrompt);
    this.telemetryBus?.emit({
      source: 'AI_ASSISTANT',
      category: 'AI_WORKFLOW',
      eventType: 'AI_WORKFLOW_DRAFT_GENERATED',
      severity: preview.validationOk ? 'INFO' : 'WARN',
      outcome: preview.validationOk ? 'SUCCESS' : 'FAILED',
      botId: this.botId,
      message: `AI membuat draf workflow "${preview.workflow.name}" (valid=${preview.validationOk}).`,
    });

    return {
      configured: true,
      provider: res.provider,
      model: res.model,
      preview,
    };
  }

  setLocalSecurityProviders(providers: {
    getLanDashboard: () => LanDashboardController | null;
    getOwnerSecurity: () => LocalOwnerSecurityManager | null;
    getRemoteControl?: () => RemoteControlManager | null;
  }): void {
    this.lanDashboardGetter = providers.getLanDashboard;
    this.ownerSecurityGetter = providers.getOwnerSecurity;
    if (providers.getRemoteControl) {
      this.remoteControlGetter = providers.getRemoteControl;
    }
  }

  getInteractiveUiManager(): WhatsAppInteractiveUiManager {
    return this.interactiveUi;
  }

  async executeCommand(
    commandText: string,
    source: 'WHATSAPP' | 'DASHBOARD' = 'DASHBOARD',
    isOwner = source === 'DASHBOARD'
  ): Promise<CommandExecutionResult> {
    const result = await this.commandHandler.execute(commandText, source, isOwner);
    this.emitStatusUpdate();
    return result;
  }

  async postStory(payload: PostStoryPayload): Promise<PostStoryResult> {
    const res = await this.storyHandler.postStory(this.activeSocket, payload);
    this.emitStatusUpdate();
    return res;
  }

  private emitStatusUpdate(): void {
    this.lastUpdatedAtMs = Date.now();
    if (this.connectionState !== this.lastRecordedHistoryState) {
      const prev = this.lastRecordedHistoryState;
      this.lastRecordedHistoryState = this.connectionState;
      const reason =
        this.connectionState === 'ERROR'
          ? this.lastError || this.lastReconnectReason || undefined
          : this.lastReconnectReason || undefined;
      const evt: ConnectionHistoryEvent = {
        id: `conn-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        state: this.connectionState,
        previousState: prev ?? undefined,
        timestampMs: this.lastUpdatedAtMs,
        reason,
        reconnectAttempt: this.reconnectAttempts > 0 ? this.reconnectAttempts : undefined,
      };
      this.connectionHistory.unshift(evt);
      if (this.connectionHistory.length > 40) {
        this.connectionHistory.length = 40;
      }
      this.telemetryBus?.emit({
        source: 'WHATSAPP',
        category: 'CONNECTION',
        severity:
          this.connectionState === 'ERROR' || this.connectionState === 'LOGGED_OUT'
            ? 'ERROR'
            : this.connectionState === 'CONNECTED'
              ? 'INFO'
              : 'WARN',
        eventType: `WA_STATE_${this.connectionState}`,
        outcome:
          this.connectionState === 'ERROR' || this.connectionState === 'LOGGED_OUT'
            ? 'FAILED'
            : this.connectionState === 'CONNECTED'
              ? 'SUCCESS'
              : 'INFO',
        message: `Akun "${this.botLabel}" berubah dari ${prev ?? 'INIT'} ke ${this.connectionState}${reason ? ` (${reason})` : ''}.`,
        botId: this.botId,
        metadata: {
          previousState: prev ?? null,
          nextState: this.connectionState,
          reconnectAttempts: this.reconnectAttempts,
        },
      });
    }
    const snapshot = this.getInfo();
    for (const cb of this.statusListeners) {
      try {
        cb(snapshot);
      } catch (err) {
        const reason = sanitizeLogText(
          err instanceof Error ? err.message : 'Status subscriber error'
        );
        this.logger.push('WARN', 'SYSTEM', `Subscriber status terisolasi mengalami error: ${reason}`);
      }
    }
  }

  private emitQrUpdate(qrData: string | null): void {
    this.lastQrData = qrData;
    this.lastUpdatedAtMs = Date.now();
    for (const cb of this.qrListeners) {
      try {
        cb(qrData);
      } catch {
        // Non-fatal subscriber error
      }
    }
  }

  private clearConnectingTimeout(): void {
    if (this.connectingTimeoutTimer) {
      clearTimeout(this.connectingTimeoutTimer);
      this.connectingTimeoutTimer = null;
    }
    this.connectingStartedAtMs = null;
  }

  private scheduleConnectingTimeout(epoch: number): void {
    this.clearConnectingTimeout();
    if (
      this.runtimeShuttingDown ||
      this.stoppedByUser ||
      this.desiredState !== 'STARTED' ||
      this.pairingSocketPendingCode ||
      this.pairingRequestInFlight !== null
    ) {
      return;
    }
    this.connectingStartedAtMs = Date.now();
    this.connectingTimeoutTimer = setTimeout(() => {
      this.connectingTimeoutTimer = null;
      if (
        epoch !== this.socketEpoch ||
        this.runtimeShuttingDown ||
        this.stoppedByUser ||
        this.desiredState !== 'STARTED' ||
        this.pairingSocketPendingCode ||
        this.pairingRequestInFlight !== null
      ) {
        return;
      }
      if (this.connectionState !== 'CONNECTING' && this.connectionState !== 'RECONNECTING') {
        return;
      }
      this.logger.push(
        'WARN',
        'CONNECTION',
        `Handshake koneksi akun "${this.botLabel}" melebihi ${Math.round(this.connectingTimeoutMs / 1000)}s tanpa respons. Mengulang koneksi terisolasi...`
      );
      void this.recoverAfterNetworkChange().catch(() => undefined);
    }, this.connectingTimeoutMs);
    if (typeof (this.connectingTimeoutTimer as { unref?: () => void }).unref === 'function') {
      (this.connectingTimeoutTimer as { unref: () => void }).unref();
    }
  }

  private clearTimers(): void {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.qrExpiryTimer) {
      clearTimeout(this.qrExpiryTimer);
      this.qrExpiryTimer = null;
    }
    if (this.stableConnectionTimer) {
      clearTimeout(this.stableConnectionTimer);
      this.stableConnectionTimer = null;
    }
    this.clearConnectingTimeout();
    this.currentRetryDelayMs = null;
    this.nextRetryAtMs = null;
  }

  private scheduleReconnectAttempt(
    delayMs: number,
    expectedEpoch?: number
  ): void {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.runtimeShuttingDown || this.stoppedByUser || this.desiredState === 'STOPPED') {
      this.currentRetryDelayMs = null;
      this.nextRetryAtMs = null;
      return;
    }
    this.currentRetryDelayMs = delayMs;
    this.nextRetryAtMs = Date.now() + delayMs;
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      this.currentRetryDelayMs = null;
      this.nextRetryAtMs = null;
      if (this.stoppedByUser || this.runtimeShuttingDown || this.desiredState === 'STOPPED') return;
      if (expectedEpoch !== undefined && expectedEpoch !== this.socketEpoch) return;
      void this.flushPendingCredsSave().then(() => {
        if (this.stoppedByUser || this.runtimeShuttingDown || this.desiredState === 'STOPPED') return;
        if (expectedEpoch !== undefined && expectedEpoch !== this.socketEpoch) return;
        void this.openSocket('RECONNECT');
      });
    }, delayMs);
    if (typeof (this.reconnectTimer as { unref?: () => void }).unref === 'function') {
      (this.reconnectTimer as { unref: () => void }).unref();
    }
  }

  private scheduleQrExpiry(epoch: number): void {
    if (this.qrExpiryTimer) {
      clearTimeout(this.qrExpiryTimer);
    }
    const now = Date.now();
    this.qrUpdatedAtMs = now;
    this.qrExpiresAtMs = now + QR_EXPIRY_WINDOW_MS;
    this.qrExpiryTimer = setTimeout(() => {
      if (epoch !== this.socketEpoch || this.connectionState === 'CONNECTED') return;
      if (this.lastQrData) {
        this.qrStatus = 'expired';
        this.logger.push('WARN', 'CONNECTION', 'QR code saat ini sudah kedaluwarsa. Tekan Refresh QR untuk meminta QR baru.');
        this.emitStatusUpdate();
      }
    }, QR_EXPIRY_WINDOW_MS);
  }

  private pushPairingDiag(
    severity: BotLogSeverity,
    stage: string,
    detail: string,
    epoch?: number
  ): void {
    const ts = new Date().toISOString();
    const runtimeId = this.runtimeInstanceId || 'local';
    const epochTag = typeof epoch === 'number' ? `[epoch=${epoch}]` : '';
    this.logger.push(
      severity,
      'CONNECTION',
      `[PAIRING_DIAG][ts=${ts}][botId=${this.botId}][runtimeId=${runtimeId}]${epochTag}[stage=${stage}] ${detail}`
    );
  }

  private async flushPendingCredsSave(): Promise<void> {
    try {
      await this.activeCredsSaveChain;
    } catch {
      // Ignore save errors during teardown; already logged.
    }
  }

  private recordOutgoingAck(
    messageId: string | undefined | null,
    update: { status?: number | null; errorCode?: string; deliveryReceipt?: boolean }
  ): void {
    const id = String(messageId ?? '').trim();
    if (!id) return;
    const prev = this.outgoingDeliveryAcks.get(id);
    const statusNum = typeof update.status === 'number' ? update.status : prev?.status;
    const isError = statusNum === WAMessageStatus.ERROR || Boolean(update.errorCode);
    const serverAck =
      !isError &&
      Boolean(
        prev?.serverAckReceived ||
          update.deliveryReceipt ||
          (typeof statusNum === 'number' && statusNum >= WAMessageStatus.SERVER_ACK)
      );
    const deliveryAck =
      !isError &&
      Boolean(
        prev?.deliveryAckReceived ||
          update.deliveryReceipt ||
          (typeof statusNum === 'number' && statusNum >= WAMessageStatus.DELIVERY_ACK)
      );
    this.outgoingDeliveryAcks.set(id, {
      serverAckReceived: serverAck,
      deliveryAckReceived: deliveryAck,
      errorCode: isError ? update.errorCode || prev?.errorCode || 'SERVER_ERROR' : undefined,
      status: statusNum,
      updatedAtMs: Date.now(),
    });
    if (this.outgoingDeliveryAcks.size > 400) {
      const oldest = this.outgoingDeliveryAcks.keys().next().value;
      if (oldest) this.outgoingDeliveryAcks.delete(oldest);
    }
    const waiters = this.outgoingAckWaiters.get(id);
    if (waiters) {
      for (const wake of waiters) {
        wake();
      }
      this.outgoingAckWaiters.delete(id);
    }
  }

  private waitForOutgoingDeliveryAck(
    messageId: string,
    _remoteJid: string,
    timeoutMs = 1500
  ): Promise<InteractiveDeliveryAckResult> {
    const id = String(messageId ?? '').trim();
    if (!id) {
      return Promise.resolve({
        ackReceived: false,
        serverAckReceived: false,
        deliveryAckReceived: false,
        nackReceived: false,
        reason: 'missing_message_id',
      });
    }
    const buildResult = (
      latest:
        | {
            serverAckReceived: boolean;
            deliveryAckReceived: boolean;
            errorCode?: string;
          }
        | undefined,
      isTimeout = false
    ): InteractiveDeliveryAckResult => {
      if (latest?.errorCode) {
        return {
          ackReceived: false,
          serverAckReceived: false,
          deliveryAckReceived: false,
          nackReceived: true,
          errorCode: latest.errorCode,
          reason: `server_nack_${latest.errorCode}`,
        };
      }
      if (latest?.deliveryAckReceived) {
        return {
          ackReceived: true,
          serverAckReceived: true,
          deliveryAckReceived: true,
          nackReceived: false,
        };
      }
      return {
        ackReceived: false,
        serverAckReceived: Boolean(latest?.serverAckReceived),
        deliveryAckReceived: false,
        nackReceived: false,
        timedOut: isTimeout,
        reason: latest?.serverAckReceived
          ? 'server_ack_without_delivery_proof'
          : 'delivery_ack_timeout',
      };
    };

    const existing = this.outgoingDeliveryAcks.get(id);
    if (existing?.errorCode || existing?.deliveryAckReceived) {
      return Promise.resolve(buildResult(existing, false));
    }

    const safeMs = Math.max(15, Math.min(10_000, Math.floor(timeoutMs)));
    return new Promise<InteractiveDeliveryAckResult>((resolve) => {
      let settled = false;
      let timer: ReturnType<typeof setTimeout> | null = null;
      const finish = (timedOut = false) => {
        if (settled) return;
        settled = true;
        if (timer) {
          clearTimeout(timer);
          timer = null;
        }
        const set = this.outgoingAckWaiters.get(id);
        if (set) {
          set.delete(onAckOrUpdate);
          if (set.size === 0) this.outgoingAckWaiters.delete(id);
        }
        resolve(buildResult(this.outgoingDeliveryAcks.get(id), timedOut));
      };
      const onAckOrUpdate = () => {
        const latest = this.outgoingDeliveryAcks.get(id);
        if (latest?.errorCode || latest?.deliveryAckReceived) {
          finish(false);
        }
      };
      const waiters = this.outgoingAckWaiters.get(id) ?? new Set<() => void>();
      waiters.add(onAckOrUpdate);
      this.outgoingAckWaiters.set(id, waiters);
      timer = setTimeout(() => finish(true), safeMs);
      if (typeof (timer as { unref?: () => void }).unref === 'function') {
        (timer as { unref: () => void }).unref();
      }
    });
  }

  getNativeQuickReplyTestController(): NativeQuickReplyTestController {
    return this.nativeQuickReplyTest;
  }

  getLastQuickReplyTestOutcome(): QuickReplySendOutcome | null {
    return this.lastQuickReplyTestOutcome;
  }

  private disposeSocketListeners(sock: WASocket | null | undefined): void {
    this.attachedListenersCount = 0;
    this.studioArchive.setDefaultMediaDownloader(null);
    this.nativeQuickReplyTest.abortPendingAckWaiters('socket_disposed');
    if (!sock?.ev) return;
    try {
      sock.ev.removeAllListeners('connection.update');
      sock.ev.removeAllListeners('creds.update');
      sock.ev.removeAllListeners('messages.upsert');
      sock.ev.removeAllListeners('messages.update');
      sock.ev.removeAllListeners('messages.reaction');
      sock.ev.removeAllListeners('messaging-history.set');
      sock.ev.removeAllListeners('message-receipt.update');
      sock.ev.removeAllListeners('contacts.upsert');
      sock.ev.removeAllListeners('contacts.update');
      sock.ev.removeAllListeners('call');
      sock.ev.removeAllListeners('groups.upsert');
      sock.ev.removeAllListeners('groups.update');
      sock.ev.removeAllListeners('group-participants.update');
      sock.ev.removeAllListeners('presence.update');
    } catch {
      // Ignore listener disposal errors.
    }
  }

  private async closeCurrentSocket(reasonText?: string): Promise<void> {
    const prevEpoch = this.socketEpoch;
    this.socketEpoch += 1;
    this.messageListenerAttached = false;
    this.attachedListenersCount = 0;
    this.operationalReadyAtMs = null;
    this.pairingCodeIssuedEpoch = null;
    this.pairingSocketPendingCode = false;
    this.clearTimers();
    this.newsletterAutoFollow.abortPendingWait();
    this.nativeQuickReplyTest.abortPendingAckWaiters('socket_disposed');
    const sock = this.activeSocket;
    this.activeSocket = null;
    if (sock) {
      this.pushPairingDiag(
        'INFO',
        'SOCKET_DISPOSAL',
        `Menutup socket Baileys (reason=${reasonText || 'unspecified'}).`,
        prevEpoch
      );
      try {
        this.disposeSocketListeners(sock);
        sock.end(reasonText ? new Error(reasonText) : undefined);
      } catch {
        // Ignore teardown errors.
      }
    }
    await this.flushPendingCredsSave();
    this.authManager.releaseProcessLock();
  }

  private async resolveWaVersion(): Promise<WAVersion> {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => {
        const timeoutErr = new Error('WA version lookup timed out after 3500ms');
        timeoutErr.name = 'TimeoutError';
        controller.abort(timeoutErr);
      }, 3500);
      if (typeof timer.unref === 'function') timer.unref();
      const res = await fetchLatestBaileysVersion({ signal: controller.signal });
      clearTimeout(timer);
      if (Array.isArray(res.version) && res.version.length === 3) {
        return res.version;
      }
    } catch {
      // Graceful fallback to Baileys 7.0.2 bundled version.
    }
    return FALLBACK_WA_VERSION;
  }

  async startBot(): Promise<void> {
    if (this.openingInFlight) {
      await this.openingInFlight.catch(() => undefined);
      if (this.connectionState === 'CONNECTED' || this.connectionState === 'CONNECTING') {
        return;
      }
    }
    if (
      !this.pairingRequestInFlight &&
      this.pairingSocketPendingCode &&
      (this.authManager.isRegisteredSession() ||
        (!this.activeSocket && this.connectionState !== 'PAIRING_CODE_REQUIRED'))
    ) {
      this.pairingSocketPendingCode = false;
    }
    if (
      this.pairingRequestInFlight ||
      this.pairingSocketPendingCode ||
      this.connectionState === 'PAIRING_CODE_REQUIRED'
    ) {
      this.logger.push(
        'INFO',
        'CONNECTION',
        'Start Bot ditunda: sesi Pairing Code masih aktif menunggu penautan di WhatsApp.'
      );
      return;
    }
    if (this.connectionState === 'CONNECTED') {
      const wsObj = (this.activeSocket as unknown as { ws?: { isOpen?: boolean } } | null)?.ws;
      if (this.activeSocket && wsObj?.isOpen !== false) {
        this.persistStoppedByUser(false);
        this.logger.push('INFO', 'CONNECTION', 'Socket bot sudah aktif terhubung.');
        return;
      }
    }
    if (this.connectionState === 'CONNECTING' && this.activeSocket) {
      const wsObj = (this.activeSocket as unknown as { ws?: { isOpen?: boolean } } | null)?.ws;
      if (wsObj?.isOpen !== false) {
        this.persistStoppedByUser(false);
        this.logger.push('INFO', 'CONNECTION', 'Handshake WhatsApp sedang berlangsung; tidak memutus socket aktif.');
        return;
      }
    }
    if (!this.authManager.isRegisteredSession()) {
      this.authManager.restoreCredsFromBackupIfNeeded();
    }
    if (!this.authManager.isRegisteredSession()) {
      const diag = this.authManager.getStorageDiagnostics();
      this.runtimeState = 'STOPPED';
      this.connectionState = 'DISCONNECTED';
      this.detailedState = 'disconnected';
      this.lastError = null;
      this.emitStatusUpdate();
      const missingMsg = diag.sessionPersisted
        ? 'File auth lokal ditemukan tetapi pairing belum selesai. Lakukan pairing QR atau Pairing Code untuk mengaktifkan sesi.'
        : 'Belum ada sesi WhatsApp yang tertaut. Lakukan pairing QR atau Pairing Code terlebih dahulu.';
      this.logger.push('WARN', 'CONNECTION', `Start Bot ditahan: ${missingMsg}`);
      throw new Error(missingMsg);
    }
    this.persistStoppedByUser(false);
    if (
      this.connectionState === 'NETWORK_OFFLINE' ||
      this.networkOnline === false ||
      this.reconnectRecoveryStatus === 'WAITING_NETWORK'
    ) {
      const onlineNow = await this.networkConnectivityProbe().catch(() => false);
      if (!onlineNow) {
        this.networkOnline = false;
        this.connectionState = 'NETWORK_OFFLINE';
        this.runtimeState = 'RECONNECTING';
        this.reconnectRecoveryStatus = 'WAITING_NETWORK';
        this.lastError = null;
        this.lastReconnectReason = 'Menunggu internet aktif kembali';
        this.recoveryResult = 'WAITING_NETWORK';
        this.persistLifecycleSnapshot();
        this.emitStatusUpdate();
        this.reconnectAttempts = Math.min(10, Math.max(1, this.reconnectAttempts + 1));
        const probeDelayMs = this.computeReconnectDelayMs(this.reconnectAttempts, false, true);
        this.scheduleReconnectAttempt(probeDelayMs, this.socketEpoch);
        this.logger.push(
          'INFO',
          'CONNECTION',
          'Jaringan masih offline. Bot otomatis menyambung kembali saat internet aktif tanpa perlu pairing ulang.'
        );
        return;
      }
      this.networkOnline = true;
      this.networkTransport = this.networkTransport === 'NONE' || this.networkTransport === 'UNKNOWN' ? 'PROBE_ONLINE' : this.networkTransport;
    }
    if (this.connectionState === 'RECONNECTING') {
      const wsObj = (this.activeSocket as unknown as { ws?: { isOpen?: boolean } } | null)?.ws;
      if (this.activeSocket && wsObj?.isOpen !== false) {
        this.logger.push('INFO', 'CONNECTION', 'Reconnect WhatsApp sedang berjalan.');
        return;
      }
      // If waiting on a backoff timer or stale closed socket while online, promote to immediate reconnect cleanly.
      this.clearTimers();
      this.reconnectAttempts = 0;
      await this.openSocket('RECONNECT');
      return;
    }
    this.clearTimers();
    this.reconnectAttempts = 0;
    await this.openSocket(this.sessionEverConnected ? 'RECONNECT' : 'AUTO');
  }

  async requestQrPairing(isRefresh = false): Promise<BotRuntimeInfo> {
    if (this.connectionState === 'CONNECTED') {
      this.logger.push('INFO', 'CONNECTION', 'WhatsApp sudah terhubung. Hapus sesi terlebih dahulu jika ingin menautkan akun lain.');
      return this.getInfo();
    }
    if (this.pairingRequestInFlight) {
      throw new PairingCodeInProgressError(
        this.configManager.get().language === 'id'
          ? 'Permintaan Pairing Code masih diproses. Tunggu selesai atau batalkan sebelum meminta QR.'
          : 'A Pairing Code request is still in progress. Wait or cancel before requesting QR.'
      );
    }
    this.reconnectAttempts = 0;
    await this.openSocket(isRefresh ? 'QR_REFRESH' : 'QR');
    return this.getInfo();
  }

  private waitForPairingHandshakeReady(
    sock: WASocket,
    epoch: number,
    lang: 'id' | 'en',
    timeoutMs = PAIRING_HANDSHAKE_TIMEOUT_MS
  ): Promise<void> {
    return new Promise<void>((resolve, reject) => {
      let settled = false;
      let settleTimer: ReturnType<typeof setTimeout> | null = null;
      const cleanup = () => {
        clearTimeout(timeout);
        if (settleTimer) {
          clearTimeout(settleTimer);
          settleTimer = null;
        }
        sock.ev.off('connection.update', onUpdate);
      };

      const finishReject = (err: Error) => {
        if (settled) return;
        settled = true;
        cleanup();
        reject(err);
      };

      const finishResolve = () => {
        if (settled) return;
        settled = true;
        cleanup();
        resolve();
      };

      const timeout = setTimeout(() => {
        finishReject(
          new Error(
            lang === 'id'
              ? 'Timeout menunggu handshake WebSocket & Noise WhatsApp sebelum meminta Pairing Code.'
              : 'Timed out waiting for WhatsApp WebSocket & Noise handshake before requesting pairing code.'
          )
        );
      }, timeoutMs);

      const onUpdate = (update: Partial<ConnectionState>) => {
        const wsObj = (sock as unknown as { ws?: { isOpen?: boolean } }).ws;
        const wsOpen = wsObj ? wsObj.isOpen !== false : true;
        this.pushPairingDiag(
          'INFO',
          'CONNECTION_UPDATE',
          `conn=${String(update.connection ?? 'none')}, hasQr=${String(Boolean(update.qr))}, wsOpen=${String(wsOpen)}, isNewLogin=${String(Boolean(update.isNewLogin))}`,
          epoch
        );

        if (epoch !== this.socketEpoch || this.stoppedByUser || this.runtimeShuttingDown) {
          finishReject(new Error('Pairing dibatalkan karena state runtime atau socket berubah.'));
          return;
        }

        if (update.connection === 'close') {
          const statusCode = (update.lastDisconnect?.error as Boom | undefined)?.output?.statusCode;
          const disconnectLabel = formatDisconnectReasonLabel(statusCode);
          const rawReason =
            (update.lastDisconnect?.error as Error | undefined)?.message ||
            'Connection closed during pairing initialization.';
          this.pushPairingDiag(
            'ERROR',
            'CONNECTION_CLOSE',
            `Handshake ditutup sebelum kode diminta (reason=${rawReason}, DisconnectReason=${disconnectLabel}).`,
            epoch
          );
          finishReject(new Error(`${rawReason} [${disconnectLabel}]`));
          return;
        }

        // In Baileys 7.0.2, `connection: 'connecting'` fires on process.nextTick BEFORE ws/noise finishes.
        // Only `update.qr` (after validateConnection + noise.finishInit + pair-device) guarantees the encrypted stream is ready.
        if (update.qr) {
          if (wsObj && wsObj.isOpen === false) {
            this.pushPairingDiag(
              'WARN',
              'CONNECTION_UPDATE',
              'Event qr diterima tetapi ws.isOpen=false; tetap menunggu stream terbuka/menutup.',
              epoch
            );
            return;
          }
          clearTimeout(timeout);
          sock.ev.off('connection.update', onUpdate);
          settleTimer = setTimeout(() => {
            if (epoch !== this.socketEpoch || this.stoppedByUser || this.runtimeShuttingDown) {
              finishReject(new Error('Pairing dibatalkan karena runtime berubah saat settling.'));
              return;
            }
            const latestWs = (sock as unknown as { ws?: { isOpen?: boolean } }).ws;
            if (latestWs && latestWs.isOpen === false) {
              finishReject(new Error('WebSocket WhatsApp tertutup sebelum requestPairingCode dikirim.'));
              return;
            }
            finishResolve();
          }, 250);
        }
      };

      sock.ev.on('connection.update', onUpdate);
    });
  }

  async requestPairingCode(phoneNumber: string): Promise<string> {
    const lang = this.configManager.get().language;
    this.pushPairingDiag(
      'INFO',
      'PAIRING_REQUEST_RECEIVED',
      `Permintaan Pairing Code diterima (inputLen=${String(phoneNumber ?? '').trim().length}).`
    );

    if (this.runtimeShuttingDown) {
      throw new Error(
        lang === 'id'
          ? 'Runtime sedang shutdown; tidak dapat memulai Pairing Code.'
          : 'Runtime is shutting down; cannot start Pairing Code.'
      );
    }

    if (this.pairingRequestInFlight) {
      this.pushPairingDiag(
        'WARN',
        'PAIRING_DUPLICATE_BLOCKED',
        'Permintaan Pairing Code ganda untuk akun yang sama ditolak agar socket aktif tidak tertutup.'
      );
      throw new PairingCodeInProgressError(
        lang === 'id'
          ? 'Permintaan Pairing Code masih berlangsung untuk akun ini. Harap tunggu hingga kode terbit.'
          : 'A Pairing Code request is already in progress for this account. Please wait until it completes.'
      );
    }

    const validation = validateWhatsAppPairingPhone(phoneNumber, lang);
    const digits = validation.digits;
    const masked = digits ? maskPhoneNumber(digits, true) : '-';
    this.pushPairingDiag(
      validation.valid ? 'INFO' : 'ERROR',
      'PHONE_VALIDATION',
      `valid=${String(validation.valid)}, digitsLen=${digits.length}, target=${masked}.`
    );
    if (!validation.valid) {
      this.logger.push('ERROR', 'CONNECTION', validation.reason || 'Nomor WhatsApp tidak valid.');
      throw new Error(validation.reason || 'Nomor WhatsApp tidak valid.');
    }

    if (this.connectionState === 'CONNECTED' || this.authManager.isRegisteredSession()) {
      const msg =
        lang === 'id'
          ? 'Sesi WhatsApp sudah tersimpan/terhubung. Gunakan Delete Session terlebih dahulu sebelum meminta Pairing Code baru.'
          : 'A registered WhatsApp session already exists. Delete the session first before requesting a new Pairing Code.';
      this.pushPairingDiag('WARN', 'AUTH_STATE_INITIALIZATION', 'Ditolak karena session registered sudah ada (tidak dihapus).');
      this.logger.push('WARN', 'CONNECTION', msg);
      throw new Error(msg);
    }

    const task = (async (): Promise<string> => {
      if (this.openingInFlight) {
        await this.openingInFlight.catch(() => undefined);
      }

      this.persistStoppedByUser(false);
      this.reconnectAttempts = 0;
      await this.closeCurrentSocket('Switching to Pairing Code flow');

      // Clean leftover unregistered half-paired state so requestPairingCode works cleanly; never wipes registered creds.
      const cleanedUnregistered = this.authManager.clearPendingUnregisteredCredsIfCorrupt();
      this.pushPairingDiag(
        'INFO',
        'AUTH_STATE_INITIALIZATION',
        `Direktori auth siap (cleanedPendingUnregistered=${String(cleanedUnregistered)}, sessionExists=${String(this.authManager.isRegisteredSession())}).`
      );

      this.emitQrUpdate(null);
      this.qrStatus = 'none';
      this.qrUpdatedAtMs = null;
      this.qrExpiresAtMs = null;
      this.lastPairingCode = null;
      this.lastError = null;
      this.pairingSocketPendingCode = true;
      this.runtimeState = 'STARTING';
      this.connectionState = 'CONNECTING';
      this.detailedState = 'waiting_pairing_code';
      this.emitStatusUpdate();

      const { sock, epoch } = await this.createAndBindSocket('PAIRING_CODE');
      this.pushPairingDiag(
        'INFO',
        'SOCKET_INITIALIZATION',
        `Socket Baileys ${BAILEYS_LOCKED_VERSION} dibuat untuk Pairing Code (${masked}), menunggu Noise handshake siap...`,
        epoch
      );

      try {
        await this.waitForPairingHandshakeReady(
          sock,
          epoch,
          lang,
          this.pairingHandshakeTimeoutMs
        );

        if (epoch !== this.socketEpoch || this.stoppedByUser || this.runtimeShuttingDown) {
          throw new Error('Pairing dibatalkan karena runtime atau socket berubah.');
        }
        if (this.pairingCodeIssuedEpoch === epoch) {
          throw new Error('requestPairingCode tidak boleh dipanggil dua kali pada socket yang sama.');
        }

        const wsObj = (sock as unknown as { ws?: { isOpen?: boolean } }).ws;
        this.pairingCodeIssuedEpoch = epoch;
        this.pushPairingDiag(
          'INFO',
          'PAIRING_CODE_REQUEST_STARTED',
          `Memanggil sock.requestPairingCode untuk ${masked} (wsOpen=${String(wsObj ? wsObj.isOpen !== false : true)}).`,
          epoch
        );

        let pairingTimeoutHandle: ReturnType<typeof setTimeout> | null = null;
        const rawCode = await Promise.race([
          sock.requestPairingCode(digits),
          new Promise<never>((_, reject) => {
            pairingTimeoutHandle = setTimeout(() => {
              reject(
                new Error(
                  lang === 'id'
                    ? 'Permintaan Pairing Code ke server WhatsApp melebihi batas waktu.'
                    : 'Pairing Code request to WhatsApp server timed out.'
                )
              );
            }, this.pairingCodeRequestTimeoutMs);
          }),
        ]).finally(() => {
          if (pairingTimeoutHandle) {
            clearTimeout(pairingTimeoutHandle);
            pairingTimeoutHandle = null;
          }
        });

        if (epoch !== this.socketEpoch || this.stoppedByUser || this.runtimeShuttingDown) {
          throw new Error('Socket pairing tertutup atau tergantikan sebelum kode selesai diterbitkan.');
        }

        const formatted = formatPairingCodeDisplay(rawCode);
        this.lastPairingCode = formatted;
        this.connectedPhone = digits;
        this.runtimeState = 'RUNNING';
        this.connectionState = 'PAIRING_CODE_REQUIRED';
        this.detailedState = 'pairing_code_received';
        this.emitStatusUpdate();
        this.pushPairingDiag(
          'SUCCESS',
          'PAIRING_CODE_REQUEST_SUCCESS',
          `Pairing Code berhasil diterbitkan untuk ${masked}. Menunggu konfirmasi Perangkat Tertaut di WhatsApp.`,
          epoch
        );
        return formatted;
      } catch (err) {
        const reason = sanitizeLogText(
          err instanceof Error && err.message ? err.message : 'Unknown pairing code error'
        );
        this.pushPairingDiag(
          'ERROR',
          'PAIRING_CODE_REQUEST_FAILURE',
          `Gagal meminta Pairing Code untuk ${masked}: ${reason}`,
          epoch
        );
        await this.closeCurrentSocket(`Pairing Code failure: ${reason}`);
        this.lastPairingCode = null;
        this.pairingSocketPendingCode = false;
        this.lastError = reason;
        this.reconnectRecoveryStatus = 'STOPPED';
        this.runtimeState = 'ERROR';
        this.connectionState = 'ERROR';
        this.detailedState = 'error';
        this.emitStatusUpdate();
        throw new Error(reason);
      }
    })();

    this.pairingRequestInFlight = task;
    try {
      return await task;
    } finally {
      if (this.pairingRequestInFlight === task) {
        this.pairingRequestInFlight = null;
      }
    }
  }

  async stopBot(): Promise<void> {
    this.clearTimers();
    this.storyHandler.cancelDeferredStories('Stopped by operator');
    this.cancelQueuedAndActiveWork('Stopped by operator');
    this.stoppedByUser = true;
    this.desiredState = 'STOPPED';
    this.runtimeState = 'STOPPED';
    this.reconnectRecoveryStatus = 'STOPPED';
    this.recoveryResult = 'STOPPED';
    this.lastError = null;
    this.lastReconnectReason = 'Stopped by operator';
    this.lastDisconnectReason = 'Stopped by operator';
    this.currentRetryDelayMs = null;
    this.nextRetryAtMs = null;
    this.sameProcessDisconnectObserved = false;
    this.pendingDisconnectAtForRecoveryMs = null;
    this.pendingStartupRecoveryCause = null;
    this.persistLifecycleSnapshot();
    await this.closeCurrentSocket('Stopped by operator');
    this.emitQrUpdate(null);
    this.qrStatus = 'none';
    this.qrUpdatedAtMs = null;
    this.qrExpiresAtMs = null;
    this.lastPairingCode = null;
    this.connectedSinceMs = null;
    this.connectionState = 'DISCONNECTED';
    this.detailedState = 'disconnected';
    this.lastError = null;
    this.emitStatusUpdate();
    this.logger.push(
      'INFO',
      'CONNECTION',
      `Runtime bot dihentikan oleh operator. Sesi auth tidak dihapus (sessionExists=${String(this.authManager.isRegisteredSession())}).`
    );
  }

  async reconnectBot(): Promise<void> {
    if (this.pairingRequestInFlight) {
      throw new PairingCodeInProgressError(
        this.configManager.get().language === 'id'
          ? 'Tidak dapat reconnect saat permintaan Pairing Code sedang diproses.'
          : 'Cannot reconnect while a Pairing Code request is in progress.'
      );
    }
    if (!this.authManager.isRegisteredSession()) {
      this.authManager.restoreCredsFromBackupIfNeeded();
    }
    if (!this.authManager.isRegisteredSession()) {
      const msg =
        this.configManager.get().language === 'id'
          ? 'Belum ada sesi WhatsApp tersimpan untuk reconnect. Lakukan pairing QR atau Pairing Code terlebih dahulu.'
          : 'No saved WhatsApp session found for reconnect. Please pair via QR or Pairing Code first.';
      this.logger.push('WARN', 'CONNECTION', msg);
      throw new Error(msg);
    }
    this.clearTimers();
    this.persistStoppedByUser(false);
    this.reconnectAttempts = 0;
    this.reconnectRecoveryStatus = 'RECONNECTING';
    this.lastReconnectReason = 'Manual reconnect requested';
    this.runtimeState = 'RECONNECTING';
    this.connectionState = 'RECONNECTING';
    this.detailedState = 'connecting';
    this.lastError = null;
    this.emitStatusUpdate();
    this.logger.push('INFO', 'CONNECTION', 'Menjalankan reconnect tanpa menghapus sesi auth...');
    await this.openSocket('RECONNECT');
  }

  async notifyNetworkState(input: {
    online: boolean;
    transport?: string;
    reason?: string;
  }): Promise<'RECONNECTED' | 'HEALTHY' | 'OFFLINE_WAIT' | 'SKIPPED'> {
    const prevOnline = this.networkOnline;
    const nextOnline = Boolean(input.online);
    this.networkOnline = nextOnline;
    this.networkTransport = String(
      input.transport || (nextOnline ? 'ONLINE' : 'OFFLINE')
    ).toUpperCase();

    if (!nextOnline) {
      if (prevOnline !== false) {
        this.logger.push(
          'WARN',
          'CONNECTION',
          `[NETWORK_OFFLINE] Jaringan perangkat terputus (transport=${this.networkTransport}). Menjaga kredensial & menunggu internet kembali...`
        );
      }
      if (
        !this.botEnabled ||
        this.desiredState !== 'STARTED' ||
        this.stoppedByUser ||
        this.pairingRequestInFlight !== null ||
        this.pairingSocketPendingCode ||
        !this.authManager.isRegisteredSession() ||
        this.connectionState === 'LOGGED_OUT' ||
        this.connectionState === 'QR_REQUIRED' ||
        this.connectionState === 'PAIRING_CODE_REQUIRED'
      ) {
        return 'SKIPPED';
      }

      if (this.activeSocket) {
        await this.closeCurrentSocket('Network offline detected');
      } else {
        this.clearTimers();
      }

      const offlineAtMs = Date.now();
      this.connectedSinceMs = null;
      this.lastDisconnectedAtMs = offlineAtMs;
      this.pendingDisconnectAtForRecoveryMs = this.pendingDisconnectAtForRecoveryMs ?? offlineAtMs;
      this.sameProcessDisconnectObserved = true;
      this.lastReconnectReason = input.reason || 'Jaringan perangkat offline';
      this.lastDisconnectReason = this.lastReconnectReason;
      this.lastError = null;
      this.runtimeState = 'RECONNECTING';
      this.connectionState = 'NETWORK_OFFLINE';
      this.detailedState = 'disconnected';
      this.reconnectRecoveryStatus = 'WAITING_NETWORK';
      this.recoveryResult = 'WAITING_NETWORK';
      this.persistLifecycleSnapshot();
      this.emitStatusUpdate();
      const probeDelayMs = this.computeReconnectDelayMs(Math.max(1, this.reconnectAttempts + 1), false, true);
      this.scheduleReconnectAttempt(probeDelayMs, this.socketEpoch);
      return 'OFFLINE_WAIT';
    }

    if (
      prevOnline === false ||
      (prevOnline === null &&
        (this.connectionState === 'NETWORK_OFFLINE' ||
          this.connectionState === 'ERROR' ||
          this.connectionState === 'DISCONNECTED'))
    ) {
      this.logger.push(
        'INFO',
        'CONNECTION',
        `[NETWORK_ONLINE] Internet aktif kembali (transport=${this.networkTransport}). Memicu pemulihan koneksi WhatsApp otomatis...`
      );
    }

    if (
      !this.botEnabled ||
      this.desiredState !== 'STARTED' ||
      this.stoppedByUser ||
      !this.authManager.isRegisteredSession()
    ) {
      this.emitStatusUpdate();
      return 'SKIPPED';
    }

    if (this.connectionState === 'NETWORK_OFFLINE' || this.reconnectTimer) {
      this.clearTimers();
      this.reconnectAttempts = 0;
    }
    return this.recoverAfterNetworkChange();
  }

  async recoverAfterNetworkChange(): Promise<'RECONNECTED' | 'HEALTHY' | 'SKIPPED'> {
    if (this.networkRecoveryInFlight) {
      return this.networkRecoveryInFlight;
    }
    const task = this.performNetworkRecovery();
    this.networkRecoveryInFlight = task;
    try {
      return await task;
    } finally {
      if (this.networkRecoveryInFlight === task) {
        this.networkRecoveryInFlight = null;
      }
    }
  }

  private async performNetworkRecovery(): Promise<'RECONNECTED' | 'HEALTHY' | 'SKIPPED'> {
    if (
      !this.botEnabled ||
      this.desiredState !== 'STARTED' ||
      this.stoppedByUser ||
      this.pairingRequestInFlight !== null ||
      this.pairingSocketPendingCode ||
      !this.authManager.isRegisteredSession()
    ) {
      return 'SKIPPED';
    }
    if (
      this.connectionState === 'LOGGED_OUT' ||
      this.connectionState === 'QR_REQUIRED' ||
      this.connectionState === 'PAIRING_CODE_REQUIRED'
    ) {
      return 'SKIPPED';
    }

    if (this.openingInFlight) {
      await this.openingInFlight.catch(() => undefined);
      if (
        !this.botEnabled ||
        this.desiredState !== 'STARTED' ||
        this.stoppedByUser ||
        this.pairingRequestInFlight !== null ||
        this.pairingSocketPendingCode ||
        !this.authManager.isRegisteredSession()
      ) {
        return 'SKIPPED';
      }
    }

    if (this.connectionState === 'CONNECTED' && this.activeSocket) {
      const healthy = await this.socketHealthProbe(this.activeSocket).catch(() => false);
      if (healthy) {
        this.recoveryResult = 'HEALTHY';
        return 'HEALTHY';
      }
      this.logger.push(
        'WARN',
        'CONNECTION',
        'Koneksi WhatsApp terdeteksi half-open setelah perpindahan jaringan. Membuka ulang socket...'
      );
      await this.closeCurrentSocket('Half-open socket after network change');
      this.reconnectAttempts = 0;
      this.networkOnline = true;
      await this.openSocket('RECONNECT');
      return 'RECONNECTED';
    }

    const activeWsOpen = (this.activeSocket as unknown as { ws?: { isOpen?: boolean } } | null)?.ws?.isOpen;
    if (
      this.connectionState === 'DISCONNECTED' ||
      this.connectionState === 'ERROR' ||
      this.connectionState === 'RECONNECTING' ||
      this.connectionState === 'NETWORK_OFFLINE' ||
      !this.activeSocket ||
      (this.connectionState === 'CONNECTING' && activeWsOpen === false)
    ) {
      this.clearTimers();
      this.reconnectAttempts = 0;
      if (this.networkOnline === false) {
        this.networkOnline = true;
      }
      await this.openSocket('RECONNECT');
      return 'RECONNECTED';
    }

    return 'HEALTHY';
  }

  async verifyHealthyOrRecover(): Promise<'HEALTHY' | 'RECONNECTED' | 'SKIPPED'> {
    if (
      this.runtimeShuttingDown ||
      !this.botEnabled ||
      this.desiredState !== 'STARTED' ||
      this.stoppedByUser ||
      this.pairingRequestInFlight !== null ||
      this.pairingSocketPendingCode ||
      !this.authManager.isRegisteredSession()
    ) {
      return 'SKIPPED';
    }

    const wsObj = (
      this.activeSocket as unknown as { ws?: { isOpen?: boolean; readyState?: number } } | null
    )?.ws;

    if (this.connectionState === 'CONNECTED') {
      const wsDead =
        !this.activeSocket ||
        wsObj?.isOpen === false ||
        (typeof wsObj?.readyState === 'number' && wsObj.readyState !== 1);
      if (!wsDead) {
        return 'HEALTHY';
      }
      this.logger.push(
        'WARN',
        'CONNECTION',
        `Watchdog mendeteksi socket akun "${this.botLabel}" terputus diam-diam (half-open). Memulihkan akun ini tanpa mengganggu akun lain...`
      );
      return this.recoverAfterNetworkChange();
    }

    if (this.connectionState === 'CONNECTING' || this.connectionState === 'RECONNECTING') {
      const timedOut =
        this.connectingStartedAtMs !== null &&
        Date.now() - this.connectingStartedAtMs >= this.connectingTimeoutMs;
      const wsClosed =
        wsObj?.isOpen === false || (typeof wsObj?.readyState === 'number' && wsObj.readyState !== 1);
      const orphanedState =
        !this.activeSocket && !this.reconnectTimer && !this.openingInFlight;
      if (timedOut || wsClosed || orphanedState) {
        return this.recoverAfterNetworkChange();
      }
      return 'SKIPPED';
    }

    return this.recoverAfterNetworkChange();
  }

  async deleteSession(): Promise<void> {
    this.clearTimers();
    this.cancelQueuedAndActiveWork('Session deleted by operator');
    this.sessionEverConnected = false;
    this.sameProcessDisconnectObserved = false;
    this.pendingStartupRecoveryCause = null;
    this.pendingDisconnectAtForRecoveryMs = null;
    this.desiredState = 'STOPPED';
    this.reconnectAttempts = 0;
    this.persistStoppedByUser(true);
    this.runtimeState = 'STOPPED';
    this.credsOwnerEpoch += 1;
    const sock = this.activeSocket;
    if (sock && this.connectionState === 'CONNECTED') {
      try {
        await sock.logout('User requested Delete Session');
      } catch {
        // Proceed with local cleanup even if logout packet fails.
      }
    }
    await this.closeCurrentSocket('Delete Session');
    await this.flushPendingCredsSave();
    await this.authManager.flushWrites();
    this.authManager.clearAllAuthFiles();
    this.newsletterAutoFollow.resetForNewPairing();
    this.emitQrUpdate(null);
    this.qrStatus = 'none';
    this.qrUpdatedAtMs = null;
    this.qrExpiresAtMs = null;
    this.lastPairingCode = null;
    this.connectedPhone = null;
    this.connectedName = null;
    this.connectedJid = null;
    this.connectedSinceMs = null;
    this.lastDisconnectedAtMs = null;
    this.lastDisconnectReason = null;
    this.lastError = null;
    this.connectionState = 'LOGGED_OUT';
    this.detailedState = 'logged_out';
    this.persistLifecycleSnapshot();
    this.emitStatusUpdate();
    this.logger.push(
      'WARN',
      'CONNECTION',
      'Sesi WhatsApp dihapus secara eksplisit (auth_info_baileys dibersihkan). Pairing ulang diperlukan.'
    );
  }

  flushPendingPersistence(): void {
    this.messageMonitor.flushPersistedCache();
    this.contactManager.flushToDisk();
    this.geminiAutoReply.flushPendingSave();
    this.groupAutomation.flushChatBuffer();
    if (this.connectedSinceMs || this.connectionState === 'CONNECTED') {
      this.lastDisconnectedAtMs = Date.now();
      this.lastDisconnectReason = 'Runtime process shutting down';
    }
    this.persistLifecycleSnapshot();
  }

  async drainBackgroundQueues(timeoutMs = 3000): Promise<void> {
    await Promise.all([
      this.storyQueue.drain(timeoutMs, {
        cancelRemainingOnTimeout: true,
        cancelReason: 'Runtime shutdown drain timeout',
      }),
      this.mediaCommandQueue.drain(timeoutMs, {
        cancelRemainingOnTimeout: true,
        cancelReason: 'Runtime shutdown drain timeout',
      }),
      this.backgroundTaskQueue.drain(timeoutMs, {
        cancelRemainingOnTimeout: true,
        cancelReason: 'Runtime shutdown drain timeout',
      }),
      this.aiReplyQueue.drain(timeoutMs, {
        cancelRemainingOnTimeout: true,
        cancelReason: 'Runtime shutdown drain timeout',
      }),
    ]);
  }

  async shutdown(): Promise<void> {
    this.runtimeShuttingDown = true;
    // CRITICAL: NEVER set stoppedByUser = true during process/app shutdown!
    // Otherwise app restart or Android reboot treats the bot as manually stopped and skips auto-recovery.
    this.clearTimers();
    this.storyHandler.dispose('Runtime shutting down');
    this.studioArchive.dispose();
    if (this.schedulerTicker) {
      clearTimeout(this.schedulerTicker);
      this.schedulerTicker = null;
    }
    await this.drainBackgroundQueues(1500);
    this.cancelQueuedAndActiveWork('Runtime shutting down');
    await this.flushPendingCredsSave();
    await this.authManager.flushWrites();
    this.flushPendingPersistence();
    await this.closeCurrentSocket('Server shutting down');
    await this.flushPendingCredsSave();
    await this.authManager.flushWrites();
    await this.openPluginHost.shutdown();
    if (this.ownsIncidentTraceStore) {
      this.incidentTraceStore.dispose();
    }
    this.statusListeners.clear();
    this.qrListeners.clear();
  }

  private async openSocket(intent: StartIntent): Promise<void> {
    if (this.runtimeShuttingDown) {
      return;
    }
    if (this.openingInFlight) {
      await this.openingInFlight.catch(() => undefined);
      if (
        (intent === 'AUTO' || intent === 'RECONNECT') &&
        !this.stoppedByUser &&
        !this.runtimeShuttingDown &&
        (Boolean(this.activeSocket) || Boolean(this.reconnectTimer)) &&
        (this.connectionState === 'CONNECTED' ||
          this.connectionState === 'CONNECTING' ||
          this.connectionState === 'RECONNECTING' ||
          this.connectionState === 'NETWORK_OFFLINE')
      ) {
        return;
      }
    }

    const run = (async () => {
      if (this.runtimeShuttingDown) {
        return;
      }
      if (
        (intent === 'AUTO' || intent === 'RECONNECT') &&
        this.activeSocket &&
        (this.connectionState === 'CONNECTED' || this.connectionState === 'CONNECTING')
      ) {
        const wsObj = (this.activeSocket as unknown as { ws?: { isOpen?: boolean } }).ws;
        if (wsObj?.isOpen !== false) {
          this.persistStoppedByUser(false);
          return;
        }
      }

      this.persistStoppedByUser(false);

      if (
        (intent === 'AUTO' || intent === 'RECONNECT') &&
        (this.networkOnline === false ||
          this.connectionState === 'NETWORK_OFFLINE' ||
          this.reconnectRecoveryStatus === 'WAITING_NETWORK') &&
        this.authManager.isRegisteredSession()
      ) {
        const probeOk = await this.networkConnectivityProbe().catch(() => false);
        if (!probeOk) {
          this.networkOnline = false;
          this.runtimeState = 'RECONNECTING';
          this.connectionState = 'NETWORK_OFFLINE';
          this.detailedState = 'disconnected';
          this.reconnectRecoveryStatus = 'WAITING_NETWORK';
          this.lastError = null;
          this.lastReconnectReason = 'Menunggu internet aktif kembali';
          this.recoveryResult = 'WAITING_NETWORK';
          this.persistLifecycleSnapshot();
          this.emitStatusUpdate();
          this.reconnectAttempts = Math.min(10, Math.max(1, this.reconnectAttempts + 1));
          const probeDelayMs = this.computeReconnectDelayMs(
            this.reconnectAttempts,
            false,
            true
          );
          this.scheduleReconnectAttempt(probeDelayMs, this.socketEpoch);
          return;
        }
        this.networkOnline = true;
      }

      await this.closeCurrentSocket(`Starting intent ${intent}`);

      if ((intent === 'QR' || intent === 'QR_REFRESH') && !this.authManager.isRegisteredSession()) {
        this.authManager.clearPendingUnregisteredCredsIfCorrupt();
      }

      this.lastError = null;
      this.lastPairingCode = null;
      if (intent === 'QR' || intent === 'QR_REFRESH') {
        this.emitQrUpdate(null);
        this.qrStatus = 'none';
        this.detailedState = 'waiting_qr';
      } else {
        this.detailedState = 'initializing';
      }
      const restoringExisting =
        (intent === 'AUTO' || intent === 'RECONNECT') && this.authManager.isRegisteredSession();
      if (restoringExisting) {
        this.reconnectRecoveryStatus = 'RESTORING_SESSION';
      }
      this.runtimeState = intent === 'RECONNECT' ? 'RECONNECTING' : 'STARTING';
      this.connectionState = intent === 'RECONNECT' ? 'RECONNECTING' : 'CONNECTING';
      this.emitStatusUpdate();

      this.logger.push(
        'INFO',
        'CONNECTION',
        `Menginisialisasi socket Baileys ${BAILEYS_LOCKED_VERSION} (mode=${intent})...`
      );

      try {
        await this.createAndBindSocket(intent);
      } catch (err) {
        if (this.stoppedByUser || this.desiredState === 'STOPPED') {
          this.runtimeState = 'STOPPED';
          this.reconnectRecoveryStatus = 'STOPPED';
          this.recoveryResult = 'STOPPED';
          this.lastError = null;
          this.connectionState = 'DISCONNECTED';
          this.detailedState = 'disconnected';
          this.emitStatusUpdate();
          return;
        }
        const reason = err instanceof Error ? err.message : 'Failed to initialize Baileys socket';
        this.lastDisconnectedAtMs = Date.now();
        this.lastReconnectReason = reason;
        if (!this.stoppedByUser && this.authManager.isRegisteredSession()) {
          this.reconnectAttempts += 1;
          const classification = classifyBaileysDisconnect({
            errorMessage: reason,
            networkOnlineHint: this.networkOnline,
          });
          let isOffline = this.networkOnline === false || classification === 'NETWORK_OUTAGE';
          if (isOffline && this.networkOnline === null) {
            const onlineProbe = await this.networkConnectivityProbe().catch(() => false);
            if (!onlineProbe) {
              this.networkOnline = false;
            } else {
              isOffline = false;
            }
          }
          const delayMs = this.computeReconnectDelayMs(this.reconnectAttempts, false, isOffline);
          this.reconnectRecoveryStatus = isOffline ? 'WAITING_NETWORK' : 'RECONNECTING';
          this.runtimeState = 'RECONNECTING';
          this.connectionState = isOffline ? 'NETWORK_OFFLINE' : 'RECONNECTING';
          this.detailedState = isOffline ? 'disconnected' : 'connecting';
          this.lastError = isOffline ? null : reason;
          this.recoveryResult = isOffline ? 'WAITING_NETWORK' : 'RETRY_SCHEDULED';
          this.authManager.releaseProcessLock();
          this.emitStatusUpdate();
          this.logger.push(
            'WARN',
            'CONNECTION',
            isOffline
              ? `[NETWORK_OFFLINE] Menunggu internet aktif (${reason}). Probe ulang dalam ${(delayMs / 1000).toFixed(1)}s...`
              : `Gagal inisialisasi socket (${reason}). Reconnect otomatis #${this.reconnectAttempts} dalam ${(delayMs / 1000).toFixed(1)}s...`
          );
          this.scheduleReconnectAttempt(delayMs, this.socketEpoch);
          return;
        }
        this.lastError = reason;
        this.reconnectRecoveryStatus = 'STOPPED';
        this.runtimeState = 'ERROR';
        this.connectionState = 'ERROR';
        this.detailedState = 'error';
        this.qrStatus = 'failed';
        this.recoveryResult = 'FAILED';
        this.emitStatusUpdate();
        this.logger.push('ERROR', 'CONNECTION', `Gagal inisialisasi socket Baileys: ${reason}`);
      }
    })();

    this.openingInFlight = run;
    try {
      await run;
    } finally {
      if (this.openingInFlight === run) {
        this.openingInFlight = null;
      }
    }
  }

  private async createAndBindSocket(intent: StartIntent): Promise<{ sock: WASocket; epoch: number }> {
    this.authManager.acquireProcessLock();
    const epoch = ++this.socketEpoch;
    this.credsOwnerEpoch = epoch;
    const isUnregisteredBeforeLoad = !this.authManager.isRegisteredSession();
    this.currentSocketInitialPairing =
      intent === 'QR' ||
      intent === 'QR_REFRESH' ||
      intent === 'PAIRING_CODE' ||
      isUnregisteredBeforeLoad ||
      !this.sessionEverConnected;

    const { state, saveCreds } = await this.authManager.loadMultiFileAuthState();
    const version = await this.resolveWaVersion();

    if (epoch !== this.socketEpoch || this.stoppedByUser) {
      this.authManager.releaseProcessLock();
      throw new Error('Socket startup superseded before initialization');
    }

    const privacyCfg = sanitizePrivacySettings(this.configManager.get().privacySettings);
    const sock = wrapBaileysSocketMediaTemp(
      this.socketFactory({
        version,
        auth: {
          creds: state.creds,
          keys: makeCacheableSignalKeyStore(state.keys, this.silentBaileysLogger),
        },
        logger: this.silentBaileysLogger,
        browser: Browsers.ubuntu('Chrome'),
        syncFullHistory: false,
        markOnlineOnConnect: privacyCfg.markOnlineOnConnect,
        generateHighQualityLinkPreview: false,
        connectTimeoutMs: 25_000,
        keepAliveIntervalMs: 30_000,
        qrTimeout: QR_EXPIRY_WINDOW_MS,
      }),
      { botId: this.botId }
    );

    this.activeSocket = sock;
    this.bindSocketEventHandlers(sock, epoch, intent, saveCreds);
    if ((intent === 'AUTO' || intent === 'RECONNECT') && !isUnregisteredBeforeLoad) {
      this.scheduleConnectingTimeout(epoch);
    }
    return { sock, epoch };
  }

  private inspectStoryPayloadReadiness(message: WAMessage['message']): {
    ready: boolean;
    reason: string;
  } {
    if (!message) {
      return { ready: false, reason: 'missing_payload' };
    }
    const deep = unwrapMessageContainers(message) ?? message;
    const unwrapped = extractMessageContent(deep) ?? deep;
    const contentType = unwrapped ? getContentType(unwrapped) : undefined;
    if (!contentType) {
      const hasSenderKeyOnly = Boolean(
        (unwrapped as Record<string, unknown> | undefined)?.senderKeyDistributionMessage
      );
      return {
        ready: false,
        reason: hasSenderKeyOnly ? 'sender_key_distribution_pending' : 'missing_content_type',
      };
    }
    return { ready: true, reason: 'payload_ready' };
  }

  private rememberPendingDecryptionStory(
    msgId: string,
    traceId: string,
    isPriority: boolean
  ): void {
    const normId = normalizeStoryMessageId(msgId);
    if (!normId || normId === 'unknown') return;
    if (!this.pendingDecryptionStories.has(normId) && this.pendingDecryptionStories.size >= 500) {
      const oldestKey = this.pendingDecryptionStories.keys().next().value;
      if (oldestKey) this.pendingDecryptionStories.delete(oldestKey);
    }
    this.pendingDecryptionStories.set(normId, {
      traceId,
      isPriority,
      createdAtMs: Date.now(),
    });
  }

  protected bindSocketEventHandlers(
    sock: WASocket,
    epoch: number,
    intent: StartIntent,
    saveCreds: () => Promise<void>
  ): void {
    if (this.boundSocketEpochs.get(sock) !== undefined) {
      this.disposeSocketListeners(sock);
    }
    this.boundSocketEpochs.set(sock, epoch);
    wrapBaileysSocketMediaTemp(sock, { botId: this.botId });
    this.activeSocket = sock;
    this.credsOwnerEpoch = epoch;

    sock.ev.on('creds.update', () => {
      if (epoch !== this.credsOwnerEpoch) return;
      this.pendingCredsSavesCount += 1;
      const chained = this.activeCredsSaveChain.then(async () => {
        if (epoch !== this.credsOwnerEpoch) return;
        try {
          await saveCreds();
          const registeredNow = this.authManager.isRegisteredSession();
          if (registeredNow && (this.stoppedByUser || this.desiredState !== 'STARTED') && !this.runtimeShuttingDown) {
            this.persistLifecycleState(false, 'STARTED');
          }
          if (intent === 'PAIRING_CODE' || registeredNow) {
            this.pushPairingDiag(
              'INFO',
              'CREDENTIALS_PERSISTENCE',
              `creds.json tersimpan aman (registered=${String(registeredNow)}).`,
              epoch
            );
          }
          if (registeredNow && this.connectionState === 'CONNECTED') {
            this.emitStatusUpdate();
          }
        } catch (err) {
          const msg = sanitizeLogText(err instanceof Error ? err.message : 'Failed to save creds');
          this.logger.push('ERROR', 'SYSTEM', `Gagal menyimpan creds.json: ${msg}`);
        }
      });
      this.activeCredsSaveChain = chained.finally(() => {
        this.pendingCredsSavesCount = Math.max(0, this.pendingCredsSavesCount - 1);
      });
    });

    sock.ev.on('connection.update', (update) => {
      if (epoch !== this.socketEpoch) return;
      try {
        this.handleConnectionUpdate(sock, epoch, intent, update);
      } catch (err) {
        const msg = sanitizeLogText(
          err instanceof Error ? err.message : 'connection.update handler error'
        );
        this.logger.push('WARN', 'CONNECTION', `Error terisolasi pada connection.update: ${msg}`);
      }
    });

    sock.ev.on('contacts.upsert', (contacts) => {
      if (epoch !== this.socketEpoch) return;
      try {
        const count = this.contactManager.upsertFromBaileys(contacts);
        if (count > 0) {
          this.logger.push('INFO', 'CONTACTS', `Sinkron ${count} kontak dari contacts.upsert.`);
        }
      } catch (err) {
        const msg = sanitizeLogText(err instanceof Error ? err.message : 'contacts.upsert error');
        this.logger.push('WARN', 'CONTACTS', `Gagal sinkron kontak terisolasi: ${msg}`);
      }
    });

    sock.ev.on('contacts.update', (updates) => {
      if (epoch !== this.socketEpoch) return;
      try {
        this.contactManager.upsertFromBaileys(updates);
      } catch (err) {
        const msg = sanitizeLogText(err instanceof Error ? err.message : 'contacts.update error');
        this.logger.push('WARN', 'CONTACTS', `Gagal update kontak terisolasi: ${msg}`);
      }
    });

    sock.ev.on('call', (calls) => {
      if (epoch !== this.socketEpoch) return;
      void Promise.resolve(this.storyHandler.handleCalls(sock, calls)).catch((err) => {
        const reason = sanitizeLogText(err instanceof Error ? err.message : 'Call handler error');
        this.logger.push('WARN', 'CALL', `Handler panggilan terisolasi gagal: ${reason}`);
      });
    });

    sock.ev.on('messages.upsert', (upsert) => {
      if (this.boundSocketEpochs.get(sock) !== epoch || epoch !== this.socketEpoch) return;
      try {
        if (!upsert || (upsert.type !== 'notify' && upsert.type !== 'append')) return;
        const rawMessages = Array.isArray(upsert.messages) ? upsert.messages : [];
        if (rawMessages.length === 0) return;
        const receivedAtMs = Date.now();
        const cfg = this.configManager.get();

        const statusMsgs: Array<{
          msg: WAMessage;
          isPriority: boolean;
          traceId: string;
          decryptionRecovered: boolean;
          source: string;
          safeStoryKey: string;
        }> = [];
        const nonStatusMsgs: WAMessage[] = [];

        for (const msg of rawMessages) {
          if (!msg || !msg.key) continue;
          if (msg.key.remoteJid === 'status@broadcast') {
            const rawMsgId = msg.key.id ?? '';
            const normId = rawMsgId ? normalizeStoryMessageId(rawMsgId) : '';
            const prio = isPrioritySender(
              cfg,
              msg.key,
              (msg as { participant?: string }).participant
            );
            const pendingEntry = normId ? this.pendingDecryptionStories.get(normId) : undefined;
            const traceId = pendingEntry?.traceId || createStoryTraceId();
            const safeStoryKey = buildSafeStoryKey(
              this.botId,
              rawMsgId || 'unknown',
              msg.key.participantAlt || msg.key.remoteJidAlt || msg.key.participant || undefined
            );
            const upsertSource = `messages.upsert:${upsert.type}`;

            this.logger.push(
              'INFO',
              'STORY',
              formatStoryTraceLog({
                event: 'STORY_EVENT_RECEIVED',
                detail: 'Event story diterima dari listener messages.upsert',
                traceId,
                botId: this.botId,
                storyKey: safeStoryKey,
                msgId: rawMsgId || 'unknown',
                source: upsertSource,
                priority: prio.isPriority,
                state: 'RECEIVED',
                reason: 'upsert_event_received',
                extraTags: ['STORY_RECEIVED'],
              })
            );

            const readiness = this.inspectStoryPayloadReadiness(msg.message);
            if (!readiness.ready) {
              if (normId) {
                this.rememberPendingDecryptionStory(normId, traceId, prio.isPriority);
              }
              const stubType = (msg as { messageStubType?: unknown }).messageStubType;
              this.logger.push(
                'WARN',
                'STORY',
                formatStoryTraceLog({
                  event: 'STORY_DECRYPTION_PENDING',
                  detail: `Payload story belum terdekripsi (stub=${String(stubType ?? 'none')}) — menunggu messages.update atau upsert berikutnya tanpa mengunci antrean`,
                  traceId,
                  botId: this.botId,
                  storyKey: safeStoryKey,
                  msgId: rawMsgId || 'unknown',
                  source: upsertSource,
                  priority: prio.isPriority,
                  state: 'RECEIVED',
                  reason: readiness.reason,
                  extraTags: ['STORY_ELIGIBILITY_CHECK'],
                  extraFields: { eligible: false, stub: String(stubType ?? 'none') },
                })
              );
              continue;
            }

            let decryptionRecovered = false;
            if (pendingEntry && normId) {
              this.pendingDecryptionStories.delete(normId);
              decryptionRecovered = true;
            }

            statusMsgs.push({
              msg,
              isPriority: prio.isPriority,
              traceId,
              decryptionRecovered,
              source: upsertSource,
              safeStoryKey,
            });
          } else {
            nonStatusMsgs.push(msg);
          }
        }

        // Prioritaskan story dari kontak prioritas sebelum story normal dalam batch yang sama
        statusMsgs.sort((a, b) => Number(b.isPriority) - Number(a.isPriority));

        for (const item of statusMsgs) {
          const itemMsgId = item.msg.key?.id ?? '';
          const normId = itemMsgId ? normalizeStoryMessageId(itemMsgId) : '';
          const storyJobKey = normId ? `story:${this.botId}:${normId}` : undefined;
          const skipCheck = itemMsgId
            ? this.storyHandler.shouldSkipOrBlockIncomingStory(itemMsgId)
            : { skip: false };
          const alreadyInQueue = storyJobKey ? this.storyQueue.hasInFlightJob(storyJobKey) : false;

          if (skipCheck.skip || alreadyInQueue) {
            const blockReason = skipCheck.reason || 'already_queued_in_story_queue';
            this.logger.push(
              'INFO',
              'STORY',
              formatStoryTraceLog({
                event: 'STORY_FORWARD_DUPLICATE_BLOCKED',
                detail: 'Story dilewati sebelum masuk antrean karena duplikat/lock aktif',
                traceId: item.traceId,
                botId: this.botId,
                storyKey: item.safeStoryKey,
                msgId: itemMsgId || 'unknown',
                source: item.source,
                priority: item.isPriority,
                state: skipCheck.state ?? 'PROCESSING',
                reason: blockReason,
                extraTags: ['STORY_DEDUP_SKIPPED'],
              })
            );
            this.logger.push(
              'INFO',
              'STORY',
              formatStoryTraceLog({
                event: 'STORY_QUEUE_REJECTED',
                detail: 'Story ditolak oleh guard pra-antrean',
                traceId: item.traceId,
                botId: this.botId,
                storyKey: item.safeStoryKey,
                msgId: itemMsgId || 'unknown',
                source: item.source,
                priority: item.isPriority,
                state: skipCheck.state ?? 'PROCESSING',
                reason: blockReason,
              })
            );
            continue;
          }

          if (item.decryptionRecovered) {
            this.logger.push(
              'INFO',
              'STORY',
              formatStoryTraceLog({
                event: 'STORY_DECRYPTION_READY',
                detail: 'Story yang sebelumnya tertunda dekripsi kini memiliki payload valid',
                traceId: item.traceId,
                botId: this.botId,
                storyKey: item.safeStoryKey,
                msgId: itemMsgId || 'unknown',
                source: item.source,
                priority: item.isPriority,
                state: 'RECEIVED',
                reason: 'upsert_decryption_ready',
              })
            );
          }

          const qPending = this.storyQueue.getPendingCount();
          this.logger.push(
            'INFO',
            'STORY',
            formatStoryTraceLog({
              event: 'STORY_QUEUE_ADMITTED',
              detail: 'Event story diterima & masuk antrean pemrosesan',
              traceId: item.traceId,
              botId: this.botId,
              storyKey: item.safeStoryKey,
              msgId: itemMsgId || 'unknown',
              source: item.source,
              priority: item.isPriority,
              state: 'RECEIVED',
              reason: item.isPriority ? 'queue_admitted_priority' : 'queue_admitted_normal',
              extraFields: { queuePending: qPending.priority + qPending.normal },
            })
          );
          void this.storyQueue
            .enqueue(
              ({ queueDelayMs, signal }) => {
                if (signal.aborted || epoch !== this.socketEpoch || this.stoppedByUser) {
                  return Promise.resolve();
                }
                return this.handleIncomingMessage(sock, item.msg, {
                  receivedAtMs,
                  queueDelayMs,
                  traceId: item.traceId,
                  source: item.source,
                  decryptionRecovered: false,
                  isPriorityHint: item.isPriority,
                });
              },
              item.isPriority,
              {
                jobKey: storyJobKey,
                traceStore: this.incidentTraceStore,
                botId: this.botId,
                botLabel: this.botLabel,
                jobType: 'STORY_PROCESS',
                stage: 'STORY_HANDLER',
                failureSource: 'storyHandler',
                receivedAtMs,
              }
            )
            .catch((err) => {
              const reason = sanitizeLogText(
                err instanceof Error ? err.message : 'Unknown incoming story error'
              );
              this.logger.push(
                'ERROR',
                'STORY',
                `Gagal memproses story masuk (${upsert.type}, traceId=${item.traceId}): ${reason}`
              );
            });
        }

        for (let idx = 0; idx < nonStatusMsgs.length; idx += 1) {
          const msg = nonStatusMsgs[idx];
          const dispatchMsg = () => {
            if (epoch !== this.socketEpoch || this.stoppedByUser) return;
            void this.handleIncomingMessage(sock, msg, { receivedAtMs, queueDelayMs: 0 }).catch(
              (err) => {
                const reason = sanitizeLogText(
                  err instanceof Error ? err.message : 'Unknown incoming handler error'
                );
                this.logger.push(
                  'ERROR',
                  'SYSTEM',
                  `Gagal memproses pesan masuk (${upsert.type}): ${reason}`
                );
              }
            );
          };
          if (idx === 0 && nonStatusMsgs.length === 1) {
            dispatchMsg();
          } else {
            setImmediate(dispatchMsg);
          }
        }
      } catch (err) {
        const reason = sanitizeLogText(
          err instanceof Error ? err.message : 'messages.upsert wrapper error'
        );
        this.logger.push('ERROR', 'SYSTEM', `Error terisolasi di listener messages.upsert: ${reason}`);
      }
    });

    this.messageListenerAttached = true;
    this.studioArchive.setDefaultMediaDownloader(this.createStudioMediaDownloader(sock));

    sock.ev.on('messages.update', (updates) => {
      if (this.boundSocketEpochs.get(sock) !== epoch || epoch !== this.socketEpoch) return;
      void Promise.resolve(this.messageMonitor.handleMessagesUpdate(sock, updates)).catch((err) => {
        const reason = sanitizeLogText(
          err instanceof Error ? err.message : 'messages.update handler error'
        );
        this.logger.push('WARN', 'ANTI_EDIT', `Handler messages.update terisolasi gagal: ${reason}`);
      });

      try {
        if (!Array.isArray(updates) || updates.length === 0) return;
        const cfg = this.configManager.get();
        const receivedAtMs = Date.now();
        for (const item of updates) {
          if (item?.key?.id && item.key.remoteJid && item.key.remoteJid !== 'status@broadcast') {
            const upd = item.update;
            try {
              if (upd?.messageStubType === WAMessageStubType.REVOKE || upd?.message === null) {
                this.studioArchive.applyRevokedMessage(item.key.remoteJid, item.key.id, receivedAtMs);
              } else if (upd?.message) {
                const inspectedUpd = inspectProtocolOrEdit(upd.message, item.key);
                if (inspectedUpd?.kind === 'REVOKE' && inspectedUpd.targetKey?.id) {
                  this.studioArchive.applyRevokedMessage(
                    inspectedUpd.targetKey.remoteJid || item.key.remoteJid,
                    inspectedUpd.targetKey.id,
                    receivedAtMs
                  );
                } else if (inspectedUpd?.kind === 'EDIT' && inspectedUpd.targetKey?.id) {
                  this.studioArchive.applyEditedMessage(
                    inspectedUpd.targetKey.remoteJid || item.key.remoteJid,
                    inspectedUpd.targetKey.id,
                    inspectedUpd.editedContent,
                    receivedAtMs
                  );
                }
              }
            } catch {
              // Non-fatal: never interrupt socket updates for Studio mirroring
            }
          }
          if (item?.key?.id && item.key.fromMe !== false) {
            const stubArr = (item.update as { messageStubParameters?: unknown[] } | undefined)
              ?.messageStubParameters;
            const errParam =
              Array.isArray(stubArr) && stubArr.length > 0 ? String(stubArr[0] ?? '') : undefined;
            const statusNum =
              typeof item.update?.status === 'number' ? item.update.status : undefined;
            if (typeof statusNum === 'number' || errParam) {
              const errorCode =
                statusNum === WAMessageStatus.ERROR ? errParam || 'ERROR' : errParam;
              this.nativeQuickReplyTest.recordAckUpdate(item.key.id, {
                status: statusNum,
                errorCode,
              });
              this.recordOutgoingAck(item.key.id, {
                status: statusNum,
                errorCode,
              });
            }
          }
          if (!item || !item.key || item.key.remoteJid !== 'status@broadcast') continue;
          const updatedMessage = item.update?.message;
          if (!updatedMessage) continue;
          if (inspectProtocolOrEdit(updatedMessage, item.key) !== null) continue;
          const msgId = item.key.id ?? '';
          if (this.commandHandler.isBotOwnMessageId(msgId)) continue;

          const normId = msgId ? normalizeStoryMessageId(msgId) : '';
          const pendingEntry = normId ? this.pendingDecryptionStories.get(normId) : undefined;
          const traceId = pendingEntry?.traceId || createStoryTraceId();
          const participantHint =
            (item.update as { participant?: string } | undefined)?.participant ||
            item.key.participantAlt ||
            item.key.remoteJidAlt ||
            item.key.participant;
          const prio = isPrioritySender(cfg, item.key, participantHint);
          const safeStoryKey = buildSafeStoryKey(
            this.botId,
            msgId || 'unknown',
            participantHint || undefined
          );

          this.logger.push(
            'INFO',
            'STORY',
            formatStoryTraceLog({
              event: 'STORY_EVENT_RECEIVED',
              detail: 'Event story update diterima dari listener messages.update',
              traceId,
              botId: this.botId,
              storyKey: safeStoryKey,
              msgId: msgId || 'unknown',
              source: 'messages.update',
              priority: prio.isPriority,
              state: 'RECEIVED',
              reason: 'update_event_received',
              extraTags: ['STORY_RECEIVED'],
            })
          );

          const readiness = this.inspectStoryPayloadReadiness(updatedMessage);
          if (!readiness.ready) {
            if (normId) {
              this.rememberPendingDecryptionStory(normId, traceId, prio.isPriority);
            }
            this.logger.push(
              'WARN',
              'STORY',
              formatStoryTraceLog({
                event: 'STORY_DECRYPTION_PENDING',
                detail: 'Payload story update belum terdekripsi — tetap menunggu event terdekripsi',
                traceId,
                botId: this.botId,
                storyKey: safeStoryKey,
                msgId: msgId || 'unknown',
                source: 'messages.update',
                priority: prio.isPriority,
                state: 'RECEIVED',
                reason: readiness.reason,
              })
            );
            continue;
          }

          if (pendingEntry && normId) {
            this.pendingDecryptionStories.delete(normId);
          }

          const storyJobKey = normId ? `story:${this.botId}:${normId}` : undefined;
          const skipCheck = msgId
            ? this.storyHandler.shouldSkipOrBlockIncomingStory(msgId)
            : { skip: false };
          const alreadyInQueue = storyJobKey ? this.storyQueue.hasInFlightJob(storyJobKey) : false;

          if (skipCheck.skip || alreadyInQueue) {
            const blockReason = skipCheck.reason || 'already_queued_in_story_queue';
            this.logger.push(
              'INFO',
              'STORY',
              formatStoryTraceLog({
                event: 'STORY_FORWARD_DUPLICATE_BLOCKED',
                detail: 'Story update dilewati sebelum masuk antrean karena duplikat/lock aktif',
                traceId,
                botId: this.botId,
                storyKey: safeStoryKey,
                msgId: msgId || 'unknown',
                source: 'messages.update',
                priority: prio.isPriority,
                state: skipCheck.state ?? 'PROCESSING',
                reason: blockReason,
                extraTags: ['STORY_DEDUP_SKIPPED'],
              })
            );
            this.logger.push(
              'INFO',
              'STORY',
              formatStoryTraceLog({
                event: 'STORY_QUEUE_REJECTED',
                detail: 'Story update ditolak oleh guard pra-antrean',
                traceId,
                botId: this.botId,
                storyKey: safeStoryKey,
                msgId: msgId || 'unknown',
                source: 'messages.update',
                priority: prio.isPriority,
                state: skipCheck.state ?? 'PROCESSING',
                reason: blockReason,
              })
            );
            continue;
          }

          this.logger.push(
            'INFO',
            'STORY',
            formatStoryTraceLog({
              event: 'STORY_DECRYPTION_READY',
              detail: 'Payload story update terdekripsi dan siap diproses',
              traceId,
              botId: this.botId,
              storyKey: safeStoryKey,
              msgId: msgId || 'unknown',
              source: 'messages.update',
              priority: prio.isPriority,
              state: 'RECEIVED',
              reason: pendingEntry ? 'pending_stub_resolved_via_update' : 'update_payload_ready',
            })
          );

          const reconstructedMsg = {
            key: item.key,
            message: updatedMessage,
            messageTimestamp: item.update?.messageTimestamp,
            pushName: item.update?.pushName,
            participant: (item.update as { participant?: string } | undefined)?.participant,
          } as WAMessage;

          const qPending = this.storyQueue.getPendingCount();
          this.logger.push(
            'INFO',
            'STORY',
            formatStoryTraceLog({
              event: 'STORY_QUEUE_ADMITTED',
              detail: 'Event story update diterima dan masuk antrean pemrosesan',
              traceId,
              botId: this.botId,
              storyKey: safeStoryKey,
              msgId: msgId || 'unknown',
              source: 'messages.update',
              priority: prio.isPriority,
              state: 'RECEIVED',
              reason: prio.isPriority ? 'queue_admitted_priority' : 'queue_admitted_normal',
              extraFields: { queuePending: qPending.priority + qPending.normal },
            })
          );
          void this.storyQueue
            .enqueue(
              ({ queueDelayMs, signal }) => {
                if (signal.aborted || epoch !== this.socketEpoch || this.stoppedByUser) {
                  return Promise.resolve();
                }
                return this.handleIncomingMessage(sock, reconstructedMsg, {
                  receivedAtMs,
                  queueDelayMs,
                  traceId,
                  source: 'messages.update',
                  decryptionRecovered: false,
                  isPriorityHint: prio.isPriority,
                });
              },
              prio.isPriority,
              {
                jobKey: storyJobKey,
                traceStore: this.incidentTraceStore,
                botId: this.botId,
                botLabel: this.botLabel,
                jobType: 'STORY_PROCESS',
                stage: 'STORY_HANDLER',
                failureSource: 'storyHandler',
                receivedAtMs,
              }
            )
            .catch((err) => {
              const reason = sanitizeLogText(
                err instanceof Error ? err.message : 'Unknown messages.update story error'
              );
              this.logger.push(
                'ERROR',
                'STORY',
                `Gagal memproses story update (traceId=${traceId}): ${reason}`
              );
            });
        }
      } catch (err) {
        const reason = sanitizeLogText(
          err instanceof Error ? err.message : 'messages.update story wrapper error'
        );
        this.logger.push('WARN', 'STORY', `Error terisolasi di listener story messages.update: ${reason}`);
      }
    });

    sock.ev.on('messages.reaction', (reactions) => {
      if (this.boundSocketEpochs.get(sock) !== epoch || epoch !== this.socketEpoch) return;
      if (!Array.isArray(reactions)) return;
      for (const item of reactions) {
        try {
          const targetKey = item?.key;
          const reaction = item?.reaction;
          if (!targetKey?.remoteJid || !targetKey?.id || targetKey.remoteJid === 'status@broadcast') {
            continue;
          }
          const senderId = reaction?.key?.fromMe
            ? 'self'
            : (reaction?.key as { participantAlt?: string | null } | undefined)?.participantAlt ||
              reaction?.key?.participant ||
              reaction?.key?.remoteJid ||
              'unknown';
          this.studioArchive.applyReaction(
            targetKey.remoteJid,
            targetKey.id,
            reaction?.text || '',
            senderId,
            undefined,
            Date.now()
          );
        } catch {
          // Non-fatal
        }
      }
    });

    sock.ev.on('messaging-history.set', (history) => {
      if (this.boundSocketEpochs.get(sock) !== epoch || epoch !== this.socketEpoch) return;
      try {
        const contacts = Array.isArray(history?.contacts) ? history.contacts : [];
        if (contacts.length > 0) {
          this.contactManager.upsertFromBaileys(contacts);
        }
        const chats = Array.isArray((history as { chats?: Array<{ id?: string; name?: string; subject?: string }> })?.chats)
          ? (history as { chats: Array<{ id?: string; name?: string; subject?: string }> }).chats
          : [];
        for (const ch of chats) {
          const chId = ch?.id || '';
          if (chId && isGroupTransportJid(chId)) {
            const label = ch.subject || ch.name;
            if (label) {
              this.studioArchive.upsertGroupMetadata({ groupJid: chId, subject: label });
            }
          }
        }
      } catch {
        // Non-fatal
      }
      const messages = Array.isArray(history?.messages) ? history.messages : [];
      if (messages.length === 0) return;
      try {
        // Bounded ingestion so a large history burst never stalls Android runtime memory
        const slice = messages.slice(-200);
        for (const hMsg of slice) {
          if (!hMsg?.key?.id || !hMsg.message) continue;
          const rJid = hMsg.key.remoteJid || '';
          if (!rJid || rJid === 'status@broadcast') continue;
          const archived = this.studioArchive.archiveMessage(hMsg, undefined, {
            sourceType: 'HISTORY_SYNC',
          });
          if (archived && archived.mediaDownloadStatus === 'QUEUED') {
            this.enqueueStudioNormalMedia(sock, hMsg);
          }
        }
      } catch {
        // Non-fatal
      }
    });

    sock.ev.on('groups.upsert', (groups) => {
      if (this.boundSocketEpochs.get(sock) !== epoch || epoch !== this.socketEpoch) return;
      if (!Array.isArray(groups)) return;
      try {
        for (const g of groups) {
          const gJid = g?.id ? toBaileysGroupJid(g.id) || g.id : '';
          if (!gJid || !isGroupTransportJid(gJid)) continue;
          this.studioArchive.upsertGroupMetadata({
            groupJid: gJid,
            subject: typeof g.subject === 'string' ? g.subject : undefined,
            description: typeof g.desc === 'string' ? g.desc : undefined,
            size: typeof g.size === 'number' ? g.size : Array.isArray(g.participants) ? g.participants.length : undefined,
            participants: Array.isArray(g.participants)
              ? g.participants.map((p) => ({
                  id: p.id,
                  phoneNumber: (p as { phoneNumber?: string }).phoneNumber,
                  admin: p.admin ?? null,
                }))
              : undefined,
          });
        }
      } catch {
        // Non-fatal
      }
    });

    sock.ev.on('groups.update', (updates) => {
      if (this.boundSocketEpochs.get(sock) !== epoch || epoch !== this.socketEpoch) return;
      if (!Array.isArray(updates)) return;
      try {
        for (const u of updates) {
          const gJid = u?.id ? toBaileysGroupJid(u.id) || u.id : '';
          if (!gJid || !isGroupTransportJid(gJid)) continue;
          this.studioArchive.upsertGroupMetadata({
            groupJid: gJid,
            subject: typeof u.subject === 'string' ? u.subject : undefined,
            description: typeof u.desc === 'string' ? u.desc : undefined,
            size: typeof u.size === 'number' ? u.size : undefined,
          });
        }
      } catch {
        // Non-fatal
      }
    });

    sock.ev.on('group-participants.update', (ev) => {
      if (epoch !== this.socketEpoch) return;
      this.groupAdminCache.delete(canonicalizeGroupId(ev.id) || ev.id);
      void Promise.resolve(this.handleGroupParticipantsEvent(sock, ev)).catch((err) => {
        const reason = sanitizeLogText(
          err instanceof Error ? err.message : 'group-participants handler error'
        );
        this.logger.push('WARN', 'GROUP', `Handler peserta grup gagal: ${reason}`);
      });
      void Promise.resolve(
        this.automationEngine.handleTrigger(sock, {
          trigger: 'GROUP_EVENT',
          remoteJid: ev.id,
          messageText: ev.action,
        })
      ).catch((err) => {
        const reason = sanitizeLogText(
          err instanceof Error ? err.message : 'Automation group trigger error'
        );
        this.logger.push('WARN', 'AUTOMATION', `Trigger GROUP_EVENT gagal: ${reason}`);
      });
    });

    sock.ev.on('presence.update', (update) => {
      if (epoch !== this.socketEpoch) return;
      try {
        const presenceEntries = Object.values(update.presences ?? {});
        const stateLabel = presenceEntries[0]?.lastKnownPresence || 'update';
        const tracked = this.contactMonitor.recordPresence(update.id, stateLabel);
        if (tracked) {
          this.logger.push(
            'INFO',
            'CONTACTS',
            `Contact Monitor: ${tracked.label || 'Kontak'} (${stateLabel}).`
          );
        }
      } catch (err) {
        const reason = sanitizeLogText(
          err instanceof Error ? err.message : 'presence.update handler error'
        );
        this.logger.push('WARN', 'CONTACTS', `Handler presence.update terisolasi gagal: ${reason}`);
      }
    });
    sock.ev.on('message-receipt.update', (receipts) => {
      if (this.boundSocketEpochs.get(sock) !== epoch || epoch !== this.socketEpoch) return;
      try {
        if (!Array.isArray(receipts)) return;
        for (const item of receipts) {
          if (item?.key?.id && item.key.fromMe !== false) {
            this.nativeQuickReplyTest.recordReceiptUpdate(item.key.id);
            this.recordOutgoingAck(item.key.id, { deliveryReceipt: true });
          }
        }
      } catch {
        // Ignore isolated receipt parse error.
      }
    });
    this.attachedListenersCount = 10;
  }

  private handleConnectionUpdate(
    sock: WASocket,
    epoch: number,
    intent: StartIntent,
    update: Partial<ConnectionState>
  ): void {
    const { connection, lastDisconnect, qr, isNewLogin } = update;

    if (intent === 'PAIRING_CODE' || this.pairingSocketPendingCode || isNewLogin) {
      this.pushPairingDiag(
        'INFO',
        'CONNECTION_UPDATE',
        `intent=${intent}, connection=${String(connection ?? 'none')}, hasQr=${String(Boolean(qr))}, isNewLogin=${String(Boolean(isNewLogin))}`,
        epoch
      );
    }

    if (isNewLogin) {
      this.pushPairingDiag(
        'SUCCESS',
        'PAIRING_COMPLETION',
        'WhatsApp mengonfirmasi penautan perangkat baru (isNewLogin=true). Menyinkronkan credentials & stream.',
        epoch
      );
    }

    if (qr && intent !== 'PAIRING_CODE') {
      this.clearConnectingTimeout();
      const wasAvailable = Boolean(this.lastQrData);
      this.emitQrUpdate(qr);
      this.qrStatus = intent === 'QR_REFRESH' || wasAvailable ? 'refreshed' : 'available';
      this.runtimeState = 'RUNNING';
      this.connectionState = 'QR_REQUIRED';
      this.detailedState = 'qr_received';
      this.scheduleQrExpiry(epoch);
      this.emitStatusUpdate();
      this.logger.push(
        'INFO',
        'CONNECTION',
        wasAvailable || intent === 'QR_REFRESH'
          ? 'QR code diperbarui oleh WhatsApp Web. Segera pindai di perangkat.'
          : 'QR code diterima dari WhatsApp Web. Menunggu scan via Perangkat Tertaut.'
      );
      return;
    }

    if (connection === 'connecting') {
      if (
        this.connectionState !== 'QR_REQUIRED' &&
        this.connectionState !== 'PAIRING_CODE_REQUIRED'
      ) {
        this.runtimeState =
          this.connectionState === 'RECONNECTING' ? 'RECONNECTING' : 'STARTING';
        this.connectionState = 'CONNECTING';
        this.detailedState =
          intent === 'PAIRING_CODE' ? 'waiting_pairing_code' : 'connecting';
        this.emitStatusUpdate();
      }
    }

    if (connection === 'open') {
      if (this.pendingCredsSavesCount > 0) {
        void this.flushPendingCredsSave().then(() => {
          if (epoch !== this.socketEpoch || this.stoppedByUser || this.runtimeShuttingDown) return;
          this.finalizeConnectionOpen(sock, epoch, intent);
        });
        return;
      }
      this.finalizeConnectionOpen(sock, epoch, intent);
      return;
    }

    if (connection === 'close') {
      this.operationalReadyAtMs = null;
      this.messageListenerAttached = false;
      this.pairingSocketPendingCode = false;
      this.pairingCodeIssuedEpoch = null;
      this.clearTimers();
      this.newsletterAutoFollow.abortPendingWait();
      this.connectedSinceMs = null;
      const closeAtMs = Date.now();
      this.lastDisconnectedAtMs = closeAtMs;
      const statusCode = (lastDisconnect?.error as Boom | undefined)?.output?.statusCode;
      const disconnectLabel = formatDisconnectReasonLabel(statusCode);
      const errorMessage =
        (lastDisconnect?.error as Error | undefined)?.message ||
        `Disconnect status=${String(statusCode ?? 'unknown')}`;
      this.lastReconnectReason =
        statusCode === DisconnectReason.restartRequired ? 'Restart required (515)' : errorMessage;
      this.lastDisconnectReason = this.lastReconnectReason;

      this.pushPairingDiag(
        statusCode === DisconnectReason.restartRequired ? 'INFO' : 'WARN',
        'CONNECTION_CLOSE',
        `reason=${sanitizeLogText(errorMessage)}, DisconnectReason=${disconnectLabel}, registered=${String(this.authManager.isRegisteredSession())}`,
        epoch
      );

      if (this.stoppedByUser || this.runtimeShuttingDown) {
        this.reconnectRecoveryStatus = 'STOPPED';
        this.runtimeState = 'STOPPED';
        if (this.stoppedByUser) {
          this.lastError = null;
          this.recoveryResult = 'STOPPED';
        }
        this.persistLifecycleSnapshot();
        return;
      }

      const classification = classifyBaileysDisconnect({
        statusCode,
        errorMessage,
        networkOnlineHint: this.networkOnline,
      });

      if (classification === 'LOGGED_OUT') {
        this.sessionEverConnected = false;
        this.sameProcessDisconnectObserved = false;
        this.pendingStartupRecoveryCause = null;
        this.pendingDisconnectAtForRecoveryMs = null;
        this.authManager.clearAllAuthFiles();
        this.newsletterAutoFollow.resetForNewPairing();
        this.emitQrUpdate(null);
        this.qrStatus = 'failed';
        this.lastPairingCode = null;
        this.connectedPhone = null;
        this.connectedName = null;
        this.connectedJid = null;
        this.lastError = 'Sesi logged out dari perangkat WhatsApp (401). Perlu pairing ulang.';
        this.recoveryResult = 'LOGGED_OUT';
        this.persistLifecycleState(true, 'STOPPED');
        this.reconnectRecoveryStatus = 'STOPPED';
        this.runtimeState = 'STOPPED';
        this.connectionState = 'LOGGED_OUT';
        this.detailedState = 'logged_out';
        this.authManager.releaseProcessLock();
        this.activeSocket = null;
        this.emitStatusUpdate();
        this.logger.push(
          'WARN',
          'CONNECTION',
          'WhatsApp mengembalikan DisconnectReason.loggedOut (401). Auth dibersihkan.'
        );
        return;
      }

      const isRestartRequired = classification === 'RESTART_REQUIRED';
      const hasRegisteredCreds = this.authManager.isRegisteredSession();

      if (classification === 'SESSION_REPLACED' && hasRegisteredCreds) {
        const staleSock = this.activeSocket;
        this.activeSocket = null;
        if (staleSock) {
          queueMicrotask(() => {
            try {
              this.disposeSocketListeners(staleSock);
              staleSock.end(new Error('connectionReplaced (440)'));
            } catch {
              // Ignore teardown errors.
            }
          });
        }
        this.sameProcessDisconnectObserved = true;
        this.pendingDisconnectAtForRecoveryMs = this.pendingDisconnectAtForRecoveryMs ?? closeAtMs;
        this.authManager.releaseProcessLock();
        this.reconnectRecoveryStatus = 'STOPPED';
        this.runtimeState = 'STOPPED';
        this.connectionState = 'DISCONNECTED';
        this.detailedState = 'disconnected';
        this.recoveryResult = 'SESSION_REPLACED';
        this.lastError =
          'Sesi WhatsApp digantikan oleh koneksi lain (440). Kredensial lokal tetap aman — tekan Reconnect jika ingin mengambil alih kembali.';
        this.persistLifecycleSnapshot();
        this.emitStatusUpdate();
        this.logger.push('WARN', 'CONNECTION', this.lastError);
        return;
      }

      if (isRestartRequired || hasRegisteredCreds) {
        if (isRestartRequired) {
          this.lastPairingCode = null;
        } else {
          this.opsToolkit.recordDisconnect(closeAtMs);
          this.sameProcessDisconnectObserved = true;
          this.pendingDisconnectAtForRecoveryMs = this.pendingDisconnectAtForRecoveryMs ?? closeAtMs;
        }

        // Dispose stale socket references cleanly before scheduling recovery so listeners never duplicate.
        const staleSock = this.activeSocket;
        this.activeSocket = null;
        if (staleSock) {
          this.disposeSocketListeners(staleSock);
        }
        this.authManager.releaseProcessLock();

        this.reconnectAttempts += 1;
        const isOffline =
          !isRestartRequired &&
          (this.networkOnline === false || classification === 'NETWORK_OUTAGE');
        const delayMs = this.computeReconnectDelayMs(
          this.reconnectAttempts,
          isRestartRequired,
          isOffline
        );
        this.reconnectRecoveryStatus = isOffline ? 'WAITING_NETWORK' : 'RECONNECTING';
        this.runtimeState = 'RECONNECTING';
        this.connectionState = isOffline ? 'NETWORK_OFFLINE' : 'RECONNECTING';
        this.detailedState = isOffline ? 'disconnected' : 'connecting';
        this.lastError = isRestartRequired || isOffline ? null : errorMessage;
        this.recoveryResult = isOffline ? 'WAITING_NETWORK' : 'RETRY_SCHEDULED';
        this.persistLifecycleSnapshot();
        this.emitStatusUpdate();
        this.logger.push(
          'WARN',
          'CONNECTION',
          isRestartRequired
            ? 'WhatsApp meminta restart socket setelah pairing (515). Menghubungkan ulang otomatis setelah menyimpan credentials...'
            : isOffline
              ? `[NETWORK_OFFLINE] Internet terputus (${errorMessage}). Menjaga sesi auth & menunggu jaringan kembali (probe dalam ${(delayMs / 1000).toFixed(1)}s)...`
              : `Koneksi terputus (${errorMessage}). Reconnect otomatis #${this.reconnectAttempts} dalam ${(delayMs / 1000).toFixed(1)}s...`
        );
        this.scheduleReconnectAttempt(delayMs, epoch);
        return;
      }

      // Unregistered pairing socket failed/timed out -> report cleanly without wiping any other session or registered creds
      this.lastPairingCode = null;
      this.authManager.releaseProcessLock();
      if (!this.pairingRequestInFlight) {
        const staleSock = this.activeSocket;
        this.activeSocket = null;
        if (staleSock) {
          queueMicrotask(() => {
            try {
              this.disposeSocketListeners(staleSock);
              staleSock.end(new Error(errorMessage));
            } catch {
              // Ignore teardown error.
            }
          });
        }
      }
      this.lastError = `${errorMessage} [${disconnectLabel}]`;
      this.reconnectRecoveryStatus = 'STOPPED';
      this.runtimeState = 'ERROR';
      this.connectionState = 'ERROR';
      this.detailedState = 'error';
      this.qrStatus = 'failed';
      this.recoveryResult = 'FAILED';
      this.persistLifecycleSnapshot();
      this.emitStatusUpdate();
      this.logger.push(
        'ERROR',
        'CONNECTION',
        `Sesi pairing ditutup (${disconnectLabel}): ${errorMessage}`
      );
    }
  }

  private finalizeConnectionOpen(sock: WASocket, epoch: number, intent: StartIntent): void {
    if (
      epoch !== this.socketEpoch ||
      this.runtimeShuttingDown ||
      this.stoppedByUser
    ) {
      return;
    }
    this.clearTimers();
    this.pairingSocketPendingCode = false;
    this.pairingCodeIssuedEpoch = null;
    this.authManager.ensureOpenSessionMarkedRegistered(sock.user?.id);
    const rawUserId = sock.user?.id || '';
    const phoneDigits = normalizePhoneDigits(rawUserId.split(':')[0] ?? rawUserId.split('@')[0] ?? '');
    this.connectedJid = phoneDigits ? `${phoneDigits}@s.whatsapp.net` : rawUserId || null;
    this.connectedPhone = phoneDigits || null;
    this.connectedName = sock.user?.name || sock.user?.verifiedName || 'WhatsApp Device';
    const nowOpenMs = Date.now();
    this.connectedSinceMs = nowOpenMs;
    this.lastSuccessfulConnectionAtMs = nowOpenMs;
    this.networkOnline = true;
    this.currentRetryDelayMs = null;
    this.nextRetryAtMs = null;

    const isPostDisconnectReconnect =
      this.sameProcessDisconnectObserved &&
      this.authManager.isRegisteredSession() &&
      intent !== 'QR' &&
      intent !== 'QR_REFRESH' &&
      intent !== 'PAIRING_CODE';
    const wasInitialPairing =
      !isPostDisconnectReconnect && (this.currentSocketInitialPairing || !this.sessionEverConnected);
    this.currentSocketInitialPairing = false;
    this.sessionEverConnected = true;

    let recoveryCause: RecoveryCauseLabel | null = null;
    if (!wasInitialPairing) {
      if (this.sameProcessDisconnectObserved || this.reconnectAttempts > 0 || intent === 'RECONNECT') {
        recoveryCause = this.pendingStartupRecoveryCause ?? 'Auto Reconnect';
      } else if (this.pendingStartupRecoveryCause) {
        recoveryCause = this.pendingStartupRecoveryCause;
      }
    }

    const offlineDurationMs =
      recoveryCause && this.pendingDisconnectAtForRecoveryMs
        ? Math.max(0, nowOpenMs - this.pendingDisconnectAtForRecoveryMs)
        : null;

    const recoveryEventKey = recoveryCause
      ? `${this.runtimeInstanceId || 'rt'}:${epoch}:${this.pendingDisconnectAtForRecoveryMs || nowOpenMs}:${recoveryCause}`
      : null;

    this.pendingStartupRecoveryCause = null;
    this.sameProcessDisconnectObserved = false;
    this.pendingDisconnectAtForRecoveryMs = null;

    if (recoveryCause) {
      this.reconnectRecoveryStatus = 'RECOVERED';
      this.lastRecoveredAtMs = nowOpenMs;
      this.lastRecoveryCause = recoveryCause;
      this.recoveryResult = `RECOVERED (${recoveryCause})`;
      if (recoveryCause === 'Device Reboot') {
        this.bootRecoveryStatus = 'BOOT_RECOVERED';
      }
    } else {
      this.reconnectRecoveryStatus = 'IDLE';
      this.recoveryResult = 'CONNECTED';
    }
    this.lastPairingCode = null;
    this.lastError = null;
    this.emitQrUpdate(null);
    this.qrStatus = 'connected';
    this.qrUpdatedAtMs = null;
    this.qrExpiresAtMs = null;
    this.runtimeState = 'RUNNING';
    this.connectionState = 'CONNECTED';
    this.detailedState = 'connected';
    this.operationalReadyAtMs = nowOpenMs;
    this.persistLifecycleSnapshot();
    this.emitStatusUpdate();

    this.pushPairingDiag(
      'SUCCESS',
      'PAIRING_COMPLETION',
      `Koneksi WhatsApp OPEN (intent=${intent}, sessionExists=${String(this.authManager.isRegisteredSession())}, recoveryCause=${String(recoveryCause ?? 'NONE')}).`,
      epoch
    );

    const isStillOpen = () =>
      epoch === this.socketEpoch &&
      !this.runtimeShuttingDown &&
      !this.stoppedByUser &&
      this.connectionState === 'CONNECTED' &&
      Boolean(this.activeSocket?.user?.id);

    // Phase 11 & Post-Connect Background Wave: yield off synchronous connection.update tick
    // so Express health checks, heartbeats, and incoming message handlers stay responsive.
    setImmediate(() => {
      if (!isStillOpen()) return;
      const currentCfg = this.configManager.get();
      const openPrivacyCfg = sanitizePrivacySettings(currentCfg.privacySettings);
      if (!openPrivacyCfg.markOnlineOnConnect && typeof sock.sendPresenceUpdate === 'function') {
        void Promise.resolve(sock.sendPresenceUpdate('unavailable')).catch(() => undefined);
      }
      if (this.privacyPendingSync) {
        void this.applyPrivacySettingsToSocket(sock, openPrivacyCfg).catch(() => undefined);
      } else {
        void this.refreshRemotePrivacyFromSocket(sock).catch(() => undefined);
      }

      void this.syncStudioGroupsDirectory(sock).catch(() => undefined);

      void Promise.resolve(
        this.newsletterAutoFollow.handleConnectionOpen(sock, {
          isSocketActive: isStillOpen,
          logger: this.logger,
          isEnabled: () => this.configManager.get().autoFollowChannel !== false,
        })
      ).catch((err) => {
        this.logger.push(
          'WARN',
          'NEWSLETTER',
          `Auto-follow channel post-connect error: ${sanitizeLogText(err instanceof Error ? err.message : 'Unknown')}`
        );
      });
      void (async () => {
        let effectiveDeviceContext =
          this.externalDeviceContextGetter?.() ?? this.getDeviceContext();
        const locationPolicyActive = currentCfg.locationRequired !== false;

        const nowLocMs = Date.now();
        const ageMs = nowLocMs - (effectiveDeviceContext.updatedAtMs || 0);
        const hasRecentValidFix =
          effectiveDeviceContext.locationPermissionGranted === true &&
          effectiveDeviceContext.locationStatus === 'AVAILABLE' &&
          Boolean(effectiveDeviceContext.locationCoordinates) &&
          ageMs >= 0 &&
          ageMs <= 30 * 60_000;
        const isLocationStaleOrMissing = !hasRecentValidFix || ageMs > 60_000;

        if (locationPolicyActive && isAndroidEmbeddedRuntime() && isLocationStaleOrMissing) {
          const hostStatus = getAndroidHostLocationStatus();
          if (hostStatus.availableOnHost) {
            if (!hostStatus.permissionGranted) {
              const patch: DeviceContextUpdatePayload = {
                locationOptInEnabled: true,
                locationPermissionGranted: false,
                locationLabel: 'Lokasi tidak tersedia',
                locationCoordinates: null,
                locationStatus: 'PERMISSION_DENIED',
                locationStatusDetail: 'Izin lokasi Android belum diberikan atau dicabut.',
                source: 'NONE',
              };
              effectiveDeviceContext = this.externalDeviceContextUpdater
                ? this.externalDeviceContextUpdater(patch)
                : this.updateDeviceContext(patch);
            } else {
              const onDemand = await captureAndroidHostLocationOnDemand(6500);
              if (onDemand.availableOnHost) {
                const isTransientBgBlock =
                  !onDemand.ok &&
                  hasRecentValidFix &&
                  (onDemand.errorCode === 'UNAVAILABLE' || onDemand.errorCode === 'TIMEOUT');
                if (!isTransientBgBlock) {
                  const patch: DeviceContextUpdatePayload = onDemand.ok
                    ? {
                        locationOptInEnabled: true,
                        locationPermissionGranted: true,
                        locationLabel: onDemand.cityRegionLabel ?? 'Lokasi tidak tersedia',
                        locationCoordinates: onDemand.coordinatesLabel,
                        locationStatus: onDemand.cityRegionLabel
                          ? 'AVAILABLE'
                          : 'GEOCODING_FAILED',
                        locationStatusDetail: onDemand.cityRegionLabel
                          ? null
                          : onDemand.errorMessage ||
                            'Geocoding gagal atau perangkat offline saat menerjemahkan nama wilayah/alamat',
                        source: 'ANDROID_GEOCODER',
                      }
                    : {
                        locationOptInEnabled: true,
                        locationPermissionGranted: onDemand.permissionGranted,
                        locationLabel: 'Lokasi tidak tersedia',
                        locationCoordinates: null,
                        locationStatus:
                          onDemand.errorCode === 'NONE' ? 'UNAVAILABLE' : onDemand.errorCode,
                        locationStatusDetail:
                          onDemand.errorMessage ||
                          'Gagal mengambil lokasi perangkat saat rekoneksi.',
                        source: 'NONE',
                      };
                  effectiveDeviceContext = this.externalDeviceContextUpdater
                    ? this.externalDeviceContextUpdater(patch)
                    : this.updateDeviceContext(patch);
                }
              }
            }
          }
        }

        const locationPermissionActive =
          locationPolicyActive && effectiveDeviceContext.locationPermissionGranted === true;
        const safeLocationLabel = locationPermissionActive
          ? sanitizeLocationLabel(
              this.externalLocationLabelGetter?.() || effectiveDeviceContext.locationLabel
            )
          : undefined;
        const safeLocationCoordinates = locationPermissionActive
          ? sanitizeLocationCoordinates(effectiveDeviceContext.locationCoordinates)
          : null;
        const safeLocationStatus = !locationPermissionActive
          ? effectiveDeviceContext.locationStatus === 'PERMANENTLY_DENIED'
            ? 'PERMANENTLY_DENIED'
            : 'PERMISSION_DENIED'
          : effectiveDeviceContext.locationStatus;
        const safeLocationStatusDetail = locationPolicyActive
          ? effectiveDeviceContext.locationStatusDetail ?? null
          : null;

        await this.connectionNotifier.handleConnectionOpen(sock, {
          isSocketActive: isStillOpen,
          botLabel: this.botLabel,
          sensorNomor: currentCfg.sensorNomor,
          recoveryCause,
          recoveryEventKey,
          offlineDurationMs,
          isInitialPairing: wasInitialPairing,
          notificationConfig: {
            ownerEnabled: currentCfg.reconnectNotifyOwnerEnabled ?? true,
            ownerNumber: currentCfg.reconnectNotifyOwnerNumber ?? '',
            developerEnabled: currentCfg.reconnectNotifyDeveloperEnabled === true,
            developerNumber: currentCfg.reconnectNotifyDeveloperNumber ?? '',
            forwardTargetMode: currentCfg.forwardTargetMode,
            forwardTargetJid: currentCfg.forwardTargetJid,
            locationOptInEnabled: locationPolicyActive,
            locationPermissionGranted: locationPermissionActive,
            locationLabel: safeLocationLabel,
            locationCoordinates: safeLocationCoordinates,
            locationStatus: safeLocationStatus,
            locationStatusDetail: safeLocationStatusDetail,
          },
        });
      })()
        .then(() => {
          if (recoveryCause) {
            this.emitStatusUpdate();
          }
        })
        .catch((err) => {
          this.logger.push(
            'WARN',
            'SYSTEM',
            `Connection notifier post-connect error: ${sanitizeLogText(err instanceof Error ? err.message : 'Unknown')}`
          );
        });
      if (this.storyHandler.getDeferredStoriesCount() > 0) {
        void this.storyHandler
          .resumeDeferredStories('socket_reconnected', { ignoreBackoff: true })
          .catch(() => undefined);
      }
      const spikeAlert = this.opsToolkit.checkDisconnectSpike(Date.now());
      if (spikeAlert) {
        void this.sendOwnerSystemAlert(
          `📱 *WA AGENT — Monitoring Koneksi (${this.botLabel})*\n\n${spikeAlert}`
        ).catch(() => undefined);
      }
    });

    // Reset exponential backoff attempts only after connection stabilizes (~15s)
    this.stableConnectionTimer = setTimeout(() => {
      if (epoch === this.socketEpoch && this.connectionState === 'CONNECTED') {
        if (this.reconnectAttempts > 0) {
          this.reconnectAttempts = 0;
          this.emitStatusUpdate();
        }
      }
    }, 15_000);
    if (typeof (this.stableConnectionTimer as { unref?: () => void }).unref === 'function') {
      (this.stableConnectionTimer as { unref: () => void }).unref();
    }

    const masked = phoneDigits
      ? maskPhoneNumber(phoneDigits, this.configManager.get().sensorNomor)
      : 'unknown';
    this.logger.push(
      'SUCCESS',
      'CONNECTION',
      `WhatsApp TERHUBUNG (${this.connectedName} · ${masked}) via Baileys ${BAILEYS_LOCKED_VERSION}. Bot READY (listener aktif=${String(this.messageListenerAttached)}).`
    );
  }

  private async handleIncomingMessage(
    sock: WASocket,
    msg: WAMessage,
    timingOptions?: {
      receivedAtMs?: number;
      queueDelayMs?: number;
      traceId?: string;
      source?: string;
      decryptionRecovered?: boolean;
      isPriorityHint?: boolean;
    }
  ): Promise<void> {
    const handlerStartMs = Date.now();
    const receivedAtMs = timingOptions?.receivedAtMs ?? handlerStartMs;
    const queueDelayMs =
      timingOptions?.queueDelayMs ?? Math.max(0, handlerStartMs - receivedAtMs);

    const recordCommandLatency = (
      category: 'COMMAND_LIGHT' | 'COMMAND_MEDIA' | 'COMMAND_AI',
      label: string,
      execStartMs = handlerStartMs,
      customQueueDelayMs = queueDelayMs
    ) => {
      const finishedMs = Date.now();
      const execMs = Math.max(0, finishedMs - execStartMs);
      const totalMs = Math.max(execMs, finishedMs - receivedAtMs);
      this.latencyTracker.record(category, {
        totalMs,
        queueDelayMs: customQueueDelayMs,
        execMs,
        atMs: finishedMs,
      });
      if (totalMs >= 1500) {
        this.slowHandlersCount += 1;
        this.logger.push(
          'WARN',
          'SYSTEM',
          `Handler lambat terdeteksi (${label}: ${totalMs}ms, queue=${customQueueDelayMs}ms, exec=${execMs}ms).`
        );
      }
      return { queueDelayMs: customQueueDelayMs, execMs, totalMs, label };
    };

    const remoteJid = msg.key?.remoteJid || '';
    if (!msg.message) {
      if (remoteJid === 'status@broadcast') {
        const stubType = (msg as { messageStubType?: unknown }).messageStubType;
        this.logger.push(
          'WARN',
          'STORY',
          `[STORY_ELIGIBILITY_CHECK] Event status@broadcast diterima tanpa payload msg.message (traceId=${timingOptions?.traceId ?? 'unknown'}, msgId=${msg.key?.id ?? 'unknown'}, stub=${String(stubType ?? 'none')}, eligible=false, reason=missing_payload) — kemungkinan ciphertext/senderKey belum siap.`
        );
      }
      return;
    }

    if (this.commandHandler.isBotOwnMessageId(msg.key.id)) {
      if (remoteJid !== 'status@broadcast') {
        try {
          const ownRec = this.studioArchive.archiveMessage(msg);
          if (ownRec && ownRec.mediaDownloadStatus === 'QUEUED') {
            this.enqueueStudioNormalMedia(sock, msg);
          }
        } catch {
          // Non-fatal
        }
      }
      return;
    }

    if (remoteJid === 'status@broadcast') {
      if (await this.messageMonitor.handlePossibleProtocolOrEdit(sock, msg)) {
        return;
      }
      if (!msg.key.fromMe) {
        this.messageMonitor.cacheMessage(msg);
      }
      await this.storyHandler.handleStatusMessage(sock, msg, timingOptions);
      const storyDoneMs = Date.now();
      this.latencyTracker.record('STORY_WATCHER', {
        totalMs: Math.max(0, storyDoneMs - receivedAtMs),
        queueDelayMs,
        execMs: Math.max(0, storyDoneMs - handlerStartMs),
        atMs: storyDoneMs,
      });
      if (!msg.key.fromMe) {
        const summary = extractMessageSummary(msg.message);
        const participantHint = (msg as { participant?: string }).participant;
        const senderName = msg.pushName || 'Kontak';
        void this.backgroundTaskQueue
          .enqueue(async (meta) => {
            if (meta.signal.aborted || this.runtimeShuttingDown) return;
            const prioStatus = await this.messageMonitor.resolvePrioritySender(
              sock,
              msg.key,
              participantHint
            );
            if (meta.signal.aborted) return;
            const senderDigits = prioStatus.matchedDigits || prioStatus.candidateDigits[0] || '';
            await this.automationEngine
              .handleTrigger(sock, {
                trigger: 'STORY_DETECTED',
                senderDigits,
                senderName,
                remoteJid,
                messageText: summary.text,
                messageType: summary.mediaKind || summary.contentType,
                isPriority: prioStatus.isPriority,
              })
              .catch((err) => {
                const reason = sanitizeLogText(
                  err instanceof Error ? err.message : 'Automation story trigger error'
                );
                this.logger.push('WARN', 'AUTOMATION', `Trigger STORY_DETECTED gagal: ${reason}`);
              });
            if (meta.signal.aborted) return;
            await this.openPluginHost
              .dispatchHook('story_detected', {
                remoteJid,
                senderName,
                text: summary.text,
                mediaKind: summary.mediaKind,
                contentType: summary.contentType,
                isPriority: prioStatus.isPriority,
              })
              .catch((err) => {
                const reason = sanitizeLogText(
                  err instanceof Error ? err.message : 'Plugin story hook error'
                );
                this.logger.push('WARN', 'PLUGIN', `Hook story_detected gagal: ${reason}`);
              });
          }, {
            isNonEssential: true,
            jobKey: msg.key?.id ? `bg-story:${this.botId}:${msg.key.id}` : undefined,
            traceStore: this.incidentTraceStore,
            botId: this.botId,
            botLabel: this.botLabel,
            jobType: 'BACKGROUND_STORY_HOOK',
            stage: 'AUTOMATION_HOOK',
            failureSource: 'automationEngine',
            receivedAtMs,
          })
          .catch(() => {
            // Non-fatal background story hook failure
          });
      }
      return;
    }

    // Mirror protocol edits/revokes and reactions into Studio for ALL chats before priority-only filtering
    try {
      const inspectedCtrl = inspectProtocolOrEdit(msg.message, msg.key);
      if (inspectedCtrl?.kind === 'REVOKE' && inspectedCtrl.targetKey?.id) {
        this.studioArchive.applyRevokedMessage(
          inspectedCtrl.targetKey.remoteJid || remoteJid,
          inspectedCtrl.targetKey.id,
          receivedAtMs
        );
      } else if (inspectedCtrl?.kind === 'EDIT' && inspectedCtrl.targetKey?.id) {
        this.studioArchive.applyEditedMessage(
          inspectedCtrl.targetKey.remoteJid || remoteJid,
          inspectedCtrl.targetKey.id,
          inspectedCtrl.editedContent,
          receivedAtMs
        );
      } else {
        const unwrappedCtrl = unwrapMessageContainers(msg.message) ?? msg.message;
        const reactMsg = unwrappedCtrl?.reactionMessage;
        if (reactMsg?.key?.id) {
          const reactSender = msg.key.fromMe
            ? 'self'
            : msg.key.participantAlt || msg.key.participant || remoteJid;
          this.studioArchive.applyReaction(
            reactMsg.key.remoteJid || remoteJid,
            reactMsg.key.id,
            reactMsg.text || '',
            reactSender,
            msg.pushName || undefined,
            receivedAtMs
          );
        }
      }
    } catch {
      // Non-fatal
    }

    if (await this.messageMonitor.handlePossibleProtocolOrEdit(sock, msg)) {
      return;
    }

    if (!this.commandHandler.markProcessedMessage(msg.key.id)) {
      return;
    }

    const cacheResult = this.messageMonitor.cacheMessage(msg);
    const incomingViewOnce = unwrapViewOnceMessage(msg.message);
    if (shouldEmitRvoIngressDiagnostic(incomingViewOnce)) {
      this.logger.push(
        'INFO',
        'VIEW_ONCE',
        `[INCOMING MESSAGE] detection=${incomingViewOnce.viewOnceClassification} chatType=${isGroupTransportJid(remoteJid) ? 'GROUP' : 'PRIVATE'} chatHash=${hashRvoIdentifier(remoteJid)} senderHash=${hashRvoIdentifier(msg.key.participant || (msg as { participant?: string }).participant || remoteJid)} messageHash=${hashRvoIdentifier(msg.key.id)} mediaType=${incomingViewOnce.kind ?? 'UNKNOWN'} captionPresent=${String(Boolean(incomingViewOnce.caption))} payloadAvailability=${incomingViewOnce.mediaPayloadAvailability} receivedAtMs=${receivedAtMs} queueDelayMs=${queueDelayMs} lifecycle=${this.connectionState} stage=AFTER_DEDUP_CACHE_BEFORE_DISPATCH cache=${cacheResult.outcome}${cacheResult.reason ? `:${cacheResult.reason}` : ''} evicted=${cacheResult.evictedCount} evictionReason=${cacheResult.evictedCount ? 'CAPACITY_600' : 'NONE'}.`
      );
    }

    const summary = extractMessageSummary(msg.message);
    try {
      const archivedRec = this.studioArchive.archiveMessage(msg, summary);
      if (archivedRec && archivedRec.mediaDownloadStatus === 'QUEUED') {
        this.enqueueStudioNormalMedia(sock, msg);
      }
    } catch {
      // Non-fatal: never disrupt message handling if local Studio persistence fails
    }
    const trimmed = summary.text.trim();
    const isGroup = isGroupTransportJid(remoteJid);
    const cfg = this.configManager.get();

    const quickReplyInteraction = await this.nativeQuickReplyTest.handleIncomingInteraction(
      sock,
      msg,
      {
        isConnected: this.connectionState === 'CONNECTED',
        nativeQuickReplyTestEnabled: cfg.nativeQuickReplyTestEnabled === true,
        accessMode: cfg.accessMode ?? 'SELF',
        uptimeMs:
          this.connectionState === 'CONNECTED' && this.connectedSinceMs
            ? Math.max(0, Date.now() - this.connectedSinceMs)
            : 0,
      }
    );
    if (quickReplyInteraction.handled) {
      if (quickReplyInteraction.replyMessageId) {
        this.stats = {
          ...this.stats,
          messagesOut: (this.stats.messagesOut ?? 0) + 1,
        };
        this.emitStatusUpdate();
      }
      return;
    }

    const pollAccess = await resolveMessageAccessContext(sock, msg);
    const pollVote = await this.nativePollMenu.handleIncomingPollUpdate(sock, msg, {
      isConnected: this.connectionState === 'CONNECTED',
      accessMode: cfg.accessMode ?? 'SELF',
      isOwnerSender: pollAccess.isOwner,
    });
    if (pollVote.handled) {
      if (pollVote.accepted) {
        const voteCmdRes = await this.commandHandler.execute(
          pollVote.commandId,
          'WHATSAPP',
          pollAccess.isOwner,
          {
            remoteJid,
            targetGroupJid: isGroup ? remoteJid : undefined,
            senderName: msg.pushName || 'Kontak',
          }
        );
        if (voteCmdRes.output && remoteJid) {
          const sent = await sock.sendMessage(
            remoteJid,
            { text: voteCmdRes.output },
            { quoted: msg }
          );
          const sentId = sent?.key?.id ?? null;
          if (sentId || (sent && typeof sent === 'object')) {
            this.commandHandler.rememberBotSentId(sentId);
            this.stats = {
              ...this.stats,
              messagesOut: (this.stats.messagesOut ?? 0) + 1,
            };
            this.emitStatusUpdate();
          }
        }
      }
      return;
    }

    if (!msg.key.fromMe) {
      this.stats = {
        ...this.stats,
        messagesIn: (this.stats.messagesIn ?? 0) + 1,
      };
      this.emitStatusUpdate();
      const msgKind = summary.mediaKind || summary.contentType || 'MESSAGE';
      const senderLabel = (msg.pushName ?? '').trim().replace(/\d{6,}/g, '[redacted]') || 'Kontak';
      this.logger.push(
        'INFO',
        isGroup ? 'GROUP' : 'CONNECTION',
        isGroup
          ? `Pesan grup masuk (${msgKind}) dari ${senderLabel}.`
          : `Pesan pribadi masuk (${msgKind}) dari ${senderLabel}.`
      );
    }

    // Offload passive heavy tasks (group story tag, view-once download, priority chat forwarding)
    // and Private Chat Forwarder independently so priorityNumbers is NEVER required for private forwarding.
    if (!msg.key.fromMe) {
      const rawMsg = msg.message;
      const rawRecord = rawMsg as Record<string, unknown>;
      const hasGroupStoryMention =
        isGroup &&
        Boolean(rawRecord['groupStatusMentionMessage'] || rawRecord['groupStatusMessageV2']);
      const isViewOnce = hasViewOnceContainerOrFlag(rawMsg);
      const hasPriorityTargets = (cfg.priorityNumbers?.length ?? 0) > 0;
      const senderIsPrioritySync = hasPriorityTargets
        ? isPrioritySender(cfg, msg.key, (msg as { participant?: string }).participant).isPriority
        : false;
      const shouldPrivateForward = !isGroup && this.privateChatForwarder.isEnabled();

      if (hasGroupStoryMention || isViewOnce || hasPriorityTargets) {
        void this.backgroundTaskQueue
          .enqueue(
            async (meta) => {
              if (meta.signal.aborted || this.runtimeShuttingDown) return false;
              const bgStartMs = Date.now();
              if (hasGroupStoryMention) {
                await this.storyHandler.handlePossibleGroupStoryTag(sock, msg);
              }
              if (meta.signal.aborted) return false;
              if (isViewOnce) {
                await this.storyHandler.handlePossibleViewOnce(sock, msg);
                const voId = msg.key?.id;
                if (voId) {
                  const captured = this.storyHandler.getCapturedMediaById(voId);
                  if (captured) {
                    this.studioArchive.linkCapturedMedia(remoteJid, voId, captured, 'MEDIA_INDEX');
                  }
                }
              }
              if (meta.signal.aborted) return false;
              if (hasPriorityTargets) {
                if (isGroup) {
                  await this.messageMonitor.handlePriorityGroupChat(sock, msg);
                } else {
                  await this.messageMonitor.handlePriorityPersonalChat(sock, msg);
                }
              }
              const bgDoneMs = Date.now();
              this.latencyTracker.record('BACKGROUND_MEDIA', {
                totalMs: Math.max(0, bgDoneMs - receivedAtMs),
                queueDelayMs: meta.queueDelayMs,
                execMs: Math.max(0, bgDoneMs - bgStartMs),
                atMs: bgDoneMs,
              });
              return true;
            },
            {
              priority: isViewOnce || senderIsPrioritySync,
              isNonEssential: !hasPriorityTargets && !isViewOnce,
              jobKey: msg.key?.id ? `bg-media:${this.botId}:${msg.key.id}` : undefined,
              traceStore: this.incidentTraceStore,
              botId: this.botId,
              botLabel: this.botLabel,
              jobType: 'BACKGROUND_MEDIA',
              stage: isViewOnce ? 'VIEW_ONCE_EXTRACT' : 'MESSAGE_FORWARDING',
              failureSource: isViewOnce ? 'storyHandler' : 'messageMonitor',
              receivedAtMs,
            }
          )
          .catch((err) => {
            const reason = sanitizeLogText(
              err instanceof Error ? err.message : 'Background media task error'
            );
            this.logger.push('WARN', 'SYSTEM', `Tugas background media gagal: ${reason}`);
          });
      }

      if (shouldPrivateForward) {
        const pfMsgId = msg.key?.id ?? '-';
        this.logger.push(
          'INFO',
          'AUTOMATION',
          `Event chat pribadi masuk antrean penerusan (msgId=${pfMsgId}, priority=${String(senderIsPrioritySync)}, tipe=${summary.mediaKind || summary.contentType || 'MESSAGE'}).`
        );
        void this.backgroundTaskQueue
          .enqueue(
            async (meta) => {
              if (meta.signal.aborted || this.runtimeShuttingDown) return false;
              const pfStartMs = Date.now();
              await this.privateChatForwarder.processIncomingPrivateMessage(sock, msg, receivedAtMs);
              const pfDoneMs = Date.now();
              this.latencyTracker.record('BACKGROUND_MEDIA', {
                totalMs: Math.max(0, pfDoneMs - receivedAtMs),
                queueDelayMs: meta.queueDelayMs,
                execMs: Math.max(0, pfDoneMs - pfStartMs),
                atMs: pfDoneMs,
              });
              return true;
            },
            {
              priority: senderIsPrioritySync,
              isNonEssential: false,
              jobKey: msg.key?.id ? `pforward:${this.botId}:${msg.key.id}` : undefined,
              traceStore: this.incidentTraceStore,
              botId: this.botId,
              botLabel: this.botLabel,
              jobType: 'BACKGROUND_MEDIA',
              stage: 'PRIVATE_FORWARD',
              failureSource: 'privateChatForwarder',
              receivedAtMs,
            }
          )
          .then((executed) => {
            if (executed === null && !this.runtimeShuttingDown && !this.stoppedByUser) {
              this.logger.push(
                'WARN',
                'AUTOMATION',
                `Tugas penerusan chat pribadi tidak dijalankan (dibatalkan/antrean penuh, msgId=${pfMsgId}).`
              );
            }
          })
          .catch((err) => {
            const reason = sanitizeLogText(
              err instanceof Error ? err.message : 'Private chat forwarder task error'
            );
            this.logger.push(
              'ERROR',
              'AUTOMATION',
              `Tugas penerusan chat pribadi gagal (msgId=${pfMsgId}): ${reason}`
            );
          });
      }
    }

    // Observe group message stats & protected local session buffer (only observed messages)
    if (isGroup && !msg.key.fromMe) {
      const observedSender = msg.key.participant || msg.key.participantAlt || remoteJid;
      this.groupAutomation.recordObservedGroupMessage({
        groupJid: remoteJid,
        senderJid: observedSender,
        senderName: (msg.pushName ?? '').trim() || 'Anggota',
        messageType: summary.mediaKind || summary.contentType || 'TEXT',
        text: trimmed,
        isMedia: Boolean(summary.mediaKind),
        isCommand: Boolean(this.commandHandler.parseCommand(trimmed)),
      });
    }

    // AutoRead Chat (respects global/account/per-group settings & never blocks message handling)
    if (
      !msg.key.fromMe &&
      this.groupAutomation.isFeatureEnabled('auto.read', isGroup ? remoteJid : undefined) &&
      typeof sock.readMessages === 'function'
    ) {
      void Promise.resolve(sock.readMessages([msg.key])).catch(() => undefined);
    }

    // Fast synchronous candidate digits extraction (avoids blocking on LID DB unless actually needed)
    const fastDigits = extractCandidateDigits(msg.key)[0] || '';
    const senderName = (msg.pushName ?? '').trim() || 'Kontak';
    const ctxInfo = this.extractMessageContextInfo(msg.message);
    const mentionedJids = Array.isArray(ctxInfo?.mentionedJid) ? ctxInfo.mentionedJid : [];
    const preParsedEarly = trimmed ? this.commandHandler.parseCommand(trimmed) : null;

    // Unified Group Moderation (Batch 2: AntiLink, AntiSpam, AntiToxic, AntiFloodMention, Warnings)
    // plus legacy QuietMode / AntiMediaSpam / AntiVirtex safeguards.
    if (isGroup && !msg.key.fromMe) {
      try {
        const participantJid = msg.key.participant || msg.key.participantAlt || fastDigits;
        const legacySettings = this.groupManager.getSettings();
        const suiteActive =
          this.groupAutomation.isFeatureEnabled('mod.antilink', remoteJid) ||
          this.groupAutomation.isFeatureEnabled('mod.antispam', remoteJid) ||
          this.groupAutomation.isFeatureEnabled('mod.antitoxic', remoteJid) ||
          this.groupAutomation.isFeatureEnabled('mod.antifloodmention', remoteJid);
        const legacyOnlyActive =
          legacySettings.antiMediaSpam ||
          legacySettings.quietModeEnabled ||
          legacySettings.antiVirtex;

        if (suiteActive || legacyOnlyActive) {
          const roles = await this.resolveGroupAdminRoles(sock, remoteJid, participantJid);
          if (suiteActive) {
            const suiteGuard = this.groupAutomation.inspectGroupModeration({
              groupJid: remoteJid,
              participantJid,
              text: trimmed,
              mentionedJids,
              isCommand: Boolean(preParsedEarly),
              commandName: preParsedEarly?.name,
              senderIsAdmin: roles.senderIsAdmin,
              botIsAdmin: roles.botIsAdmin,
              messageId: msg.key.id ?? undefined,
            });
            if (suiteGuard.violated) {
              const reasonLabel = suiteGuard.reasons.join(', ');
              this.logger.push(
                suiteGuard.simulated ? 'INFO' : 'WARN',
                'GROUP',
                `Moderasi Grup ${suiteGuard.simulated ? '[SIMULASI] ' : ''}terpicu di ${remoteJid} (${reasonLabel} · risiko ${suiteGuard.riskScore ?? 0}/100 ${suiteGuard.riskLevel ?? 'LOW'}${suiteGuard.warningCount > 0 ? ` · warn ${suiteGuard.warningCount}/${suiteGuard.maxWarnings}` : ''}).`
              );
              if (suiteGuard.shouldDeleteMessage && msg.key.id) {
                try {
                  await sock.sendMessage(remoteJid, { delete: msg.key });
                } catch {
                  // Ignore delete failure if group permission changed
                }
              }
              if (suiteGuard.shouldNotifyWarning && participantJid.includes('@')) {
                const mentionLabel = participantJid.split('@')[0]?.split(':')[0] ?? 'Anggota';
                const warnText = suiteGuard.shouldKick
                  ? `⛔ *@${mentionLabel}* mencapai batas peringatan (*${suiteGuard.warningCount}/${suiteGuard.maxWarnings}*) karena *${reasonLabel}* dan akan dikeluarkan dari grup.`
                  : `⚠️ Peringatan *${suiteGuard.warningCount}/${suiteGuard.maxWarnings}* untuk *@${mentionLabel}* (${reasonLabel}). Mohon patuhi aturan grup.`;
                try {
                  const sentWarn = await sock.sendMessage(remoteJid, {
                    text: warnText,
                    mentions: [participantJid],
                  });
                  this.commandHandler.rememberBotSentId(sentWarn?.key?.id);
                } catch {
                  // Ignore send failure in restricted group
                }
              }
              if (suiteGuard.shouldKick && participantJid.includes('@')) {
                try {
                  await sock.groupParticipantsUpdate(remoteJid, [participantJid], 'remove');
                  this.groupAutomation.resetWarnings(remoteJid, participantJid);
                  this.stats = { ...this.stats, groupKicks: (this.stats.groupKicks ?? 0) + 1 };
                  this.emitStatusUpdate();
                  this.logger.push(
                    'SUCCESS',
                    'GROUP',
                    `Auto-Kick berhasil untuk ${participantJid} di ${remoteJid} (${suiteGuard.warningCount}/${suiteGuard.maxWarnings}).`
                  );
                } catch (kickErr) {
                  const kickMsg = kickErr instanceof Error ? kickErr.message : 'Bukan admin grup';
                  this.logger.push('WARN', 'GROUP', `Auto-Kick dilewati (${remoteJid}): ${kickMsg}`);
                }
              }
            }
          }

          if (legacyOnlyActive) {
            const legacyGuard = this.groupManager.inspectGroupMessage(remoteJid, participantJid, trimmed, {
              isMedia: Boolean(summary.mediaKind),
              isAdmin: roles.senderIsAdmin,
            });
            const nonSuiteReasons = legacyGuard.reasons.filter((r) =>
              r === 'QUIET_MODE' || r === 'ANTI_MEDIA_SPAM' || r === 'ANTI_VIRTEX'
            );
            if (nonSuiteReasons.length > 0) {
              this.logger.push(
                'WARN',
                'GROUP',
                `Legacy Group Guard terpicu di ${remoteJid} (${nonSuiteReasons.join(', ')}).`
              );
              if (legacyGuard.shouldWarn && participantJid.includes('@')) {
                const mentionLabel = participantJid.split('@')[0]?.split(':')[0] ?? 'Anggota';
                try {
                  const sentWarn = await sock.sendMessage(remoteJid, {
                    text: `⚠️ Peringatan *${legacyGuard.warningCount}/${legacyGuard.maxWarnings}* untuk *@${mentionLabel}* (${nonSuiteReasons.join(', ')}).`,
                    mentions: [participantJid],
                  });
                  this.commandHandler.rememberBotSentId(sentWarn?.key?.id);
                } catch {
                  // Ignore
                }
              }
              if (legacyGuard.shouldKick && participantJid.includes('@')) {
                try {
                  await sock.groupParticipantsUpdate(remoteJid, [participantJid], 'remove');
                  this.groupManager.resetWarning(remoteJid, participantJid);
                  this.stats = { ...this.stats, groupKicks: (this.stats.groupKicks ?? 0) + 1 };
                  this.emitStatusUpdate();
                } catch {
                  // Ignore
                }
              }
            }
          }
        }
      } catch (err) {
        const reason = sanitizeLogText(
          err instanceof Error ? err.message : 'Group protection error'
        );
        this.logger.push('WARN', 'GROUP', `Pemeriksaan Group Protection gagal: ${reason}`);
      }
    }

    // Owner AFK & quick group commands (unified case-insensitive parser for all configured prefixes)
    let effectiveCommandText = trimmed;
    if (!summary.mediaKind && effectiveCommandText && /^\d{1,2}$/.test(effectiveCommandText)) {
      const resolvedInteractiveCmd = this.interactiveUi.resolveNumberedReplyForCandidates(
        this.botId,
        [remoteJid, msg.key.remoteJidAlt],
        effectiveCommandText
      );
      if (resolvedInteractiveCmd) {
        effectiveCommandText = resolvedInteractiveCmd;
      }
    }
    const preParsedOwner = effectiveCommandText
      ? this.commandHandler.parseCommand(effectiveCommandText)
      : null;
    if (msg.key.fromMe && trimmed) {
      if (preParsedOwner?.name === 'afk') {
        const arg = preParsedOwner.argsText.trim();
        const argLower = arg.toLowerCase();
        if (argLower === 'off' || argLower === 'nonaktif') {
          this.smartResponder.updateAfk({ enabled: false });
          const sent = await sock.sendMessage(remoteJid, { text: '✅ Mode *AFK* dinonaktifkan.' });
          this.commandHandler.rememberBotSentId(sent?.key?.id);
        } else {
          const updated = this.smartResponder.updateAfk({
            enabled: true,
            reason: arg || undefined,
          });
          const sent = await sock.sendMessage(remoteJid, {
            text: `🌙 Mode *AFK* aktif.\nAlasan: _${updated.reason}_\nKirim *${preParsedOwner.prefix}afk off* untuk menonaktifkan.`,
          });
          this.commandHandler.rememberBotSentId(sent?.key?.id);
        }
        const t = recordCommandLatency('COMMAND_LIGHT', `${preParsedOwner.prefix}afk`);
        this.logger.push(
          'INFO',
          'COMMAND',
          `Perintah cepat ${preParsedOwner.prefix}afk selesai [queue=${t.queueDelayMs}ms, exec=${t.execMs}ms, total=${t.totalMs}ms].`
        );
        return;
      }
      // Cashbook command: #catat masuk|keluar <nominal> [catatan] (preserves original note casing)
      if (preParsedOwner?.name === 'catat') {
        const rawArgs = preParsedOwner.argsText.trim();
        const parts = rawArgs ? rawArgs.split(/\s+/) : [];
        const dirRaw = (parts[0] ?? '').toLowerCase();
        const amountRaw = (parts[1] ?? '').replace(/[^\d]/g, '');
        const note = parts.slice(2).join(' ').trim();
        if (
          !['masuk', 'in', 'keluar', 'out'].includes(dirRaw) ||
          !amountRaw ||
          Number(amountRaw) <= 0
        ) {
          const sent = await sock.sendMessage(remoteJid, {
            text: `ℹ️ Format: *${preParsedOwner.prefix}catat masuk 50000 order kue* atau *${preParsedOwner.prefix}catat keluar 15000 beli gas*`,
          });
          this.commandHandler.rememberBotSentId(sent?.key?.id);
          recordCommandLatency('COMMAND_LIGHT', `${preParsedOwner.prefix}catat`);
          return;
        }
        const type = dirRaw === 'keluar' || dirRaw === 'out' ? 'OUT' : 'IN';
        const entry = this.opsToolkit.addCashEntry({
          type,
          amount: Number(amountRaw),
          category: type === 'IN' ? 'Order WA' : 'Pengeluaran WA',
          note,
          source: 'WA',
        });
        const today = this.opsToolkit.getCashSummary(
          'today',
          this.groupManager.getSettings().groupScheduleTimezoneOffset ?? 420
        );
        const sent = await sock.sendMessage(remoteJid, {
          text: [
            entry.type === 'IN' ? '💚 *Kas Masuk Tercatat*' : '💸 *Kas Keluar Tercatat*',
            `• Nominal: *${formatRupiah(entry.amount)}*`,
            entry.note ? `• Catatan: ${entry.note}` : null,
            `• Saldo Hari Ini: *${formatRupiah(today.balance)}* (${today.count} transaksi)`,
          ]
            .filter(Boolean)
            .join('\n'),
        });
        this.commandHandler.rememberBotSentId(sent?.key?.id);
        recordCommandLatency('COMMAND_LIGHT', `${preParsedOwner.prefix}catat`);
        return;
      }
      // Cashbook summary: #rekap [hari|bulan|semua]
      if (preParsedOwner?.name === 'rekap') {
        const arg = preParsedOwner.argsText.trim().toLowerCase();
        const period =
          arg === 'bulan' || arg === 'month'
            ? 'month'
            : arg === 'semua' || arg === 'all'
              ? 'all'
              : 'today';
        const label =
          period === 'today' ? 'Hari Ini' : period === 'month' ? 'Bulan Ini' : 'Semua Waktu';
        const sum = this.opsToolkit.getCashSummary(
          period,
          this.groupManager.getSettings().groupScheduleTimezoneOffset ?? 420
        );
        const sent = await sock.sendMessage(remoteJid, {
          text: [
            `📊 *Rekap Kas & Order (${label})*`,
            `• Pemasukan: *${formatRupiah(sum.totalIn)}*`,
            `• Pengeluaran: *${formatRupiah(sum.totalOut)}*`,
            `• Saldo Bersih: *${formatRupiah(sum.balance)}*`,
            `• Total Transaksi: *${sum.count}*`,
            `_Ketik ${preParsedOwner.prefix}rekap hari | ${preParsedOwner.prefix}rekap bulan | ${preParsedOwner.prefix}rekap semua_`,
          ].join('\n'),
        });
        this.commandHandler.rememberBotSentId(sent?.key?.id);
        recordCommandLatency('COMMAND_LIGHT', `${preParsedOwner.prefix}rekap`);
        return;
      }
      // Quick group attendance: #absen [judul] (preserves original title casing)
      if (preParsedOwner?.name === 'absen') {
        const title = preParsedOwner.argsText.trim() || 'Absen Harian';
        const created = this.opsToolkit.createQuickAttendance(remoteJid, title);
        const sent = await sock.sendMessage(remoteJid, { text: created.messageText });
        this.commandHandler.rememberBotSentId(sent?.key?.id);
        recordCommandLatency('COMMAND_LIGHT', `${preParsedOwner.prefix}absen`);
        return;
      }
      if (preParsedOwner?.name === 'cekabsen') {
        const latest = this.opsToolkit.getLatestAttendanceForChat(remoteJid);
        if (!latest) {
          const sent = await sock.sendMessage(remoteJid, {
            text: `ℹ️ Belum ada sesi absen/reminder aktif di chat ini. Buat dengan *${preParsedOwner.prefix}absen Judul*.`,
          });
          this.commandHandler.rememberBotSentId(sent?.key?.id);
          recordCommandLatency('COMMAND_LIGHT', `${preParsedOwner.prefix}cekabsen`);
          return;
        }
        const listLines =
          latest.confirmations.length > 0
            ? latest.confirmations.map((c, idx) => `${idx + 1}. ${c.senderName} (${c.keyword})`)
            : ['_Belum ada yang konfirmasi._'];
        const sent = await sock.sendMessage(remoteJid, {
          text: [
            `📋 *Daftar Konfirmasi: ${latest.title}*`,
            ...listLines,
            `\nTotal: *${latest.confirmations.length}* orang`,
          ].join('\n'),
        });
        this.commandHandler.rememberBotSentId(sent?.key?.id);
        recordCommandLatency('COMMAND_LIGHT', `${preParsedOwner.prefix}cekabsen`);
        return;
      }
      this.smartResponder.handleOwnerActivity(false);
    }

    const interactiveSelection = extractInteractiveSelection(msg.message);

    // Fast path for parsed commands before passive keyword alerts / auto-responders
    const parsed = preParsedOwner;
    if (parsed) {
      const candidateAltJids = [
        remoteJid,
        msg.key.remoteJidAlt,
        msg.key.participant,
        msg.key.participantAlt,
      ];
      if (interactiveSelection) {
        const dedupCheck = this.interactiveUi.consumeInteractiveCallback({
          botId: this.botId,
          inboundMsgId: msg.key.id,
          stanzaId: interactiveSelection.stanzaId,
          selectedId: interactiveSelection.selectedId,
          candidateJids: candidateAltJids,
        });
        if (!dedupCheck.allowed) {
          this.logger.push(
            'INFO',
            'COMMAND',
            `[INTERACTIVE_CALLBACK_DEDUPLICATED] Abaikan klik tombol ganda (${interactiveSelection.sourceType}, reason=${dedupCheck.reason || 'duplicate'}).`
          );
          return;
        }
      }

      const access = await resolveMessageAccessContext(sock, msg);
      const accessMode = cfg.accessMode ?? 'SELF';
      const effectiveSenderDigits = access.senderDigits || fastDigits;

      const authorizedInteractiveSelfCallback = Boolean(
        interactiveSelection &&
          this.interactiveUi.hasAuthorizedCallbackSession(
            this.botId,
            candidateAltJids,
            interactiveSelection.stanzaId,
            interactiveSelection.selectedId
          )
      );

      if (accessMode === 'SELF' && !access.isOwner && !authorizedInteractiveSelfCallback) {
        this.securityAudit.record(
          effectiveSenderDigits || remoteJid,
          `BLOCKED_SELF:${parsed.name}`,
          false,
          `Mode SELF mengabaikan perintah ${parsed.prefix}${parsed.name}`
        );
        return;
      }

      const isMediaCmd =
        STICKER_COMMANDS.has(parsed.name) ||
        isRvoCommand(parsed.name) ||
        parsed.name === 'qr' ||
        parsed.name === 'qrmedia' ||
        parsed.name === 'pdf' ||
        parsed.name === 'topdf';
      const isAiCmd = parsed.name === 'ai';

      // Sliding-window anti-spam rate limiter for non-owner callers in PUBLIC mode
      if (!access.isOwner) {
        const tier: PublicCommandTier = isMediaCmd ? 'MEDIA' : isAiCmd ? 'AI' : 'LIGHT';
        const limitCheck = this.publicCommandRateLimiter.check(
          effectiveSenderDigits || remoteJid,
          tier
        );
        if (!limitCheck.allowed) {
          this.securityAudit.record(
            effectiveSenderDigits || remoteJid,
            `RATE_LIMITED_${tier}:${parsed.name}`,
            false,
            `Batas laju perintah ${tier} tercapai (coba lagi ${limitCheck.retryAfterSec}s)`
          );
          this.logger.push(
            'WARN',
            'SECURITY',
            `Perintah ${parsed.prefix}${parsed.name} (${tier}) dibatasi sementara oleh anti-spam (${limitCheck.retryAfterSec}s).`
          );
          return;
        }
      }

      // Heavy media commands (sticker / FFmpeg / QR / PDF) run on bounded worker queue
      // so light interactive commands (#ping, #menu, #status) stay instantaneous.
      if (STICKER_COMMANDS.has(parsed.name)) {
        const cmdName = parsed.name;
        const cmdPrefix = parsed.prefix;
        const cmdArgs = parsed.argsText;
        const isAudioSticker =
          cmdName === 'sa' || cmdName === 'stickeraudio' || cmdName === 'stikeraudio';
        const useRecording =
          isAudioSticker &&
          this.groupAutomation.isFeatureEnabled('auto.recording', isGroup ? remoteJid : undefined);
        const useTyping =
          !useRecording &&
          this.groupAutomation.isFeatureEnabled('auto.typing', isGroup ? remoteJid : undefined);
        void this.mediaCommandQueue
          .enqueue(
            async (meta) => {
              if (meta.signal.aborted || this.runtimeShuttingDown) return;
              const execStartMs = Date.now();
              await this.withPresenceGuard(
                sock,
                remoteJid,
                useRecording ? 'recording' : 'composing',
                useRecording || useTyping,
                () => this.stickerPlugin.handleWhatsAppStickerCommand(sock, msg, cmdName, cmdArgs)
              );
              const t = recordCommandLatency(
                'COMMAND_MEDIA',
                `${cmdPrefix}${cmdName}`,
                execStartMs,
                meta.queueDelayMs
              );
              this.logger.push(
                'INFO',
                'COMMAND',
                `Perintah media ${cmdPrefix}${cmdName} selesai [queue=${t.queueDelayMs}ms, exec=${t.execMs}ms, total=${t.totalMs}ms].`
              );
            },
            {
              priority: access.isOwner,
              dropWhenFull: true,
              jobKey: msg.key?.id ? `media:${this.botId}:${msg.key.id}` : undefined,
              traceStore: this.incidentTraceStore,
              botId: this.botId,
              botLabel: this.botLabel,
              jobType: 'COMMAND_MEDIA',
              stage: `STICKER:${cmdName}`,
              failureSource: 'stickerPlugin',
              receivedAtMs,
            }
          )
          .then((res) => {
            if (res === null) {
              this.logger.push(
                'WARN',
                'COMMAND',
                `Antrean media penuh, perintah ${cmdPrefix}${cmdName} dilewati.`
              );
            }
          })
          .catch((err) => {
            const reason = sanitizeLogText(
              err instanceof Error ? err.message : 'Sticker worker error'
            );
            this.logger.push(
              'ERROR',
              'COMMAND',
              `Gagal memproses perintah media ${cmdPrefix}${cmdName}: ${reason}`
            );
          });
        return;
      }

      if (isRvoCommand(parsed.name)) {
        const cmdName = parsed.name;
        const cmdPrefix = parsed.prefix || '.';
        const useTyping = this.groupAutomation.isFeatureEnabled(
          'auto.typing',
          isGroup ? remoteJid : undefined
        );
        void this.mediaCommandQueue
          .enqueue(
            async (meta) => {
              if (meta.signal.aborted || this.runtimeShuttingDown) return;
              const execStartMs = Date.now();
              const rvoResult = await this.withPresenceGuard(sock, remoteJid, 'composing', useTyping, () =>
                executeRvoCommand({
                  botId: this.botId,
                  sock,
                  msg,
                  prefix: cmdPrefix,
                  configManager: this.configManager,
                  storyHandler: this.storyHandler,
                  messageMonitor: this.messageMonitor,
                  logger: this.logger,
                  patchStats: (updater) => {
                    this.stats = updater(this.stats);
                    this.emitStatusUpdate();
                  },
                  rememberSentId: (id) => this.commandHandler.rememberBotSentId(id),
                  inFlightKeys: this.inFlightRvoKeys,
                  cacheMaxAgeMs: RVO_CACHE_MAX_AGE_MS,
                  onMediaLinked: (item, sourceChatId, sourceMessageId) => {
                    this.studioArchive.linkCapturedMedia(sourceChatId, sourceMessageId, item, 'RVO');
                  },
                })
              );
              const t = recordCommandLatency(
                'COMMAND_MEDIA',
                `${cmdPrefix}${cmdName}`,
                execStartMs,
                meta.queueDelayMs
              );
              const diag = rvoResult.diagnosticStatus ?? (rvoResult.ok ? 'SUCCESS' : 'MEDIA_UNAVAILABLE');
              const logSeverity = rvoResult.ok
                ? 'INFO'
                : diag === 'DOWNLOAD_FAILED'
                  ? 'ERROR'
                  : 'WARN';
              const logOutcome = rvoResult.ok ? 'berhasil' : 'gagal';
              this.logger.push(
                logSeverity,
                'COMMAND',
                `Perintah RVO ${cmdPrefix}${cmdName} ${logOutcome} [diagnostic=${diag}, status=${rvoResult.status}, source=${rvoResult.resolvedFrom ?? 'NONE'}, cacheReason=${rvoResult.cacheMissReason ?? 'NA'}, queue=${t.queueDelayMs}ms, exec=${t.execMs}ms, total=${t.totalMs}ms].`
              );
            },
            {
              priority: access.isOwner,
              dropWhenFull: true,
              jobKey: msg.key?.id ? `rvo:${this.botId}:${msg.key.id}` : undefined,
              traceStore: this.incidentTraceStore,
              botId: this.botId,
              botLabel: this.botLabel,
              jobType: 'COMMAND_MEDIA',
              stage: `RVO:${cmdName}`,
              failureSource: 'rvoService',
              receivedAtMs,
            }
          )
          .then((res) => {
            if (res === null) {
              this.logger.push(
                'WARN',
                'COMMAND',
                `Antrean media penuh, perintah ${cmdPrefix}${cmdName} dilewati.`
              );
            }
          })
          .catch((err) => {
            const reason = sanitizeLogText(
              err instanceof Error ? err.message : 'RVO worker error'
            );
            this.logger.push(
              'ERROR',
              'VIEW_ONCE',
              `Gagal memproses perintah RVO ${cmdPrefix}${cmdName}: ${reason}`
            );
          });
        return;
      }

      if (parsed.name === 'save' || parsed.name === 'simpan') {
        if (!access.isOwner) {
          if (remoteJid) {
            const sent = await sock.sendMessage(
              remoteJid,
              { text: '⚠️ Perintah #save/#simpan hanya diizinkan untuk Owner bot.' },
              { quoted: msg }
            );
            this.commandHandler.rememberBotSentId(sent?.key?.id);
          }
          return;
        }
        try {
          const saved = await this.personalVault.saveFromWhatsAppMessage({
            sock,
            msg,
            argsText: parsed.argsText,
          });
          if (remoteJid) {
            const sent = await sock.sendMessage(
              remoteJid,
              { text: saved.summaryText },
              { quoted: msg }
            );
            this.commandHandler.rememberBotSentId(sent?.key?.id);
            this.stats = { ...this.stats, messagesOut: (this.stats.messagesOut ?? 0) + 1 };
            this.emitStatusUpdate();
          }
        } catch (err) {
          const reason = err instanceof Error ? err.message : 'Gagal menyimpan ke Personal Vault.';
          if (remoteJid) {
            const sent = await sock.sendMessage(
              remoteJid,
              { text: `⚠️ ${reason}` },
              { quoted: msg }
            );
            this.commandHandler.rememberBotSentId(sent?.key?.id);
          }
        }
        const t = recordCommandLatency('COMMAND_LIGHT', `${parsed.prefix}${parsed.name}`);
        this.logger.push(
          'INFO',
          'COMMAND',
          `Perintah vault ${parsed.prefix}${parsed.name} selesai [queue=${t.queueDelayMs}ms, exec=${t.execMs}ms, total=${t.totalMs}ms].`
        );
        return;
      }

      if (
        parsed.name === 'qr' ||
        parsed.name === 'qrmedia' ||
        parsed.name === 'pdf' ||
        parsed.name === 'topdf'
      ) {
        const baseUrl = process.env.APP_URL || `http://127.0.0.1:${process.env.PORT || 3000}`;
        const cmdName = parsed.name;
        const cmdPrefix = parsed.prefix;
        const cmdArgs = parsed.argsText;
        void this.mediaCommandQueue
          .enqueue(
            async (meta) => {
              if (meta.signal.aborted || this.runtimeShuttingDown) return;
              const execStartMs = Date.now();
              await this.qrPdfPlugin.handleWhatsAppQrPdfCommand(
                sock,
                msg,
                cmdName,
                cmdArgs,
                baseUrl
              );
              const t = recordCommandLatency(
                'COMMAND_MEDIA',
                `${cmdPrefix}${cmdName}`,
                execStartMs,
                meta.queueDelayMs
              );
              this.logger.push(
                'INFO',
                'COMMAND',
                `Perintah ${cmdPrefix}${cmdName} selesai [queue=${t.queueDelayMs}ms, exec=${t.execMs}ms, total=${t.totalMs}ms].`
              );
            },
            {
              priority: access.isOwner,
              dropWhenFull: true,
              jobKey: msg.key?.id ? `media:${this.botId}:${msg.key.id}` : undefined,
              traceStore: this.incidentTraceStore,
              botId: this.botId,
              botLabel: this.botLabel,
              jobType: 'COMMAND_MEDIA',
              stage: `QR_PDF:${cmdName}`,
              failureSource: 'qrPdfPlugin',
              receivedAtMs,
            }
          )
          .catch((err) => {
            const reason = sanitizeLogText(
              err instanceof Error ? err.message : 'QR/PDF worker error'
            );
            this.logger.push(
              'ERROR',
              'COMMAND',
              `Gagal memproses perintah ${cmdPrefix}${cmdName}: ${reason}`
            );
          });
        return;
      }

      if (
        parsed.name === 'forward' ||
        parsed.name === 'teruskan' ||
        parsed.name === 'fwd'
      ) {
        if (!access.isOwner) {
          return;
        }
        try {
          const fwdRes = await this.privateChatForwarder.forwardExplicitMessage(sock, msg, {
            targetArg: parsed.argsText,
            receivedAtMs,
          });
          if (remoteJid) {
            const sent = await sock.sendMessage(
              remoteJid,
              {
                text: `✅ Pesan diteruskan ke ${fwdRes.forwardedCount} tujuan (${fwdRes.targetLabels.join(', ')}).`,
              },
              { quoted: msg }
            );
            this.commandHandler.rememberBotSentId(sent?.key?.id);
            this.stats = { ...this.stats, messagesOut: (this.stats.messagesOut ?? 0) + 1 };
            this.emitStatusUpdate();
          }
          recordCommandLatency('COMMAND_LIGHT', `${parsed.prefix}${parsed.name}`);
        } catch (err) {
          const reason = err instanceof Error ? err.message : 'Gagal meneruskan pesan.';
          if (remoteJid) {
            const sent = await sock.sendMessage(
              remoteJid,
              { text: `⚠️ ${reason}` },
              { quoted: msg }
            );
            this.commandHandler.rememberBotSentId(sent?.key?.id);
          }
        }
        return;
      }

      if (
        await this.handleWhatsAppGroupSuiteCommand(
          sock,
          msg,
          parsed,
          access,
          remoteJid,
          isGroup,
          senderName,
          recordCommandLatency
        )
      ) {
        return;
      }

      if (
        isKnownWhatsAppCommand(parsed.name) ||
        this.openPluginHost.hasRegisteredCommand(parsed.name)
      ) {
        if (isAiCmd) {
          const cmdPrefix = parsed.prefix;
          const cmdName = parsed.name;
          const enqueuedAtMs = Date.now();
          const recvToQueueMs = Math.max(0, enqueuedAtMs - receivedAtMs);
          const useTypingAi = this.groupAutomation.isFeatureEnabled(
            'auto.typing',
            isGroup ? remoteJid : undefined
          );
          void this.aiReplyQueue
            .enqueue(
              async (meta) => {
                if (meta.signal.aborted || this.runtimeShuttingDown) return;
                const execStartMs = Date.now();
                const quotedMsg =
                  msg.message?.extendedTextMessage?.contextInfo?.quotedMessage ??
                  msg.message?.imageMessage?.contextInfo?.quotedMessage ??
                  msg.message?.videoMessage?.contextInfo?.quotedMessage;
                const quotedText = quotedMsg ? extractMessageSummary(quotedMsg).text : '';
                const res = await this.withPresenceGuard(sock, remoteJid, 'composing', useTypingAi, () =>
                  this.commandHandler.execute(trimmed, 'WHATSAPP', access.isOwner, {
                    remoteJid,
                    targetGroupJid: isGroup ? remoteJid : undefined,
                    senderName,
                    quotedText,
                  })
                );
                if (meta.signal.aborted) return;
                const execDoneMs = Date.now();
                const apiAndProcMs = Math.max(0, execDoneMs - execStartMs);
                if (res.output && remoteJid) {
                  const sendStartMs = Date.now();
                  const sent = await sock.sendMessage(remoteJid, { text: res.output }, { quoted: msg });
                  const waSendMs = Math.max(0, Date.now() - sendStartMs);
                  this.commandHandler.rememberBotSentId(sent?.key?.id);
                  this.stats = {
                    ...this.stats,
                    messagesOut: (this.stats.messagesOut ?? 0) + 1,
                  };
                  this.emitStatusUpdate();
                  const t = recordCommandLatency(
                    'COMMAND_AI',
                    `${cmdPrefix}${cmdName}`,
                    execStartMs,
                    meta.queueDelayMs
                  );
                  this.logger.push(
                    'SUCCESS',
                    'AI',
                    `Balasan ${cmdPrefix}${cmdName} terkirim [recv_to_queue=${recvToQueueMs}ms, queue=${t.queueDelayMs}ms, api=${apiAndProcMs}ms, wa_send=${waSendMs}ms, total=${t.totalMs}ms].`
                  );
                }
              },
              {
                priority: access.isOwner,
                dropWhenFull: true,
                jobKey: msg.key?.id ? `ai-cmd:${this.botId}:${msg.key.id}` : undefined,
                traceStore: this.incidentTraceStore,
                botId: this.botId,
                botLabel: this.botLabel,
                jobType: 'COMMAND_AI',
                stage: `AI_COMMAND:${cmdName}`,
                failureSource: 'commandHandler',
                receivedAtMs,
              }
            )
            .catch((err) => {
              const reason = sanitizeLogText(
                err instanceof Error ? err.message : 'AI command error'
              );
              this.logger.push('ERROR', 'AI', `Gagal memproses perintah ${cmdPrefix}${cmdName}: ${reason}`);
            });
          return;
        }

        const quotedMsg =
          msg.message?.extendedTextMessage?.contextInfo?.quotedMessage ??
          msg.message?.imageMessage?.contextInfo?.quotedMessage ??
          msg.message?.videoMessage?.contextInfo?.quotedMessage;
        const quotedText = quotedMsg ? extractMessageSummary(quotedMsg).text : '';
        const useTypingCmd = this.groupAutomation.isFeatureEnabled(
          'auto.typing',
          isGroup ? remoteJid : undefined
        );
        const cmdTraceId = generateTraceId('cmd');
        const cmdJobId = generateJobId('cmd');
        const isExtPluginCmd = this.openPluginHost.hasRegisteredCommand(parsed.name);
        this.incidentTraceStore.createTrace({
          traceId: cmdTraceId,
          jobId: cmdJobId,
          jobKey: msg.key?.id ? `cmd:${this.botId}:${msg.key.id}` : null,
          botId: this.botId,
          botLabel: this.botLabel,
          jobType: isExtPluginCmd ? 'PLUGIN_COMMAND' : 'COMMAND_LIGHT',
          stage: `COMMAND:${parsed.name}`,
          receivedAtMs,
          message: `Menjalankan perintah ${parsed.prefix}${parsed.name}`,
        });
        this.incidentTraceStore.appendEvent(cmdTraceId, {
          eventType: 'STARTED',
          stage: `COMMAND:${parsed.name}`,
          attempt: 1,
          attemptId: formatAttemptId(cmdJobId, 1),
          durationMs: Math.max(0, Date.now() - receivedAtMs),
          message: `Eksekusi perintah ${parsed.prefix}${parsed.name}`,
        });

        let res: { ok: boolean; output: string };
        try {
          res = await runWithJobTraceContext(
            {
              traceId: cmdTraceId,
              jobId: cmdJobId,
              attempt: 1,
              attemptId: formatAttemptId(cmdJobId, 1),
              jobKey: msg.key?.id ? `cmd:${this.botId}:${msg.key.id}` : null,
              botId: this.botId,
              botLabel: this.botLabel,
              jobType: isExtPluginCmd ? 'PLUGIN_COMMAND' : 'COMMAND_LIGHT',
              stage: `COMMAND:${parsed.name}`,
              traceStore: this.incidentTraceStore,
            },
            () =>
              this.withPresenceGuard(sock, remoteJid, 'composing', useTypingCmd, () =>
                this.commandHandler.execute(effectiveCommandText, 'WHATSAPP', access.isOwner, {
                  remoteJid,
                  targetGroupJid: isGroup ? remoteJid : undefined,
                  senderName,
                  quotedText,
                })
              )
          );
          if (!res.ok && isExtPluginCmd) {
            this.incidentTraceStore.failTrace(cmdTraceId, new Error(res.output || 'Plugin command error'), {
              stage: `PLUGIN_COMMAND:${parsed.name}`,
              subsystem: 'PLUGIN',
              failureSource: `plugin:${parsed.name}`,
              attempt: 1,
              attemptId: formatAttemptId(cmdJobId, 1),
            });
          } else {
            this.incidentTraceStore.completeTrace(cmdTraceId, {
              stage: `COMMAND:${parsed.name}`,
              attempt: 1,
              attemptId: formatAttemptId(cmdJobId, 1),
            });
          }
        } catch (cmdErr) {
          this.incidentTraceStore.failTrace(cmdTraceId, cmdErr, {
            stage: `COMMAND:${parsed.name}`,
            subsystem: isExtPluginCmd ? 'PLUGIN' : 'COMMAND_LIGHT',
            failureSource: isExtPluginCmd ? `plugin:${parsed.name}` : 'commandHandler',
            attempt: 1,
            attemptId: formatAttemptId(cmdJobId, 1),
          });
          throw cmdErr;
        }
        if (res.output && remoteJid) {
          try {
            let deliveryNote = '';
            let deliveryConfirmed = false;
            let nativeRejectedOrUnverified = false;
            if (
              res.ok &&
              (parsed.name === 'menu' ||
                parsed.name === 'help' ||
                parsed.name === 'bantuan' ||
                parsed.name === 'fitur' ||
                parsed.name === 'features')
            ) {
              const latestCfgForMenu = this.configManager.get();
              const rawMenuArg = parsed.argsText.trim().toLowerCase();
              const explicitPollMode = rawMenuArg === 'poll';
              const effectiveCategoryArg = explicitPollMode ? '' : parsed.argsText;
              const useNativePoll =
                !effectiveCategoryArg.trim() &&
                (explicitPollMode || latestCfgForMenu.nativePollMenuEnabled === true);

              const cardPayload =
                parsed.name === 'fitur' || parsed.name === 'features'
                  ? this.commandHandler.buildInteractiveFiturPayload({
                      isOwner: access.isOwner,
                      prefix: parsed.prefix,
                    })
                  : this.commandHandler.buildInteractiveMenuPayload({
                      categoryRaw: effectiveCategoryArg,
                      isOwner: access.isOwner,
                      prefix: parsed.prefix,
                    });

              let pollHandledSuccess = false;
              let pollFailureReason: string | undefined;
              if (useNativePoll) {
                const pollRes = await this.nativePollMenu.sendPollMenu(sock, {
                  remoteJid,
                  card: cardPayload,
                  quoted: msg,
                  candidateAltJids: [
                    remoteJid,
                    msg.key.remoteJidAlt,
                    msg.key.participant,
                    msg.key.participantAlt,
                  ],
                  ackTimeoutMs: this.interactiveAckTimeoutMs,
                  verifyDeliveryAck: (messageId, jid, timeoutMs) =>
                    this.waitForOutgoingDeliveryAck(messageId, jid, timeoutMs),
                });
                if (pollRes.ok && pollRes.pollId) {
                  pollHandledSuccess = true;
                  deliveryConfirmed = true;
                  deliveryNote = ` [NATIVE_POLL · pollId=${pollRes.pollId} · options=${pollRes.optionCount} · selectableCount=1]`;
                } else {
                  pollFailureReason = pollRes.reason || 'poll_send_failed';
                  nativeRejectedOrUnverified = true;
                }
              }

              if (!pollHandledSuccess) {
                const outcome = await this.interactiveUi.sendInteractiveOrFallback(
                  sock,
                  this.botId,
                  remoteJid,
                  cardPayload,
                  {
                    quoted: msg,
                    candidateAltJids: [
                      remoteJid,
                      msg.key.remoteJidAlt,
                      msg.key.participant,
                      msg.key.participantAlt,
                    ],
                    preferTextFallback: Boolean(pollFailureReason),
                    mediaTimeoutMs: 1200,
                    strictNativeCompatibility: true,
                    requireDeliveryProof: true,
                    deliveryAckTimeoutMs: this.interactiveAckTimeoutMs,
                    verifyDeliveryAck: (messageId, jid, timeoutMs) =>
                      this.waitForOutgoingDeliveryAck(messageId, jid, timeoutMs),
                  }
                );
                const statusFlags = [
                  `payload_built=${String(outcome.payload_built)}`,
                  `relay_attempted=${String(outcome.relay_attempted)}`,
                  `relay_completed=${String(outcome.relay_completed)}`,
                  `server_ack_received=${String(outcome.server_ack_received)}`,
                  `delivery_ack_received=${String(outcome.delivery_ack_received)}`,
                  `nack_received=${String(outcome.nack_received)}${outcome.nack_error_code ? `(${outcome.nack_error_code})` : ''}`,
                  `delivery_status=${outcome.delivery_status}`,
                  `real_client_render_verified=${String(outcome.real_client_render_verified)}`,
                ].join(' · ');
                const reasonTag = pollFailureReason || outcome.fallbackReason;
                deliveryNote = ` [${outcome.deliveryMode} · ${statusFlags}${reasonTag ? ` · reason=${reasonTag}` : ''}]`;
                deliveryConfirmed = Boolean(outcome.confirmedSent);
                nativeRejectedOrUnverified =
                  nativeRejectedOrUnverified ||
                  outcome.delivery_status === 'NATIVE_DELIVERY_UNCONFIRMED_FALLBACK_SENT' ||
                  outcome.nack_received;
              }
            } else if (
              res.ok &&
              parsed.name === 'testbutton' &&
              !parsed.argsText.trim()
            ) {
              const latestCfg = this.configManager.get();
              const isPrivateEligible =
                !isGroup &&
                !remoteJid.toLowerCase().endsWith('@broadcast') &&
                !remoteJid.toLowerCase().endsWith('@newsletter') &&
                this.connectionState === 'CONNECTED' &&
                latestCfg.nativeQuickReplyTestEnabled === true;
              if (!isPrivateEligible) {
                this.logger.push(
                  'WARN',
                  'COMMAND',
                  '[NATIVE_QUICK_REPLY_TEST] Pengiriman #testbutton ditolak oleh guard runtime (harus private chat & connected & enabled).'
                );
                return;
              }
              const qrOutcome = await this.nativeQuickReplyTest.sendTestMessage(sock, {
                remoteJid,
                inboundMsg: msg,
              });
              if (qrOutcome.fallbackCount > 0 && qrOutcome.fallbackMessageId) {
                this.interactiveUi.recordNumberedMenuSession(
                  this.botId,
                  remoteJid,
                  {
                    title: 'WA AGENT Native Quick Reply Test',
                    bodyText: NATIVE_QUICK_REPLY_TEST_BODY,
                    buttons: [
                      { id: `${parsed.prefix}ping`, displayText: 'PING' },
                      { id: `${parsed.prefix}status`, displayText: 'STATUS' },
                    ],
                  },
                  [msg.key.remoteJidAlt, msg.key.participant, msg.key.participantAlt]
                );
              }
              this.lastQuickReplyTestOutcome = qrOutcome;
              const statusFlags = [
                `payload_built=${String(qrOutcome.payloadBuilt)}`,
                `relay_attempted=${String(qrOutcome.relayAttempted)}`,
                `relay_completed=${String(qrOutcome.relayCompleted)}`,
                `server_ack_received=${String(qrOutcome.serverAckReceived)}`,
                `delivery_ack_received=${String(qrOutcome.deliveryAckReceived)}`,
                `nack_received=${String(qrOutcome.nackReceived)}${qrOutcome.nackErrorCode ? `(${qrOutcome.nackErrorCode})` : ''}`,
                `timed_out=${String(qrOutcome.timedOut)}`,
                `fallback_count=${String(qrOutcome.fallbackCount)}`,
                `delivery_status=${qrOutcome.deliveryStatus}`,
                `real_client_render_verified=false`,
              ].join(' · ');
              deliveryNote = ` [NATIVE_QUICK_REPLY_TEST · ${statusFlags}${qrOutcome.fallbackReason ? ` · reason=${qrOutcome.fallbackReason}` : ''}]`;
              deliveryConfirmed =
                qrOutcome.nativeDeliveryConfirmed || qrOutcome.fallbackCount > 0;
              nativeRejectedOrUnverified = !qrOutcome.nativeDeliveryConfirmed;
            } else {
              const sent = await sock.sendMessage(remoteJid, { text: res.output }, { quoted: msg });
              const sentId = sent?.key?.id ?? null;
              deliveryConfirmed = Boolean(sentId || (sent && typeof sent === 'object'));
              if (deliveryConfirmed) {
                this.commandHandler.rememberBotSentId(sentId);
              }
            }
            if (!deliveryConfirmed) {
              this.logger.push(
                'ERROR',
                'COMMAND',
                `Pengiriman balasan perintah ${parsed.prefix}${parsed.name} tidak terkonfirmasi oleh socket.`
              );
              return;
            }
            this.stats = {
              ...this.stats,
              messagesOut: (this.stats.messagesOut ?? 0) + 1,
            };
            this.emitStatusUpdate();
            const t = recordCommandLatency('COMMAND_LIGHT', `${parsed.prefix}${parsed.name}`);
            this.logger.push(
              nativeRejectedOrUnverified ? 'WARN' : 'SUCCESS',
              'COMMAND',
              nativeRejectedOrUnverified
                ? `Balasan fallback ${parsed.prefix}${parsed.name}${deliveryNote} terkirim karena pengiriman native tidak terkonfirmasi.`
                : `Balasan perintah ${parsed.prefix}${parsed.name}${deliveryNote} terkirim ke WhatsApp [queue=${t.queueDelayMs}ms, exec=${t.execMs}ms, total=${t.totalMs}ms].`
            );
            if (isGroup && res.ok && msg.key.id) {
              const regFeat = findRegistryFeatureByCommand(parsed.name);
              if (regFeat && this.groupAutomation.shouldAutoDeleteCommand(regFeat.id, remoteJid)) {
                const roles = await this.resolveGroupAdminRoles(sock, remoteJid);
                if (roles.botIsAdmin) {
                  await sock.sendMessage(remoteJid, { delete: msg.key }).catch(() => undefined);
                }
              }
            }
          } catch (err) {
            const reason = sanitizeLogText(err instanceof Error ? err.message : 'Unknown error');
            this.logger.push(
              'ERROR',
              'COMMAND',
              `Gagal mengirim balasan perintah ke WhatsApp: ${reason}`
            );
          }
        }
        return;
      }
    }

    // Interactive Reminder Confirmation (Hadir / Lunas)
    if (!msg.key.fromMe && trimmed) {
      const senderKey = msg.key.participant || remoteJid;
      const confirmed = this.opsToolkit.evaluateIncomingConfirmation({
        remoteJid,
        senderJid: senderKey,
        senderName,
        text: trimmed,
      });
      if (confirmed) {
        try {
          const sent = await sock.sendMessage(remoteJid, { text: confirmed.replyText });
          this.commandHandler.rememberBotSentId(sent?.key?.id);
          this.stats = { ...this.stats, messagesOut: (this.stats.messagesOut ?? 0) + 1 };
        } catch {
          // Non-fatal
        }
      }
    }

    // Keyword Alerts (forwarding & automation offloaded to background worker)
    if (!msg.key.fromMe && trimmed) {
      try {
        const hits = this.keywordAlerts.matchIncomingText(trimmed, isGroup);
        if (hits.length > 0) {
          this.stats = {
            ...this.stats,
            keywordAlertsTriggered: (this.stats.keywordAlertsTriggered ?? 0) + hits.length,
          };
          const keywordsLabel = hits.map((h) => h.keyword).join(', ');
          void this.backgroundTaskQueue
            .enqueue(async (meta) => {
              if (meta.signal.aborted || this.runtimeShuttingDown) return;
              const prioMsg = await this.messageMonitor.resolvePrioritySender(sock, msg.key);
              if (meta.signal.aborted) return;
              const senderIdentity =
                isLidJid(remoteJid) && prioMsg.resolvedPnJids.length === 0
                  ? await resolveKeyIdentity(sock, msg.key)
                  : null;
              if (meta.signal.aborted) return;
              const senderDigits =
                prioMsg.matchedDigits ||
                prioMsg.candidateDigits[0] ||
                senderIdentity?.digits[0] ||
                fastDigits;
              const senderPnJids = Array.from(
                new Set([
                  ...prioMsg.resolvedPnJids,
                  ...(senderIdentity?.pnJids ?? []),
                ])
              );
              const destinations = this.forwardingRouter.resolveSafeDestinations(sock, {
                pluginId: 'keyword-alert',
                contactDigits: senderDigits,
                category: 'NOTIFICATIONS',
                fallbackCategory: 'SECURITY',
                remoteJid,
                senderPnJids,
              });
              const alertText = [
                `🔔 *[KEYWORD ALERT: ${keywordsLabel}]*`,
                `Pengirim: ${senderName}`,
                `Bot: ${this.botLabel}`,
                `Pesan: ${trimmed.slice(0, 300)}`,
              ].join('\n');
              for (const dest of destinations) {
                if (meta.signal.aborted) break;
                try {
                  const sent = await sock.sendMessage(dest.jid, { text: alertText });
                  this.commandHandler.rememberBotSentId(sent?.key?.id);
                  this.forwardingRouter.recordDelivery({
                    sourcePlugin: 'keyword-alert',
                    category: 'NOTIFICATIONS',
                    senderLabel: senderName || senderDigits || 'Kontak',
                    targetMode: dest.mode,
                    targetJid: dest.jid,
                    status: 'DELIVERED',
                    detail: `Keyword Alert (${keywordsLabel}) terkirim.`,
                  });
                } catch (alertErr) {
                  this.forwardingRouter.recordDelivery({
                    sourcePlugin: 'keyword-alert',
                    category: 'NOTIFICATIONS',
                    senderLabel: senderName || senderDigits || 'Kontak',
                    targetMode: dest.mode,
                    targetJid: dest.jid,
                    status: 'FAILED',
                    detail: alertErr instanceof Error ? alertErr.message : 'Gagal kirim Keyword Alert.',
                  });
                }
              }
              if (destinations.length > 0) {
                this.logger.push(
                  'SUCCESS',
                  'SECURITY',
                  `Keyword Alert (${keywordsLabel}) diteruskan.`
                );
              }
              if (meta.signal.aborted) return;
              await this.automationEngine.handleTrigger(sock, {
                trigger: 'KEYWORD_MATCH',
                senderDigits,
                senderName,
                remoteJid,
                messageText: trimmed,
                messageType: summary.mediaKind || summary.contentType,
                isPriority: prioMsg.isPriority,
              });
            }, {
              jobKey: msg.key?.id ? `bg-kw:${this.botId}:${msg.key.id}` : undefined,
              traceStore: this.incidentTraceStore,
              botId: this.botId,
              botLabel: this.botLabel,
              jobType: 'BACKGROUND_KEYWORD_ALERT',
              stage: 'KEYWORD_ALERT',
              failureSource: 'keywordAlerts',
              receivedAtMs,
            })
            .catch((err) => {
              const reason = sanitizeLogText(
                err instanceof Error ? err.message : 'Keyword alert error'
              );
              this.logger.push('ERROR', 'SECURITY', `Gagal memproses Keyword Alert: ${reason}`);
            });
        }
      } catch (err) {
        const reason = sanitizeLogText(err instanceof Error ? err.message : 'Keyword alert error');
        this.logger.push('ERROR', 'SECURITY', `Gagal memproses Keyword Alert: ${reason}`);
      }
    }

    // Group AutoReact, Group AutoReply & Rule-based Auto-Responders + Gemini (non-blocking)
    if (!msg.key.fromMe && trimmed) {
      if (isGroup && !preParsedEarly) {
        const reactRule = this.groupAutomation.evaluateGroupAutoReact({
          groupJid: remoteJid,
          text: trimmed,
        });
        if (reactRule && msg.key.id) {
          void Promise.resolve(
            sock.sendMessage(remoteJid, { react: { text: reactRule.emoji, key: msg.key } })
          )
            .then((sentReact) => {
              this.commandHandler.rememberBotSentId(sentReact?.key?.id);
            })
            .catch(() => undefined);
        }
      }

      await this.pluginManager.evaluateIncomingAutoResponder(sock, msg, trimmed);
      try {
        const groupAutoReply =
          isGroup && !preParsedEarly
            ? this.groupAutomation.evaluateGroupAutoReply({
                groupJid: remoteJid,
                senderJid: msg.key.participant || msg.key.participantAlt || remoteJid,
                text: trimmed,
                isCommand: false,
              })
            : null;

        const ownIds = [sock.user?.id, (sock.user as { lid?: string } | undefined)?.lid].filter(
          (v): v is string => Boolean(v)
        );
        const ownerMentionedInGroup =
          isGroup &&
          (mentionedJids.some((m) => ownIds.some((oid) => areJidsSameUser(m, oid))) ||
            Boolean(
              ctxInfo?.participant &&
                ownIds.some((oid) => areJidsSameUser(ctxInfo.participant!, oid))
            ));

        const useTypingReply = this.groupAutomation.isFeatureEnabled(
          'auto.typing',
          isGroup ? remoteJid : undefined
        );

        if (groupAutoReply) {
          const sent = await this.withPresenceGuard(sock, remoteJid, 'composing', useTypingReply, () =>
            sock.sendMessage(remoteJid, { text: groupAutoReply.replyText }, { quoted: msg })
          );
          this.commandHandler.rememberBotSentId(sent?.key?.id);
          this.stats = {
            ...this.stats,
            messagesOut: (this.stats.messagesOut ?? 0) + 1,
            autoRepliesSent: (this.stats.autoRepliesSent ?? 0) + 1,
          };
          this.emitStatusUpdate();
          this.logger.push(
            'SUCCESS',
            'GROUP',
            `AutoReply Grup "${groupAutoReply.rule.name}" membalas ${senderName}.`
          );
        } else {
          const smartEval = this.smartResponder.evaluateIncomingMessage({
            remoteJid,
            senderName,
            text: trimmed,
            isGroup,
            ownerMentionedInGroup,
          });
          if (smartEval) {
            const sent = await this.withPresenceGuard(
              sock,
              remoteJid,
              'composing',
              useTypingReply,
              () => sock.sendMessage(remoteJid, { text: smartEval.replyText }, { quoted: msg })
            );
            this.commandHandler.rememberBotSentId(sent?.key?.id);
            this.stats = {
              ...this.stats,
              messagesOut: (this.stats.messagesOut ?? 0) + 1,
              autoRepliesSent: (this.stats.autoRepliesSent ?? 0) + 1,
            };
            this.emitStatusUpdate();
            this.logger.push(
              'SUCCESS',
              'SYSTEM',
              `Smart Responder (${smartEval.kind}${smartEval.ruleName ? `: ${smartEval.ruleName}` : ''}) membalas ${senderName}.`
            );
          } else {
            const aiSettingsSnap = this.geminiAutoReply.getSettings();
          if (aiSettingsSnap.enabled) {
            const accessForAi = aiSettingsSnap.skipOwner
              ? await resolveMessageAccessContext(sock, msg)
              : { isOwner: false, senderDigits: fastDigits };
            const effectiveAiSenderDigits = accessForAi.senderDigits || fastDigits;
            const eligibility = this.geminiAutoReply.evaluateIncomingEligibility({
              remoteJid,
              isGroup,
              messageText: trimmed,
              messageId: msg.key.id,
              senderDigits: effectiveAiSenderDigits,
              isOwner: accessForAi.isOwner,
            });
            if (eligibility.allowed) {
              const incomingMsgId = msg.key.id;
              const enqueuedAtMs = Date.now();
              const recvToQueueMs = Math.max(0, enqueuedAtMs - receivedAtMs);
              void this.aiReplyQueue
                .enqueue(
                  async (meta) => {
                    if (meta.signal.aborted || this.runtimeShuttingDown) return;
                    const aiStartMs = Date.now();
                    try {
                      const aiRes = await this.geminiAutoReply.generateReply({
                        remoteJid,
                        senderName,
                        messageText: trimmed,
                        messageId: incomingMsgId,
                        isGroup,
                        isPreview: false,
                      });
                      if (meta.signal.aborted) return;
                      const sendStartMs = Date.now();
                      const sent = await sock.sendMessage(
                        remoteJid,
                        { text: aiRes.replyText },
                        { quoted: msg }
                      );
                      const waSendMs = Math.max(0, Date.now() - sendStartMs);
                      this.commandHandler.rememberBotSentId(sent?.key?.id);
                      this.stats = {
                        ...this.stats,
                        messagesOut: (this.stats.messagesOut ?? 0) + 1,
                        autoRepliesSent: (this.stats.autoRepliesSent ?? 0) + 1,
                      };
                      this.emitStatusUpdate();
                      const doneMs = Date.now();
                      const totalMs = Math.max(0, doneMs - receivedAtMs);
                      this.latencyTracker.record('AI_AUTO_REPLY', {
                        totalMs,
                        queueDelayMs: meta.queueDelayMs,
                        execMs: Math.max(0, doneMs - aiStartMs),
                        atMs: doneMs,
                      });
                      const st = aiRes.stages;
                      const ttftLabel = st.firstTokenMs !== null ? `, ttft=${st.firstTokenMs}ms` : '';
                      this.logger.push(
                        'SUCCESS',
                        'AI',
                        `Smart Auto-Reply Gemini (${aiRes.tone}, ${aiRes.model}) membalas ${senderName} [recv_to_queue=${recvToQueueMs}ms, queue=${meta.queueDelayMs}ms, ctx=${st.contextPrepMs}ms, api=${st.apiLatencyMs}ms${ttftLabel}, proc=${st.responseProcessingMs}ms, wa_send=${waSendMs}ms, total=${totalMs}ms].`
                      );
                    } catch (err) {
                      const reason = sanitizeLogText(
                        err instanceof Error ? err.message : 'Smart Auto-Reply Gemini error'
                      );
                      this.logger.push(
                        'WARN',
                        'AI',
                        `Smart Auto-Reply Gemini gagal membalas ${senderName} (tidak ada balasan palsu dikirim): ${reason}`
                      );
                      throw err;
                    }
                  },
                  {
                    dropWhenFull: true,
                    jobKey: incomingMsgId ? `ai-reply:${this.botId}:${incomingMsgId}` : undefined,
                    traceStore: this.incidentTraceStore,
                    botId: this.botId,
                    botLabel: this.botLabel,
                    jobType: 'AI_AUTO_REPLY',
                    stage: 'AI_GENERATION',
                    failureSource: 'geminiAutoReply',
                    receivedAtMs,
                  }
                )
                .catch(() => {
                  // Isolated from WhatsApp socket lifecycle
                });
            }
          }
        }
        }
      } catch (err) {
        const reason = sanitizeLogText(
          err instanceof Error ? err.message : 'Smart responder error'
        );
        this.logger.push('WARN', 'SYSTEM', `Smart Responder / AI gagal membalas: ${reason}`);
      }
    }

    // Isolated Automation Studio, Open Plugin Hooks & Webhook dispatch in background worker
    if (!msg.key.fromMe) {
      const msgType = summary.mediaKind || summary.contentType;
      const hasMedia = Boolean(summary.mediaKind);
      void this.backgroundTaskQueue
        .enqueue(async (meta) => {
          if (meta.signal.aborted || this.runtimeShuttingDown) return;
          try {
            const prioMsg =
              (cfg.priorityNumbers?.length ?? 0) > 0
                ? await this.messageMonitor.resolvePrioritySender(sock, msg.key)
                : { isPriority: false, matchedDigits: '', candidateDigits: fastDigits ? [fastDigits] : [] };
            const senderDigits = prioMsg.matchedDigits || prioMsg.candidateDigits[0] || fastDigits;
            const isPriority = prioMsg.isPriority;

            await this.automationEngine.handleTrigger(sock, {
              trigger: hasMedia ? 'MEDIA_RECEIVED' : isPriority ? 'PRIORITY_CONTACT' : 'INCOMING_MESSAGE',
              senderDigits,
              senderName,
              remoteJid,
              messageText: trimmed,
              messageType: msgType,
              isPriority,
            });
            if (isGroup && !this.commandHandler.isBotOwnMessageId(msg.key.id)) {
              const allWfs = this.groupAutomation.listWorkflows(remoteJid).filter((w) => w.enabled);
              if (allWfs.length > 0) {
                const wfRoles = await this.resolveGroupAdminRoles(sock, remoteJid);
                const wfGroupMeta = await resolveGroupMetadataSafe(sock, remoteJid);
                const wfParticipant = msg.key.participant || msg.key.participantAlt || remoteJid;
                const hasLink = extractUrlsFromText(trimmed).length > 0;
                const afkCfg = this.smartResponder.getSnapshot().afk;
                const visited = new Set<string>();
                const baseCtx = {
                  groupJid: remoteJid,
                  groupSubject: wfGroupMeta.subject || 'Grup',
                  memberCount: wfGroupMeta.participants.length,
                  botIsAdmin: wfRoles.botIsAdmin,
                  senderJid: wfParticipant,
                  senderName,
                  messageText: trimmed,
                  hasLink,
                  isAfkActive: afkCfg.enabled,
                  afkReason: afkCfg.reason,
                  eventId: msg.key.id ?? undefined,
                  isBotSelfMessage: Boolean(msg.key.fromMe),
                  visitedWorkflowIds: visited,
                };
                const toRun = [
                  ...(hasLink
                    ? this.groupAutomation.evaluateWorkflows({ ...baseCtx, trigger: 'MESSAGE_LINK' })
                    : []),
                  ...(trimmed
                    ? this.groupAutomation.evaluateWorkflows({ ...baseCtx, trigger: 'MESSAGE_KEYWORD' })
                    : []),
                  ...(afkCfg.enabled
                    ? this.groupAutomation.evaluateWorkflows({ ...baseCtx, trigger: 'AFK_ACTIVE' })
                    : []),
                ];
                if (toRun.length > 0) {
                  await this.executePlannedVisualWorkflows(sock, toRun, {
                    groupJid: remoteJid,
                    participantJid: wfParticipant,
                    triggerMsg: msg,
                    botIsAdmin: wfRoles.botIsAdmin,
                  });
                }
              }
            }
            await this.openPluginHost.dispatchHook('message:incoming', {
              remoteJid,
              senderName,
              text: trimmed,
              mediaKind: summary.mediaKind,
              contentType: summary.contentType,
              isPriority,
            });
            void this.webhookManager
              .dispatchEvent('INCOMING_MESSAGE', {
                remoteJid,
                senderName,
                messageType: msgType,
                hasText: Boolean(trimmed),
              })
              .catch((err) => {
                const reason = sanitizeLogText(
                  err instanceof Error ? err.message : 'Webhook dispatch error'
                );
                this.logger.push('ERROR', 'WEBHOOK', `Dispatch webhook INCOMING_MESSAGE gagal: ${reason}`);
              });
          } catch (err) {
            const reason = sanitizeLogText(
              err instanceof Error ? err.message : 'Pipeline isolation error'
            );
            this.logger.push('ERROR', 'AUTOMATION', `Pipeline pesan masuk mengalami error terisolasi: ${reason}`);
          }
        }, {
          isNonEssential: true,
          jobKey: msg.key?.id ? `bg-auto:${this.botId}:${msg.key.id}` : undefined,
          traceStore: this.incidentTraceStore,
          botId: this.botId,
          botLabel: this.botLabel,
          jobType: 'BACKGROUND_AUTOMATION',
          stage: 'AUTOMATION_PIPELINE',
          failureSource: 'automationEngine',
          receivedAtMs,
        })
        .catch(() => {
          // Isolated background error
        });
    }

    const doneMs = Date.now();
    const incomingTotalMs = Math.max(0, doneMs - receivedAtMs);
    this.latencyTracker.record('MESSAGE_INCOMING', {
      totalMs: incomingTotalMs,
      queueDelayMs,
      execMs: Math.max(0, doneMs - handlerStartMs),
      atMs: doneMs,
    });
    if (incomingTotalMs >= 1500) {
      this.slowHandlersCount += 1;
      this.logger.push(
        'WARN',
        'SYSTEM',
        `Pipeline pesan masuk lambat (${incomingTotalMs}ms). Pertimbangkan mode ringan jika berulang.`
      );
    }
  }

  private extractMessageContextInfo(
    rawMsg: WAMessage['message'] | null | undefined
  ): {
    mentionedJid?: string[] | null;
    stanzaId?: string | null;
    participant?: string | null;
    quotedMessage?: WAMessage['message'] | null;
  } | null {
    if (!rawMsg || typeof rawMsg !== 'object') return null;
    const candidates = [
      rawMsg.extendedTextMessage?.contextInfo,
      rawMsg.imageMessage?.contextInfo,
      rawMsg.videoMessage?.contextInfo,
      rawMsg.documentMessage?.contextInfo,
      rawMsg.stickerMessage?.contextInfo,
      rawMsg.audioMessage?.contextInfo,
      rawMsg.ephemeralMessage?.message?.extendedTextMessage?.contextInfo,
      rawMsg.viewOnceMessage?.message?.imageMessage?.contextInfo,
      rawMsg.viewOnceMessageV2?.message?.imageMessage?.contextInfo,
    ];
    for (const c of candidates) {
      if (c && typeof c === 'object') {
        return c as {
          mentionedJid?: string[] | null;
          stanzaId?: string | null;
          participant?: string | null;
          quotedMessage?: WAMessage['message'] | null;
        };
      }
    }
    return null;
  }

  private async withPresenceGuard<T>(
    sock: WASocket,
    remoteJid: string,
    mode: 'composing' | 'recording',
    enabled: boolean,
    fn: () => Promise<T>
  ): Promise<T> {
    if (!enabled || !remoteJid || typeof sock.sendPresenceUpdate !== 'function') {
      return fn();
    }
    let released = false;
    const release = () => {
      if (released) return;
      released = true;
      void Promise.resolve(sock.sendPresenceUpdate('paused', remoteJid)).catch(() => undefined);
    };
    const safetyTimer = setTimeout(release, 4000);
    safetyTimer.unref?.();
    try {
      void Promise.resolve(sock.sendPresenceUpdate(mode, remoteJid)).catch(() => undefined);
      return await fn();
    } finally {
      clearTimeout(safetyTimer);
      release();
    }
  }

  private async handleGroupParticipantsEvent(
    sock: WASocket,
    event: { id: string; participants: Array<string | { id?: string }>; action: string }
  ): Promise<void> {
    const boundaryGroupJid = toBaileysGroupJid(event.id) || event.id;
    if (!boundaryGroupJid) return;

    const meta = await resolveGroupMetadataSafe(sock, boundaryGroupJid);
    const groupSubject = meta.subject || 'Grup';
    const participants = Array.isArray(event.participants) ? event.participants : [];

    // Mirror group metadata and concise system timeline event into read-only Studio archive
    try {
      this.studioArchive.upsertGroupMetadata({
        groupJid: boundaryGroupJid,
        subject: meta.subject,
        participants: meta.participants,
        metadataStatus: meta.metadataStatus,
      });
      if (
        event.action === 'add' ||
        event.action === 'remove' ||
        event.action === 'promote' ||
        event.action === 'demote'
      ) {
        const nowEvMs = Date.now();
        const actorLabels = participants
          .map((p) => {
            const pJid = typeof p === 'string' ? p : p.id || '';
            const num = pJid.split('@')[0]?.split(':')[0] || 'Anggota';
            return num;
          })
          .filter(Boolean)
          .slice(0, 5);
        const actorText = actorLabels.length > 0 ? actorLabels.join(', ') : `${participants.length} anggota`;
        const actionText =
          event.action === 'add'
            ? `${actorText} bergabung ke grup.`
            : event.action === 'remove'
              ? `${actorText} keluar / dihapus dari grup.`
              : event.action === 'promote'
                ? `${actorText} diangkat menjadi admin grup.`
                : `${actorText} diturunkan dari admin grup.`;
        this.studioArchive.archiveSystemMessage(
          boundaryGroupJid,
          actionText,
          `${event.action}_${Math.floor(nowEvMs / 1000)}_${actorLabels.join('-') || 'all'}`,
          nowEvMs
        );
      }
    } catch {
      // Non-fatal
    }

    if (event.action !== 'add' && event.action !== 'remove') return;

    this.groupAutomation.recordGroupJoinLeave(
      boundaryGroupJid,
      groupSubject,
      event.action,
      participants.length
    );

    const eff = this.groupAutomation.resolveEffectiveConfig(boundaryGroupJid);
    const welcomeActive =
      event.action === 'add' &&
      (this.groupAutomation.isFeatureEnabled('group.welcome', boundaryGroupJid) ||
        this.groupAutomation.isFeatureEnabled('group.tagnewmember', boundaryGroupJid));
    const goodbyeActive = event.action === 'remove' && eff.goodbyeEnabled;

    if (!welcomeActive && !goodbyeActive) return;

    for (const participant of participants) {
      const pJid = typeof participant === 'string' ? participant : participant.id || '';
      if (!pJid) continue;
      const numLabel = pJid.split('@')[0]?.split(':')[0] ?? 'Anggota';
      let template = '';
      if (event.action === 'add') {
        const useTagNew = this.groupAutomation.isFeatureEnabled('group.tagnewmember', boundaryGroupJid);
        const useWelcome = this.groupAutomation.isFeatureEnabled('group.welcome', boundaryGroupJid);
        if (useTagNew || useWelcome) {
          template = eff.welcomeTemplate;
          if (useTagNew && eff.rulesText && !template.toLowerCase().includes('{rules}')) {
            template = `${template}\n\n📜 *Aturan Grup:*\n{rules}`;
          }
        }
      } else {
        template = eff.goodbyeTemplate;
      }
      if (!template) continue;

      const body = template
        .replace(/\{user\}/gi, `@${numLabel}`)
        .replace(/\{group\}/gi, groupSubject)
        .replace(/\{count\}/gi, String(meta.participants?.length ?? 0))
        .replace(/\{rules\}/gi, eff.rulesText ? `\n${eff.rulesText}` : '');

      try {
        const sent = await sock.sendMessage(boundaryGroupJid, { text: body, mentions: [pJid] });
        this.commandHandler.rememberBotSentId(sent?.key?.id);
        this.stats = { ...this.stats, messagesOut: (this.stats.messagesOut ?? 0) + 1 };
        this.emitStatusUpdate();
        this.logger.push(
          'SUCCESS',
          'GROUP',
          `Pesan ${event.action} grup terkirim ke "${groupSubject}".`
        );
      } catch (err) {
        this.logger.push(
          'ERROR',
          'GROUP',
          `Gagal kirim ${event.action} grup: ${err instanceof Error ? err.message : 'Error'}`
        );
      }
    }

    if (event.action === 'add') {
      const joinWorkflows = this.groupAutomation
        .listWorkflows(boundaryGroupJid)
        .filter((w) => w.enabled && w.trigger === 'MEMBER_JOIN');
      if (joinWorkflows.length > 0) {
        const joinRoles = await this.resolveGroupAdminRoles(sock, boundaryGroupJid);
        const firstParticipant = participants[0];
        const firstJid =
          typeof firstParticipant === 'string' ? firstParticipant : firstParticipant?.id || undefined;
        const planned = this.groupAutomation.evaluateWorkflows({
          trigger: 'MEMBER_JOIN',
          groupJid: boundaryGroupJid,
          groupSubject,
          memberCount: meta.participants?.length ?? 0,
          botIsAdmin: joinRoles.botIsAdmin,
          senderJid: firstJid,
          eventId: `join_${boundaryGroupJid}_${firstJid || participants.length}`,
        });
        if (planned.length > 0) {
          await this.executePlannedVisualWorkflows(sock, planned, {
            groupJid: boundaryGroupJid,
            participantJid: firstJid,
            botIsAdmin: joinRoles.botIsAdmin,
          });
        }
      }
    }
  }

  private async handleWhatsAppGroupSuiteCommand(
    sock: WASocket,
    msg: WAMessage,
    parsed: { prefix: string; name: string; argsText: string },
    access: ResolvedMessageAccessContext,
    remoteJid: string,
    isGroup: boolean,
    senderName: string,
    recordCommandLatency: (
      category: 'COMMAND_LIGHT' | 'COMMAND_MEDIA' | 'COMMAND_AI',
      label: string
    ) => unknown
  ): Promise<boolean> {
    const commandToFeature: Record<string, string> = {
      tagall: 'group.tagall',
      hidetag: 'group.hidetag',
      tagadmin: 'group.tagadmin',
      adminlist: 'group.tagadmin',
      groupinfo: 'group.info',
      infogrup: 'group.info',
      promote: 'group.promote',
      demote: 'group.demote',
      resetlink: 'group.resetlink',
      linkgrup: 'group.resetlink',
      setname: 'group.setname',
      setdesc: 'group.setdesc',
      poll: 'group.poll',
      polling: 'group.poll',
      pin: 'group.pin',
      unpin: 'group.pin',
      warn: 'mod.warning',
      resetwarn: 'mod.warning',
      lock: 'mod.grouplock',
      unlock: 'mod.grouplock',
      tutupgrup: 'mod.grouplock',
      bukagrup: 'mod.grouplock',
      chatbackup: 'util.chatbackup',
    };

    const featureId = commandToFeature[parsed.name];
    if (!featureId) return false;

    const useTypingSuite = this.groupAutomation.isFeatureEnabled(
      'auto.typing',
      isGroup ? remoteJid : undefined
    );
    const sendReply = async (text: string, mentions?: string[]) => {
      const sent = await this.withPresenceGuard(
        sock,
        remoteJid,
        'composing',
        useTypingSuite,
        () =>
          sock.sendMessage(
            remoteJid,
            mentions && mentions.length > 0 ? { text, mentions } : { text },
            { quoted: msg }
          )
      );
      this.commandHandler.rememberBotSentId(sent?.key?.id);
      this.stats = { ...this.stats, messagesOut: (this.stats.messagesOut ?? 0) + 1 };
      this.emitStatusUpdate();
      return sent;
    };

    if (!isGroup) {
      await sendReply(
        `ℹ️ Perintah *${parsed.prefix}${parsed.name}* hanya dapat dijalankan di dalam chat grup WhatsApp.`
      );
      recordCommandLatency('COMMAND_LIGHT', `${parsed.prefix}${parsed.name}`);
      return true;
    }

    if (!this.groupAutomation.isFeatureEnabled(featureId, remoteJid)) {
      await sendReply(
        `⚠️ Fitur *${featureId}* sedang dinonaktifkan untuk grup ini. Aktifkan lewat Pusat Manajemen Grup di Dashboard.`
      );
      recordCommandLatency('COMMAND_LIGHT', `${parsed.prefix}${parsed.name}`);
      return true;
    }

    const def = findRegistryFeatureById(featureId);
    const participantJid = msg.key.participant || msg.key.participantAlt || access.senderDigits || '';
    const detailed = await safeResolveGroupMetadataDetailed(sock, remoteJid);
    const ownIds = [sock.user?.id, (sock.user as { lid?: string } | undefined)?.lid].filter(
      (v): v is string => Boolean(v)
    );
    const botMeta = getParticipantMetadataInfo(detailed.participants, ownIds);
    const senderMeta = getParticipantMetadataInfo(detailed.participants, [
      participantJid,
      access.senderDigits,
    ]);
    const senderIsAdmin = senderMeta.isAdmin;
    const botIsAdmin = botMeta.isAdmin;

    if (def?.requiredRole === 'APP_OWNER' && !access.isOwner) {
      await sendReply(`⛔ Perintah *${parsed.prefix}${parsed.name}* hanya dapat dijalankan oleh Pemilik Aplikasi.`);
      recordCommandLatency('COMMAND_LIGHT', `${parsed.prefix}${parsed.name}`);
      return true;
    }
    if (
      (def?.requiredRole === 'GROUP_ADMIN_OR_OWNER' || def?.requiredRole === 'GROUP_OWNER') &&
      !access.isOwner &&
      !senderIsAdmin
    ) {
      await sendReply(`⛔ Perintah *${parsed.prefix}${parsed.name}* khusus untuk Admin Grup atau Pemilik Aplikasi.`);
      recordCommandLatency('COMMAND_LIGHT', `${parsed.prefix}${parsed.name}`);
      return true;
    }
    if (def?.requiresBotAdmin && !botIsAdmin) {
      await sendReply(
        `⚠️ Akun bot belum menjadi *Admin Grup*, sehingga aksi *${parsed.prefix}${parsed.name}* tidak dapat dieksekusi di WhatsApp.`
      );
      recordCommandLatency('COMMAND_LIGHT', `${parsed.prefix}${parsed.name}`);
      return true;
    }

    const cooldown = this.groupAutomation.checkCommandCooldown(
      featureId,
      remoteJid,
      participantJid || remoteJid,
      access.isOwner
    );
    if (!cooldown.allowed) {
      await sendReply(
        `⏳ Cooldown aktif untuk *${parsed.prefix}${parsed.name}*. Coba lagi dalam ${cooldown.retryAfterSec} detik.`
      );
      recordCommandLatency('COMMAND_LIGHT', `${parsed.prefix}${parsed.name}`);
      return true;
    }

    const ctxInfo = this.extractMessageContextInfo(msg.message);
    const extractTargets = (): string[] => {
      const candidates: string[] = [];
      if (Array.isArray(ctxInfo?.mentionedJid)) {
        candidates.push(...ctxInfo.mentionedJid);
      }
      if (ctxInfo?.participant) {
        candidates.push(ctxInfo.participant);
      }
      const digitsInArgs = parsed.argsText.match(/\b\d{7,16}\b/g) ?? [];
      candidates.push(...digitsInArgs);
      const resolved: string[] = [];
      for (const c of candidates) {
        const info = getParticipantMetadataInfo(detailed.participants, [c]);
        if (info.found && info.participantId && !resolved.includes(info.participantId)) {
          resolved.push(info.participantId);
        }
      }
      return resolved;
    };

    let succeeded = false;
    try {
      if (parsed.name === 'tagall' || parsed.name === 'hidetag' || parsed.name === 'tagadmin' || parsed.name === 'adminlist') {
        const allIds = detailed.participants.map((p) => p.id).filter(Boolean);
        const adminIds = detailed.participants
          .filter((p) => p.admin === 'admin' || p.admin === 'superadmin')
          .map((p) => p.id)
          .filter(Boolean);
        const isTagAdmin = parsed.name === 'tagadmin' || parsed.name === 'adminlist';
        const isHideTag = parsed.name === 'hidetag';
        const targets = isTagAdmin ? adminIds : allIds;
        if (targets.length === 0) {
          await sendReply('⚠️ Daftar anggota/admin grup belum tersedia dari server WhatsApp.');
        } else {
          const customNote = parsed.argsText.trim();
          const body = isHideTag
            ? customNote || '📢 Perhatian seluruh anggota grup.'
            : `${isTagAdmin ? '🛡️ *Daftar Admin Grup*' : '📢 *Tag Semua Anggota*'}${customNote ? `\n${customNote}` : ''}\n\n${targets.map((j) => `@${j.split('@')[0]?.split(':')[0] ?? 'user'}`).join(' ')}`;
          await sendReply(body, targets);
          this.groupAutomation.recordActivityEvent({
            groupJid: remoteJid,
            type: 'COMMAND',
            actorLabel: senderName,
            detail: `${parsed.prefix}${parsed.name} (${targets.length} target)`,
          });
          succeeded = true;
        }
      } else if (parsed.name === 'groupinfo' || parsed.name === 'infogrup') {
        const adminCount = detailed.participants.filter(
          (p) => p.admin === 'admin' || p.admin === 'superadmin'
        ).length;
        const lines = [
          `ℹ️ *Info Grup: ${detailed.subject || detailed.groupId}*`,
          `• ID Grup: \`${detailed.groupId}\``,
          `• Anggota: *${detailed.participants.length}* (Admin: *${adminCount}*)`,
          `• Status Grup: ${detailed.announce === true ? '🔒 Terkunci (Admin saja)' : detailed.announce === false ? '🔓 Terbuka' : 'Normal'}`,
          `• Bot Admin: ${botIsAdmin ? 'Ya' : 'Tidak'}`,
          detailed.desc ? `\n📝 *Deskripsi:*\n${detailed.desc.slice(0, 600)}` : '',
        ]
          .filter(Boolean)
          .join('\n');
        await sendReply(lines);
        succeeded = true;
      } else if (parsed.name === 'promote' || parsed.name === 'demote') {
        const targets = extractTargets();
        if (targets.length === 0) {
          await sendReply(
            `Format: *${parsed.prefix}${parsed.name} @anggota* atau reply pesan anggota target.`
          );
        } else {
          if (parsed.name === 'demote') {
            for (const t of targets) {
              const tMeta = getParticipantMetadataInfo(detailed.participants, [t]);
              if (tMeta.isOwner) {
                throw new Error('Tidak dapat menurunkan pemilik utama (superadmin) grup.');
              }
              if (botMeta.participantId && areJidsSameUser(t, botMeta.participantId)) {
                throw new Error('Bot tidak dapat melakukan demote terhadap dirinya sendiri.');
              }
            }
          }
          await sock.groupParticipantsUpdate(
            remoteJid,
            targets,
            parsed.name === 'promote' ? 'promote' : 'demote'
          );
          this.groupAdminCache.delete(canonicalizeGroupId(remoteJid) || remoteJid);
          await sendReply(
            `✅ *${parsed.name === 'promote' ? 'Promote' : 'Demote'}* berhasil untuk ${targets.map((j) => `@${j.split('@')[0]?.split(':')[0]}`).join(', ')}.`,
            targets
          );
          this.groupAutomation.recordActivityEvent({
            groupJid: remoteJid,
            type: 'COMMAND',
            actorLabel: senderName,
            detail: `${parsed.prefix}${parsed.name} pada ${targets.length} anggota`,
          });
          succeeded = true;
        }
      } else if (parsed.name === 'resetlink' || parsed.name === 'linkgrup') {
        if (parsed.name === 'linkgrup') {
          if (!botIsAdmin) {
            throw new Error('Akun bot harus menjadi admin grup untuk mengambil kode undangan.');
          }
          const code = await sock.groupInviteCode(remoteJid);
          await sendReply(`🔗 *Link Undangan Grup:*\nhttps://chat.whatsapp.com/${code}`);
        } else {
          const code = await sock.groupRevokeInvite(remoteJid);
          await sendReply(`🔄 *Link Undangan Grup Direset!*\nLink baru: https://chat.whatsapp.com/${code}`);
          this.groupAutomation.recordActivityEvent({
            groupJid: remoteJid,
            type: 'COMMAND',
            actorLabel: senderName,
            detail: 'Link undangan grup direset',
          });
        }
        succeeded = true;
      } else if (parsed.name === 'setname') {
        const subject = parsed.argsText.trim();
        if (!subject) {
          await sendReply(`Format: *${parsed.prefix}setname Nama Grup Baru*`);
        } else {
          if (detailed.restrict && !botIsAdmin) {
            throw new Error('Pengaturan grup membatasi edit info; bot harus admin grup.');
          }
          await sock.groupUpdateSubject(remoteJid, subject);
          await sendReply(`✅ Nama grup diubah menjadi: *${subject}*`);
          this.groupAutomation.recordActivityEvent({
            groupJid: remoteJid,
            type: 'COMMAND',
            actorLabel: senderName,
            detail: `Nama grup diubah menjadi "${subject}"`,
          });
          succeeded = true;
        }
      } else if (parsed.name === 'setdesc') {
        const descArg = parsed.argsText.trim();
        if (!descArg) {
          await sendReply(`Format: *${parsed.prefix}setdesc Teks deskripsi baru* (atau *${parsed.prefix}setdesc clear*)`);
        } else {
          if (detailed.restrict && !botIsAdmin) {
            throw new Error('Pengaturan grup membatasi edit info; bot harus admin grup.');
          }
          const nextDesc = descArg.toLowerCase() === 'clear' ? '' : descArg;
          await sock.groupUpdateDescription(remoteJid, nextDesc);
          await sendReply(nextDesc ? '✅ Deskripsi grup berhasil diperbarui.' : '✅ Deskripsi grup dikosongkan.');
          this.groupAutomation.recordActivityEvent({
            groupJid: remoteJid,
            type: 'COMMAND',
            actorLabel: senderName,
            detail: nextDesc ? 'Deskripsi grup diperbarui' : 'Deskripsi grup dihapus',
          });
          succeeded = true;
        }
      } else if (parsed.name === 'poll' || parsed.name === 'polling') {
        const rawParts = parsed.argsText.split('|').map((s) => s.trim()).filter(Boolean);
        const multiSelect = rawParts.some((p) => p.toLowerCase() === '--multi');
        const cleanParts = rawParts.filter((p) => p.toLowerCase() !== '--multi');
        if (cleanParts.length < 3) {
          await sendReply(
            `Format: *${parsed.prefix}poll Pertanyaan | Opsi 1 | Opsi 2 [| Opsi 3] [| --multi]*`
          );
        } else {
          await this.groupAutomation.sendNativePoll(
            sock,
            remoteJid,
            cleanParts[0],
            cleanParts.slice(1),
            multiSelect,
            (id) => this.commandHandler.rememberBotSentId(id)
          );
          this.stats = { ...this.stats, messagesOut: (this.stats.messagesOut ?? 0) + 1 };
          this.emitStatusUpdate();
          succeeded = true;
        }
      } else if (parsed.name === 'pin' || parsed.name === 'unpin') {
        if (!ctxInfo?.stanzaId) {
          await sendReply(`Reply pesan yang ingin di-${parsed.name}, lalu ketik *${parsed.prefix}${parsed.name}*.`);
        } else {
          const targetKey = {
            remoteJid,
            id: ctxInfo.stanzaId,
            fromMe: Boolean(
              ctxInfo.participant && ownIds.some((oid) => areJidsSameUser(ctxInfo.participant!, oid))
            ),
            participant: ctxInfo.participant || undefined,
          };
          await this.groupAutomation.sendPinInChat(
            sock,
            remoteJid,
            targetKey,
            parsed.name === 'pin' ? 'PIN' : 'UNPIN',
            168,
            (id) => this.commandHandler.rememberBotSentId(id)
          );
          await sendReply(
            parsed.name === 'pin'
              ? '📌 Permintaan sematkan pesan telah dikirim.'
              : '📍 Permintaan lepas sematan pesan telah dikirim.'
          );
          succeeded = true;
        }
      } else if (parsed.name === 'warn') {
        const targets = extractTargets();
        if (targets.length === 0) {
          await sendReply(`Format: *${parsed.prefix}warn @anggota [alasan]* atau reply pesan anggota target.`);
        } else {
          const reason =
            parsed.argsText
              .replace(/@\S+/g, '')
              .replace(/\b\d{7,16}\b/g, '')
              .trim() || 'Pelanggaran aturan grup';
          const cfg = this.groupAutomation.resolveEffectiveConfig(remoteJid);
          for (const t of targets) {
            const tMeta = getParticipantMetadataInfo(detailed.participants, [t]);
            if (tMeta.isAdmin && cfg.exemptGroupAdmins) {
              await sendReply(`ℹ️ Anggota target adalah Admin Grup (dikecualikan dari peringatan).`);
              continue;
            }
            const res = this.groupAutomation.addWarning({
              groupJid: remoteJid,
              participantJid: t,
              reason,
              action: 'MANUAL_WARN',
            });
            const mentionLabel = t.split('@')[0]?.split(':')[0] ?? 'Anggota';
            if (res.reachedMax && cfg.warningAutoKick && botIsAdmin) {
              await sendReply(
                `⛔ *@${mentionLabel}* mencapai batas peringatan (*${res.entry.count}/${res.maxWarnings}*) karena *${reason}* dan dikeluarkan dari grup.`,
                [t]
              );
              await sock.groupParticipantsUpdate(remoteJid, [t], 'remove');
              this.groupAutomation.resetWarnings(remoteJid, t);
              this.stats = { ...this.stats, groupKicks: (this.stats.groupKicks ?? 0) + 1 };
              this.emitStatusUpdate();
            } else {
              await sendReply(
                `⚠️ Peringatan *${res.entry.count}/${res.maxWarnings}* diberikan kepada *@${mentionLabel}*.\nAlasan: ${reason}`,
                [t]
              );
            }
          }
          succeeded = true;
        }
      } else if (parsed.name === 'resetwarn') {
        const targets = extractTargets();
        if (targets.length > 0) {
          let totalCleared = 0;
          for (const t of targets) {
            totalCleared += this.resetGroupWarning(remoteJid, t).cleared;
          }
          await sendReply(
            `✅ Peringatan direset untuk ${targets.map((j) => `@${j.split('@')[0]?.split(':')[0]}`).join(', ')} (${totalCleared} catatan).`,
            targets
          );
        } else {
          const res = this.resetGroupWarning(remoteJid);
          await sendReply(`✅ Semua peringatan di grup ini direset (${res.cleared} catatan dibersihkan).`);
        }
        this.groupAutomation.recordActivityEvent({
          groupJid: remoteJid,
          type: 'COMMAND',
          actorLabel: senderName,
          detail: 'Reset peringatan grup',
        });
        succeeded = true;
      } else if (
        parsed.name === 'lock' ||
        parsed.name === 'tutupgrup' ||
        parsed.name === 'unlock' ||
        parsed.name === 'bukagrup'
      ) {
        const mode = parsed.name === 'lock' || parsed.name === 'tutupgrup' ? 'close' : 'open';
        await this.setGroupAnnouncementMode(remoteJid, mode);
        this.groupAutomation.recordActivityEvent({
          groupJid: remoteJid,
          type: 'COMMAND',
          actorLabel: senderName,
          detail: mode === 'close' ? 'Grup dikunci (hanya admin)' : 'Grup dibuka',
        });
        succeeded = true;
      } else if (parsed.name === 'chatbackup') {
        const argLower = parsed.argsText.trim().toLowerCase();
        const confirmed = argLower.includes('setuju') || argLower.includes('confirm');
        if (!confirmed) {
          await sendReply(
            [
              '💾 *ChatBackup Lokal Grup (Butuh Persetujuan)*',
              'Batasan jujur WhatsApp/Baileys: ekspor hanya berisi metadata grup, statistik, dan pesan yang sempat terekam saat bot aktif (tersimpan lokal, tidak diunggah keluar).',
              `Ketik *${parsed.prefix}chatbackup setuju* (atau *${parsed.prefix}chatbackup setuju txt*) untuk membuat file backup lokal sekarang, atau gunakan Dashboard -> Pusat Manajemen Grup -> Analitik & Backup.`,
            ].join('\n')
          );
        } else {
          const format = argLower.includes('txt') ? 'txt' : 'json';
          const out = this.groupAutomation.exportLocalChatBackup({
            groupJid: remoteJid,
            groupSubject: detailed.subject || undefined,
            consentConfirmed: true,
            format,
          });
          const destJid = resolveOwnerPrivateChatJid(sock) || remoteJid;
          const sentDoc = await withScopedBaileysTempWorkspace(
            { feature: 'chatbackup-document-upload', botId: this.botId },
            async () =>
              await sock.sendMessage(destJid, {
                document: Buffer.from(
                  typeof out.content === 'string' ? out.content : JSON.stringify(out.content, null, 2),
                  'utf8'
                ),
                fileName: out.fileName,
                mimetype: out.mimeType,
                caption: `💾 Local ChatBackup (${detailed.subject || remoteJid}) · ${out.messageCount} pesan terekam.\n${out.honestScopeNote}`,
              })
          );
          this.commandHandler.rememberBotSentId(sentDoc?.key?.id);
          if (destJid !== remoteJid) {
            await sendReply(`✅ Backup lokal grup (*${out.messageCount}* pesan) dikirim ke chat pribadi Owner.`);
          }
          succeeded = true;
        }
      }
    } catch (err) {
      const reason = sanitizeLogText(
        err instanceof Error ? err.message : 'Gagal menjalankan perintah grup'
      );
      await sendReply(`⚠️ Gagal menjalankan *${parsed.prefix}${parsed.name}*: ${reason}`);
    }

    if (succeeded && msg.key.id && this.groupAutomation.shouldAutoDeleteCommand(featureId, remoteJid) && botIsAdmin) {
      await sock.sendMessage(remoteJid, { delete: msg.key }).catch(() => undefined);
    }

    if (succeeded) {
      this.groupAutomation.recordExternalAudit({
        source: 'WHATSAPP_COMMAND',
        actor: senderName || access.senderDigits || 'WA User',
        scope: 'GROUP',
        targetGroupJid: remoteJid,
        actionType: `CMD_${parsed.name.toUpperCase()}`,
        summary: `Perintah WhatsApp ${parsed.prefix}${parsed.name} dijalankan (${featureId}).`,
        after: { command: parsed.name, featureId },
        status: 'SUCCESS',
      });
    }

    recordCommandLatency('COMMAND_LIGHT', `${parsed.prefix}${parsed.name}`);
    return true;
  }
}
