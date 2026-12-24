export type BotLanguage = 'id' | 'en';

export type BotConnectionState =
  | 'DISCONNECTED'
  | 'CONNECTING'
  | 'QR_REQUIRED'
  | 'PAIRING_CODE_REQUIRED'
  | 'CONNECTED'
  | 'RECONNECTING'
  | 'NETWORK_OFFLINE'
  | 'LOGGED_OUT'
  | 'ERROR';

export type ConnectionNetworkState =
  | 'UNKNOWN'
  | 'ONLINE_WIFI'
  | 'ONLINE_CELLULAR'
  | 'ONLINE_OTHER'
  | 'OFFLINE';

export type ConnectionSessionState =
  | 'NONE'
  | 'UNREGISTERED'
  | 'VALID'
  | 'INVALID_LOGGED_OUT';

export type UnifiedConnectionState =
  | 'STOPPED'
  | 'STARTING'
  | 'SESSION_RESTORING'
  | 'NETWORK_OFFLINE'
  | 'CONNECTING'
  | 'CONNECTED'
  | 'RECONNECTING'
  | 'SESSION_INVALID'
  | 'RECOVERY_FAILED'
  | 'ERROR';

export type BotDesiredState = 'STARTED' | 'STOPPED';

export type BotRuntimeLifecycleState =
  | 'STOPPED'
  | 'STARTING'
  | 'RUNNING'
  | 'RECONNECTING'
  | 'ERROR';

export type AuthSessionStatus =
  | 'AUTH_SESSION_MISSING'
  | 'AUTH_SESSION_PRESENT'
  | 'AUTH_SESSION_VALID'
  | 'AUTH_SESSION_INVALID'
  | 'AUTH_SESSION_RESTORING';

export type DetailedRuntimeState =
  | 'idle'
  | 'initializing'
  | 'waiting_qr'
  | 'qr_received'
  | 'waiting_pairing_code'
  | 'pairing_code_received'
  | 'connecting'
  | 'connected'
  | 'disconnected'
  | 'logged_out'
  | 'error';

export type QrLifecycleStatus =
  | 'none'
  | 'available'
  | 'waiting_scan'
  | 'refreshed'
  | 'expired'
  | 'connected'
  | 'failed';

export type PairingMode = 'QR' | 'PAIRING_CODE';

export type PostStoryMediaType = 'TEXT' | 'IMAGE' | 'VIDEO' | 'AUDIO';

export type BotLogSeverity = 'INFO' | 'SUCCESS' | 'WARN' | 'ERROR';

export type BotLogCategory =
  | 'CONNECTION'
  | 'STORY'
  | 'CALL'
  | 'GROUP'
  | 'VIEW_ONCE'
  | 'ANTI_DELETE'
  | 'ANTI_EDIT'
  | 'PRIORITY'
  | 'STICKER'
  | 'PLUGIN'
  | 'COMMAND'
  | 'POST_STORY'
  | 'CONTACTS'
  | 'AUTOMATION'
  | 'SCHEDULER'
  | 'QR_PDF'
  | 'WEBHOOK'
  | 'SECURITY'
  | 'BACKUP'
  | 'AI'
  | 'STORE'
  | 'PAYMENT'
  | 'NEWSLETTER'
  | 'SYSTEM';

export type ForwardTargetMode = 'OWNER' | 'NUMBER' | 'GROUP';

export type BotAccessMode = 'SELF' | 'PUBLIC';

export type BatteryMode = 'BALANCED' | 'BATTERY_SAVER' | 'PERFORMANCE';

export type CommandTriggerMode = 'PREFIX_OPTIONAL' | 'PREFIX_REQUIRED';

export type ReconnectRecoveryStatus =
  | 'IDLE'
  | 'RESTORING_SESSION'
  | 'RECONNECTING'
  | 'WAITING_NETWORK'
  | 'RECOVERED'
  | 'EXHAUSTED'
  | 'STOPPED';

export type WhatsAppPrivacyAudience =
  | 'all'
  | 'contacts'
  | 'contact_blacklist'
  | 'none';

export type WhatsAppOnlinePrivacyAudience = 'all' | 'match_last_seen';

export type WhatsAppReadReceiptsPrivacy = 'all' | 'none';

export interface WhatsAppPrivacySettings {
  markOnlineOnConnect: boolean;
  lastSeenPrivacy: WhatsAppPrivacyAudience;
  onlinePrivacy: WhatsAppOnlinePrivacyAudience;
  readReceiptsPrivacy: WhatsAppReadReceiptsPrivacy;
  profilePicturePrivacy: WhatsAppPrivacyAudience;
  statusPrivacy: WhatsAppPrivacyAudience;
}

export interface WhatsAppPrivacySyncSettingResult {
  key: keyof WhatsAppPrivacySettings;
  supportedByProtocol: boolean;
  appliedToWhatsApp: boolean;
  value: string | boolean;
  note: string;
}

export interface WhatsAppPrivacyStatusSnapshot {
  settings: WhatsAppPrivacySettings;
  remoteServerSettings: {
    lastSeen: string | null;
    online: string | null;
    readReceipts: string | null;
    profilePicture: string | null;
    status: string | null;
    fetchedAtMs: number | null;
  };
  connected: boolean;
  pendingSyncToServer: boolean;
  lastSyncedAtMs: number | null;
  lastSyncError: string | null;
  deliveryReceiptLimitationNote: string;
  results?: WhatsAppPrivacySyncSettingResult[];
}

export type ThermalState = 'NORMAL' | 'MODERATE' | 'HIGH' | 'CRITICAL';

export type AndroidThermalStatus =
  | 'NONE'
  | 'LIGHT'
  | 'MODERATE'
  | 'SEVERE'
  | 'CRITICAL'
  | 'EMERGENCY'
  | 'SHUTDOWN'
  | 'UNKNOWN';

export interface RuntimePowerThermalSnapshot {
  batteryMode: BatteryMode;
  thermalState: ThermalState;
  thermalThrottled: boolean;
  nonEssentialPaused: boolean;
  schedulerIntervalMs: number;
  effectiveConcurrency: {
    story: number;
    media: number;
    background: number;
    aiReply: number;
  };
  deferredBackgroundTasks: number;
  deferredStoryDownloads: number;
  lastBatteryPercent: number | null;
  lastTemperatureC: number | null;
  isCharging: boolean | null;
  androidThermalStatus: AndroidThermalStatus;
  lastTransitionAtMs: number;
  reason: string;
  backpressureLevel?: RuntimeBackpressureLevel;
  backpressurePaused?: boolean;
}

export interface AutoReadStoryConfig {
  autoReadStatus: boolean;
  autoLikeStatus: boolean;
  downloadMediaStatus: boolean;
  sensorNomor: boolean;
  antiTelpon: boolean;
  autoKickStory: boolean;
  viewOnce: boolean;
  antiDeleteMessage?: boolean;
  antiEditMessage?: boolean;
  autoFollowChannel?: boolean;
  accessMode?: BotAccessMode;
  batteryMode?: BatteryMode;
  language: BotLanguage;
  emojis: string[];
  blackList: string[];
  whiteList: string[];
  priorityNumbers?: string[];
  forwardTargetMode?: ForwardTargetMode;
  forwardTargetJid?: string;
  commandPrefixes?: string[];
  commandTriggerMode?: CommandTriggerMode;
  customCommandPrefix?: string;
  commandCaseInsensitive?: boolean;
  privacySettings?: WhatsAppPrivacySettings;
  downloadFolder?: string;
  reconnectNotifyOwnerEnabled?: boolean;
  reconnectNotifyOwnerNumber?: string;
  reconnectNotifyDeveloperEnabled?: boolean;
  reconnectNotifyDeveloperNumber?: string;
  additionalOwnerNumbers?: AdditionalOwnerRecipient[];
  nativeInteractiveEnabled?: boolean;
  nativeInteractivePolicyVersion?: number;
  nativePollMenuEnabled?: boolean;
  nativeQuickReplyTestEnabled?: boolean;
  locationRequired?: boolean;
  locationOptInEnabled?: boolean;
}

export interface ConfigDiagnosticsInfo {
  botId: string;
  nativeQuickReplyTestEnabled: boolean;
  nativeInteractiveEnabled: boolean;
  configSource: string;
  lastUpdateChannel: string;
  configFileLabel: string;
  lastSyncedAtMs: number;
  reloadedFromDiskOnSync: boolean;
  lastConfigUpdatedAtMs: number;
  connected: boolean;
  restartRequired: boolean;
}

export interface AdditionalOwnerRecipient {
  id: string;
  number: string;
  label?: string;
  enabled: boolean;
  createdAtMs: number;
  updatedAtMs?: number;
}

export interface BotLogEntry {
  id: string;
  timestampMs: number;
  severity: BotLogSeverity;
  category: BotLogCategory;
  message: string;
  botId?: string;
  botLabel?: string;
}

export interface SyncedContact {
  jid: string;
  phoneNumber: string;
  name: string;
  notify?: string;
  lastSyncedAtMs: number;
}

export interface CapturedStatusMedia {
  id: string;
  senderJid: string;
  senderName: string;
  kind: 'IMAGE' | 'VIDEO' | 'AUDIO';
  source: 'STATUS_STORY' | 'VIEW_ONCE';
  fileName: string;
  mimeType: string;
  sizeLabel: string;
  caption?: string;
  capturedAtMs: number;
  originalTimestampMs?: number | null;
  localRelativePath: string;
  forwardedToOwner?: boolean;
}

export type ContactFilterGroup =
  | 'ALL'
  | 'NAMED'
  | 'UNNAMED'
  | 'PRIORITY'
  | 'WHITELIST'
  | 'BLACKLIST';

export interface ContactLetterCount {
  letter: string;
  count: number;
}

export interface PaginatedContactsQuery {
  limit?: number;
  offset?: number;
  q?: string;
  group?: ContactFilterGroup;
  letter?: string;
}

export interface PaginatedContactsResponse {
  items: SyncedContact[];
  total: number;
  filteredTotal: number;
  limit: number;
  offset: number;
  hasMore: boolean;
  nextOffset: number | null;
  counts: {
    all: number;
    named: number;
    unnamed: number;
    priority: number;
    whitelist: number;
    blacklist: number;
  };
  letters: ContactLetterCount[];
}

export type MediaFilterKind = 'ALL' | 'IMAGE' | 'VIDEO' | 'AUDIO' | 'DOCUMENT' | 'OTHER';
export type MediaFilterSource = 'ALL' | 'STATUS_STORY' | 'VIEW_ONCE';

export interface PaginatedMediaQuery {
  limit?: number;
  offset?: number;
  q?: string;
  kind?: MediaFilterKind;
  source?: MediaFilterSource;
}

export interface PaginatedMediaResponse {
  items: CapturedStatusMedia[];
  total: number;
  filteredTotal: number;
  limit: number;
  offset: number;
  hasMore: boolean;
  nextOffset: number | null;
  kindCounts: Record<string, number>;
  availableKinds: string[];
  sourceCounts: Record<string, number>;
}

export interface PostStoryPayload {
  type: PostStoryMediaType;
  text: string;
  backgroundColor?: string;
  mediaFileName?: string;
  mediaMimeType?: string;
  mediaPreviewUrl?: string;
  mediaBase64?: string;
  targetNumbers: string[];
}

export interface PostStoryResult {
  accepted: boolean;
  isMock: boolean;
  commandPreview: string;
  message: string;
}

export interface BotActivityStats {
  storiesRead: number;
  storiesLiked: number;
  mediaDownloaded: number;
  viewOnceCaptured: number;
  callsRejected: number;
  groupKicks: number;
  storiesPosted: number;
  deletedCaptured?: number;
  editedCaptured?: number;
  priorityForwarded?: number;
  stickersCreated?: number;
  autoRepliesSent?: number;
  scheduledExecuted?: number;
  workflowsExecuted?: number;
  qrGenerated?: number;
  pdfGenerated?: number;
  webhooksDispatched?: number;
  keywordAlertsTriggered?: number;
  messagesIn?: number;
  messagesOut?: number;
}

