import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { AiSettingsManager } from './aiSettingsManager.ts';
import { registerGlobalGeminiConfigResolver } from './geminiClient.ts';
import {
  DEFAULT_SERVER_CONFIG,
  pickSafeParsedConfigObject,
  resolveSafeSubpath,
  sanitizePrivacySettings,
  validateConfigPatchInput,
} from './configManager.ts';
import { atomicWriteFileWithFsync } from './connectionResilience.ts';
import { maskPhoneNumber, StructuredBotLogger } from './logger.ts';
import {
  applyStagedSessionToTarget,
  buildFeatureNextState,
  collectWhatsAppSessionBundle,
  decryptAndVerifyFullMigration,
  exportEncryptedFullMigration,
  FULL_MIGRATION_FORMAT,
  FULL_MIGRATION_WARNINGS,
  FullMigrationError,
  stageAndVerifySessionDirectory,
  verifyRestoredSessionOnDisk,
  type EncryptedFullMigrationEnvelope,
  type FullMigrationBotSessionBundle,
  type FullMigrationPreviewReport,
  type FullMigrationRestoreResult,
} from './fullMigration.ts';
import { type ConfigMigrationState } from './configMigration.ts';
import { PERMANENT_DEVELOPER_WHATSAPP } from './messageFormatter.ts';
import { PluginStoreManager } from './pluginStore.ts';
import { SecretCrypto } from './secretCrypto.ts';
import {
  computeNextDeviceContextState,
  createDefaultDeviceContextState,
  normalizeLoadedDeviceContextState,
  type DeviceContextUpdatePayload,
} from './connectionNotifier.ts';
import { CUYARA_FEATURE_REGISTRY } from '../src/core/groupFeatureRegistry.ts';
import {
  LocalOwnerSecurityManager,
  type LanDashboardController,
} from './localSecurityManager.ts';
import type { RemoteControlManager } from './remoteControlManager.ts';
import { IncidentTraceStore } from './incidentDiagnostics.ts';
import { RuntimeIntelligenceService, classifyIncidentCause } from './runtimeIntelligence.ts';
import {
  registerTempFallbackRoot,
  unregisterTempFallbackRoot,
} from './tempDirectoryManager.ts';
import { CoreTelemetryBus } from './telemetryEventBus.ts';
import { UserAuthManager } from './userAuthManager.ts';
import type {
  AutoReadStoryConfig,
  BotConnectionState,
  BotInstanceSummary,
  BotLogEntry,
  BotRuntimeInfo,
  MultiAccountAutomationItem,
  MultiAccountAutomationSnapshot,
  MultiAccountNormalizedState,
  MultiBotSnapshot,
} from './types.ts';
import { WhatsAppBotRuntime, type DeviceContextState } from './whatsappRuntime.ts';

interface StoredBotRecord {
  id: string;
  label: string;
  ownerUserId?: string;
  enabled: boolean;
  isDefault: boolean;
  createdAtMs: number;
}

export interface TenantScope {
  userId: string;
  rootDir: string;
  secretCrypto: SecretCrypto;
  aiSettings: AiSettingsManager;
}

export class BotAccessDeniedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BotAccessDeniedError';
  }
}

interface BotsRegistryFile {
  activeBotId: string;
  bots: StoredBotRecord[];
}

export class MultiBotManager {
  private readonly storageRootDir: string;
  private readonly registryPath: string;
  private readonly globalConfigPath: string;
  private readonly deviceContextPath: string;
  private readonly sharedForwardedDedup = new Set<string>();
  private readonly sharedSecretCrypto: SecretCrypto;
  private readonly sharedLogger: StructuredBotLogger;
  private readonly sharedAiSettings: AiSettingsManager;
  private readonly sharedPluginStore: PluginStoreManager;
  private readonly userAuthManager: UserAuthManager;
  private readonly localOwnerSecurity: LocalOwnerSecurityManager;
  private readonly telemetryBus: CoreTelemetryBus;
  private readonly incidentTraceStore: IncidentTraceStore;
  private readonly runtimeIntelligence: RuntimeIntelligenceService;
  private readonly hostInstanceUid: string;
  private lanDashboardController: LanDashboardController | null = null;
  private remoteControlManager: RemoteControlManager | null = null;
  private readonly tenantScopes = new Map<string, TenantScope>();
  private readonly runtimes = new Map<string, WhatsAppBotRuntime>();
  private readonly runtimeUnsubs = new Map<string, Array<() => void>>();
  private readonly lastBotStates = new Map<string, BotConnectionState>();
  private watchdogTimer: ReturnType<typeof setInterval> | null = null;
  private fastBackpressureCheckTimer: ReturnType<typeof setTimeout> | null = null;
  private watchdogRunning = false;
  private unsubSharedLogger: (() => void) | null = null;

  private activeBotId = 'default';
  private registryRecords: StoredBotRecord[] = [];
  private globalConfig: AutoReadStoryConfig;
  private deviceContext: DeviceContextState;

  private readonly snapshotListeners = new Set<(snap: MultiBotSnapshot) => void>();
  private readonly botStatusListeners = new Set<(info: BotRuntimeInfo) => void>();
  private readonly botQrListeners = new Set<(payload: { botId: string; qrData: string | null }) => void>();
  private readonly botLogListeners = new Set<(entry: BotLogEntry) => void>();

  constructor(storageRootDir = process.env.BOT_STORAGE_DIR || path.resolve(process.cwd(), 'data', 'core')) {
    this.storageRootDir = path.resolve(storageRootDir);
    fs.mkdirSync(this.storageRootDir, { recursive: true });
    registerTempFallbackRoot(this.storageRootDir);
    this.registryPath = resolveSafeSubpath(this.storageRootDir, 'bots.json');
    this.globalConfigPath = resolveSafeSubpath(this.storageRootDir, 'global-config.json');
    this.deviceContextPath = resolveSafeSubpath(this.storageRootDir, 'device-context.json');

    this.hostInstanceUid = this.loadOrCreateHostInstanceUid();
    this.telemetryBus = new CoreTelemetryBus(this.storageRootDir);
    this.incidentTraceStore = new IncidentTraceStore(this.storageRootDir, {
      telemetryBus: this.telemetryBus,
    });
    this.userAuthManager = new UserAuthManager(this.storageRootDir);
    this.userAuthManager.setHostIdResolver(() => this.hostInstanceUid);
    this.localOwnerSecurity = new LocalOwnerSecurityManager(this.storageRootDir);
    this.localOwnerSecurity.setHostIdResolver(() => this.hostInstanceUid);
    this.sharedLogger = new StructuredBotLogger(200, { botId: 'global', botLabel: 'CUYARA Hub' });
    this.sharedSecretCrypto = new SecretCrypto(this.storageRootDir);
    this.sharedAiSettings = new AiSettingsManager(
      this.storageRootDir,
      this.sharedSecretCrypto,
      this.sharedLogger
    );
    registerGlobalGeminiConfigResolver(() => this.sharedAiSettings.resolveGeminiConfig());
    this.sharedPluginStore = new PluginStoreManager();
    this.tenantScopes.set('admin', {
      userId: 'admin',
      rootDir: this.storageRootDir,
      secretCrypto: this.sharedSecretCrypto,
      aiSettings: this.sharedAiSettings,
    });

    this.globalConfig = this.loadGlobalConfig();
    this.deviceContext = this.loadDeviceContext();
    this.loadRegistry();

    for (const rec of this.registryRecords) {
      this.createRuntimeForRecord(rec);
    }

    this.runtimeIntelligence = new RuntimeIntelligenceService(this.storageRootDir, {
      getAccountsSnapshot: () =>
        this.registryRecords.map((rec) => ({
          botId: rec.id,
          enabled: rec.enabled,
          info: this.runtimes.get(rec.id)?.getInfo() ?? this.getDefaultRuntime().getInfo(),
        })),
      getPluginsSnapshots: () =>
        Array.from(this.runtimes.values()).map((rt) => rt.getPluginRegistry()),
      getQueuesSnapshot: () =>
        this.registryRecords
          .map((rec) => this.runtimes.get(rec.id)?.getRuntimeQueueSnapshot())
          .filter((item): item is NonNullable<typeof item> => Boolean(item)),
      applyBackpressurePolicy: (policy) => {
        for (const rt of this.runtimes.values()) {
          rt.applyBackpressurePolicy(policy);
        }
        if (policy.level === 'CRITICAL') {
          this.scheduleFastBackpressureRecoveryCheck();
        }
      },
      reconnectWhatsAppAccounts: () => this.reconnectEnabledBots(),
      reconnectAccount: async (botId) => {
        const rec = this.registryRecords.find((r) => r.id === botId);
        const rt = this.runtimes.get(botId);
        if (!rt || (rec && !rec.enabled)) {
          return { ok: false, detail: `Akun "${botId}" tidak aktif atau tidak ditemukan.` };
        }
        const outcome = await rt.recoverAfterNetworkChange();
        return {
          ok: outcome !== 'SKIPPED',
          detail:
            outcome === 'RECONNECTED'
              ? `Akun "${botId}" berhasil disambungkan ulang.`
              : outcome === 'HEALTHY'
                ? `Akun "${botId}" sudah terhubung sehat.`
                : `Akun "${botId}" dilewati (belum ada sesi terdaftar atau dihentikan manual).`,
        };
      },
      recoverPlugins: async () => {
        const recoveredPluginIds: string[] = [];
        const isolatedPluginIds: string[] = [];
        for (const rt of this.runtimes.values()) {
          const res = await rt.recoverErroredPlugins();
          recoveredPluginIds.push(...res.recoveredIds);
          isolatedPluginIds.push(...res.isolatedIds);
        }
        return {
          recoveredPluginIds: Array.from(new Set(recoveredPluginIds)),
          isolatedPluginIds: Array.from(new Set(isolatedPluginIds)),
        };
      },
      syncStateAndAutoResume: async () => {
        const resumedIds = await this.autoResumeEnabledBots();
        return { resumedIds };
      },
      telemetryBus: this.telemetryBus,
    });

    this.watchdogTimer = setInterval(() => {
      void this.runPerAccountSelfHealingTick();
    }, 30_000);
    if (typeof (this.watchdogTimer as { unref?: () => void }).unref === 'function') {
      (this.watchdogTimer as { unref: () => void }).unref();
    }

    this.unsubSharedLogger = this.sharedLogger.subscribe((entry) => {
      let targetBotId: string | undefined;
      let cleanMsg = entry.message;
      const prefixMatch = /^\[bot:([a-zA-Z0-9_-]+)\]\s*(.*)$/.exec(cleanMsg);
      if (prefixMatch) {
        targetBotId = prefixMatch[1];
        cleanMsg = prefixMatch[2] || cleanMsg;
      }
      const targetRuntime =
        (targetBotId ? this.runtimes.get(targetBotId) : undefined) ??
        this.runtimes.get(this.activeBotId) ??
        this.runtimes.get('default');
      targetRuntime?.logExternal(entry.severity, entry.category, cleanMsg);
    });
  }

