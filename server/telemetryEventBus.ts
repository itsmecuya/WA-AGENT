import fs from 'node:fs';
import path from 'node:path';
import { resolveSafeSubpath } from './configManager.ts';
import { sanitizeDiagnosticMessage } from './runtimeLifecycle.ts';
import type {
  CoreTelemetryEvent,
  CoreTelemetrySnapshot,
  TelemetryEventSeverity,
  TelemetryEventSource,
} from './types.ts';

const MAX_TELEMETRY_EVENTS = 400;
const DEDUP_WINDOW_MS = 2_000;

function sanitizeMetadataValue(value: unknown, depth = 0): unknown {
  if (depth > 3) return '[depth_limit]';
  if (value === null || value === undefined) return value;
  if (typeof value === 'string') {
    return sanitizeDiagnosticMessage(value, 400);
  }
  if (typeof value === 'number' || typeof value === 'boolean') {
    return value;
  }
  if (Array.isArray(value)) {
    return value.slice(0, 20).map((item) => sanitizeMetadataValue(item, depth + 1));
  }
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>).slice(0, 25)) {
      const lowerKey = k.toLowerCase();
      if (
        lowerKey.includes('secret') ||
        lowerKey.includes('password') ||
        lowerKey.includes('apikey') ||
        lowerKey.includes('api_key') ||
        lowerKey.includes('token') ||
        lowerKey.includes('pin') ||
        lowerKey.includes('creds') ||
        lowerKey.includes('privatekey')
      ) {
        out[k] = '[REDACTED]';
      } else {
        out[k] = sanitizeMetadataValue(v, depth + 1);
      }
    }
    return out;
  }
  return String(value).slice(0, 120);
}

export class CoreTelemetryBus {
  private readonly filePath: string;
  private events: CoreTelemetryEvent[] = [];
  private totalRecorded = 0;
  private readonly listeners = new Set<(event: CoreTelemetryEvent) => void>();
  private readonly recentFingerprints = new Map<string, number>();
  private persistTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(storageRootDir: string) {
    const resolvedRoot = path.resolve(storageRootDir);
    fs.mkdirSync(resolvedRoot, { recursive: true });
    this.filePath = resolveSafeSubpath(resolvedRoot, 'telemetry-events.json');
    this.loadFromDisk();
  }

  private loadFromDisk(): void {
    if (!fs.existsSync(this.filePath)) return;
    try {
      const raw = JSON.parse(fs.readFileSync(this.filePath, 'utf8')) as {
        events?: CoreTelemetryEvent[];
        totalRecorded?: number;
      };
      if (Array.isArray(raw.events)) {
        this.events = raw.events.slice(0, MAX_TELEMETRY_EVENTS);
      }
      this.totalRecorded =
        typeof raw.totalRecorded === 'number' && Number.isFinite(raw.totalRecorded)
          ? raw.totalRecorded
          : this.events.length;
    } catch {
      this.events = [];
      this.totalRecorded = 0;
    }
  }

  private schedulePersist(): void {
    if (this.persistTimer !== null) return;
    this.persistTimer = setTimeout(() => {
      this.persistTimer = null;
      this.saveToDisk();
    }, 350);
    if (typeof (this.persistTimer as { unref?: () => void }).unref === 'function') {
      (this.persistTimer as { unref: () => void }).unref();
    }
  }

  saveToDisk(): void {
    try {
      const tmp = `${this.filePath}.tmp`;
      fs.writeFileSync(
        tmp,
        JSON.stringify(
          {
            events: this.events.slice(0, MAX_TELEMETRY_EVENTS),
            totalRecorded: this.totalRecorded,
          },
          null,
          2
        ),
        'utf8'
      );
      fs.renameSync(tmp, this.filePath);
    } catch {
      // Non-fatal telemetry persistence failure
    }
  }

  subscribe(listener: (event: CoreTelemetryEvent) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  emit(input: {
    source: TelemetryEventSource;
    category: string;
    eventType: string;
    severity?: TelemetryEventSeverity;
    botId?: string;
    correlationId?: string;
    outcome?: CoreTelemetryEvent['outcome'];
    message: string;
    metadata?: Record<string, unknown>;
    dedupKey?: string;
  }): CoreTelemetryEvent | null {
    const now = Date.now();
    const cleanMsg = sanitizeDiagnosticMessage(String(input.message ?? ''), 500);
    const dedup =
      input.dedupKey ??
      `${input.source}:${input.eventType}:${input.botId ?? ''}:${cleanMsg.slice(0, 96)}`;
    const prevAt = this.recentFingerprints.get(dedup);
    if (prevAt && now - prevAt < DEDUP_WINDOW_MS) {
      return null;
    }
    this.recentFingerprints.set(dedup, now);
    if (this.recentFingerprints.size > 300) {
      for (const [k, ts] of this.recentFingerprints.entries()) {
        if (now - ts >= DEDUP_WINDOW_MS) {
          this.recentFingerprints.delete(k);
        }
      }
    }

    const event: CoreTelemetryEvent = {
      id: `tel_${now.toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
      timestampMs: now,
      source: input.source,
      category: String(input.category || input.source).toUpperCase().slice(0, 40),
      eventType: String(input.eventType || 'EVENT').toUpperCase().slice(0, 64),
      severity: input.severity ?? 'INFO',
      ...(input.botId ? { botId: String(input.botId).slice(0, 64) } : {}),
      correlationId:
        input.correlationId && /^[a-zA-Z0-9_-]{4,64}$/.test(input.correlationId)
          ? input.correlationId
          : `cor_${now.toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      ...(input.outcome ? { outcome: input.outcome } : {}),
      message: cleanMsg,
      ...(input.metadata
        ? { metadata: sanitizeMetadataValue(input.metadata) as Record<string, unknown> }
        : {}),
    };

    this.events = [event, ...this.events].slice(0, MAX_TELEMETRY_EVENTS);
    this.totalRecorded += 1;
    this.schedulePersist();
    this.listeners.forEach((cb) => {
      try {
        cb(event);
      } catch {
        // Ignore faulty listener
      }
    });
    return event;
  }

  query(filter?: {
    source?: TelemetryEventSource;
    severity?: TelemetryEventSeverity;
    botId?: string;
    correlationId?: string;
    limit?: number;
  }): CoreTelemetrySnapshot {
    const limit = Math.max(1, Math.min(400, filter?.limit ?? 120));
    let list = this.events;
    if (filter?.source) {
      list = list.filter((e) => e.source === filter.source);
    }
    if (filter?.severity) {
      list = list.filter((e) => e.severity === filter.severity);
    }
    if (filter?.botId) {
      list = list.filter((e) => e.botId === filter.botId);
    }
    if (filter?.correlationId) {
      list = list.filter((e) => e.correlationId === filter.correlationId);
    }

    const countsBySource: Record<string, number> = {};
    const countsBySeverity: Record<string, number> = {};
    for (const item of this.events) {
      countsBySource[item.source] = (countsBySource[item.source] ?? 0) + 1;
      countsBySeverity[item.severity] = (countsBySeverity[item.severity] ?? 0) + 1;
    }

    return {
      events: list.slice(0, limit),
      totalRecorded: this.totalRecorded,
      countsBySource,
      countsBySeverity,
      updatedAtMs: Date.now(),
    };
  }
}