export interface BotRuntimeInfo {
  botId?: string;
  botLabel?: string;
  botEnabled?: boolean;
  isMock: boolean;
  runtimeLabel: string;
  runtimeEnvironment?: 'NODE_BACKEND' | 'ANDROID_NATIVE' | 'MOCK_PREVIEW';
  baileysVersion?: string;
  cuyaraCoreVersion?: string;
  sourceRepository: string;
  connectionState: BotConnectionState;
  unifiedConnectionState?: UnifiedConnectionState;
  sessionState?: ConnectionSessionState;
  networkState?: ConnectionNetworkState;
  networkOnline?: boolean | null;
  networkTransport?: string | null;
  desiredState?: BotDesiredState;
  stoppedByUser?: boolean;
  authSessionStatus?: AuthSessionStatus;
  runtimeState?: BotRuntimeLifecycleState;
  botOperational?: boolean;
  messageListenerAttached?: boolean;
  operationalReadyAtMs?: number | null;
  runtimeInstanceId?: string;
  reconnectAttempts?: number;
  maxReconnectAttempts?: number;
  reconnectRecoveryStatus?: ReconnectRecoveryStatus;
  currentRetryDelayMs?: number | null;
  nextRetryAtMs?: number | null;
  recoveryResult?: string | null;
  lastReconnectReason?: string | null;
  lastDisconnectedAtMs?: number | null;
  lastRecoveredAtMs?: number | null;
  detailedState?: DetailedRuntimeState;
  qrStatus?: QrLifecycleStatus;
  qrUpdatedAtMs?: number | null;
  qrExpiresAtMs?: number | null;
  connectedSinceMs?: number | null;
  uptimeMs?: number;
  connectedPhone: string | null;
  connectedName: string | null;
  connectedJid: string | null;
  sessionExists: boolean;
  sessionPersisted?: boolean;
  sessionRegistered?: boolean;
  authStorageReadable?: boolean;
  authStorageWritable?: boolean;
  authFilesCount?: number;
  lastAuthSaveAtMs?: number | null;
  backupRecoveryStatus?: 'NONE' | 'STANDBY' | 'RESTORED_FROM_BACKUP' | 'CORRUPT';
  lastSuccessfulConnectionAtMs?: number | null;
  lastDisconnectReason?: string | null;
  autoStartEnabled?: boolean;
  bootRecoveryStatus?: string;
  lastRecoveryCause?: 'Auto Reconnect' | 'App Restart' | 'Device Reboot' | null;
  notificationDeliveryStatus?: ReconnectNotificationDeliveryStatus;
  sessionDirectory: string;
  lastQrData: string | null;
  lastPairingCode: string | null;
  lastUpdatedAtMs: number;
  lastError: string | null;
  stats: BotActivityStats;
  powerThermal?: RuntimePowerThermalSnapshot;
  latencySummary?: {
    totalSamples: number;
    avgLatencyMs: number;
    maxLatencyMs: number;
    slowHandlersCount: number;
  };
  queueSummary?: {
    storyPending: number;
    mediaPending: number;
    backgroundPending: number;
    aiReplyPending: number;
  };
  privacySummary?: {
    markOnlineOnConnect: boolean;
    readReceiptsPrivacy: WhatsAppReadReceiptsPrivacy;
    lastSeenPrivacy: WhatsAppPrivacyAudience;
    onlinePrivacy: WhatsAppOnlinePrivacyAudience;
  };
  connectionHistory?: ConnectionHistoryEvent[];
}

export interface ReconnectNotificationRecipientResult {
  role: 'OWNER' | 'DEVELOPER' | 'ADDITIONAL_OWNER';
  targetMasked: string;
  enabled: boolean;
  status: 'IDLE' | 'SENT' | 'SKIPPED' | 'FAILED';
  attempts: number;
  sentAtMs: number | null;
  error: string | null;
}

export interface ReconnectNotificationDeliveryStatus {
  status: 'IDLE' | 'SENT' | 'PARTIAL' | 'FAILED' | 'SKIPPED';
  eventType?: 'INITIAL_CONNECT' | 'RECONNECT' | 'PAIRING_ACTIVATION' | null;
  lastAttemptAtMs: number | null;
  lastSuccessAtMs: number | null;
  recoveryCause: 'Auto Reconnect' | 'App Restart' | 'Device Reboot' | null;
  recoveryEventKey: string | null;
  ownerStatus: ReconnectNotificationRecipientResult;
  developerStatus: ReconnectNotificationRecipientResult;
  additionalOwnerResults?: ReconnectNotificationRecipientResult[];
  lastError: string | null;
}

export interface CommandExecutionResult {
  ok: boolean;
  command: string;
  output: string;
}

export type ServerAutoResponderMatchMode = 'EXACT' | 'STARTS_WITH' | 'CONTAINS' | 'REGEX';

export interface ServerAutoResponderRule {
  id: string;
  name: string;
  matchMode: ServerAutoResponderMatchMode;
  pattern: string;
  caseSensitive: boolean;
  replyText: string;
  cooldownSeconds: number;
  ignoreGroups: boolean;
  enabled: boolean;
  hitCount: number;
  lastTriggeredAtMs: number | null;
}

export type ScheduleRecurrence = 'NONE' | 'DAILY' | 'WEEKLY' | 'INTERVAL';
export type ScheduleTaskStatus = 'ACTIVE' | 'PENDING' | 'PAUSED' | 'SENT' | 'EXPIRED' | 'FAILED';

export interface ServerScheduledTask {
  id: string;
  title: string;
  targetJid: string;
  messagePayload: string;
  intervalMinutes: number;
  quietHoursEnabled: boolean;
  quietStart: string;
  quietEnd: string;
  enabled: boolean;
  lastExecutedAtMs: number | null;
  lastResultNote: string | null;
  scheduleKind?: 'ONE_TIME' | 'RECURRING';
  scheduledAtMs?: number | null;
  timezone?: string;
  recurrence?: ScheduleRecurrence;
  mediaRelativePath?: string | null;
  mediaMimeType?: string | null;
  mediaFileName?: string | null;
  mediaKind?: 'IMAGE' | 'VIDEO' | 'AUDIO' | 'DOCUMENT' | null;
  paused?: boolean;
  status?: ScheduleTaskStatus;
  retryCount?: number;
  maxRetries?: number;
  daysOfWeek?: number[];
}

export interface ScheduledDeliveryHistoryEntry {
  id: string;
  taskId: string;
  taskTitle: string;
  targetJid: string;
  status: 'SENT' | 'FAILED' | 'EXPIRED';
  detail: string;
  executedAtMs: number;
}

export interface ServerPluginSnapshot {
  autoResponders: ServerAutoResponderRule[];
  scheduledTasks: ServerScheduledTask[];
  scheduleHistory?: ScheduledDeliveryHistoryEntry[];
}

export type PluginCategory =
  | 'CORE'
  | 'STORY'
  | 'SECURITY'
  | 'MEDIA'
  | 'AUTOMATION'
  | 'GROUP'
  | 'INTEGRATION'
  | 'AI'
  | 'CUSTOM';

export type PluginLifecycleStatus = 'ACTIVE' | 'DISABLED' | 'ERROR' | 'INCOMPATIBLE';

export type PluginTrustLevel =
  | 'BUILTIN'
  | 'BUNDLED_VERIFIED'
  | 'STORE_CATALOG_VERIFIED'
  | 'OWNER_APPROVED'
  | 'UNTRUSTED';

export interface PluginConfigBackupSnapshot {
  id: string;
  pluginId: string;
  pluginName: string;
  version: string;
  reason: string;
  createdAtMs: number;
  config: Record<string, unknown>;
}

export interface PluginRuntimeRecord {
  id: string;
  name: string;
  displayName?: string;
  version: string;
  description: string;
  developer: string;
  author?: string;
  category: PluginCategory;
  icon: string;
  minCuyaraVersion: string;
  compatibility?: string;
  dependencies: string[];
  commands: string[];
  permissions: string[];
  enabled: boolean;
  isBuiltIn: boolean;
  requiresRestart: boolean;
  status: PluginLifecycleStatus;
  trustLevel?: PluginTrustLevel;
  codeSha256?: string;
  lastError: string | null;
  errorCount: number;
  config: Record<string, unknown>;
  configSchema?: Record<
    string,
    {
      type?: 'string' | 'number' | 'boolean' | 'json';
      label?: string;
      description?: string;
      default?: unknown;
    }
  >;
  sourcePath?: string;
  readme?: string;
  pluginFormat?: 'ESM' | 'CJS_LEGACY';
  pluginSourceType?: 'DIRECTORY' | 'SINGLE_FILE';
  access?: 'PUBLIC' | 'OWNER';
  recentLogs?: Array<{ timestampMs: number; level: string; message: string }>;
  execCount?: number;
  timeoutCount?: number;
  avgDurationMs?: number;
  maxDurationMs?: number;
  lastExecutedAtMs?: number | null;
  executionTimeoutMs?: number;
  permissionsEnforced?: boolean;
  compatibilityOk?: boolean;
  compatibilityIssues?: string[];
}

export interface PluginHistoryEntry {
  id: string;
  pluginId: string;
  action:
    | 'ENABLED'
    | 'DISABLED'
    | 'INSTALLED'
    | 'UPDATED'
    | 'CONFIG_CHANGED'
    | 'CONFIG_ROLLBACK'
    | 'TRUST_APPROVED'
    | 'TRUST_BLOCKED'
    | 'ERROR'
    | 'TIMEOUT'
    | 'COMPATIBILITY_WARN'
    | 'RELOADED'
    | 'REMOVED';
  detail: string;
  timestampMs: number;
}

export interface PluginRegistrySnapshot {
  coreVersion: string;
  plugins: PluginRuntimeRecord[];
  history: PluginHistoryEntry[];
  configBackups?: PluginConfigBackupSnapshot[];
  initializationStatus?: 'IDLE' | 'INITIALIZING' | 'READY' | 'DEGRADED';
  lastInitializedAtMs?: number | null;
  initDurationMs?: number | null;
  lastInitError?: string | null;
}

export interface PriorityContactEntry {
  phoneNumber: string;
  alias: string;
  enabled: boolean;
  forwardPersonalChat: boolean;
  forwardStory: boolean;
  forwardAntiDelete: boolean;
  forwardAntiEdit: boolean;
  mediaOnly: boolean;
  updatedAtMs: number;
}

export interface ForwardTargetEndpoint {
  mode: ForwardTargetMode;
  targetJid: string;
  label?: string;
}

export interface ForwardingRule {
  id: string;
  scope: 'PLUGIN' | 'CONTACT' | 'CATEGORY';
  key: string;
  mode: ForwardTargetMode;
  targetJid: string;
  extraTargets?: ForwardTargetEndpoint[];
  enabled: boolean;
  updatedAtMs: number;
}

export interface ForwardingDeliveryLog {
  id: string;
  sourcePlugin: string;
  category: string;
  senderLabel: string;
  targetMode: ForwardTargetMode;
  targetJid: string;
  status: 'DELIVERED' | 'FAILED' | 'DEDUP_SKIPPED';
  detail: string;
  timestampMs: number;
}

export interface ForwardingSnapshot {
  defaultMode: ForwardTargetMode;
  defaultTargetJid: string;
  rules: ForwardingRule[];
  history: ForwardingDeliveryLog[];
  deliveredCount?: number;
  failedCount?: number;
  dedupSuppressedCount?: number;
}