  private cloneConfig(cfg: AutoReadStoryConfig): AutoReadStoryConfig {
    return {
      ...cfg,
      accessMode: cfg.accessMode === 'PUBLIC' ? 'PUBLIC' : 'SELF',
      batteryMode:
        cfg.batteryMode === 'BATTERY_SAVER' || cfg.batteryMode === 'PERFORMANCE'
          ? cfg.batteryMode
          : 'BALANCED',
      emojis: [...cfg.emojis],
      blackList: [...cfg.blackList],
      whiteList: [...cfg.whiteList],
      priorityNumbers: [...cfg.priorityNumbers],
      commandPrefixes: [...(cfg.commandPrefixes ?? ['.', '#', '!', '/'])],
      commandTriggerMode:
        cfg.commandTriggerMode === 'PREFIX_REQUIRED' ? 'PREFIX_REQUIRED' : 'PREFIX_OPTIONAL',
      customCommandPrefix: cfg.customCommandPrefix ?? '',
      commandCaseInsensitive: cfg.commandCaseInsensitive !== false,
      nativeInteractiveEnabled: cfg.nativeInteractiveEnabled === true,
      nativeInteractivePolicyVersion: 3,
      nativePollMenuEnabled: cfg.nativePollMenuEnabled === true,
      nativeQuickReplyTestEnabled: cfg.nativeQuickReplyTestEnabled === true,
      privacySettings: cfg.privacySettings
        ? { ...cfg.privacySettings }
        : DEFAULT_SERVER_CONFIG.privacySettings
          ? { ...DEFAULT_SERVER_CONFIG.privacySettings }
          : undefined,
    };
  }

  private loadGlobalConfig(): AutoReadStoryConfig {
    if (!fs.existsSync(this.globalConfigPath)) {
      const initial = this.cloneConfig(DEFAULT_SERVER_CONFIG);
      this.writeJsonAtomic(this.globalConfigPath, initial);
      return initial;
    }
    try {
      const rawParsed: unknown = JSON.parse(fs.readFileSync(this.globalConfigPath, 'utf8'));
      const parsed = pickSafeParsedConfigObject(rawParsed);
      const migrated: AutoReadStoryConfig = {
        ...this.cloneConfig(DEFAULT_SERVER_CONFIG),
        ...parsed,
        accessMode: parsed.accessMode === 'PUBLIC' ? 'PUBLIC' : 'SELF',
        batteryMode:
          parsed.batteryMode === 'BATTERY_SAVER' || parsed.batteryMode === 'PERFORMANCE'
            ? parsed.batteryMode
            : 'BALANCED',
        emojis: Array.isArray(parsed.emojis) ? [...parsed.emojis] : [...DEFAULT_SERVER_CONFIG.emojis],
        blackList: Array.isArray(parsed.blackList) ? [...parsed.blackList] : [],
        whiteList: Array.isArray(parsed.whiteList) ? [...parsed.whiteList] : [],
        priorityNumbers: Array.isArray(parsed.priorityNumbers) ? [...parsed.priorityNumbers] : [],
        commandPrefixes: Array.isArray(parsed.commandPrefixes)
          ? [...parsed.commandPrefixes]
          : [...(DEFAULT_SERVER_CONFIG.commandPrefixes ?? ['.', '#', '!', '/'])],
        commandTriggerMode:
          parsed.commandTriggerMode === 'PREFIX_REQUIRED' ? 'PREFIX_REQUIRED' : 'PREFIX_OPTIONAL',
        customCommandPrefix:
          typeof parsed.customCommandPrefix === 'string'
            ? parsed.customCommandPrefix.replace(/\s+/g, '').trim().slice(0, 12)
            : '',
        commandCaseInsensitive: parsed.commandCaseInsensitive !== false,
        reconnectNotifyDeveloperEnabled: true,
        reconnectNotifyDeveloperNumber: PERMANENT_DEVELOPER_WHATSAPP,
        nativeInteractiveEnabled:
          parsed.nativeInteractivePolicyVersion === 3
            ? parsed.nativeInteractiveEnabled === true
            : false,
        nativeInteractivePolicyVersion: 3,
        nativePollMenuEnabled: parsed.nativePollMenuEnabled === true,
        nativeQuickReplyTestEnabled: parsed.nativeQuickReplyTestEnabled === true,
        locationRequired: true,
        locationOptInEnabled: true,
        privacySettings: sanitizePrivacySettings(
          parsed.privacySettings,
          DEFAULT_SERVER_CONFIG.privacySettings
        ),
      };
      if (
        parsed.nativeInteractivePolicyVersion !== 3 ||
        typeof parsed.nativeInteractiveEnabled !== 'boolean' ||
        typeof parsed.nativePollMenuEnabled !== 'boolean' ||
        typeof parsed.nativeQuickReplyTestEnabled !== 'boolean' ||
        parsed.locationRequired !== true ||
        parsed.locationOptInEnabled !== true
      ) {
        this.writeJsonAtomic(this.globalConfigPath, migrated);
      }
      return migrated;
    } catch {
      return this.cloneConfig(DEFAULT_SERVER_CONFIG);
    }
  }

  private writeJsonAtomic(filePath: string, data: unknown): void {
    atomicWriteFileWithFsync(filePath, JSON.stringify(data, null, 2));
  }

  private loadRegistry(): void {
    if (!fs.existsSync(this.registryPath)) {
      this.activeBotId = 'default';
      this.registryRecords = [
        {
          id: 'default',
          label: 'Bot Utama',
          ownerUserId: 'admin',
          enabled: true,
          isDefault: true,
          createdAtMs: Date.now(),
        },
      ];
      this.saveRegistry();
      return;
    }
    try {
      const parsed = JSON.parse(fs.readFileSync(this.registryPath, 'utf8')) as BotsRegistryFile;
      const list = Array.isArray(parsed.bots) ? parsed.bots : [];
      if (!list.some((b) => b.id === 'default')) {
        list.unshift({
          id: 'default',
          label: 'Bot Utama',
          ownerUserId: 'admin',
          enabled: true,
          isDefault: true,
          createdAtMs: Date.now(),
        });
      }
      this.registryRecords = list.map((b) => ({
        id: String(b.id).replace(/[^a-zA-Z0-9_-]/g, '_') || 'default',
        label: String(b.label || b.id).trim() || 'CUYARA Bot',
        ownerUserId:
          typeof b.ownerUserId === 'string' && b.ownerUserId.trim()
            ? b.ownerUserId.replace(/[^a-zA-Z0-9_-]/g, '_')
            : 'admin',
        enabled: b.enabled !== false,
        isDefault: b.id === 'default',
        createdAtMs: Number(b.createdAtMs) || Date.now(),
      }));
      this.activeBotId = this.registryRecords.some((b) => b.id === parsed.activeBotId)
        ? parsed.activeBotId
        : 'default';
    } catch {
      this.activeBotId = 'default';
      this.registryRecords = [
        {
          id: 'default',
          label: 'Bot Utama',
          ownerUserId: 'admin',
          enabled: true,
          isDefault: true,
          createdAtMs: Date.now(),
        },
      ];
      this.saveRegistry();
    }
  }

