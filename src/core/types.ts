export type AccountConnectionState =
  | 'STOPPED'
  | 'INITIALIZING'
  | 'QR_REQUIRED'
  | 'CONNECTING'
  | 'CONNECTED'
  | 'RECONNECTING'
  | 'LOGGED_OUT'
  | 'V2_SOURCE_PENDING'
  | 'ERROR';

export type PairingMethod = 'QR' | 'PAIRING_CODE';

export type ChatFilterMode = 'ALL' | 'WHITELIST' | 'BLACKLIST';

export type MediaKind = 'IMAGE' | 'VIDEO';

export interface MediaAttachment {
  kind: MediaKind;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  sourceUrl: string;
  caption?: string;
}

export interface AccountStoragePaths {
  rootDir: string;
  authDir: string;
  sessionDir: string;
  dbDir: string;
  configDir: string;
  cacheDir: string;
  logsDir: string;
}

export interface CommandAlias {
  id: string;
  alias: string;
  targetCommand: string;
  enabled: boolean;
}

export interface AccountConfig {
  prefix: string;
  autoReconnect: boolean;
  maxReconnectAttempts: number;
  selfMode: boolean;
  chatFilterMode: ChatFilterMode;
  allowedJids: string[];
  blockedJids: string[];
  cooldownSeconds: number;
  maintenanceMode: boolean;
  maintenanceMessage: string;
  commandAliases: CommandAlias[];
}

export interface WhatsAppAccount {
  id: string;
  label: string;
  phoneNumberHint: string;
  state: AccountConnectionState;
  requiresQrPairing: boolean;
  qrPayload: string | null;
  pairingCode: string | null;
  isPendingV2Source: boolean;
  activeSocketId: string | null;
  sessionPresent: boolean;
  reconnectAttempts: number;
  lastError: string | null;
  lastHealthCheckMs: number | null;
  config: AccountConfig;
  storagePaths: AccountStoragePaths;
  bootCount: number;
}

export type LogSeverity = 'INFO' | 'WARN' | 'ERROR';

export interface RuntimeLogEntry {
  id: string;
  timestampMs: number;
  accountId: string | null;
  severity: LogSeverity;
  message: string;
}

export type AccessRole = 'USER' | 'REGISTERED' | 'PARTNER' | 'OWNER';

export interface AccessControlRule {
  jid: string;
  displayName: string;
  accessLevel: AccessRole;
  isOwner: boolean;
  isPartner: boolean;
}

export interface V2PluginDeclaration {
  name: string;
  category: string;
  accessLevel: AccessRole;
  isOwner: boolean;
  isPartner: boolean;
  enabled: boolean;
}

export type TaskExecutionStatus = 'EXECUTED' | 'DRY_RUN' | 'SKIPPED' | 'FAILED';

export interface TaskExecutionRecord {
  id: string;
  timestampMs: number;
  status: TaskExecutionStatus;
  note: string;
  resolvedPayload?: string;
}

export interface ScheduledTask {
  id: string;
  title: string;
  accountId: string;
  targetJid: string;
  messagePayload: string;
  media?: MediaAttachment | null;
  intervalMinutes: number;
  enabled: boolean;
  quietHoursEnabled: boolean;
  quietStart: string;
  quietEnd: string;
  lastExecutedAtMs: number | null;
  lastResultNote: string | null;
  history: TaskExecutionRecord[];
}

export interface AiGovernanceConfig {
  enabled: boolean;
  ownerApprovedProvider: boolean;
  ownerApprovedDataScope: boolean;
  ownerApprovedSpendLimit: boolean;
}

export interface SecurityLockConfig {
  pinLockEnabled: boolean;
  pinCode: string;
  biometricPreferred: boolean;
}

export type NetworkStatusMode = 'ONLINE_WIFI' | 'ONLINE_CELLULAR' | 'OFFLINE';

export interface WatchdogConfig {
  batteryOptimizationExempt: boolean;
  wakeLockForScheduler: boolean;
  autoRecoverOnNetworkRestore: boolean;
  autoRecoverOnError: boolean;
  networkCheckIntervalSec: number;
}

export interface BroadcastTemplate {
  id: string;
  name: string;
  messageText: string;
  media?: MediaAttachment | null;
  createdAtMs: number;
}

export interface AntiBanThrottleConfig {
  minDelaySec: number;
  maxDelaySec: number;
  maxMessagesPerMinute: number;
  rotateAccounts: boolean;
  pauseOnQuietHours: boolean;
}

export type KeywordMatchMode = 'EXACT' | 'CONTAINS' | 'STARTS_WITH' | 'REGEX';

export interface AutoResponderRule {
  id: string;
  name: string;
  accountId: string; // 'ALL' or specific accountId
  matchMode: KeywordMatchMode;
  pattern: string;
  caseSensitive: boolean;
  replyText: string;
  media?: MediaAttachment | null;
  cooldownSeconds: number;
  ignoreGroups: boolean;
  enabled: boolean;
  hitCount: number;
  lastTriggeredAtMs: number | null;
}

export type MediaSourceCategory =
  | 'AUTO_RESPONDER'
  | 'BROADCAST'
  | 'SCHEDULER'
  | 'RESEND'
  | 'MANUAL';

export interface ProcessedMediaItem {
  id: string;
  media: MediaAttachment;
  source: MediaSourceCategory;
  sourceLabel: string;
  accountId: string;
  targetJid: string;
  caption: string;
  processedAtMs: number;
}

export type VerificationTier =
  | 'Designed'
  | 'Implemented'
  | 'Compiled'
  | 'Installed'
  | 'Tested on physical device'
  | 'Verified live';

export interface VerificationItem {
  tier: VerificationTier;
  completed: boolean;
  summary: string;
}