export interface PrivateForwardDestination {
  id: string;
  label: string;
  mode: ForwardTargetMode;
  targetJid: string;
  enabled: boolean;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface PrivateForwardMediaFilter {
  text: boolean;
  image: boolean;
  video: boolean;
  document: boolean;
  audio: boolean;
  voiceNote: boolean;
  sticker: boolean;
  location?: boolean;
  contact?: boolean;
  other?: boolean;
}

export type PrivateForwardContactRuleMode = 'INCLUDE' | 'EXCLUDE';

export interface PrivateForwardContactRule {
  id: string;
  label: string;
  groupLabel?: string;
  digits: string;
  mode: PrivateForwardContactRuleMode;
  enabled: boolean;
  destinationIds?: string[];
  createdAtMs: number;
  updatedAtMs: number;
}

export type PrivateForwardDeliveryStatus =
  | 'DELIVERED'
  | 'FALLBACK_TEXT'
  | 'FAILED'
  | 'SKIPPED_LOOP';

export interface PrivateForwardLogEntry {
  id: string;
  msgId: string;
  senderLabel: string;
  senderNumber: string;
  messageKind:
    | 'TEXT'
    | 'IMAGE'
    | 'VIDEO'
    | 'AUDIO'
    | 'VOICE_NOTE'
    | 'DOCUMENT'
    | 'STICKER'
    | 'LOCATION'
    | 'CONTACT'
    | 'OTHER';
  destinationId: string;
  destinationLabel: string;
  targetJid: string;
  status: PrivateForwardDeliveryStatus;
  detail: string;
  ruleId?: string;
  ruleName?: string;
  errorMessage?: string;
  timestampMs: number;
}

export interface PrivateForwarderSnapshot {
  botId: string;
  botLabel: string;
  enabled: boolean;
  includeAllContacts?: boolean;
  includeCaption?: boolean;
  includeMetadata?: boolean;
  destinations: PrivateForwardDestination[];
  contactRules?: PrivateForwardContactRule[];
  mediaFilter: PrivateForwardMediaFilter;
  excludedDigits: string[];
  logs: PrivateForwardLogEntry[];
  updatedAtMs: number;
}

export type AutomationTriggerType =
  | 'INCOMING_MESSAGE'
  | 'OUTGOING_MESSAGE'
  | 'PRIORITY_CONTACT'
  | 'STORY_DETECTED'
  | 'MEDIA_RECEIVED'
  | 'KEYWORD_MATCH'
  | 'MESSAGE_DELETED'
  | 'MESSAGE_EDITED'
  | 'SCHEDULE_TICK'
  | 'GROUP_EVENT'
  | 'PLUGIN_EVENT'
  | 'BUSINESS_LOW_STOCK'
  | 'BUSINESS_ORDER_CREATED'
  | 'BUSINESS_PAYMENT_PAID';

export interface AutomationCondition {
  field: 'sender' | 'groupJid' | 'messageType' | 'keyword' | 'timeWindow' | 'isPriority' | 'pluginActive';
  operator: 'equals' | 'contains' | 'matches' | 'inRange' | 'isTrue';
  value: string;
}

export interface AutomationAction {
  type:
    | 'SEND_MESSAGE'
    | 'FORWARD_MESSAGE'
    | 'DOWNLOAD_MEDIA'
    | 'SAVE_MEDIA'
    | 'CREATE_NOTIFICATION'
    | 'RUN_PLUGIN'
    | 'RUN_AUTO_RESPONDER'
    | 'DELAY'
    | 'CREATE_FILE'
    | 'CALL_WEBHOOK';
  target?: string;
  template?: string;
  delayMs?: number;
  pluginId?: string;
  webhookId?: string;
}

export type AutomationConditionLogic = 'ALL' | 'ANY';

export interface AutomationWorkflowBranch {
  id: string;
  label: string;
  conditionLogic?: AutomationConditionLogic;
  conditions: AutomationCondition[];
  actions: AutomationAction[];
}

export interface AutomationWorkflow {
  id: string;
  name: string;
  description: string;
  enabled: boolean;
  trigger: AutomationTriggerType;
  conditionLogic?: AutomationConditionLogic;
  conditions: AutomationCondition[];
  actions: AutomationAction[];
  elseActions?: AutomationAction[];
  branches?: AutomationWorkflowBranch[];
  priority?: number;
  maxRetries?: number;
  retryDelayMs?: number;
  timeoutMs?: number;
  scheduleIntervalMinutes?: number;
  lastScheduledAtMs?: number | null;
  executionCount: number;
  lastExecutedAtMs: number | null;
  lastError: string | null;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface AutomationExecutionLog {
  id: string;
  workflowId: string;
  workflowName: string;
  trigger: AutomationTriggerType;
  status: 'SUCCESS' | 'SKIPPED' | 'FAILED';
  detail: string;
  correlationId?: string;
  branchTaken?: string;
  attempts?: number;
  durationMs?: number;
  timestampMs: number;
}

export interface AutomationSnapshot {
  workflows: AutomationWorkflow[];
  logs: AutomationExecutionLog[];
  queueSummary?: {
    pending: number;
    running: number;
    completed: number;
    failed: number;
  };
}

export type ImageHostingProviderId = 'zass-cdn' | 'custom';

export interface ImageHostingPublicSettings {
  providerId: ImageHostingProviderId;
  providerName: string;
  uploadUrl: string;
  fieldName: string;
  authHeaderName: string;
  authScheme: 'Bearer' | 'Raw';
  hasApiKey: boolean;
  maskedApiKey: string;
  keySource: 'ENCRYPTED_FILE' | 'ENV' | 'NONE';
  timeoutMs: number;
  maxRetries: number;
  maxFileSizeBytes: number;
  dedupTtlMs: number;
  cacheEntriesCount: number;
  updatedAtMs: number | null;
}

export interface QrGenerationRecord {
  id: string;
  kind: 'TEXT' | 'MEDIA_URL';
  contentPreview: string;
  targetUrl?: string;
  fileName: string;
  mimeType: string;
  sizeLabel: string;
  fgColor: string;
  bgColor: string;
  widthPx: number;
  createdAtMs: number;
  downloadUrl: string;
  originalFileName?: string;
  detectedFormat?: string;
  detectedMimeType?: string;
  mediaSizeBytes?: number;
  mediaSizeLabel?: string;
  hostingProvider?: string;
  hostedUrl?: string;
  hostedFileId?: string;
  deduplicated?: boolean;
  uploadStatus?: 'UPLOADED' | 'DEDUPLICATED' | 'FAILED' | 'NOT_APPLICABLE';
  qrGenerationStatus?: 'GENERATED' | 'FAILED';
}

export interface PdfGenerationRecord {
  id: string;
  title: string;
  fileName: string;
  pageSize: 'A4' | 'LETTER';
  orientation: 'PORTRAIT' | 'LANDSCAPE';
  marginPt: number;
  pageCount: number;
  sizeLabel: string;
  sourceFormat?: string;
  createdAtMs: number;
  downloadUrl: string;
}

export interface KeywordAlertRule {
  id: string;
  keyword: string;
  caseSensitive: boolean;
  targetScope: 'ALL' | 'PERSONAL' | 'GROUP';
  enabled: boolean;
  hitCount: number;
  lastMatchedAtMs: number | null;
}

export interface ContactMonitorEntry {
  phoneNumber: string;
  label: string;
  trackPresence: boolean;
  trackProfile: boolean;
  enabled: boolean;
  lastSeenAtMs: number | null;
  lastStatusNote: string | null;
}

export interface GroupProtectionSettings {
  antiSpam: boolean;
  antiFlood: boolean;
  maxMessagesPer10s: number;
  antiLink: boolean;
  exemptGroupAdmins?: boolean;
  antiMediaSpam?: boolean;
  maxMediaPer30s?: number;
  quietModeEnabled?: boolean;
  quietStartTime?: string;
  quietEndTime?: string;
  antiVirtex?: boolean;
  maxMessageChars?: number;
  maxCombiningChars?: number;
  antiBadWord?: boolean;
  badWords?: string[];
  blockedDomains?: string[];
  autoWarnEnabled?: boolean;
  maxWarnings?: number;
  autoKickOnMaxWarn?: boolean;
  groupScheduleEnabled?: boolean;
  groupOpenTime?: string;
  groupCloseTime?: string;
  groupScheduleTimezoneOffset?: number;
  scheduledGroupJids?: string[];
  welcomeEnabled: boolean;
  welcomeTemplate: string;
  goodbyeEnabled: boolean;
  goodbyeTemplate: string;
}

export interface GroupWarningRecord {
  key: string;
  groupJid: string;
  participantJid: string;
  count: number;
  lastReason: string;
  updatedAtMs: number;
}

export type CashEntryType = 'IN' | 'OUT';

export interface CashEntry {
  id: string;
  type: CashEntryType;
  amount: number;
  category: string;
  note: string;
  source: 'WA' | 'DASHBOARD';
  createdAtMs: number;
}

export interface CashSummary {
  period: 'today' | 'month' | 'all';
  totalIn: number;
  totalOut: number;
  balance: number;
  count: number;
}

export interface DeviceHealthSettings {
  enabled: boolean;
  minBatteryPercent: number;
  maxTemperatureC: number;
  notifyOnDisconnectSpike: boolean;
  disconnectSpikeCount: number;
  disconnectWindowMinutes: number;
  cooldownMinutes: number;
  lastLowBatteryAlertMs: number | null;
  lastHighTempAlertMs: number | null;
  lastDisconnectSpikeAlertMs: number | null;
}

export interface DeviceHealthSnapshot {
  batteryPercent: number;
  isCharging: boolean;
  temperatureC: number;
  source: 'ANDROID' | 'MANUAL_TEST';
  thermalStatus?: AndroidThermalStatus;
  thermalStatusCode?: number;
  thermalState?: ThermalState;
  updatedAtMs: number;
}

export type InteractiveReminderKind = 'BILL' | 'BIRTHDAY' | 'ATTENDANCE';
export type InteractiveReminderRepeat = 'ONCE' | 'DAILY' | 'MONTHLY' | 'YEARLY';

export interface InteractiveReminderConfirmation {
  senderJid: string;
  senderName: string;
  keyword: string;
  confirmedAtMs: number;
}

export interface InteractiveReminderItem {
  id: string;
  title: string;
  kind: InteractiveReminderKind;
  targetJid: string;
  messageText: string;
  scheduleDate: string;
  scheduleTime: string;
  repeat: InteractiveReminderRepeat;
  timezoneOffsetMinutes: number;
  confirmKeywords: string[];
  enabled: boolean;
  lastSentKey: string | null;
  lastSentAtMs: number | null;
  confirmations: InteractiveReminderConfirmation[];
  createdAtMs: number;
  updatedAtMs: number;
}

export interface OpsToolkitSnapshot {
  cashEntries: CashEntry[];
  cashSummaryToday: CashSummary;
  cashSummaryMonth: CashSummary;
  cashSummaryAll: CashSummary;
  deviceHealthSettings: DeviceHealthSettings;
  lastDeviceHealth: DeviceHealthSnapshot | null;
  recentDisconnectCount: number;
  reminders: InteractiveReminderItem[];
}

export type AutoReplyMatchMode = 'contains' | 'exact' | 'startsWith';
export type AutoReplyScope = 'all' | 'private' | 'group';

export interface KeywordAutoReplyRule {
  id: string;
  name: string;
  enabled: boolean;
  keywords: string[];
  matchMode: AutoReplyMatchMode;
  scope: AutoReplyScope;
  replyText: string;
  cooldownSec: number;
  hitCount: number;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface AfkSettings {
  enabled: boolean;
  reason: string;
  sinceMs: number | null;
  cooldownSec: number;
  autoDisableOnOwnerMessage: boolean;
  replyTemplate: string;
}

export interface BusinessHoursSettings {
  enabled: boolean;
  timezoneOffsetMinutes: number;
  openTime: string;
  closeTime: string;
  activeDays: number[];
  scope: 'private' | 'all';
  cooldownSec: number;
  afterHoursReply: string;
}

export interface SmartResponderSnapshot {
  rules: KeywordAutoReplyRule[];
  afk: AfkSettings;
  businessHours: BusinessHoursSettings;
}

export type GeminiReplyTone =
  | 'RAMAH'
  | 'PROFESIONAL'
  | 'SANTAI'
  | 'CS_TOKO'
  | 'HUMORIS'
  | 'SINGKAT';

export type GeminiReplyScope = 'private' | 'all' | 'group';
export type GeminiReplyLanguage = 'auto' | 'id' | 'en';
export type AiKeySource = 'encrypted_store' | 'env' | 'none';
export type AiReadinessStatus =
  | 'ready'
  | 'missing_key'
  | 'invalid_key'
  | 'quota_exceeded'
  | 'unavailable'
  | 'disabled';
export type GeminiAutoReplyStage =
  | 'idle'
  | 'received'
  | 'filtered'
  | 'requesting'
  | 'replied'
  | 'failed';

export interface GeminiSmartAutoReplySettings {
  enabled: boolean;
  tone: GeminiReplyTone;
  customPersona: string;
  businessContext: string;
  scope: GeminiReplyScope;
  cooldownSec: number;
  maxReplySentences: number;
  language: GeminiReplyLanguage;
  includeSenderName: boolean;
  skipOwner?: boolean;
  excludedNumbers?: string[];
  replyCount: number;
  lastRepliedAtMs: number | null;
  lastError: string | null;
}

export interface GeminiSmartAutoReplySnapshot extends GeminiSmartAutoReplySettings {
  model: string;
  apiConfigured: boolean;
  apiStatus?: AiReadinessStatus;
  keySource?: AiKeySource;
  maskedKey?: string;
  activeContextChats: number;
  lastLatencyMs?: number | null;
  lastStage?: GeminiAutoReplyStage;
}

export interface EncryptedBackupEnvelope {
  format: 'CUYARA_ENC_BACKUP_V1';
  algorithm: 'aes-256-gcm';
  kdf: 'scrypt';
  createdAtIso: string;
  excludesAuthSession: true;
  saltB64: string;
  ivB64: string;
  authTagB64: string;
  ciphertextB64: string;
}

export interface WebhookEndpoint {
  id: string;
  name: string;
  url: string;
  secretHeader?: string;
  events: string[];
  enabled: boolean;
  lastStatusCode: number | null;
  lastTriggeredAtMs: number | null;
  lastError: string | null;
}

export interface WebhookDeliveryLog {
  id: string;
  webhookId: string;
  webhookName: string;
  event: string;
  statusCode: number | null;
  ok: boolean;
  detail: string;
  timestampMs: number;
}

export interface ConfigProfile {
  id: string;
  name: string;
  description: string;
  createdAtMs: number;
  config: AutoReadStoryConfig;
}

export interface MessageTemplateItem {
  id: string;
  name: string;
  category: string;
  content: string;
  updatedAtMs: number;
}

export interface BroadcastJob {
  id: string;
  title: string;
  targetJids: string[];
  messageText: string;
  delayMs: number;
  minDelayMs?: number;
  maxDelayMs?: number;
  sentCount: number;
  failedCount: number;
  status: 'COMPLETED' | 'BLOCKED' | 'PARTIAL';
  createdAtMs: number;
  note: string;
}

export interface SecurityAuditLog {
  id: string;
  actor: string;
  action: string;
  allowed: boolean;
  detail: string;
  timestampMs: number;
}

export interface BackupRecord {
  id: string;
  fileName: string;
  createdAtMs: number;
  sizeLabel: string;
  includesSession: boolean;
}

export interface AnalyticsSnapshot {
  messagesIn: number;
  messagesOut: number;
  storiesRead: number;
  storiesLiked: number;
  mediaDownloaded: number;
  viewOnceCaptured: number;
  antiDeleteTriggered: number;
  antiEditTriggered: number;
  priorityForwarded: number;
  stickersCreated: number;
  autoRepliesSent: number;
  scheduledSent: number;
  workflowsExecuted: number;
  qrGenerated: number;
  pdfGenerated: number;
  webhooksDispatched: number;
  keywordAlertsTriggered: number;
  errorsCount: number;
  updatedAtMs: number;
}

export type StickerAudioMode = 'REPLACE' | 'KEEP';
export type StickerAudioAspectRatio = 'ORIGINAL' | '1:1' | '9:16' | '16:9';
export type StickerAudioQuality = 'COMPACT' | 'STANDARD' | 'HIGH';

export interface StickerAudioRecord {
  id: string;
  title: string;
  fileName: string;
  mimeType: 'video/mp4';
  sizeBytes: number;
  sizeLabel: string;
  durationSec: number;
  width: number;
  height: number;
  videoCodec: string;
  audioCodec: string;
  audioMode: StickerAudioMode;
  aspectRatio: StickerAudioAspectRatio;
  quality: StickerAudioQuality;
  createdAtMs: number;
  downloadUrl: string;
}

export interface SystemMonitorSnapshot {
  memoryRssMb: number;
  heapUsedMb: number;
  systemTotalMb: number;
  systemFreeMb: number;
  storageUsedBytes: number;
  uptimeMs: number;
  nodeVersion: string;
  baileysVersion: string;
  cuyaraCoreVersion: string;
  platform: string;
  arch: string;
  activeQueues: {
    scheduler: number;
    workflows: number;
    webhooks: number;
  };
  watchdogRestarts: number;
  lastWatchdogNote: string | null;
  dependencies: {
    ffmpeg: boolean;
    ffprobe: boolean;
    imagemagick: boolean;
    qrcode: boolean;
    pdfLib: boolean;
    geminiConfigured: boolean;
  };
  runtimeCapabilities: {
    docxConversionNote: string;
    qrMediaUrlNote: string;
    stickerAudioEngineNote: string;
  };
  performance?: {
    categories: Record<
      | 'COMMAND_LIGHT'
      | 'COMMAND_MEDIA'
      | 'COMMAND_AI'
      | 'MESSAGE_INCOMING'
      | 'AI_AUTO_REPLY'
      | 'STORY_WATCHER'
      | 'BACKGROUND_MEDIA',
      {
        count: number;
        avgMs: number;
        p95Ms: number;
        maxMs: number;
        lastMs: number;
        lastQueueDelayMs: number;
        lastExecMs: number;
        lastAtMs: number | null;
      }
    >;
    queues: Record<
      'story' | 'media' | 'background' | 'aiReply',
      TaskQueueStatsSnapshot
    >;
    rateLimitedCommands: number;
    updatedAtMs: number;
  };
  powerThermal?: RuntimePowerThermalSnapshot;
}

export interface BotRuntimeBridge {
  startBot(): Promise<void>;
  stopBot(): Promise<void>;
  reconnectBot(): Promise<void>;
  requestPairingCode(phoneNumber: string): Promise<string>;
  receiveQr(listener: (qrData: string | null) => void): () => void;
  receiveConnectionStatus(
    listener: (status: BotConnectionState, info: BotRuntimeInfo) => void
  ): () => void;
  receiveBotLog(listener: (log: BotLogEntry) => void): () => void;
  updateBotConfig(patch: Partial<AutoReadStoryConfig>): Promise<AutoReadStoryConfig>;
  getBotConfig(): Promise<AutoReadStoryConfig>;
  getContacts(): Promise<SyncedContact[]>;
  getBotInfo(): Promise<BotRuntimeInfo>;