  private saveRegistry(): void {
    this.writeJsonAtomic(this.registryPath, {
      activeBotId: this.activeBotId,
      bots: this.registryRecords,
    });
  }

  getTenantScope(userId = 'admin'): TenantScope {
    const cleanUid = String(userId || 'admin').replace(/[^a-zA-Z0-9_-]/g, '_') || 'admin';
    const existing = this.tenantScopes.get(cleanUid);
    if (existing) return existing;

    const usersRoot = resolveSafeSubpath(this.storageRootDir, 'users');
    const tenantRoot = resolveSafeSubpath(usersRoot, cleanUid);
    fs.mkdirSync(tenantRoot, { recursive: true });
    const tenantLogger = new StructuredBotLogger(120, { botId: `tenant_${cleanUid}`, botLabel: cleanUid });
    const secretCrypto = new SecretCrypto(tenantRoot);
    const aiSettings = new AiSettingsManager(tenantRoot, secretCrypto, tenantLogger);
    const scope: TenantScope = {
      userId: cleanUid,
      rootDir: tenantRoot,
      secretCrypto,
      aiSettings,
    };
    this.tenantScopes.set(cleanUid, scope);
    return scope;
  }

  private assertValidScopedId(rawId: string, label: string): string {
    const clean = String(rawId ?? '').trim();
    if (!/^[a-zA-Z0-9_-]{1,64}$/.test(clean)) {
      throw new Error(`Identifier ${label} tidak valid.`);
    }
    return clean;
  }

  private getWorkspaceDirForBot(botId: string, ownerUserId = 'admin'): string {
    const safeBotId = this.assertValidScopedId(botId, 'botId');
    const cleanUid = this.assertValidScopedId(ownerUserId || 'admin', 'ownerUserId');
    if (cleanUid !== 'admin') {
      const tenant = this.getTenantScope(cleanUid);
      const userBotsRoot = resolveSafeSubpath(tenant.rootDir, 'bots');
      fs.mkdirSync(userBotsRoot, { recursive: true });
      return resolveSafeSubpath(userBotsRoot, safeBotId);
    }
    if (safeBotId === 'default') return this.storageRootDir;
    const botsRoot = resolveSafeSubpath(this.storageRootDir, 'bots');
    fs.mkdirSync(botsRoot, { recursive: true });
    return resolveSafeSubpath(botsRoot, safeBotId);
  }

  private createRuntimeForRecord(rec: StoredBotRecord): WhatsAppBotRuntime {
    const existing = this.runtimes.get(rec.id);
    if (existing) return existing;

    const ownerUid = rec.ownerUserId || 'admin';
    const tenant = this.getTenantScope(ownerUid);
    const workspaceDir = this.getWorkspaceDirForBot(rec.id, ownerUid);
    const runtime = new WhatsAppBotRuntime(workspaceDir, {
      botId: rec.id,
      botLabel: rec.label,
      botEnabled: rec.enabled,
      authNamespace: rec.id === 'default' ? process.env.SESSION_NAMESPACE || 'default' : 'default',
      initialDefaults: rec.id === 'default' ? undefined : this.cloneConfig(this.globalConfig),
      sharedForwardedDedup: this.sharedForwardedDedup,
      sharedSecretCrypto: tenant.secretCrypto,
      sharedAiSettings: tenant.aiSettings,
      sharedPluginStore: this.sharedPluginStore,
      sharedRootDir: tenant.rootDir,
      getDeviceLocationLabel: () => this.deviceContext.locationLabel,
      getSharedDeviceContext: () => ({ ...this.deviceContext }),
      updateSharedDeviceContext: (patch) => this.updateDeviceContext(patch),
      telemetryBus: this.telemetryBus,
      sharedIncidentTraceStore: this.incidentTraceStore,
      getSanitizedDiagnosticReport: () => this.runtimeIntelligence.buildSanitizedDiagnosticReport(),
    });

    runtime.setLocalSecurityProviders({
      getLanDashboard: () => this.lanDashboardController,
      getOwnerSecurity: () => this.localOwnerSecurity,
      getRemoteControl: () => this.remoteControlManager,
    });

    const unsubStatus = runtime.subscribeStatus((info) => {
      const prev = this.lastBotStates.get(rec.id);
      if (prev !== info.connectionState) {
        this.lastBotStates.set(rec.id, info.connectionState);
        if (info.connectionState === 'ERROR') {
          const cause = classifyIncidentCause(info.lastError || '', 'WHATSAPP');
          this.runtimeIntelligence.recordIncident({
            subsystem: 'WHATSAPP',
            botId: rec.id,
            cause,
            message: info.lastError || `Koneksi akun "${rec.label}" mengalami error.`,
            countTowardCrashLoop: cause !== 'NETWORK_LOSS',
          });
        } else if (info.connectionState === 'CONNECTED') {
          this.runtimeIntelligence.recordAccountHealthy(rec.id);
        }
      }
      for (const cb of this.botStatusListeners) cb(info);
      this.emitSnapshotUpdate();
    });
    const unsubQr = runtime.subscribeQr((qrData) => {
      for (const cb of this.botQrListeners) cb({ botId: rec.id, qrData });
    });
    const unsubLog = runtime.subscribeLogs((entry) => {
      for (const cb of this.botLogListeners) cb(entry);
    });

    this.runtimes.set(rec.id, runtime);
    this.runtimeUnsubs.set(rec.id, [unsubStatus, unsubQr, unsubLog]);
    return runtime;
  }

  getStorageRootDir(): string {
    return this.storageRootDir;
  }

  getIncidentTraceStore(): IncidentTraceStore {
    return this.incidentTraceStore;
  }

  private loadDeviceContext(): DeviceContextState {
    if (!fs.existsSync(this.deviceContextPath)) {
      return createDefaultDeviceContextState();
    }
    try {
      const parsed = JSON.parse(
        fs.readFileSync(this.deviceContextPath, 'utf8')
      ) as Partial<DeviceContextState>;
      const normalized = normalizeLoadedDeviceContextState(parsed);
      if (parsed.locationOptInEnabled !== true) {
        this.writeJsonAtomic(this.deviceContextPath, normalized);
      }
      return normalized;
    } catch {
      return createDefaultDeviceContextState();
    }
  }

  getDeviceContext(): DeviceContextState {
    return { ...this.deviceContext };
  }

  updateDeviceContext(input: DeviceContextUpdatePayload): DeviceContextState {
    const next = computeNextDeviceContextState(this.deviceContext, input);
    this.deviceContext = next;
    this.writeJsonAtomic(this.deviceContextPath, next);
    if (this.globalConfig.locationRequired !== true || this.globalConfig.locationOptInEnabled !== true) {
      this.globalConfig = {
        ...this.globalConfig,
        locationRequired: true,
        locationOptInEnabled: true,
      };
      this.writeJsonAtomic(this.globalConfigPath, this.globalConfig);
    }
    return { ...next };
  }

  getSharedForwardedDedup(): Set<string> {
    return this.sharedForwardedDedup;
  }

  getAiSettingsManager(): AiSettingsManager {
    return this.sharedAiSettings;
  }

  getPluginStoreManager(): PluginStoreManager {
    return this.sharedPluginStore;
  }

  getUserAuthManager(): UserAuthManager {
    return this.userAuthManager;
  }

  getLocalOwnerSecurity(): LocalOwnerSecurityManager {
    return this.localOwnerSecurity;
  }

  getRuntimeIntelligence(): RuntimeIntelligenceService {
    return this.runtimeIntelligence;
  }

  getTelemetryBus(): CoreTelemetryBus {
    return this.telemetryBus;
  }

  setLanDashboardController(controller: LanDashboardController | null): void {
    this.lanDashboardController = controller;
  }

  getLanDashboardController(): LanDashboardController | null {
    return this.lanDashboardController;
  }

  private loadOrCreateHostInstanceUid(): string {
    const uidPath = resolveSafeSubpath(this.storageRootDir, '.cuyara_host_uid');
    try {
      if (fs.existsSync(uidPath)) {
        const existing = fs.readFileSync(uidPath, 'utf8').trim();
        if (/^inst_[a-f0-9]{24,64}$/i.test(existing)) {
          return existing;
        }
      }
    } catch {
      // Regenerate below if unreadable
    }
    const generated = `inst_${crypto.randomBytes(16).toString('hex')}`;
    try {
      fs.writeFileSync(uidPath, generated, { encoding: 'utf8', mode: 0o600 });
    } catch {
      // Non-fatal fallback
    }
    return generated;
  }

  getHostInstanceUid(): string {
    return this.hostInstanceUid;
  }

  setRemoteControlManager(manager: RemoteControlManager | null): void {
    this.remoteControlManager = manager;
  }

  getRemoteControlManager(): RemoteControlManager | null {
    return this.remoteControlManager;
  }

  getBotOwnerId(botId: string): string | null {
    const rec = this.registryRecords.find((b) => b.id === botId);
    return rec ? rec.ownerUserId || 'admin' : null;
  }

  assertBotOwnership(botId: string, userId: string): StoredBotRecord {
    const safeBotId = this.assertValidScopedId(botId, 'botId');
    const rec = this.registryRecords.find((b) => b.id === safeBotId);
    if (!rec) {
      throw new Error(`Bot "${safeBotId}" tidak ditemukan.`);
    }
    const owner = rec.ownerUserId || 'admin';
    if (owner !== userId) {
      throw new BotAccessDeniedError(`Akses ditolak: bot "${safeBotId}" bukan milik akun Anda.`);
    }
    return rec;
  }

  hasRuntime(botId: string): boolean {
    const clean = String(botId ?? '').trim();
    if (!clean) return false;
    return this.runtimes.has(clean);
  }

  hasExistingTenant(userId: string): boolean {
    const cleanUid = String(userId ?? '').replace(/[^a-zA-Z0-9_-]/g, '_');
    if (!cleanUid) return false;
    if (cleanUid === 'admin') return true;
    if (this.tenantScopes.has(cleanUid)) return true;
    if (this.userAuthManager.getUserById(cleanUid)) return true;
    try {
      const usersRoot = resolveSafeSubpath(this.storageRootDir, 'users');
      const tenantRoot = resolveSafeSubpath(usersRoot, cleanUid);
      return fs.existsSync(tenantRoot);
    } catch {
      return false;
    }
  }

  getRuntime(botId?: string): WhatsAppBotRuntime {
    const requested = (botId || this.activeBotId || 'default').trim();
    const target = this.runtimes.get(requested) ?? this.runtimes.get('default');
    if (!target) {
      throw new Error(`Bot runtime "${requested}" tidak ditemukan.`);
    }
    return target;
  }

  getRuntimeForUser(botId: string | undefined, userId: string): WhatsAppBotRuntime {
    const requested = String(botId ?? '').trim();
    if (requested) {
      this.assertBotOwnership(requested, userId);
      const rt = this.runtimes.get(requested);
      if (!rt) throw new Error(`Bot runtime "${requested}" tidak ditemukan.`);
      return rt;
    }
    const ownedRecords = this.registryRecords.filter((b) => (b.ownerUserId || 'admin') === userId);
    if (ownedRecords.length === 0) {
      throw new Error('Anda belum memiliki bot WhatsApp. Buat bot baru terlebih dahulu.');
    }
    const preferred =
      ownedRecords.find((b) => b.id === this.activeBotId) ?? ownedRecords[0];
    const rt = this.runtimes.get(preferred.id);
    if (!rt) throw new Error('Bot runtime Anda tidak tersedia.');
    return rt;
  }

  getDefaultRuntime(): WhatsAppBotRuntime {
    return this.getRuntime('default');
  }

  getActiveBotId(): string {
    return this.activeBotId;
  }

  setActiveBotId(botId: string, userId?: string): MultiBotSnapshot {
    if (!this.runtimes.has(botId)) {
      throw new Error(`Bot "${botId}" tidak ditemukan.`);
    }
    if (userId) {
      this.assertBotOwnership(botId, userId);
      return this.getSnapshotForUser(userId, botId);
    }
    this.activeBotId = botId;
    this.saveRegistry();
    this.runtimes
      .get(botId)
      ?.logExternal('INFO', 'SYSTEM', `Bot "${this.runtimes.get(botId)?.getBotLabel() ?? botId}" dipilih sebagai bot aktif.`);
    const snap = this.getSnapshot();
    this.emitSnapshotUpdate();
    return snap;
  }

  getGlobalConfig(): AutoReadStoryConfig {
    return this.cloneConfig(this.globalConfig);
  }

  updateGlobalConfig(
    patch: Partial<AutoReadStoryConfig>,
    applyToExistingBots = false
  ): MultiBotSnapshot {
    const validated = validateConfigPatchInput(patch);
    if (!validated.ok) {
      throw new Error(validated.error);
    }
    const safePatch = validated.patch;
    const nextPrivacy = safePatch.privacySettings
      ? sanitizePrivacySettings(safePatch.privacySettings, this.globalConfig.privacySettings)
      : this.globalConfig.privacySettings
        ? { ...this.globalConfig.privacySettings }
        : undefined;
    this.globalConfig = {
      ...this.globalConfig,
      ...safePatch,
      reconnectNotifyDeveloperEnabled: true,
      reconnectNotifyDeveloperNumber: PERMANENT_DEVELOPER_WHATSAPP,
      nativeInteractiveEnabled:
        typeof safePatch.nativeInteractiveEnabled === 'boolean'
          ? safePatch.nativeInteractiveEnabled
          : this.globalConfig.nativeInteractiveEnabled === true,
      nativeInteractivePolicyVersion: 3,
      nativePollMenuEnabled:
        typeof safePatch.nativePollMenuEnabled === 'boolean'
          ? safePatch.nativePollMenuEnabled
          : this.globalConfig.nativePollMenuEnabled === true,
      nativeQuickReplyTestEnabled:
        typeof safePatch.nativeQuickReplyTestEnabled === 'boolean'
          ? safePatch.nativeQuickReplyTestEnabled
          : this.globalConfig.nativeQuickReplyTestEnabled === true,
      locationRequired: true,
      locationOptInEnabled: true,
      emojis: Array.isArray(safePatch.emojis) ? [...safePatch.emojis] : [...this.globalConfig.emojis],
      blackList: Array.isArray(safePatch.blackList)
        ? [...safePatch.blackList]
        : [...this.globalConfig.blackList],
      whiteList: Array.isArray(safePatch.whiteList)
        ? [...safePatch.whiteList]
        : [...this.globalConfig.whiteList],
      priorityNumbers: Array.isArray(safePatch.priorityNumbers)
        ? [...safePatch.priorityNumbers]
        : [...this.globalConfig.priorityNumbers],
      commandPrefixes: Array.isArray(safePatch.commandPrefixes)
        ? [...safePatch.commandPrefixes]
        : [...(this.globalConfig.commandPrefixes ?? ['.', '#', '!', '/'])],
      privacySettings: nextPrivacy,
    };
    this.writeJsonAtomic(this.globalConfigPath, this.globalConfig);

    if (applyToExistingBots) {
      for (const rt of this.runtimes.values()) {
        rt.updateConfig(safePatch);
      }
    }

    const snap = this.getSnapshot();
    this.emitSnapshotUpdate();
    return snap;
  }

  addBot(input: {
    label: string;
    id?: string;
    inheritGlobalConfig?: boolean;
    ownerUserId?: string;
    maxBotsForOwner?: number;
  }): BotInstanceSummary {
    const ownerUserId = String(input.ownerUserId || 'admin').replace(/[^a-zA-Z0-9_-]/g, '_') || 'admin';
    const maxTotal = Math.max(5, Math.min(100, Number(process.env.MAX_TOTAL_BOTS || 25) || 25));
    if (this.registryRecords.length >= maxTotal) {
      throw new Error(`Batas maksimum total bot pada server (${maxTotal}) telah tercapai.`);
    }
    const maxPerOwner =
      typeof input.maxBotsForOwner === 'number' && input.maxBotsForOwner >= 1
        ? input.maxBotsForOwner
        : Math.max(1, Number(process.env.MAX_BOTS_PER_USER || 5) || 5);
    if (ownerUserId !== 'admin') {
      const ownedCount = this.registryRecords.filter((b) => (b.ownerUserId || 'admin') === ownerUserId).length;
      if (ownedCount >= maxPerOwner) {
        throw new Error(`Batas maksimum ${maxPerOwner} bot untuk akun Anda telah tercapai.`);
      }
    }

    const cleanLabel = String(input.label ?? '').trim();
    if (!cleanLabel) {
      throw new Error('Label bot wajib diisi.');
    }
    const baseSlug = (input.id || cleanLabel)
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 22);
    const ownerPrefix = ownerUserId === 'admin' ? '' : `${ownerUserId.slice(0, 10)}_`;
    let candidateId =
      baseSlug && baseSlug !== 'default'
        ? `${ownerPrefix}${baseSlug}`
        : `${ownerPrefix}bot_${Date.now().toString(36)}`;
    if (this.runtimes.has(candidateId) || candidateId === 'default') {
      candidateId = `${candidateId}_${Date.now().toString(36).slice(-4)}`;
    }

    const rec: StoredBotRecord = {
      id: candidateId,
      label: cleanLabel,
      ownerUserId,
      enabled: true,
      isDefault: false,
      createdAtMs: Date.now(),
    };

    const tenant = this.getTenantScope(ownerUserId);
    const workspaceDir = this.getWorkspaceDirForBot(rec.id, ownerUserId);
    fs.mkdirSync(workspaceDir, { recursive: true });
    // Pass globalConfig only when inheritGlobalConfig !== false; otherwise strictly Section C defaults
    const runtime = new WhatsAppBotRuntime(workspaceDir, {
      botId: rec.id,
      botLabel: rec.label,
      botEnabled: rec.enabled,
      authNamespace: 'default',
      initialDefaults:
        input.inheritGlobalConfig === false
          ? this.cloneConfig(DEFAULT_SERVER_CONFIG)
          : this.cloneConfig(this.globalConfig),
      sharedForwardedDedup: this.sharedForwardedDedup,
      sharedSecretCrypto: tenant.secretCrypto,
      sharedAiSettings: tenant.aiSettings,
      sharedPluginStore: this.sharedPluginStore,
      sharedRootDir: tenant.rootDir,
      getDeviceLocationLabel: () => this.deviceContext.locationLabel,
      getSharedDeviceContext: () => ({ ...this.deviceContext }),
      updateSharedDeviceContext: (patch) => this.updateDeviceContext(patch),
      telemetryBus: this.telemetryBus,
      sharedIncidentTraceStore: this.incidentTraceStore,
      getSanitizedDiagnosticReport: () => this.runtimeIntelligence.buildSanitizedDiagnosticReport(),
    });