  // Extended operational methods bound to WA AGENT features
  syncContacts(): Promise<SyncedContact[]>;
  deleteSession(): Promise<void>;
  postStory(payload: PostStoryPayload): Promise<PostStoryResult>;
  executeBotCommand(commandText: string): Promise<CommandExecutionResult>;
  getCapturedMedia(): Promise<CapturedStatusMedia[]>;

  // Optional backend extensions (never alter the 16-method Android bridge contract)
  requestQrPairing?(isRefresh?: boolean): Promise<BotRuntimeInfo>;
  getLogs?(): Promise<BotLogEntry[]>;
  clearLogs?(): Promise<void>;
  getMediaFileUrl?(mediaId: string, download?: boolean): string;
  getMediaThumbnailUrl?(mediaId: string, width?: number): string;
  getContactsPage?(
    query?: PaginatedContactsQuery,
    signal?: AbortSignal
  ): Promise<PaginatedContactsResponse>;
  getCapturedMediaPage?(
    query?: PaginatedMediaQuery,
    signal?: AbortSignal
  ): Promise<PaginatedMediaResponse>;
  getPlugins?(): Promise<ServerPluginSnapshot>;
  upsertAutoResponder?(
    rule: Omit<ServerAutoResponderRule, 'id' | 'hitCount' | 'lastTriggeredAtMs'> & { id?: string }
  ): Promise<ServerPluginSnapshot>;
  deleteAutoResponder?(id: string): Promise<ServerPluginSnapshot>;
  upsertScheduledTask?(
    task: Omit<ServerScheduledTask, 'id' | 'lastExecutedAtMs' | 'lastResultNote'> & { id?: string }
  ): Promise<ServerPluginSnapshot>;
  deleteScheduledTask?(id: string): Promise<ServerPluginSnapshot>;
}

// --- Multi-Number Bot Types ---
export interface BotInstanceSummary {
  id: string;
  label: string;
  ownerUserId?: string;
  enabled: boolean;
  isDefault: boolean;
  workspaceDir: string;
  createdAtMs: number;
  info: BotRuntimeInfo;
  config: AutoReadStoryConfig;
}

export interface MultiBotSnapshot {
  activeBotId: string;
  globalConfig: AutoReadStoryConfig;
  bots: BotInstanceSummary[];
}

// --- AI Provider Settings (Encrypted at Rest) ---
export type AiProviderId = 'gemini' | 'openai' | 'openrouter' | 'custom';

export interface AiProviderPublicSettings {
  activeProvider: AiProviderId;
  enabled: boolean;
  systemPrompt: string;
  providers: Record<
    AiProviderId,
    {
      provider: AiProviderId;
      configured: boolean;
      hasKey: boolean;
      maskedKey: string;
      model: string;
      baseUrl?: string;
      updatedAtMs: number | null;
      source?: AiKeySource;
      status?: AiReadinessStatus;
      lastError?: string | null;
      lastCheckedAtMs?: number | null;
    }
  >;
  usingEnvFallback: boolean;
  keystoreBacked?: boolean;
  storageMode?: 'ANDROID_KEYSTORE' | 'ENV_SECRET' | 'LOCAL_KEY_FILE' | 'KEYSTORE_FAILED';
  keystoreErrorCode?: string;
  keystoreWarning?: string | null;
  lanRestricted?: boolean;
  geminiGlobalStatus?: {
    configured: boolean;
    source: AiKeySource;
    status: AiReadinessStatus;
    model: string;
    maskedKey: string;
    lastError: string | null;
    lastCheckedAtMs: number | null;
    keystoreBacked: boolean;
  };
}

export interface AiProviderTestResult {
  ok: boolean;
  provider: AiProviderId;
  model: string;
  latencyMs: number;
  status?: AiReadinessStatus;
  message: string;
}

// --- CUYARA Plugins Store Types ---
export type PluginStoreCategory = 'AUTOMATION' | 'UTILITY' | 'SECURITY' | 'MODERATION' | 'SYSTEM' | 'INTEGRATION';

export interface PluginStoreItem {
  id: string;
  name: string;
  version: string;
  description: string;
  author: string;
  category: PluginStoreCategory;
  changelog: string;
  minCuyaraVersion: string;
  dependencies: string[];
  permissions: string[];
  commands: string[];
  readme: string;
  installed: boolean;
  installedVersion: string | null;
  enabled: boolean;
  updateAvailable: boolean;
  status: PluginLifecycleStatus | null;
}

export interface PluginStoreSnapshot {
  coreVersion: string;
  securityNotice: string;
  items: PluginStoreItem[];
}

export type ChannelFollowStatus = 'PENDING' | 'COMPLETED' | 'FAILED';

export interface NewsletterChannelItem {
  id: string;
  jid: string | null;
  inviteCode?: string;
  inviteUrl?: string;
  name?: string;
  isPermanent: boolean;
  status: ChannelFollowStatus;
  role?: string;
  attemptedAtMs: number | null;
  lastCheckedAtMs?: number | null;
  error?: string;
}

export interface NewsletterAutoFollowSnapshot {
  enabled: boolean;
  isRunning: boolean;
  updatedAtMs: number;
  summary: {
    total: number;
    completed: number;
    failed: number;
    pending: number;
  };
  channels: NewsletterChannelItem[];
}

export type PersonalReminderRepeat = 'ONCE' | 'DAILY' | 'WEEKLY' | 'MONTHLY';
export type PersonalReminderStatus = 'ACTIVE' | 'SNOOZED' | 'COMPLETED';
export type PersonalReminderChannel = 'WHATSAPP_OWNER' | 'ANDROID_LOCAL' | 'BOTH';

export interface PersonalReminderItem {
  id: string;
  title: string;
  message: string;
  scheduleDateYmd: string;
  scheduleTimeHhMm: string;
  nextTriggerAtMs: number;
  repeat: PersonalReminderRepeat;
  timeZone: string;
  channel: PersonalReminderChannel;
  targetJid: string;
  status: PersonalReminderStatus;
  snoozedUntilMs: number | null;
  snoozeMinutesDefault: number;
  lastTriggeredKey: string | null;
  lastTriggeredAtMs: number | null;
  triggerCount: number;
  source: 'DASHBOARD' | 'WHATSAPP';
  createdAtMs: number;
  updatedAtMs: number;
}

export type PersonalTodoPriority = 'LOW' | 'NORMAL' | 'HIGH';

export interface PersonalTodoItem {
  id: string;
  title: string;
  notes: string;
  priority: PersonalTodoPriority;
  dueDateYmd: string;
  dueTimeHhMm: string;
  completed: boolean;
  completedAtMs: number | null;
  source: 'DASHBOARD' | 'WHATSAPP';
  createdAtMs: number;
  updatedAtMs: number;
}

export interface PersonalReminderDeliveryLog {
  id: string;
  reminderId: string;
  title: string;
  channel: PersonalReminderChannel;
  targetJid: string;
  status: 'DELIVERED' | 'FAILED' | 'LOCAL_TRIGGERED';
  detail: string;
  triggeredAtMs: number;
}

export interface PersonalReminderTodoSnapshot {
  botId: string;
  ownerNotificationJid: string;
  defaultChannel: PersonalReminderChannel;
  timeZone: string;
  reminders: PersonalReminderItem[];
  todos: PersonalTodoItem[];
  logs: PersonalReminderDeliveryLog[];
  updatedAtMs: number;
}

export type PersonalVaultItemType =
  | 'TEXT'
  | 'IMAGE'
  | 'VIDEO'
  | 'DOCUMENT'
  | 'AUDIO'
  | 'VOICE_NOTE'
  | 'STICKER'
  | 'LINK'
  | 'CONTACT';

export interface PersonalVaultContactInfo {
  displayName: string;
  phoneNumbers: string[];
  vcard?: string;
}

export interface PersonalVaultMediaInfo {
  fileName: string;
  relativePath: string;
  mimeType: string;
  sizeBytes: number;
  sha256: string;
  ptt?: boolean;
}

export interface PersonalVaultItem {
  id: string;
  itemType: PersonalVaultItemType;
  title: string;
  textContent: string;
  note: string;
  category: string;
  tags: string[];
  favorite: boolean;
  links: string[];
  contactInfo: PersonalVaultContactInfo | null;
  senderName: string;
  senderNumber: string;
  sourceChatJid: string;
  sourceChatType: 'PRIVATE' | 'GROUP' | 'STORY' | 'DASHBOARD';
  originalTimestampMs: number;
  savedAtMs: number;
  updatedAtMs: number;
  media: PersonalVaultMediaInfo | null;
}

export interface PersonalVaultStats {
  totalItems: number;
  favoritesCount: number;
  totalBytes: number;
  quotaBytes: number;
  byType: Record<PersonalVaultItemType, number>;
}

export interface PersonalVaultSnapshot {
  botId: string;
  items: PersonalVaultItem[];
  categories: string[];
  tags: string[];
  stats: PersonalVaultStats;
  updatedAtMs: number;
}

// --- Group Management, Moderation, Automation & Analytics Suite ---
export type GroupModerationActionMode =
  | 'MONITOR_ONLY'
  | 'DELETE'
  | 'WARN'
  | 'DELETE_AND_WARN'
  | 'KICK_ON_MAX_WARN';

export type AntiToxicSensitivity = 'LOW' | 'MEDIUM' | 'HIGH';

export type GroupPermissionActorRole =
  | 'APP_OWNER'
  | 'GROUP_OWNER'
  | 'GROUP_ADMIN'
  | 'AUTHORIZED_USER'
  | 'GROUP_MEMBER';

export interface GroupFeatureOverride {
  enabled?: boolean;
  cooldownSec?: number;
  autoDeleteCommand?: boolean;
}

export type ModerationRiskLevel = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export type ModerationIntelPolicy = 'OBSERVE_ONLY' | 'WARN' | 'DELETE' | 'ESCALATE';

export interface ModerationRiskWeights {
  antiLink: number;
  antiSpam: number;
  antiToxic: number;
  antiFloodMention: number;
}

export interface GroupFeatureSuiteConfig {
  featureOverrides: Record<string, GroupFeatureOverride>;
  authorizedUsers: string[];
  tagAllChunkSize: number;
  tagAllDelayMs: number;
  autoDeleteCommandDefault: boolean;
  rulesText: string;
  welcomeEnabled: boolean;
  goodbyeEnabled: boolean;
  tagNewMemberEnabled: boolean;
  welcomeTemplate: string;
  goodbyeTemplate: string;
  antiLinkEnabled: boolean;
  antiLinkMode: GroupModerationActionMode;
  antiLinkWhitelist: string[];
  antiLinkBlockedDomains: string[];
  antiSpamEnabled: boolean;
  antiSpamMaxMessages: number;
  antiSpamWindowSec: number;
  antiSpamRepeatMax: number;
  antiSpamCmdRepeatMax: number;
  antiSpamCooldownSec: number;
  antiSpamMode: GroupModerationActionMode;
  antiToxicEnabled: boolean;
  antiToxicSensitivity: AntiToxicSensitivity;
  antiToxicBlockedWords: string[];
  antiToxicWhitelist: string[];
  antiToxicMode: GroupModerationActionMode;
  warningEnabled: boolean;
  warningMaxCount: number;
  warningExpiryHours: number;
  warningAutoKick: boolean;
  antiFloodMentionEnabled: boolean;
  antiFloodMentionMax: number;
  antiFloodMentionMode: GroupModerationActionMode;
  exemptGroupAdmins: boolean;
  antiDeleteEnabledInGroup: boolean;
  previousAnnounceState: boolean | null;
  autoReadChatEnabled: boolean;
  autoTypingEnabled: boolean;
  autoRecordingEnabled: boolean;
  autoReplyGroupEnabled: boolean;
  autoReactEnabled: boolean;
  chatBackupConsent: boolean;
  chatBackupMaxMessagesPerGroup: number;
  // Smart Moderation Intelligence (Rule-based only)
  moderationIntelPolicy?: ModerationIntelPolicy;
  moderationSimulationMode?: boolean;
  moderationMemberWhitelist?: string[];
  moderationDuplicateWindowSec?: number;
  moderationRiskWeights?: ModerationRiskWeights;
  moderationThresholdWarn?: number;
  moderationThresholdDelete?: number;
  moderationThresholdEscalate?: number;
}

export interface GroupAutoReplyRule {
  id: string;
  groupJid: string;
  name: string;
  keywords: string[];
  matchMode: 'contains' | 'exact' | 'startsWith';
  replyText: string;
  priority: number;
  cooldownSec: number;
  enabled: boolean;
  hitCount: number;
  updatedAtMs: number;
}

export interface GroupAutoReactRule {
  id: string;
  groupJid: string;
  keywords: string[];
  emoji: string;
  cooldownSec: number;
  enabled: boolean;
  hitCount: number;
  updatedAtMs: number;
}

export interface GroupWarningEntry {
  key: string;
  groupJid: string;
  participantJid: string;
  participantLabel: string;
  count: number;
  reason: string;
  updatedAtMs: number;
  expiresAtMs: number | null;
  history: Array<{ atMs: number; reason: string; action: string }>;
}

export interface GroupModerationAuditEntry {
  id: string;
  groupJid: string;
  participantJid: string;
  featureId: string;
  reason: string;
  actionTaken: string;
  botIsAdmin: boolean;
  timestampMs: number;
  riskScore?: number;
  riskLevel?: ModerationRiskLevel;
  explanation?: string;
  actionBlockedReason?: string | null;
  simulated?: boolean;
  policy?: ModerationIntelPolicy;
}

export interface GroupAntiDeleteRecord {
  id: string;
  groupJid: string;
  groupSubject: string;
  messageId: string;
  senderJid: string;
  senderName: string;
  contentPreview: string;
  contentType: string;
  deletedAtMs: number;
  capturedAtMs: number;
}

export interface GroupStatsRecord {
  groupJid: string;
  groupSubject: string;
  messagesTotal: number;
  textMessages: number;
  mediaMessages: number;
  commandsExecuted: number;
  moderationTriggers: number;
  warningsIssued: number;
  joinsCount: number;
  leavesCount: number;
  participantCounts: Record<string, number>;
  lastActivityAtMs: number;
}

export interface GroupActivityEvent {
  id: string;
  groupJid: string;
  type: 'JOIN' | 'LEAVE' | 'SETTING' | 'MODERATION' | 'COMMAND' | 'ANTI_DELETE' | 'SCHEDULE';
  actorLabel: string;
  detail: string;
  timestampMs: number;
}

export interface GroupChatBufferEntry {
  id: string;
  groupJid: string;
  senderJid: string;
  senderName: string;
  messageType: string;
  text: string;
  timestampMs: number;
}

export interface GroupRuntimeSummary {
  groupJid: string;
  groupId: string;
  subject: string;
  size: number;
  botIsAdmin: boolean;
  isAnnounceLocked: boolean | null;
  hasCustomOverride: boolean;
  effectiveConfig: GroupFeatureSuiteConfig;
  warningsCount: number;
  stats: GroupStatsRecord;
}

export interface ModerationRiskSignal {
  rule: string;
  featureId: string;
  weight: number;
  detail: string;
}

export interface ModerationMemberProfile {
  key: string;
  groupJid: string;
  participantJid: string;
  participantLabel: string;
  totalViolations: number;
  lastRiskScore: number;
  maxRiskScore: number;
  lastRiskLevel: ModerationRiskLevel;
  lastReason: string;
  lastActionTaken: string;
  lastViolationAtMs: number;
  recentEvents: Array<{
    atMs: number;
    featureId: string;
    riskScore: number;
    riskLevel: ModerationRiskLevel;
    reason: string;
    actionTaken: string;
    simulated: boolean;
  }>;
}

export type AuditActionSource =
  | 'DASHBOARD'
  | 'WHATSAPP_COMMAND'
  | 'SCHEDULER'
  | 'AUTOMATION'
  | 'SYSTEM';

export type AuditExecutionStatus = 'SUCCESS' | 'FAILED' | 'BLOCKED' | 'PARTIAL';

export interface ConfigAuditEntry {
  id: string;
  botId: string;
  source: AuditActionSource;
  actor: string;
  scope: 'GLOBAL' | 'ACCOUNT' | 'GROUP' | 'WORKFLOW' | 'SYSTEM';
  targetGroupJid?: string;
  targetMemberJid?: string;
  actionType: string;
  summary: string;
  beforePreview: Record<string, unknown>;
  afterPreview: Record<string, unknown>;
  status: AuditExecutionStatus;
  errorCode?: string | null;
  errorDetail?: string | null;
  timestampMs: number;
}

export interface ConfigSnapshotVersion {
  id: string;
  createdAtMs: number;
  source: AuditActionSource;
  actor: string;
  reason: string;
  autoReplyRulesCount: number;
  autoReactRulesCount: number;
  workflowsCount: number;
  groupOverridesCount: number;
}

export interface ConfigRollbackDiffItem {
  path: string;
  currentValue: unknown;
  targetValue: unknown;
}

export interface ConfigRollbackPreview {
  versionId: string;
  createdAtMs: number;
  reason: string;
  compatible: boolean;
  compatibilityError?: string;
  changes: ConfigRollbackDiffItem[];
  totalChanges: number;
  honestWhatsAppNotice: string;
}

export type GroupVisualTriggerType =
  | 'MEMBER_JOIN'
  | 'MESSAGE_LINK'
  | 'MESSAGE_KEYWORD'
  | 'AFK_ACTIVE'
  | 'SCHEDULE_TICK';

export type GroupVisualConditionOperator =
  | 'EQUALS'
  | 'CONTAINS'
  | 'NOT_CONTAINS'
  | 'MIN_MEMBER_COUNT'
  | 'BOT_IS_ADMIN'
  | 'KEYWORD_MATCH';

export interface GroupVisualCondition {
  id: string;
  type: GroupVisualConditionOperator;
  value: string;
}

export type GroupVisualActionType =
  | 'SEND_GROUP_MESSAGE'
  | 'SEND_WELCOME_DM'
  | 'APPLY_WARNING'
  | 'DELETE_MESSAGE'
  | 'LOCK_GROUP'
  | 'UNLOCK_GROUP'
  | 'LOG_SECURITY_NOTE';

export interface GroupVisualActionSpec {
  id: string;
  type: GroupVisualActionType;
  registryFeatureId: string;
  messageTemplate?: string;
  requireBotAdmin?: boolean;
}

export interface GroupVisualWorkflow {
  id: string;
  name: string;
  description: string;
  botId: string;
  groupJid: string;
  trigger: GroupVisualTriggerType;
  triggerValue?: string;
  conditions: GroupVisualCondition[];
  actions: GroupVisualActionSpec[];
  priority: number;
  cooldownSec: number;
  scheduleIntervalMinutes?: number;
  enabled: boolean;
  templateId?: string | null;
  lastRunAtMs?: number | null;
  runCount: number;
  blockedCount: number;
  updatedAtMs: number;
}

export interface WorkflowExecutionRecord {
  id: string;
  workflowId: string;
  workflowName: string;
  trigger: GroupVisualTriggerType;
  groupJid: string;
  status: AuditExecutionStatus;
  reason: string;
  actionsExecuted: string[];
  blockedReason?: string | null;
  dryRun: boolean;
  timestampMs: number;
}

export interface WorkflowDryRunResult {
  workflowId: string;
  workflowName: string;
  matchedTrigger: boolean;
  matchedConditions: boolean;
  blockedReasons: string[];
  plannedActions: Array<{
    actionType: GroupVisualActionType;
    registryFeatureId: string;
    previewOutput: string;
    executable: boolean;
    reason: string;
  }>;
  timestampMs: number;
}

export type CapabilityVerificationLevel =
  | 'SUPPORTED'
  | 'AVAILABLE'
  | 'CONFIGURED'
  | 'PERMISSION_GRANTED'
  | 'VERIFIED';

export interface FeatureCapabilityStatusItem {
  featureId: string;
  name: string;
  category: string;
  socketMethodRequired: string;
  socketMethodPresent: boolean;
  configuredEnabled: boolean;
  requiresBotAdmin: boolean;
  botAdminReadySummary: string;
  level: CapabilityVerificationLevel;
  statusSummary: string;
  physicalVerificationNote: string;
}

export interface SystemReliabilityReport {
  botId: string;
  botLabel: string;
  evaluatedAtMs: number;
  runtime: {
    lifecycleState: BotRuntimeLifecycleState;
    connectionState: BotConnectionState;
    reconnectRecoveryStatus: ReconnectRecoveryStatus;
    reconnectAttempts: number;
    backoffDelayMs: number;
    lastHeartbeatAtMs: number | null;
    uptimeMs: number;
    backendReady: boolean;
    nodeVersion: string;
    memoryRssMb: number;
    queuePending: {
      story: number;
      media: number;
      background: number;
      ai: number;
    };
  };
  storage: {
    dataDirExists: boolean;
    sessionDirPresent: boolean;
    sessionFilesCount: number;
    suiteFileReady: boolean;
    statsFileReady: boolean;
    auditFileReady: boolean;
    workflowsFileReady: boolean;
    versionsCount: number;
    lastBackupAtMs: number | null;
    schedulerStatePersisted: boolean;
  };
  capabilities: FeatureCapabilityStatusItem[];
  summaryCounts: {
    totalFeatures: number;
    socketSupported: number;
    configuredActive: number;
    permissionGrantedInAnyGroup: number;
    verifiedPhysicalDevice: number;
  };
  diagnostics: Array<{
    id: string;
    severity: 'INFO' | 'WARN' | 'ERROR';
    title: string;
    detail: string;
    recommendation: string;
  }>;
  honestDisclaimers: string[];
}

export type MultiAccountNormalizedState =
  | 'CONNECTED'
  | 'DISCONNECTED'
  | 'CONNECTING'
  | 'PAIRING'
  | 'RECOVERING'
  | 'ERROR';

export interface MultiAccountAutomationItem {
  botId: string;
  label: string;
  ownerUserId: string;
  enabled: boolean;
  isDefault: boolean;
  isActive: boolean;
  normalizedState: MultiAccountNormalizedState;
  rawConnectionState: BotConnectionState;
  lifecycleState: BotRuntimeLifecycleState;
  phoneMasked: string;
  groupsCount: number | null;
  groupsMetadataAvailable: boolean;
  activeFeaturesCount: number;
  totalRegistryFeatures: number;
  workflowsCount: number;
  activeWorkflowsCount: number;
  warningsCount: number;
  moderationTriggersCount: number;
  schedulerEnabled: boolean;
  lastError: string | null;
  lastActivityAtMs: number | null;
  isolationScopeNote: string;
  healthScore?: number;
  diagnosisStatus?: RuntimeHealthDiagnosisStatus;
  crashLoopLocked?: boolean;
  lastConnectedAtMs?: number | null;
  lastDisconnectedAtMs?: number | null;
  reconnectAttempts?: number;
  recoveryStatus?: string;
  connectionHistoryCount?: number;
  recentConnections?: ConnectionHistoryEvent[];
  effectivePolicy?: {
    moderationIntelPolicy: ModerationIntelPolicy;
    moderationSimulationMode: boolean;
    welcomeEnabled: boolean;
    antiLinkEnabled: boolean;
  };
  queueStats?: {
    queued: number;
    active: number;
    completed: number;
    failed: number;
    nonTimeoutFailed?: number;
    timedOut: number;
    retried: number;
    backlogged: boolean;
    oldestPendingAgeMs: number;
    avgWaitMs: number;
    avgExecMs: number;
    p95ExecMs: number;
    activeSockets: number;
    attachedListeners: number;
  };
}

export interface MultiAccountAutomationSnapshot {
  activeBotId: string;
  defaultBotId: string;
  accounts: MultiAccountAutomationItem[];
  updatedAtMs: number;
}

export interface GroupManagementCenterSnapshot {
  botId: string;
  botLabel: string;
  globalConfig: GroupFeatureSuiteConfig;
  accountConfig: Partial<GroupFeatureSuiteConfig>;
  groupOverrides: Record<string, Partial<GroupFeatureSuiteConfig>>;
  groups: GroupRuntimeSummary[];
  autoReplyRules: GroupAutoReplyRule[];
  autoReactRules: GroupAutoReactRule[];
  warnings: GroupWarningEntry[];
  moderationAudit: GroupModerationAuditEntry[];
  antiDeleteLogs: GroupAntiDeleteRecord[];
  activityTimeline: GroupActivityEvent[];
  chatBufferCounts: Record<string, number>;
  auditLogs?: ConfigAuditEntry[];
  configVersions?: ConfigSnapshotVersion[];
  workflows?: GroupVisualWorkflow[];
  workflowExecutions?: WorkflowExecutionRecord[];
  memberRiskProfiles?: ModerationMemberProfile[];
  dataFreshness?: {
    snapshotSource: 'LIVE_SOCKET_AND_LOCAL' | 'LOCAL_CACHE_ONLY';
    groupsMetadataLive: boolean;
    statsObservedOnly: boolean;
    capturedAtMs: number;
    staleAfterSec: number;
  };
  updatedAtMs: number;
}

export type MigrationSectionId =
  | 'config'
  | 'priorityEntries'
  | 'keywordAlerts'
  | 'contactMonitors'
  | 'groupSettings'
  | 'templates'
  | 'profiles'
  | 'forwarding'
  | 'workflows'
  | 'smartResponder'
  | 'geminiAutoReply'
  | 'opsToolkit'
  | 'privateForwarder'
  | 'personalReminderTodo'
  | 'pluginConfigs';

export const ALL_MIGRATION_SECTIONS: MigrationSectionId[] = [
  'config',
  'priorityEntries',
  'keywordAlerts',
  'contactMonitors',
  'groupSettings',
  'templates',
  'profiles',
  'forwarding',
  'workflows',
  'smartResponder',
  'geminiAutoReply',
  'opsToolkit',
  'privateForwarder',
  'personalReminderTodo',
  'pluginConfigs',
];

export type MigrationConflictStrategy =
  | 'SKIP_EXISTING'
  | 'OVERWRITE'
  | 'RENAME_DUPLICATES'
  | 'REPLACE_ALL';

export interface EncryptedConfigMigrationEnvelope {
  format: 'CUYARA_CORE_CONFIG_MIGRATION_V1';
  schemaVersion: number;
  algorithm: 'aes-256-gcm';
  kdf: 'scrypt';
  aad: 'wa.agent.cuya:config-migration:v1';
  sourceProduct: string;
  targetPackage: 'wa.agent.cuya';
  createdAtIso: string;
  excludesAuthSession: true;
  excludesSecrets: true;
  saltB64: string;
  ivB64: string;
  authTagB64: string;
  ciphertextB64: string;
}

export interface MigrationConflictItem {
  section: MigrationSectionId;
  sectionLabel: string;
  key: string;
  label: string;
  currentSummary: string;
  incomingSummary: string;
}

export interface MigrationSectionPreview {
  section: MigrationSectionId;
  label: string;
  incomingCount: number;
  currentCount: number;
  conflictCount: number;
}

export interface ConfigMigrationPreviewReport {
  valid: boolean;
  sourceFormat: 'CUYARA_CORE_CONFIG_MIGRATION_V1' | 'CUYARA_ENC_BACKUP_V1' | 'PLAIN_PAYLOAD';
  sourceProduct: string;
  schemaVersion: number;
  exportedAtMs: number | null;
  excludesAuthSession: true;
  excludesSecrets: true;
  availableSections: MigrationSectionPreview[];
  conflicts: MigrationConflictItem[];
  warnings: string[];
}

export interface ConfigMigrationApplySummary {
  strategy: MigrationConflictStrategy;
  sourceFormat: 'CUYARA_CORE_CONFIG_MIGRATION_V1' | 'CUYARA_ENC_BACKUP_V1' | 'PLAIN_PAYLOAD';
  appliedSections: MigrationSectionId[];
  addedCount: number;
  overwrittenCount: number;
  skippedCount: number;
  renamedCount: number;
  conflictsResolved: number;
  warnings: string[];
}

export interface ConfigMigrationExportResult {
  fileName: string;
  envelope: EncryptedConfigMigrationEnvelope;
}

export interface EncryptedWhatsAppSessionEnvelope {
  format: 'CUYARA_CORE_WA_SESSION_TRANSFER_V1';
  schemaVersion: 1;
  algorithm: 'aes-256-gcm';
  kdf: 'scrypt';
  aad: 'wa.agent.cuya:wa-session-transfer:v1';
  sourceProduct: string;
  targetPackage: 'wa.agent.cuya';
  createdAtIso: string;
  includesWhatsAppSession: true;
  excludesKeystoreMasterKeys: true;
  excludesAppCredentials: true;
  meIdMasked: string | null;
  keyFilesCount: number;
  saltB64: string;
  ivB64: string;
  authTagB64: string;
  ciphertextB64: string;
}

export interface WhatsAppSessionTransferExportResult {
  fileName: string;
  envelope: EncryptedWhatsAppSessionEnvelope;
  meIdMasked: string | null;
  keyFilesCount: number;
  warnings: string[];
}

export interface WhatsAppSessionTransferImportResult {
  imported: true;
  meIdMasked: string | null;
  appliedFilesCount: number;
  oldSessionPreservedWarning: string;
  protocolLimitations: string[];
  requiresReconnect: boolean;
}

export interface FullMigrationExportResult {
  fileName: string;
  envelope: Record<string, unknown>;
  botCount: number;
  sessionsIncludedCount: number;
  warnings: string[];
}

export interface FullMigrationPreviewReport {
  valid: boolean;
  format: 'CUYARA_CORE_FULL_MIGRATION_V2';
  schemaVersion: number;
  appVersion: string;
  baileysVersion: string;
  sourceProduct: string;
  createdAtIso: string;
  botCount: number;
  sessionsIncludedCount: number;
  bots: Array<{
    botId: string;
    label: string;
    enabled: boolean;
    hasSession: boolean;
    meIdMasked: string | null;
    keyFilesCount: number;
  }>;
  warnings: string[];
}

export interface FullMigrationRestoreResult {
  imported: true;
  format: 'CUYARA_CORE_FULL_MIGRATION_V2';
  schemaVersion: number;
  restoredBotsCount: number;
  restoredSessionsCount: number;
  activeBotId: string;
  reconnectedBotIds: string[];
  botStatuses: Array<{
    botId: string;
    label: string;
    sessionRestored: boolean;
    meIdMasked: string | null;
    connectionState: string;
    error?: string;
  }>;
  warnings: string[];
}

export type DeviceLocationStatus =
  | 'AVAILABLE'
  | 'OPT_IN_DISABLED'
  | 'PERMISSION_DENIED'
  | 'PERMANENTLY_DENIED'
  | 'GPS_DISABLED'
  | 'GEOCODING_FAILED'
  | 'TIMEOUT'
  | 'UNAVAILABLE'
  | 'STALE_LOCATION'
  | 'INVALID_COORDINATES'
  | 'UNSUPPORTED'
  | 'NOT_CAPTURED';

export interface DeviceContextState {
  locationLabel: string;
  locationCoordinates: string | null;
  locationPermissionGranted: boolean;
  locationOptInEnabled: boolean;
  locationStatus: DeviceLocationStatus;
  locationStatusDetail?: string | null;
  source: 'ANDROID_GEOCODER' | 'WEB_PREVIEW' | 'NONE';
  updatedAtMs: number;
}

export type RuntimeIncidentCause =
  | 'NETWORK_LOSS'
  | 'SOCKET_FAILURE'
  | 'PLUGIN_FAULT'
  | 'EVENT_LOOP_STALL'
  | 'MEMORY_PRESSURE'
  | 'PROCESS_CRASH'
  | 'STARTUP_FAILURE'
  | 'THERMAL_THROTTLE'
  | 'UNKNOWN';

export type RuntimeRecoveryAction =
  | 'AUTO'
  | 'RECONNECT_WA'
  | 'RECOVER_PLUGINS'
  | 'SAFE_RUNTIME_RESTART'
  | 'SYNC_STATE'
  | 'THROTTLE_QUEUES';

export interface RuntimeIncidentRecord {
  id: string;
  timestampMs: number;
  botId?: string;
  subsystem: 'RUNTIME' | 'WHATSAPP' | 'PLUGIN' | 'API' | 'ANDROID_HOST';
  cause: RuntimeIncidentCause;
  message: string;
  actionTaken: RuntimeRecoveryAction | null;
  outcome: 'RECORDED' | 'SUCCESS' | 'PARTIAL' | 'SKIPPED' | 'LOCKED' | 'FAILED';
  durationMs: number;
  attempt: number;
}

export interface RuntimeAccountRecoveryStatus {
  botId: string;
  label: string;
  enabled: boolean;
  connectionState: BotConnectionState;
  runtimeState: BotRuntimeLifecycleState;
  healthScore: number;
  locked: boolean;
  lockReason: string | null;
  attemptsInWindow: number;
  maxAttemptsInWindow: number;
  backoffAttempt: number;
  nextRetryDelayMs: number;
  cooldownUntilMs: number | null;
  lastFailureAtMs: number | null;
  lastFailureCause: RuntimeIncidentCause | null;
  lastRecoveryAtMs: number | null;
  lastRecoveryAction: RuntimeRecoveryAction | null;
  totalRecoveries: number;
  lastError: string | null;
}

export interface RuntimeHealthDeduction {
  code: string;
  component: 'RUNTIME' | 'MEMORY' | 'STORAGE' | 'LATENCY' | 'WHATSAPP' | 'PLUGINS' | 'CRASH_LOOP' | 'THERMAL';
  points: number;
  reasonId: string;
  reasonEn: string;
}

export interface RuntimeHealthRecommendation {
  id: string;
  severity: 'CRITICAL' | 'WARNING' | 'INFO';
  titleId: string;
  titleEn: string;
  detailId: string;
  detailEn: string;
  actionLabelId?: string;
  actionLabelEn?: string;
  suggestedRecovery?: RuntimeRecoveryAction;
}

export interface RuntimeResourceMetrics {
  cpuPercent: number;
  cpuCores: number;
  loadAvg1m: number;
  memoryRssMb: number;
  heapUsedMb: number;
  heapTotalMb: number;
  osTotalRamMb: number;
  osFreeRamMb: number;
  osRamUsedPercent: number;
  storageDataMb: number;
  storageFreeMb: number | null;
  storageTotalMb: number | null;
  eventLoopLagMs: number;
}

export interface RuntimeApiLatencySummary {
  totalRequests: number;
  avgMs: number;
  p95Ms: number;
  maxMs: number;
  slowRequestsCount: number;
  errorResponsesCount: number;
  lastRecordedAtMs: number | null;
}

export interface RuntimeCrashLoopStatus {
  locked: boolean;
  lockReason: string | null;
  attemptsInWindow: number;
  maxAttemptsInWindow: number;
  windowMs: number;
  nextRetryDelayMs: number;
  cooldownUntilMs: number | null;
  backoffAttempt: number;
  lastCrashAtMs: number | null;
  totalAutoRecoveries: number;
  lastRecoveryAction: RuntimeRecoveryAction | null;
  lastRecoveryAtMs: number | null;
  lastFailureCause: RuntimeIncidentCause | null;
}

export type RuntimeBackpressureLevel = 'NORMAL' | 'ELEVATED' | 'HIGH' | 'CRITICAL';

export interface RuntimeBackpressurePolicy {
  level: RuntimeBackpressureLevel;
  active: boolean;
  reason: string;
  evaluatedAtMs: number;
  concurrencyCaps: {
    story: number;
    media: number;
    background: number;
    aiReply: number;
  };
  pauseNonEssential: boolean;
  triggers: string[];
}

export interface TaskQueueStatsSnapshot {
  name: string;
  concurrency: number;
  active: number;
  pending: number;
  priorityPending: number;
  normalPending?: number;
  completed: number;
  failed: number;
  nonTimeoutFailed?: number;
  dropped: number;
  timedOut?: number;
  cancelled?: number;
  retried?: number;
  deduplicated?: number;
  oldestPendingAgeMs?: number;
  avgQueueDelayMs: number;
  maxQueueDelayMs: number;
  avgExecMs?: number;
  p95ExecMs?: number;
  lastFailureReason?: string | null;
  lastFailureAtMs?: number | null;
  backlogged?: boolean;
}

export interface RuntimeQueueAccountStats {
  botId: string;
  botLabel: string;
  enabled: boolean;
  connectionState: BotConnectionState;
  queued: number;
  active: number;
  completed: number;
  failed: number;
  nonTimeoutFailed?: number;
  timedOut: number;
  cancelled: number;
  retried: number;
  dropped: number;
  deduplicated: number;
  oldestPendingAgeMs: number;
  avgWaitMs: number;
  avgExecMs: number;
  p95ExecMs: number;
  backlogged: boolean;
  backloggedQueues: string[];
  activeSockets: number;
  attachedListeners: number;
  lastFailureReason: string | null;
  queues: {
    story: TaskQueueStatsSnapshot;
    media: TaskQueueStatsSnapshot;
    background: TaskQueueStatsSnapshot;
    aiReply: TaskQueueStatsSnapshot;
  };
}

export interface RuntimeQueueBottleneck {
  id: string;
  severity: 'CRITICAL' | 'WARNING' | 'INFO';
  botId?: string;
  queueName?: string;
  indicator: string;
  recommendationId: string;
  recommendationEn: string;
}

export interface RuntimeQueueSummary {
  queuedTotal: number;
  activeTotal: number;
  completedTotal: number;
  failedTotal: number;
  nonTimeoutFailedTotal?: number;
  timedOutTotal: number;
  cancelledTotal: number;
  retriedTotal: number;
  droppedTotal: number;
  deduplicatedTotal: number;
  oldestPendingAgeMs: number;
  avgWaitMs: number;
  avgExecMs: number;
  p95ExecMs: number;
  successRatePercent: number;
  failureRatePercent: number;
  failureExcludingTimeoutRatePercent?: number;
  timeoutRatePercent: number;
  retryRatePercent: number;
  activeSockets: number;
  attachedListeners: number;
  backloggedQueues: Array<{ botId: string; queueName: string; pending: number; oldestPendingAgeMs: number }>;
  bottlenecks: RuntimeQueueBottleneck[];
  perAccount: RuntimeQueueAccountStats[];
}

export interface RuntimeIntelligenceSnapshot {
  capturedAtMs: number;
  uptimeMs: number;
  instanceId: string;
  lifecycleState: 'STARTING' | 'READY' | 'RECOVERING' | 'RESTARTING' | 'ERROR';
  bootReason: string;
  healthScore: number;
  healthGrade: 'OPTIMAL' | 'DEGRADED' | 'CRITICAL';
  diagnosis?: RuntimeHealthDiagnosis;
  deductions: RuntimeHealthDeduction[];
  recommendations: RuntimeHealthRecommendation[];
  resources: RuntimeResourceMetrics;
  apiLatency: RuntimeApiLatencySummary;
  subsystems: {
    waTotalAccounts: number;
    waConnectedAccounts: number;
    waReconnectingAccounts: number;
    waOfflineAccounts?: number;
    waErrorAccounts: number;
    pluginsTotal: number;
    pluginsEnabled: number;
    pluginsErrored: number;
    thermalState: ThermalState;
    batteryPercent: number | null;
  };
  crashLoopProtection: RuntimeCrashLoopStatus;
  accountIsolation: Record<string, RuntimeAccountRecoveryStatus>;
  incidents: RuntimeIncidentRecord[];
  queueSummary?: RuntimeQueueSummary;
  backpressure?: RuntimeBackpressurePolicy;
}

export interface RuntimeIntelligenceRecoveryResult {
  ok: boolean;
  blockedByCrashLoop: boolean;
  botId?: string;
  action: RuntimeRecoveryAction;
  resolvedAction: Exclude<RuntimeRecoveryAction, 'AUTO'>;
  cause: RuntimeIncidentCause;
  detail: string;
  incident: RuntimeIncidentRecord;
  snapshot: RuntimeIntelligenceSnapshot;
}

export interface RuntimeIntelligenceDiagnosticReport {
  generatedAtIso: string;
  product: 'WA AGENT';
  packageName: 'wa.agent.cuya';
  excludesCredentials: true;
  snapshot: RuntimeIntelligenceSnapshot;
  sanitizedNotes: string[];
}

// --- Unified Telemetry & Event Bus ---
export type TelemetryEventSource =
  | 'RUNTIME'
  | 'RECOVERY'
  | 'WATCHDOG'
  | 'WORKFLOW'
  | 'WHATSAPP'
  | 'PLUGIN'
  | 'REMOTE_LAN'
  | 'REMOTE_CONTROL'
  | 'AI_ASSISTANT'
  | 'SECURITY'
  | 'BUSINESS'
  | 'SYSTEM';

export type TelemetryEventSeverity = 'DEBUG' | 'INFO' | 'WARN' | 'ERROR' | 'CRITICAL';

export interface CoreTelemetryEvent {
  id: string;
  timestampMs: number;
  source: TelemetryEventSource;
  category: string;
  eventType: string;
  severity: TelemetryEventSeverity;
  botId?: string;
  correlationId?: string;
  outcome?: 'SUCCESS' | 'FAILED' | 'BLOCKED' | 'SKIPPED' | 'PENDING' | 'INFO';
  message: string;
  metadata?: Record<string, unknown>;
}

export interface CoreTelemetrySnapshot {
  events: CoreTelemetryEvent[];
  totalRecorded: number;
  countsBySource: Record<string, number>;
  countsBySeverity: Record<string, number>;
  updatedAtMs: number;
}

export interface ConnectionHistoryEvent {
  id: string;
  timestampMs: number;
  state: BotConnectionState;
  previousState?: BotConnectionState;
  reason?: string;
  attempt?: number;
  reconnectAttempt?: number;
}

export type LanPermissionScope = 'READ_ONLY' | 'OPERATOR' | 'ADMIN_LAN';
export type LanDevicePairingStatus = 'PENDING' | 'APPROVED' | 'REVOKED' | 'EXPIRED';

export interface LanPairingChallengeInfo {
  pairingId: string;
  pairingCode: string;
  deviceLabel: string;
  scope: LanPermissionScope;
  botId?: string;
  status: LanDevicePairingStatus;
  createdAtMs: number;
  expiresAtMs: number;
  approvedAtMs: number | null;
  clientIp: string | null;
}

export interface LanRemoteAuditEntry {
  id: string;
  timestampMs: number;
  tokenId: string;
  tokenLabel: string;
  scope: LanPermissionScope;
  clientIp: string;
  method: string;
  path: string;
  allowed: boolean;
  statusCode: number;
  detail: string;
}

export type AiAssistMode =
  | 'DRAFT_REPLY'
  | 'SUMMARIZE'
  | 'SUGGEST_WORKFLOW'
  | 'WHATSAPP_QA'
  | 'TROUBLESHOOT'
  | 'DIAGNOSE'
  | 'ACTIVITY_ANALYSIS'
  | 'PLUGIN_ASSIST';

export interface AiWorkflowDraftPreview {
  workflow: Omit<
    AutomationWorkflow,
    'id' | 'executionCount' | 'lastExecutedAtMs' | 'lastError' | 'createdAtMs' | 'updatedAtMs'
  >;
  validationOk: boolean;
  validationErrors: string[];
  warnings: string[];
  requiresApproval: boolean;
  riskyActions: string[];
  summary: string;
}

export type RemoteTransportMode = 'DISABLED' | 'RELAY_TUNNEL' | 'DIRECT_ORIGIN';
export type RemoteTunnelState =
  | 'DISABLED'
  | 'DISCONNECTED'
  | 'CONNECTING'
  | 'CONNECTED'
  | 'RECONNECTING'
  | 'ERROR';
export type RemotePermissionScope = 'VIEW_ONLY' | 'OPERATOR' | 'REMOTE_ADMIN';
export type RemotePairingStatus = 'PENDING' | 'CLAIMED' | 'REVOKED' | 'EXPIRED';

export interface RemotePairingChallengeInfo {
  pairingId: string;
  pairingCode: string;
  qrDataUrl?: string | null;
  claimUrl?: string | null;
  deviceLabel: string;
  scope: RemotePermissionScope;
  botId?: string;
  issuedByUserId?: string;
  status: RemotePairingStatus;
  createdAtMs: number;
  expiresAtMs: number;
  claimedAtMs: number | null;
  failedAttempts: number;
  maxAttempts: number;
  claimedDeviceId: string | null;
}

export interface TrustedRemoteDeviceInfo {
  deviceId: string;
  deviceName: string;
  platform: string;
  browserHint: string;
  tokenPreview: string;
  tokenVersion: number;
  scope: RemotePermissionScope;
  botId?: string;
  issuedByUserId?: string;
  pairingId?: string;
  transportLastUsed: 'REMOTE_TUNNEL' | 'REMOTE_DIRECT' | 'LOCAL';
  lastIpHint: string | null;
  createdAtMs: number;
  expiresAtMs: number;
  lastSeenAtMs: number | null;
  lastRotatedAtMs: number | null;
  revokedAtMs: number | null;
  activeWsCount: number;
  online: boolean;
  active: boolean;
  expired: boolean;
  revoked: boolean;
}

export interface RemoteAuditEntry {
  id: string;
  timestampMs: number;
  deviceId: string;
  deviceName: string;
  scope: RemotePermissionScope;
  transport: 'REMOTE_TUNNEL' | 'REMOTE_DIRECT' | 'PAIRING';
  clientIpHint: string;
  method: string;
  path: string;
  allowed: boolean;
  statusCode: number;
  detail: string;
}

export type RemoteRelayAuthStatus = 'SECURE' | 'PROVISIONING_REQUIRED' | 'ERROR';
export type RemoteRelayEndpointMode = 'LOCKED_CANONICAL' | 'LOCAL_STAGING_OVERRIDE';

export interface RemoteRelayConfigPublic {
  mode: RemoteTransportMode;
  enabled: boolean;
  relayUrl: string;
  publicOriginUrl: string;
  hostId: string;
  hostLabel: string;
  hasRelaySecret: boolean;
  relaySecretPreview: string;
  relayUrlMode?: RemoteRelayEndpointMode;
  browserProxyMode?: 'LOCKED_CANONICAL';
  authStatus?: RemoteRelayAuthStatus;
  authStatusReason?: string | null;
  credentialFingerprint?: string | null;
  credentialVersion?: number;
  tokenExpiresAtMs?: number | null;
  lastProvisionedAtMs?: number | null;
  lastRotatedAtMs?: number | null;
  allowLocalRelay?: boolean;
  autoReconnect: boolean;
  e2eVerification: boolean;
  updatedAtMs: number | null;
}

export interface RemoteTunnelStatusInfo {
  state: RemoteTunnelState;
  connected: boolean;
  relayUrl: string;
  remoteDashboardUrl: string | null;
  connectedSinceMs: number | null;
  lastConnectedAtMs?: number | null;
  lastDisconnectedAtMs?: number | null;
  lastAttemptAtMs: number | null;
  lastPingMs: number | null;
  latencyMs: number | null;
  reconnectCount: number;
  nextRetryDelayMs: number | null;
  lastError: string | null;
  activeTunneledHttpRequests: number;
  activeTunneledWsStreams: number;
}

export interface RemoteControlStatusSnapshot {
  config: RemoteRelayConfigPublic;
  tunnel: RemoteTunnelStatusInfo;
  activeDeviceCount: number;
  onlineDeviceCount: number;
  devices: TrustedRemoteDeviceInfo[];
  pairings: RemotePairingChallengeInfo[];
  auditLogs: RemoteAuditEntry[];
  ownerLockConfigured: boolean;
  keystoreAvailable: boolean;
}

export type RuntimeHealthDiagnosisStatus =
  | 'HEALTHY'
  | 'DEGRADED'
  | 'HIGH_LOAD'
  | 'CRITICAL'
  | 'RECOVERING';

export interface RuntimeHealthDiagnosis {
  status: RuntimeHealthDiagnosisStatus;
  previousStatus: RuntimeHealthDiagnosisStatus | null;
  changedAtMs: number;
  reasons: string[];
  summary: string;
  activeAlertsCount: number;
}

export type CoreErrorCategory =
  | 'NETWORK_ERROR'
  | 'WHATSAPP_DISCONNECTED'
  | 'BAILEYS_ERROR'
  | 'TEMP_STORAGE_ERROR'
  | 'MEDIA_PROCESSING_ERROR'
  | 'TIMEOUT'
  | 'ABORTED'
  | 'RESOURCE_LIMIT'
  | 'AUTHORIZATION_ERROR'
  | 'PLUGIN_ERROR'
  | 'UNKNOWN_ERROR';

export type CoreErrorDisposition =
  | 'TRANSIENT_RETRYABLE'
  | 'PERMANENT'
  | 'INTENTIONAL_CANCEL'
  | 'OWNER_ACTION_REQUIRED';

export interface ClassifiedErrorInfo {
  category: CoreErrorCategory;
  disposition: CoreErrorDisposition;
  retryable: boolean;
  permanent: boolean;
  intentionalCancel: boolean;
  ownerActionRequired: boolean;
  stage: string;
  failureSource: string;
  originalErrorName: string;
  errorCode: string | null;
  sanitizedMessage: string;
  evidence: string[];
}

export type JobTimelineEventType =
  | 'RECEIVED'
  | 'QUEUED'
  | 'STARTED'
  | 'PROCESSING'
  | 'RETRYING'
  | 'COMPLETED'
  | 'FAILED'
  | 'CANCELLED';

export type JobTraceFinalStatus = 'ACTIVE' | 'RETRYING' | 'COMPLETED' | 'FAILED' | 'CANCELLED';

export interface JobTraceTimelineEvent {
  id: string;
  timestampMs: number;
  traceId: string;
  jobId: string;
  attemptId?: string;
  attempt?: number;
  botId: string;
  eventType: JobTimelineEventType;
  stage: string;
  durationMs: number | null;
  errorCategory?: CoreErrorCategory;
  failureSource?: string;
  message: string;
}

export interface JobTraceRetryAttempt {
  attempt: number;
  attemptId: string;
  startedAtMs: number;
  failedAtMs: number;
  delayMs: number;
  stage: string;
  errorCategory: CoreErrorCategory;
  failureSource: string;
  sanitizedMessage: string;
}

export interface JobTraceRecord {
  traceId: string;
  jobId: string;
  jobKey: string | null;
  botId: string;
  botLabel: string;
  jobType: string;
  queueName: string | null;
  stage: string;
  startedAtMs: number;
  finishedAtMs: number | null;
  durationMs: number | null;
  retryCount: number;
  finalStatus: JobTraceFinalStatus;
  failureSource: string | null;
  errorClassification: ClassifiedErrorInfo | null;
  stageDurationsMs: Record<string, number>;
  retryHistory: JobTraceRetryAttempt[];
  tempWorkspaces: string[];
  timeline: JobTraceTimelineEvent[];
}

export interface JobTraceQuerySnapshot {
  traces: JobTraceRecord[];
  totalStored: number;
  updatedAtMs: number;
}

export interface IncidentOverviewSnapshot {
  totalTrackedTraces: number;
  recentFailedCount: number;
  activeCount: number;
  retryableFailedCount: number;
  permanentFailedCount: number;
  ownerActionRequiredCount: number;
  countsByCategory: Record<string, number>;
  countsByBot: Record<string, number>;
  recentFailures: JobTraceRecord[];
  updatedAtMs: number;
}

export interface SystemOpsSummarySnapshot {
  capturedAtMs: number;
  lifecycleState: string;
  uptimeMs: number;
  waConnectedCount: number;
  waTotalCount: number;
  remoteMode: RemoteTransportMode;
  remoteTunnelState: RemoteTunnelState;
  remoteOnlineDevices: number;
  remoteActiveDevices: number;
  lanRunning: boolean;
  lanActiveTokens: number;
  memoryRssMb: number;
  osRamUsedPercent: number;
  cpuPercent: number;
  eventLoopLagMs: number;
  healthScore: number;
  healthGrade: 'OPTIMAL' | 'DEGRADED' | 'CRITICAL';
  diagnosis?: RuntimeHealthDiagnosis;
}

// --- Studio / Private Inbox Local Read-Only Archive (Phase 3) ---
export type StudioChatType = 'PERSONAL' | 'GROUP';

export type StudioMessageDirection = 'INCOMING' | 'OUTGOING';

export type StudioMessageKind =
  | 'TEXT'
  | 'IMAGE'
  | 'VIDEO'
  | 'AUDIO'
  | 'VOICE_NOTE'
  | 'STICKER'
  | 'GIF'
  | 'DOCUMENT'
  | 'LOCATION'
  | 'CONTACT'
  | 'VIEW_ONCE'
  | 'OTHER';

export type StudioMediaAvailability =
  | 'NONE'
  | 'AVAILABLE'
  | 'UNAVAILABLE'
  | 'PENDING'
  | 'EXPIRED';

export type StudioFilterCategory =
  | 'ALL'
  | 'UNOPENED'
  | 'PERSONAL'
  | 'GROUP'
  | 'MEDIA'
  | 'IMAGE'
  | 'VIDEO'
  | 'AUDIO'
  | 'DOCUMENT'
  | 'ARCHIVED';

export interface StudioQuotedRef {
  stanzaId?: string;
  participant?: string;
  senderName?: string;
  text?: string;
  messageKind?: StudioMessageKind;
}

export interface StudioLocationPayload {
  latitude: number;
  longitude: number;
  name?: string;
  address?: string;
}

export interface StudioContactPayload {
  displayName: string;
  phone?: string;
  vcard?: string;
}

export type StudioMediaDownloadStatus =
  | 'QUEUED'
  | 'DOWNLOADING'
  | 'SAVED'
  | 'SKIPPED'
  | 'FAILED'
  | 'RETENTION_REMOVED';

export interface StudioReaction {
  emoji: string;
  senderId: string;
  senderName?: string;
  timestampMs: number;
}

export interface StudioMediaArchiveSettings {
  autoDownloadMedia: boolean;
  maxMediaFileSizeMb: number;
  maxMediaStorageMb: number;
  allowedMediaKinds: StudioMessageKind[];
}

export interface StudioHistorySyncStatus {
  supported: boolean;
  fullHistoryEnabled: boolean;
  note: string;
  lastSyncedAtMs?: number;
  syncedMessageCount?: number;
}

export interface StudioMessageCursor {
  beforeTimestampMs: number;
  beforeArchivedAtMs?: number;
  beforeMessageId: string;
}

export interface StudioMessageRecord {
  id: string;
  chatId: string;
  messageId: string;
  senderId: string;
  senderName: string;
  participantJid?: string;
  pushName?: string;
  timestampMs: number;
  direction: StudioMessageDirection;
  messageKind: StudioMessageKind;
  textContent: string;
  caption?: string;
  quoted?: StudioQuotedRef;
  mediaId?: string;
  mediaLocalPath?: string;
  mediaMimeType?: string;
  mediaFileName?: string;
  mediaSizeBytes?: number;
  mediaDurationSec?: number;
  mediaSha256?: string;
  mediaAvailability: StudioMediaAvailability;
  mediaUnavailableReason?: string;
  mediaDownloadStatus?: StudioMediaDownloadStatus;
  mediaDownloadAttempts?: number;
  mediaErrorCode?: string;
  isViewOnce?: boolean;
  rvoLinkedMediaId?: string;
  editedAtMs?: number;
  revokedAtMs?: number;
  isSystem?: boolean;
  reactions?: StudioReaction[];
  location?: StudioLocationPayload;
  contact?: StudioContactPayload;
  sourceMeta?: {
    sourceType?: 'LIVE' | 'RVO' | 'MEDIA_INDEX' | 'HISTORY_SYNC' | 'DEMO';
    contentType?: string;
  };
  openedInStudio: boolean;
  openedInStudioAtMs?: number;
  archivedAtMs: number;
}

export interface StudioGroupParticipant {
  jid: string;
  displayName: string;
  identityLabel: string;
  role: 'OWNER' | 'ADMIN' | 'MEMBER';
}

export interface StudioConversationSummary {
  chatId: string;
  chatType: StudioChatType;
  displayName: string;
  identityLabel: string;
  avatarUrl?: string;
  lastMessageId: string;
  lastMessagePreview: string;
  lastMessageKind: StudioMessageKind;
  lastMessageAtMs: number;
  lastMediaAvailability: StudioMediaAvailability;
  unopenedCount: number;
  messageCount: number;
  archivedMediaCount?: number;
  lastMessageDirection?: StudioMessageDirection;
  groupSize?: number;
  groupDescription?: string;
  groupParticipants?: StudioGroupParticipant[];
  groupMetadataStatus?: 'RESOLVED' | 'MISSING_METADATA' | 'UNAVAILABLE';
  archived: boolean;
  archivedAtMs?: number;
}

export interface StudioRetentionPolicy {
  maxMessagesPerChat: number;
  maxConversations: number;
  maxAgeDays: number;
}

export interface StudioReadReceiptPolicy {
  studioNeverSendsReadReceipts: true;
  autoReadChatEnabled: boolean;
  autoReadStatusEnabled: boolean;
}

export type StudioStorageWarningLevel = 'NONE' | 'NEAR_LIMIT' | 'FULL';

export interface StudioStorageWarningState {
  level: StudioStorageWarningLevel;
  dismissedAtMs?: number;
  lastTriggeredAtMs?: number;
  reason?: string;
}

export interface StudioMediaStorageKindUsage {
  kind: StudioMessageKind;
  count: number;
  bytes: number;
}

export interface StudioStorageCleanupCandidate {
  recordId: string;
  chatId: string;
  chatName: string;
  messageId: string;
  messageKind: StudioMessageKind;
  fileName?: string;
  sizeBytes: number;
  timestampMs: number;
  olderThanRetention: boolean;
}

export interface StudioStorageCleanupPreview {
  candidateCount: number;
  estimatedBytesFreed: number;
  oldestDateMs?: number;
  newestDateMs?: number;
  byKind: StudioMediaStorageKindUsage[];
  items: StudioStorageCleanupCandidate[];
}

export interface StudioMediaStorageStats {
  usedBytes: number;
  maxBytes: number;
  usageRatio: number;
  savedCount: number;
  queuedCount: number;
  failedCount: number;
  retentionRemovedCount: number;
  unavailableCount: number;
  oldestMediaAtMs?: number;
  breakdownByKind: StudioMediaStorageKindUsage[];
  warning: StudioStorageWarningState;
  cleanupPreview: StudioStorageCleanupPreview;
}

export interface StudioMediaCleanupApprovalResponse {
  deletedCount: number;
  freedBytes: number;
  skippedCount: number;
  preservedMessagesCount: number;
  mediaStats: StudioMediaStorageStats;
}

export interface StudioConversationsResponse {
  botId: string;
  schemaVersion: number;
  conversations: StudioConversationSummary[];
  totalConversations: number;
  totalUnopened: number;
  totalMessages: number;
  retention: StudioRetentionPolicy;
  mediaSettings?: StudioMediaArchiveSettings;
  mediaStats?: StudioMediaStorageStats;
  historySyncStatus?: StudioHistorySyncStatus;
  readReceiptPolicy: StudioReadReceiptPolicy;
  updatedAtMs: number;
}

export interface StudioMessagesResponse {
  botId: string;
  chatId: string;
  conversation: StudioConversationSummary | null;
  messages: StudioMessageRecord[];
  hasMore: boolean;
  nextCursor?: StudioMessageCursor | null;
  readReceiptPolicy: StudioReadReceiptPolicy;
}