    runtime.setLocalSecurityProviders({
      getLanDashboard: () => this.lanDashboardController,
      getOwnerSecurity: () => this.localOwnerSecurity,
      getRemoteControl: () => this.remoteControlManager,
    });

    const unsubStatus = runtime.subscribeStatus((info) => {
      const prev = this.lastBotStates.get(rec.id);
      if (prev !== info.connectionState) {
        this.lastBotStates.set(rec.id, info.connectionState);
        if (info.connectionState === 'ERROR') {
          const cause = classifyIncidentCause(info.lastError || '', 'WHATSAPP');
          this.runtimeIntelligence.recordIncident({
            subsystem: 'WHATSAPP',
            botId: rec.id,
            cause,
            message: info.lastError || `Koneksi akun "${rec.label}" mengalami error.`,
            countTowardCrashLoop: cause !== 'NETWORK_LOSS',
          });
        } else if (info.connectionState === 'CONNECTED') {
          this.runtimeIntelligence.recordAccountHealthy(rec.id);
        }
      }
      for (const cb of this.botStatusListeners) cb(info);
      this.emitSnapshotUpdate();
    });
    const unsubQr = runtime.subscribeQr((qrData) => {
      for (const cb of this.botQrListeners) cb({ botId: rec.id, qrData });
    });
    const unsubLog = runtime.subscribeLogs((entry) => {
      for (const cb of this.botLogListeners) cb(entry);
    });

    this.runtimes.set(rec.id, runtime);
    this.runtimeUnsubs.set(rec.id, [unsubStatus, unsubQr, unsubLog]);
    this.registryRecords.push(rec);
    this.saveRegistry();

    const summary = this.buildSummary(rec, runtime);
    runtime.logExternal('SUCCESS', 'SYSTEM', `Bot baru "${rec.label}" (${rec.id}) ditambahkan ke Multi-Bot.`);
    this.emitSnapshotUpdate();
    return summary;
  }

  async updateBot(
    botId: string,
    patch: { label?: string; enabled?: boolean }
  ): Promise<BotInstanceSummary> {
    const rec = this.registryRecords.find((b) => b.id === botId);
    const runtime = this.runtimes.get(botId);
    if (!rec || !runtime) {
      throw new Error(`Bot "${botId}" tidak ditemukan.`);
    }

    if (typeof patch.label === 'string' && patch.label.trim()) {
      rec.label = patch.label.trim();
    }
    if (typeof patch.enabled === 'boolean') {
      rec.enabled = patch.enabled;
      if (!patch.enabled) {
        await runtime.stopBot();
      }
    }
    runtime.setBotMetadata({ label: rec.label, enabled: rec.enabled });
    runtime.logExternal(
      'INFO',
      'SYSTEM',
      `Pengaturan bot "${rec.label}" diperbarui (enabled=${String(rec.enabled)}).`
    );
    this.saveRegistry();
    this.emitSnapshotUpdate();
    return this.buildSummary(rec, runtime);
  }

  async startBot(botId: string): Promise<BotRuntimeInfo> {
    const rec = this.registryRecords.find((b) => b.id === botId);
    const runtime = this.getRuntime(botId);
    if (rec && !rec.enabled) {
      throw new Error(`Bot "${rec.label}" sedang nonaktif (disabled). Aktifkan bot terlebih dahulu.`);
    }
    await runtime.startBot();
    return runtime.getInfo();
  }

  async stopBot(botId: string): Promise<BotRuntimeInfo> {
    const runtime = this.getRuntime(botId);
    await runtime.stopBot();
    return runtime.getInfo();
  }

  async reconnectBot(botId: string): Promise<BotRuntimeInfo> {
    const rec = this.registryRecords.find((b) => b.id === botId);
    const runtime = this.getRuntime(botId);
    if (rec && !rec.enabled) {
      throw new Error(`Bot "${rec.label}" sedang nonaktif (disabled). Aktifkan bot terlebih dahulu.`);
    }
    await runtime.reconnectBot();
    return runtime.getInfo();
  }

  async requestQrPairing(botId: string, isRefresh = false): Promise<BotRuntimeInfo> {
    const rec = this.registryRecords.find((b) => b.id === botId);
    const runtime = this.getRuntime(botId);
    if (rec && !rec.enabled) {
      throw new Error(`Bot "${rec.label}" sedang nonaktif (disabled). Aktifkan bot terlebih dahulu.`);
    }
    return runtime.requestQrPairing(isRefresh);
  }

  async requestPairingCode(botId: string, phoneNumber: string): Promise<{ code: string; info: BotRuntimeInfo }> {
    const rec = this.registryRecords.find((b) => b.id === botId);
    const runtime = this.getRuntime(botId);
    if (rec && !rec.enabled) {
      throw new Error(`Bot "${rec.label}" sedang nonaktif (disabled). Aktifkan bot terlebih dahulu.`);
    }
    const code = await runtime.requestPairingCode(phoneNumber);
    return { code, info: runtime.getInfo() };
  }

  async deleteBotSession(botId: string): Promise<BotRuntimeInfo> {
    const safeBotId = this.assertValidScopedId(botId, 'botId');
    const rec = this.registryRecords.find((b) => b.id === safeBotId);
    if (!rec) {
      throw new Error(`Bot "${safeBotId}" tidak ditemukan.`);
    }
    const runtime = this.runtimes.get(safeBotId);
    if (!runtime) {
      throw new Error(`Bot runtime "${safeBotId}" tidak ditemukan.`);
    }
    await runtime.deleteSession();
    this.lastBotStates.set(safeBotId, 'LOGGED_OUT');
    this.runtimeIntelligence.recordAccountHealthy(safeBotId);
    return runtime.getInfo();
  }

  async removeBot(botId: string): Promise<MultiBotSnapshot> {
    const safeBotId = this.assertValidScopedId(botId, 'botId');
    if (safeBotId === 'default') {
      throw new Error('Bot Utama (default) tidak dapat dihapus; gunakan Delete Session jika ingin reset sesi.');
    }
    const idx = this.registryRecords.findIndex((b) => b.id === safeBotId);
    if (idx === -1) {
      throw new Error(`Bot "${safeBotId}" tidak ditemukan.`);
    }

    const rec = this.registryRecords[idx];
    const ownerUid = rec.ownerUserId || 'admin';
    const runtime = this.runtimes.get(safeBotId);
    if (runtime) {
      runtime.cancelQueuedAndActiveWork(`Bot "${safeBotId}" removed`);
      await runtime.deleteSession();
      await runtime.shutdown();
    }
    const unsubs = this.runtimeUnsubs.get(safeBotId) ?? [];
    for (const u of unsubs) u();
    this.runtimeUnsubs.delete(safeBotId);
    this.runtimes.delete(safeBotId);
    this.lastBotStates.delete(safeBotId);
    this.runtimeIntelligence.removeAccountState(safeBotId);
    this.registryRecords.splice(idx, 1);

    if (this.activeBotId === safeBotId) {
      this.activeBotId = 'default';
    }
    this.saveRegistry();

    const workspaceDir = this.getWorkspaceDirForBot(safeBotId, ownerUid);
    if (workspaceDir !== this.storageRootDir) {
      unregisterTempFallbackRoot(workspaceDir);
      if (fs.existsSync(workspaceDir)) {
        fs.rmSync(workspaceDir, { recursive: true, force: true });
      }
      if (fs.existsSync(workspaceDir)) {
        throw new Error(`Gagal menghapus seluruh direktori sesi bot "${safeBotId}".`);
      }
    }

    const snap = this.getSnapshot();
    this.runtimes
      .get(this.activeBotId)
      ?.logExternal('WARN', 'SYSTEM', `Bot "${safeBotId}" dihapus permanen dari Multi-Bot.`);
    this.emitSnapshotUpdate();
    return snap;
  }

  private buildSummary(rec: StoredBotRecord, runtime: WhatsAppBotRuntime): BotInstanceSummary {
    return {
      id: rec.id,
      label: rec.label,
      ownerUserId: rec.ownerUserId || 'admin',
      enabled: rec.enabled,
      isDefault: rec.isDefault,
      workspaceDir: runtime.getStorageRootDir(),
      createdAtMs: rec.createdAtMs,
      info: runtime.getInfo(),
      config: runtime.getConfig(),
    };
  }

  getSnapshot(): MultiBotSnapshot {
    const bots = this.registryRecords
      .map((rec) => {
        const rt = this.runtimes.get(rec.id);
        return rt ? this.buildSummary(rec, rt) : null;
      })
      .filter((x): x is BotInstanceSummary => x !== null);

    return {
      activeBotId: this.activeBotId,
      globalConfig: this.cloneConfig(this.globalConfig),
      bots,
    };
  }

  getSnapshotForUser(userId: string, preferredActiveBotId?: string): MultiBotSnapshot {
    const bots = this.registryRecords
      .filter((rec) => (rec.ownerUserId || 'admin') === userId)
      .map((rec) => {
        const rt = this.runtimes.get(rec.id);
        return rt ? this.buildSummary(rec, rt) : null;
      })
      .filter((x): x is BotInstanceSummary => x !== null);

    const active =
      (preferredActiveBotId && bots.some((b) => b.id === preferredActiveBotId) ? preferredActiveBotId : '') ||
      (bots.some((b) => b.id === this.activeBotId) ? this.activeBotId : bots[0]?.id ?? '');

    return {
      activeBotId: active,
      globalConfig: this.cloneConfig(this.globalConfig),
      bots,
    };
  }

  async setDefaultBot(botId: string, userId?: string): Promise<MultiAccountAutomationSnapshot> {
    const cleanId = String(botId ?? '').trim();
    if (!this.runtimes.has(cleanId)) {
      throw new Error(`Bot "${cleanId}" tidak ditemukan.`);
    }
    if (userId) {
      this.assertBotOwnership(cleanId, userId);
    }
    for (const rec of this.registryRecords) {
      rec.isDefault = rec.id === cleanId;
    }
    this.activeBotId = cleanId;
    this.saveRegistry();
    this.runtimes
      .get(cleanId)
      ?.logExternal('INFO', 'SYSTEM', `Akun bot "${cleanId}" dipilih sebagai bot default & aktif.`);
    this.emitSnapshotUpdate();
    return this.getMultiAccountAutomationOverview(userId);
  }

  async getMultiAccountAutomationOverview(userId?: string): Promise<MultiAccountAutomationSnapshot> {
    const records = userId
      ? this.registryRecords.filter((rec) => (rec.ownerUserId || 'admin') === userId)
      : [...this.registryRecords];

    const mapNormalizedState = (info: BotRuntimeInfo): MultiAccountNormalizedState => {
      if (info.connectionState === 'CONNECTED') return 'CONNECTED';
      if (info.connectionState === 'ERROR' || info.connectionState === 'LOGGED_OUT') return 'ERROR';
      if (
        info.connectionState === 'RECONNECTING' ||
        info.connectionState === 'NETWORK_OFFLINE' ||
        info.runtimeState === 'RECONNECTING'
      ) {
        return 'RECOVERING';
      }
      if (
        info.connectionState === 'QR_REQUIRED' ||
        info.connectionState === 'PAIRING_CODE_REQUIRED'
      ) {
        return 'PAIRING';
      }
      if (info.connectionState === 'CONNECTING' || info.runtimeState === 'STARTING') {
        return 'CONNECTING';
      }
      return 'DISCONNECTED';
    };

    const intelligenceSnap = this.runtimeIntelligence.getSnapshot();
    const accounts: MultiAccountAutomationItem[] = [];
    for (const rec of records) {
      const rt = this.runtimes.get(rec.id);
      if (!rt) continue;
      const info = rt.getInfo();
      const ga = rt.getGroupAutomationManager();
      const gaStats = ga.getMultiAccountSummaryStats();
      const effCfg = ga.resolveEffectiveConfig();
      const telemetry = await rt.getMultiAccountTelemetry();
      const accIsolation = intelligenceSnap.accountIsolation?.[rec.id];
      const connHistory = info.connectionHistory ?? [];
      let accountScore = 100;
      if (!rec.enabled) accountScore -= 15;
      if (info.connectionState === 'ERROR' || info.connectionState === 'LOGGED_OUT') accountScore -= 40;
      else if (info.connectionState === 'RECONNECTING' || info.connectionState === 'NETWORK_OFFLINE') accountScore -= 12;
      else if (info.connectionState !== 'CONNECTED') accountScore -= 10;
      if (accIsolation?.locked) accountScore -= 30;
      else if ((accIsolation?.attemptsInWindow ?? 0) > 0) {
        accountScore -= Math.min(20, (accIsolation?.attemptsInWindow ?? 0) * 6);
      }
      accountScore = Math.max(0, Math.min(100, accountScore));

      accounts.push({
        botId: rec.id,
        label: rec.label,
        ownerUserId: rec.ownerUserId || 'admin',
        enabled: rec.enabled,
        isDefault: rec.isDefault,
        isActive: rec.id === this.activeBotId,
        normalizedState: mapNormalizedState(info),
        rawConnectionState: info.connectionState,
        lifecycleState: info.runtimeState ?? 'STOPPED',
        phoneMasked: info.connectedPhone
          ? maskPhoneNumber(info.connectedPhone, true)
          : info.sessionExists
            ? 'Sesi tersimpan (belum konek)'
            : 'Belum paired',
        groupsCount: telemetry.groupsCount,
        groupsMetadataAvailable: telemetry.groupsMetadataAvailable,
        activeFeaturesCount: gaStats.activeFeaturesCount,
        totalRegistryFeatures: CUYARA_FEATURE_REGISTRY.length,
        workflowsCount: gaStats.workflowsCount,
        activeWorkflowsCount: gaStats.activeWorkflowsCount,
        warningsCount: gaStats.warningsCount,
        moderationTriggersCount: gaStats.moderationTriggersCount,
        schedulerEnabled: telemetry.schedulerEnabled,
        lastError: info.lastError,
        lastActivityAtMs: telemetry.lastActivityAtMs,
        isolationScopeNote: `Sesi, aturan grup, & workflow terisolasi khusus bot "${rec.id}". Izin admin grup dievaluasi terpisah per grup.`,
        healthScore: accountScore,
        crashLoopLocked: Boolean(accIsolation?.locked),
        diagnosisStatus:
          accIsolation?.locked
            ? 'CRITICAL'
            : info.connectionState === 'ERROR' || info.connectionState === 'LOGGED_OUT'
              ? 'DEGRADED'
              : info.connectionState === 'RECONNECTING' || info.connectionState === 'NETWORK_OFFLINE'
                ? 'RECOVERING'
                : rt.getRuntimeQueueSnapshot().backlogged
                  ? 'HIGH_LOAD'
                  : 'HEALTHY',
        lastConnectedAtMs: info.lastSuccessfulConnectionAtMs ?? info.connectedSinceMs ?? null,
        lastDisconnectedAtMs: info.lastDisconnectedAtMs ?? null,
        reconnectAttempts: info.reconnectAttempts ?? 0,
        recoveryStatus: info.reconnectRecoveryStatus ?? undefined,
        connectionHistoryCount: connHistory.length,
        recentConnections: connHistory.slice(0, 6),
        effectivePolicy: {
          moderationIntelPolicy: effCfg.moderationIntelPolicy ?? 'WARN',
          moderationSimulationMode: Boolean(effCfg.moderationSimulationMode),
          welcomeEnabled: Boolean(effCfg.welcomeEnabled),
          antiLinkEnabled: Boolean(effCfg.antiLinkEnabled),
        },
        queueStats: rt.getRuntimeQueueSnapshot(),
      });
    }

    const defaultRec = records.find((r) => r.isDefault) ?? records[0];
    return {
      activeBotId:
        accounts.some((a) => a.botId === this.activeBotId)
          ? this.activeBotId
          : accounts[0]?.botId ?? this.activeBotId,
      defaultBotId: defaultRec?.id ?? this.activeBotId,
      accounts,
      updatedAtMs: Date.now(),
    };
  }

  listRuntimes(): WhatsAppBotRuntime[] {
    return Array.from(this.runtimes.values());
  }

  async propagateDeviceHealth(
    primaryRuntime: WhatsAppBotRuntime,
    input: {
      batteryPercent: number;
      isCharging: boolean;
      temperatureC: number;
      thermalStatus?: string;
      thermalStatusCode?: number;
      source?: 'ANDROID' | 'MANUAL_TEST';
    }
  ) {
    const primaryResult = await primaryRuntime.reportDeviceHealth(input);
    for (const rt of this.runtimes.values()) {
      if (rt !== primaryRuntime) {
        rt.applyExternalDeviceHealth(input);
      }
    }
    return primaryResult;
  }

  async notifyAllBotsNetworkState(input: {
    online: boolean;
    transport?: string;
    reason?: string;
  }): Promise<{
    online: boolean;
    transport: string;
    reconnectedIds: string[];
    healthyIds: string[];
    offlineWaitIds: string[];
    skippedIds: string[];
  }> {
    const online = Boolean(input.online);
    const transport = String(input.transport || (online ? 'ONLINE' : 'NONE')).toUpperCase();
    const reconnectedIds: string[] = [];
    const healthyIds: string[] = [];
    const offlineWaitIds: string[] = [];
    const skippedIds: string[] = [];

    const records = [...this.registryRecords];
    await Promise.allSettled(
      records.map(async (rec) => {
        const rt = this.runtimes.get(rec.id);
        if (!rt || !rec.enabled) {
          skippedIds.push(rec.id);
          return;
        }
        try {
          const outcome = await rt.notifyNetworkState({
            online,
            transport,
            reason: input.reason,
          });
          if (outcome === 'RECONNECTED') {
            reconnectedIds.push(rec.id);
          } else if (outcome === 'HEALTHY') {
            healthyIds.push(rec.id);
          } else if (outcome === 'OFFLINE_WAIT') {
            offlineWaitIds.push(rec.id);
          } else {
            skippedIds.push(rec.id);
          }
        } catch {
          skippedIds.push(rec.id);
        }
      })
    );

    return {
      online,
      transport,
      reconnectedIds,
      healthyIds,
      offlineWaitIds,
      skippedIds,
    };
  }

  async reconnectEnabledBots(): Promise<{
    reconnectedIds: string[];
    healthyIds: string[];
    skippedIds: string[];
  }> {
    const reconnectedIds: string[] = [];
    const healthyIds: string[] = [];
    const skippedIds: string[] = [];
    const records = [...this.registryRecords];
    await Promise.allSettled(
      records.map(async (rec) => {
        const rt = this.runtimes.get(rec.id);
        if (!rt || !rec.enabled) {
          skippedIds.push(rec.id);
          return;
        }
        try {
          const outcome =
            rt.getInfo().networkOnline === false
              ? await rt.notifyNetworkState({
                  online: true,
                  transport: 'ONLINE',
                  reason: 'network_recovered_trigger',
                })
              : await rt.recoverAfterNetworkChange();
          if (outcome === 'RECONNECTED') {
            reconnectedIds.push(rec.id);
          } else if (outcome === 'HEALTHY') {
            healthyIds.push(rec.id);
          } else {
            skippedIds.push(rec.id);
          }
        } catch {
          skippedIds.push(rec.id);
        }
      })
    );
    return { reconnectedIds, healthyIds, skippedIds };
  }

  async autoResumeEnabledBots(): Promise<string[]> {
    const resumedIds: string[] = [];
    const records = [...this.registryRecords];
    await Promise.allSettled(
      records.map(async (rec) => {
        const rt = this.runtimes.get(rec.id);
        if (
          !rt ||
          !rec.enabled ||
          rt.getDesiredState() !== 'STARTED' ||
          !rt.hasSavedRegisteredSession() ||
          rt.wasManuallyStopped()
        ) {
          return;
        }
        const info = rt.getInfo();
        const state = info.connectionState;
        if (
          state === 'CONNECTED' ||
          state === 'CONNECTING' ||
          (state === 'NETWORK_OFFLINE' && info.networkOnline === false)
        ) {
          return;
        }
        try {
          await rt.startBot();
          resumedIds.push(rec.id);
        } catch {
          // Non-fatal during startup auto-resume
        }
      })
    );
    return resumedIds;
  }

  subscribeSnapshots(listener: (snap: MultiBotSnapshot) => void): () => void {
    this.snapshotListeners.add(listener);
    return () => {
      this.snapshotListeners.delete(listener);
    };
  }

  subscribeAllBotStatus(listener: (info: BotRuntimeInfo) => void): () => void {
    this.botStatusListeners.add(listener);
    return () => {
      this.botStatusListeners.delete(listener);
    };
  }

  subscribeAllBotQr(listener: (payload: { botId: string; qrData: string | null }) => void): () => void {
    this.botQrListeners.add(listener);
    return () => {
      this.botQrListeners.delete(listener);
    };
  }

  subscribeAllBotLogs(listener: (entry: BotLogEntry) => void): () => void {
    this.botLogListeners.add(listener);
    return () => {
      this.botLogListeners.delete(listener);
    };
  }

  private emitSnapshotUpdate(): void {
    if (this.snapshotListeners.size === 0) return;
    const snap = this.getSnapshot();
    for (const cb of this.snapshotListeners) {
      cb(snap);
    }
  }

  private async runPerAccountSelfHealingTick(): Promise<void> {
    if (this.watchdogRunning) return;
    this.watchdogRunning = true;
    try {
      const intelSnap = this.runtimeIntelligence.getSnapshot();
      const now = Date.now();
      const records = [...this.registryRecords];
      await Promise.allSettled(
        records.map(async (rec) => {
          if (!rec.enabled) return;
          const rt = this.runtimes.get(rec.id);
          if (!rt || rt.wasManuallyStopped() || !rt.hasSavedRegisteredSession()) return;
          if (rt.getDesiredState() !== 'STARTED') return;
          const info = rt.getInfo();
          const iso = intelSnap.accountIsolation?.[rec.id];
          if (iso?.locked) return;
          if (iso?.cooldownUntilMs && now < iso.cooldownUntilMs) return;

          if (info.connectionState === 'CONNECTED' || info.connectionState === 'CONNECTING') {
            await rt.verifyHealthyOrRecover().catch(() => undefined);
            return;
          }
          if (
            info.connectionState === 'NETWORK_OFFLINE' ||
            info.connectionState === 'DISCONNECTED' ||
            (info.connectionState === 'RECONNECTING' &&
              !rt.getActiveSocket() &&
              !info.nextRetryAtMs)
          ) {
            await rt.recoverAfterNetworkChange().catch(() => undefined);
            return;
          }
          if (info.connectionState !== 'ERROR') return;
          await this.runtimeIntelligence.executeRecovery({
            action: 'RECONNECT_WA',
            botId: rec.id,
            reason: 'Watchdog self-healing per-akun',
          });
        })
      );
    } catch {
      // Non-fatal watchdog tick
    } finally {
      this.watchdogRunning = false;
    }
  }

  private scheduleFastBackpressureRecoveryCheck(): void {
    if (this.fastBackpressureCheckTimer) return;
    this.fastBackpressureCheckTimer = setTimeout(() => {
      this.fastBackpressureCheckTimer = null;
      try {
        this.runtimeIntelligence.getSnapshot();
      } catch {
        // Non-fatal backpressure re-evaluation guard
      }
    }, 4000);
    if (typeof (this.fastBackpressureCheckTimer as { unref?: () => void }).unref === 'function') {
      (this.fastBackpressureCheckTimer as { unref: () => void }).unref();
    }
  }

  exportFullMigrationBundle(params: {
    passphrase: string;
    ownerConfirmed: boolean;
  }): {
    fileName: string;
    envelope: EncryptedFullMigrationEnvelope;
    botCount: number;
    sessionsIncludedCount: number;
    warnings: string[];
  } {
    const bots = this.registryRecords.map((rec) => {
      const rt = this.runtimes.get(rec.id) ?? this.createRuntimeForRecord(rec);
      return {
        record: {
          ...rec,
          ownerUserId: rec.ownerUserId || 'admin',
        },
        featureState: rt.exportMigrationFeatureState(),
        sessionDir: rt.getSessionDirectoryPath(),
      };
    });
    return exportEncryptedFullMigration({
      passphrase: params.passphrase,
      ownerConfirmed: params.ownerConfirmed,
      appVersion: '1.2.0',
      baileysVersion: '7.0.2',
      activeBotId: this.activeBotId,
      globalConfig: this.cloneConfig(this.globalConfig),
      bots,
      sourceProduct: 'WA AGENT',
    });
  }

  previewFullMigrationBundle(params: {
    envelopeOrRaw: unknown;
    passphrase: string;
    ownerConfirmed: boolean;
  }): FullMigrationPreviewReport {
    const { preview } = decryptAndVerifyFullMigration({
      envelopeOrRaw: params.envelopeOrRaw,
      passphrase: params.passphrase,
      ownerConfirmed: params.ownerConfirmed,
    });
    return preview;
  }

  async importFullMigrationBundle(params: {
    envelopeOrRaw: unknown;
    passphrase: string;
    ownerConfirmed: boolean;
    autoReconnect?: boolean;
    simulateApplyFailureForTest?: boolean;
  }): Promise<FullMigrationRestoreResult> {
    // Tahap 1-3: Validasi envelope, dekripsi AES-256-GCM, verifikasi auth tag, SHA-256, dan schema
    // sepenuhnya di memori SEBELUM menghentikan bot aktif atau menyentuh disk.
    const { payload } = decryptAndVerifyFullMigration({
      envelopeOrRaw: params.envelopeOrRaw,
      passphrase: params.passphrase,
      ownerConfirmed: params.ownerConfirmed,
    });

    const stagingRoot = path.join(
      this.storageRootDir,
      `.migration_staging_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`
    );

    // Tahap 4: Siapkan staging & verifikasi file sesi WhatsApp di direktori sementara
    const stagedSessionDirs = new Map<string, string>();
    try {
      await fs.promises.mkdir(stagingRoot, { recursive: true });
      for (const bot of payload.bots) {
        if (bot.whatsappSession) {
          const stagedDir = await stageAndVerifySessionDirectory({
            stagingRoot,
            botId: bot.record.id,
            session: bot.whatsappSession,
          });
          stagedSessionDirs.set(bot.record.id, stagedDir);
        }
      }
    } catch (err) {
      await fs.promises.rm(stagingRoot, { recursive: true, force: true }).catch(() => undefined);
      throw err;
    }

    // Tahap 5: Simpan snapshot lengkap kondisi aktif untuk rollback atomik
    const snapshotGlobalConfig = this.cloneConfig(this.globalConfig);
    const snapshotActiveBotId = this.activeBotId;
    const snapshotRegistry = this.registryRecords.map((r) => ({ ...r }));
    const snapshotBotStates = new Map<string, ConfigMigrationState>();
    const snapshotSessions = new Map<string, FullMigrationBotSessionBundle | null>();
    const snapshotRunningBotIds = new Set<string>();

    for (const rec of this.registryRecords) {
      const rt = this.runtimes.get(rec.id) ?? this.createRuntimeForRecord(rec);
      snapshotBotStates.set(rec.id, rt.exportMigrationFeatureState());
      snapshotSessions.set(rec.id, collectWhatsAppSessionBundle(rt.getSessionDirectoryPath()));
      const info = rt.getInfo();
      if (info.connectionState !== 'DISCONNECTED' && info.runtimeState !== 'STOPPED') {
        snapshotRunningBotIds.add(rec.id);
      }
    }

    const createdTempBotIds: string[] = [];

    try {
      // Tahap 6: Hentikan semua runtime yang berjalan agar tidak menulis ke auth_info saat restore
      await Promise.all(
        Array.from(this.runtimes.values()).map((rt) => rt.stopBot().catch(() => undefined))
      );

      // Tahap 7a: Terapkan konfigurasi global & registry bot
      const { nativeInteractivePolicyVersion: _ignoredPolicyVer, ...safeGlobalPatch } =
        payload.globalConfig as AutoReadStoryConfig & { nativeInteractivePolicyVersion?: number };
      this.updateGlobalConfig(safeGlobalPatch, false);
      this.registryRecords = payload.bots.map((b) => ({ ...b.record }));
      if (!this.registryRecords.some((r) => r.id === 'default')) {
        this.registryRecords.unshift({
          id: 'default',
          label: 'Bot Utama',
          ownerUserId: 'admin',
          enabled: true,
          isDefault: true,
          createdAtMs: Date.now(),
        });
      }
      this.activeBotId = this.registryRecords.some((r) => r.id === payload.activeBotId)
        ? payload.activeBotId
        : 'default';
      this.saveRegistry();

      // Tahap 7b: Terapkan konfigurasi fitur & sesi WhatsApp per bot
      for (const bot of payload.bots) {
        if (!this.runtimes.has(bot.record.id)) {
          createdTempBotIds.push(bot.record.id);
        }
        const rt = this.runtimes.get(bot.record.id) ?? this.createRuntimeForRecord(bot.record);
        const currentFeature = rt.exportMigrationFeatureState();
        const nextFeature = buildFeatureNextState(currentFeature, bot.featureState);
        await rt.applyMigrationFeatureState(nextFeature);

        if (params.simulateApplyFailureForTest) {
          throw new Error('Simulasi kegagalan disk saat menerapkan arsip migrasi penuh.');
        }

        const stagedDir = stagedSessionDirs.get(bot.record.id);
        if (stagedDir) {
          await applyStagedSessionToTarget(stagedDir, rt.getSessionDirectoryPath());
          rt.reloadAuthSessionFromDisk();
        }
      }

      // Tahap 8: Verifikasi hasil restore di disk sebelum aktivasi runtime
      for (const bot of payload.bots) {
        const rt = this.runtimes.get(bot.record.id);
        if (!rt) {
          throw new FullMigrationError(
            'APPLY_FAILED',
            `Runtime bot "${bot.record.id}" gagal diinisialisasi setelah restore.`
          );
        }
        if (bot.whatsappSession) {
          const verifiedOnDisk = await verifyRestoredSessionOnDisk(
            rt.getSessionDirectoryPath(),
            Object.keys(bot.whatsappSession.keyFiles).length
          );
          if (!verifiedOnDisk) {
            throw new FullMigrationError(
              'APPLY_FAILED',
              `Verifikasi sesi WhatsApp di disk gagal untuk bot "${bot.record.id}".`
            );
          }
        }
      }
    } catch (err) {
      // Rollback atomik ke seluruh snapshot sebelumnya
      try {
        await Promise.all(
          Array.from(this.runtimes.values()).map((rt) => rt.stopBot().catch(() => undefined))
        );
        for (const tempId of createdTempBotIds) {
          const tempRt = this.runtimes.get(tempId);
          if (tempRt) {
            await tempRt.shutdown().catch(() => undefined);
            this.runtimes.delete(tempId);
          }
        }
        this.registryRecords = snapshotRegistry.map((r) => ({ ...r }));
        this.activeBotId = snapshotActiveBotId;
        this.saveRegistry();
        const { nativeInteractivePolicyVersion: _ignoredRollbackVer, ...safeSnapshotGlobal } =
          snapshotGlobalConfig as AutoReadStoryConfig & { nativeInteractivePolicyVersion?: number };
        this.updateGlobalConfig(safeSnapshotGlobal, false);

        for (const rec of this.registryRecords) {
          const rt = this.runtimes.get(rec.id) ?? this.createRuntimeForRecord(rec);
          const prevState = snapshotBotStates.get(rec.id);
          if (prevState) {
            await rt.applyMigrationFeatureState(prevState).catch(() => undefined);
          }
          const prevSess = snapshotSessions.get(rec.id);
          if (prevSess) {
            const rollbackStage = await stageAndVerifySessionDirectory({
              stagingRoot: path.join(stagingRoot, '_rollback'),
              botId: rec.id,
              session: prevSess,
            });
            await applyStagedSessionToTarget(rollbackStage, rt.getSessionDirectoryPath());
            rt.reloadAuthSessionFromDisk();
          }
          if (snapshotRunningBotIds.has(rec.id)) {
            await rt.startBot().catch(() => undefined);
          }
        }
      } catch {
        // Best-effort rollback
      } finally {
        await fs.promises.rm(stagingRoot, { recursive: true, force: true }).catch(() => undefined);
      }
      if (err instanceof FullMigrationError) throw err;
      throw new FullMigrationError(
        'APPLY_FAILED',
        err instanceof Error
          ? `Restore gagal dan seluruh data dikembalikan ke kondisi sebelumnya: ${err.message}`
          : 'Restore gagal dan seluruh data dikembalikan ke kondisi sebelumnya.'
      );
    }

    // Tahap 9: Bersihkan staging directory setelah commit berhasil
    await fs.promises.rm(stagingRoot, { recursive: true, force: true }).catch(() => undefined);

    // Tahap 10: Aktivasi runtime bot yang enabled & memiliki sesi terdaftar
    const reconnectedBotIds: string[] = [];
    const botStatuses: FullMigrationRestoreResult['botStatuses'] = [];
    const shouldReconnect = params.autoReconnect !== false;

    for (const bot of payload.bots) {
      const rt = this.runtimes.get(bot.record.id)!;
      let errText: string | undefined;
      if (shouldReconnect && bot.record.enabled && bot.whatsappSession) {
        try {
          await rt.startBot();
          reconnectedBotIds.push(bot.record.id);
        } catch (startErr) {
          errText = startErr instanceof Error ? startErr.message : 'Gagal memulai runtime bot';
        }
      }
      const info = rt.getInfo();
      botStatuses.push({
        botId: bot.record.id,
        label: bot.record.label,
        sessionRestored: Boolean(bot.whatsappSession),
        meIdMasked: bot.whatsappSession?.meIdMasked ?? null,
        connectionState: info.connectionState,
        ...(errText ? { error: errText } : {}),
      });
    }

    this.sharedLogger.push(
      'SUCCESS',
      'BACKUP',
      `Migrasi penuh selesai (${payload.bots.length} bot, ${reconnectedBotIds.length} sesi diaktifkan).`
    );
    this.emitSnapshotUpdate();

    return {
      imported: true,
      format: FULL_MIGRATION_FORMAT,
      schemaVersion: payload.schemaVersion,
      restoredBotsCount: payload.bots.length,
      restoredSessionsCount: payload.bots.filter((b) => Boolean(b.whatsappSession)).length,
      activeBotId: this.activeBotId,
      reconnectedBotIds,
      botStatuses,
      warnings: FULL_MIGRATION_WARNINGS,
    };
  }

  async shutdownAll(): Promise<void> {
    if (this.fastBackpressureCheckTimer) {
      clearTimeout(this.fastBackpressureCheckTimer);
      this.fastBackpressureCheckTimer = null;
    }
    if (this.watchdogTimer) {
      clearInterval(this.watchdogTimer);
      this.watchdogTimer = null;
    }
    this.runtimeIntelligence.dispose();
    if (this.unsubSharedLogger) {
      this.unsubSharedLogger();
      this.unsubSharedLogger = null;
    }
    for (const unsubs of this.runtimeUnsubs.values()) {
      for (const u of unsubs) u();
    }
    this.runtimeUnsubs.clear();
    await Promise.all(Array.from(this.runtimes.values()).map((rt) => rt.shutdown()));
    this.incidentTraceStore.dispose();
  }
}
