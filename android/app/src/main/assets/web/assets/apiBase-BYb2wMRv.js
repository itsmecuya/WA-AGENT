// src/core/backendReliability.ts
var CuyaraClassifiedError = class extends Error {
	constructor(params) {
		super(params.message);
		this.name = "CuyaraClassifiedError";
		this.domain = params.domain;
		this.category = params.category;
		this.httpStatus = params.httpStatus ?? null;
		if (typeof params.httpStatus === "number") this.status = params.httpStatus;
		this.code = params.code ?? params.category;
		this.correlationId = params.correlationId ?? "";
		this.retryable = Boolean(params.retryable);
		this.endpoint = params.endpoint ?? "";
	}
};
var StaleBotContextError = class extends Error {
	constructor(expectedBotId, currentBotId) {
		super(`Respons diabaikan karena konteks bot berubah (${expectedBotId} -> ${currentBotId}).`);
		this.code = "STALE_BOT_CONTEXT";
		this.name = "StaleBotContextError";
		this.expectedBotId = expectedBotId;
		this.currentBotId = currentBotId;
	}
};
var RequestTimeoutAbortError = class extends Error {
	constructor(endpoint, timeoutMs) {
		const cleanPath = normalizeEndpointPath(endpoint) || endpoint;
		super(`Permintaan ${cleanPath} melebihi batas waktu (${timeoutMs}ms).`);
		this.code = "REQUEST_TIMEOUT";
		this.name = "TimeoutError";
		this.endpoint = cleanPath;
		this.timeoutMs = timeoutMs;
	}
};
var RequestLifecycleAbortError = class extends Error {
	constructor(reason = "Permintaan dibatalkan karena perubahan lifecycle.") {
		super(reason);
		this.code = "LIFECYCLE_ABORTED";
		this.name = "AbortError";
		this.reason = reason;
	}
};
function createTimeoutAbortReason(endpoint, timeoutMs) {
	return new RequestTimeoutAbortError(endpoint, timeoutMs);
}
function createLifecycleAbortReason(reason = "Permintaan dibatalkan karena perubahan lifecycle.") {
	return new RequestLifecycleAbortError(reason);
}
function normalizeAbortReason(reason, fallbackMessage) {
	if (reason instanceof Error) {
		if (reason.message.trim().toLowerCase() === "signal is aborted without reason") return createLifecycleAbortReason(fallbackMessage);
		return reason;
	}
	if (typeof reason === "string" && reason.trim()) {
		const clean = reason.trim();
		if (clean.toLowerCase() === "signal is aborted without reason") return createLifecycleAbortReason(fallbackMessage);
		return createLifecycleAbortReason(clean);
	}
	return createLifecycleAbortReason(fallbackMessage);
}
function isTimeoutAbortError(err) {
	if (!err || typeof err !== "object") return false;
	if (err instanceof RequestTimeoutAbortError) return true;
	const name = String(err.name ?? "");
	const code = String(err.code ?? "");
	return name === "TimeoutError" || code === "REQUEST_TIMEOUT";
}
function isLifecycleAbortError(err) {
	if (!err || typeof err !== "object") return false;
	if (isTimeoutAbortError(err)) return false;
	if (err instanceof RequestLifecycleAbortError) return true;
	const name = String(err.name ?? "");
	const code = String(err.code ?? "");
	return name === "AbortError" || code === "ABORT_ERR" || code === "LIFECYCLE_ABORTED";
}
function createInitialPluginRegistryLoadState() {
	return {
		status: "IDLE",
		errorMessage: null,
		lastAttemptAtMs: null,
		lastLoadedAtMs: null,
		retryCount: 0
	};
}
function sanitizeDiagnosticText(input, maxLen = 260) {
	const raw = String(input ?? "").trim();
	if (!raw) return "";
	return raw.replace(/AIza[0-9A-Za-z_-]{12,}/g, "AIza***REDACTED***").replace(/sk-[A-Za-z0-9_-]{12,}/g, "sk-***REDACTED***").replace(/Bearer\s+[A-Za-z0-9._~+/=-]{8,}/gi, "Bearer ***REDACTED***").replace(/([?&](?:lt|dt|rt|rt_pair|ot|mt|ticket|token|key|apiKey|pin|recoveryCode|relaySecret)=)[^&\s]+/gi, "$1***").replace(/\bcyr_[A-Za-z0-9_-]{8,}\b/g, "cyr_***REDACTED***").replace(/("(?:apiKey|token|ownerToken|reauthToken|password|pin|recoveryCode|creds|relaySecret)"\s*:\s*")[^"]+"/gi, "$1***\"").replace(/\s+/g, " ").trim().slice(0, maxLen);
}
function formatLocalDiagnosticTimestamp(tsMs) {
	try {
		return new Date(tsMs).toLocaleTimeString("id-ID", {
			hour12: false,
			hour: "2-digit",
			minute: "2-digit",
			second: "2-digit"
		});
	} catch {
		return new Date(tsMs).toISOString();
	}
}
function createCorrelationId(prefix = "req") {
	const rand = Math.random().toString(36).slice(2, 8);
	return `${prefix}-${Date.now().toString(36).slice(-5)}-${rand}`;
}
function normalizeEndpointPath(rawUrl) {
	if (!rawUrl) return "";
	try {
		return (/^https?:\/\//i.test(rawUrl) ? new URL(rawUrl) : new URL(rawUrl, "http://127.0.0.1")).pathname;
	} catch {
		return rawUrl.split("?")[0] || rawUrl;
	}
}
function isGeminiOrAiEndpoint(url) {
	const p = normalizeEndpointPath(url);
	return p.startsWith("/api/bot/ai/") || p === "/api/bot/ai" || p.startsWith("/api/bot/gemini-auto-reply");
}
function isIdempotentRequest(method, url, explicitIdempotent) {
	if (explicitIdempotent === true) return true;
	if (explicitIdempotent === false) return false;
	const m = String(method ?? "GET").toUpperCase();
	if (m === "GET" || m === "HEAD" || m === "OPTIONS") return true;
	const p = normalizeEndpointPath(url ?? "");
	return p === "/api/auth/ws-ticket" || p === "/api/auth/media-ticket" || p === "/api/bots/network-recovered";
}
function computeBackoffDelayMs(attemptIndex, baseMs = 300, maxMs = 3500, randomFn = Math.random) {
	const exp = Math.min(maxMs, baseMs * Math.pow(2, Math.max(0, Math.min(8, Math.floor(attemptIndex)))));
	const jitter = Math.floor(exp * .25 * Math.max(0, Math.min(1, randomFn())));
	return Math.min(maxMs, Math.round(exp + jitter));
}
function classifyApiFailure(input) {
	const endpoint = normalizeEndpointPath(input.endpoint);
	const status = typeof input.httpStatus === "number" ? input.httpStatus : null;
	const code = String(input.code ?? "").trim().toUpperCase();
	const domainHint = String(input.errorDomain ?? "").trim().toUpperCase();
	const sanitizedMsg = sanitizeDiagnosticText(input.message || "");
	const rawMsg = sanitizedMsg.toLowerCase() === "signal is aborted without reason" ? "" : sanitizedMsg;
	const lowerMsg = rawMsg.toLowerCase();
	const localState = String(input.localRuntimeState ?? "").trim().toUpperCase();
	if (!(domainHint === "GEMINI" || domainHint === "AI_PROVIDER" || code.startsWith("GEMINI_")) && (status === 401 || code === "OWNER_LOCKED" || code === "OWNER_REAUTH_REQUIRED" || code === "DASHBOARD_TOKEN_REQUIRED" || code === "REMOTE_TOKEN_REQUIRED" || code === "REMOTE_TOKEN_INVALID" || code === "OWNER_SETUP_REQUIRED")) return {
		domain: "AUTH",
		category: code === "OWNER_LOCKED" ? "OWNER_LOCKED" : code === "OWNER_REAUTH_REQUIRED" ? "OWNER_REAUTH_REQUIRED" : code === "DASHBOARD_TOKEN_REQUIRED" ? "DASHBOARD_TOKEN_REQUIRED" : code === "REMOTE_TOKEN_REQUIRED" || code === "REMOTE_TOKEN_INVALID" ? "REMOTE_TOKEN_REQUIRED" : lowerMsg.includes("token runtime lokal") ? "LOCAL_TOKEN_REQUIRED" : "AUTH_REQUIRED",
		retryable: false,
		affectsBackendReachability: false,
		userMessage: rawMsg || "Autentikasi diperlukan untuk melanjutkan."
	};
	if (code === "BACKEND_STARTING" || localState === "STARTING" || localState === "EXTRACTING") return {
		domain: "BACKEND",
		category: "BACKEND_STARTING",
		retryable: true,
		affectsBackendReachability: true,
		userMessage: rawMsg || "Backend Node.js lokal sedang memulai layanan. Mohon tunggu beberapa detik..."
	};
	if (localState === "RESTARTING") return {
		domain: "BACKEND",
		category: "BACKEND_CRASH_OR_RESTART",
		retryable: true,
		affectsBackendReachability: true,
		userMessage: rawMsg || "Backend Node.js lokal sedang restart dan memulihkan koneksi..."
	};
	if ((domainHint === "GEMINI" || domainHint === "AI_PROVIDER" || code.startsWith("GEMINI_") || isGeminiOrAiEndpoint(endpoint)) && status !== 503 && code !== "API_ENDPOINT_NOT_FOUND") {
		if (input.timedOut || status === 504 || code === "GEMINI_TIMEOUT" || lowerMsg.includes("timeout")) return {
			domain: "GEMINI",
			category: "GEMINI_TIMEOUT",
			retryable: false,
			affectsBackendReachability: false,
			userMessage: rawMsg || "Permintaan ke Gemini API melebihi batas waktu (timeout). Backend bot tetap aktif."
		};
		if (code === "GEMINI_MISSING_KEY" || code === "MISSING_KEY" || lowerMsg.includes("belum dikonfigurasi") || lowerMsg.includes("api key belum")) return {
			domain: "GEMINI",
			category: "GEMINI_MISSING_KEY",
			retryable: false,
			affectsBackendReachability: false,
			userMessage: rawMsg || "Gemini API Key belum dikonfigurasi. Fitur AI perlu API Key, sementara bot WhatsApp tetap aktif."
		};
		if (code === "GEMINI_INVALID_KEY" || code === "INVALID_KEY" || lowerMsg.includes("api key tidak valid") || lowerMsg.includes("api_key_invalid")) return {
			domain: "GEMINI",
			category: "GEMINI_INVALID_KEY",
			retryable: false,
			affectsBackendReachability: false,
			userMessage: rawMsg || "Gemini API Key tidak valid atau ditolak oleh layanan Gemini."
		};
		if (status === 429 || code === "GEMINI_QUOTA_EXCEEDED" || code === "QUOTA_EXCEEDED" || lowerMsg.includes("quota") || lowerMsg.includes("rate limit")) return {
			domain: "GEMINI",
			category: "GEMINI_QUOTA_EXCEEDED",
			retryable: false,
			affectsBackendReachability: false,
			userMessage: rawMsg || "Kuota atau rate limit Gemini API terlampaui."
		};
		if (code === "GEMINI_DISABLED" || lowerMsg.includes("dinonaktifkan")) return {
			domain: "GEMINI",
			category: "GEMINI_DISABLED",
			retryable: false,
			affectsBackendReachability: false,
			userMessage: rawMsg || "Fitur AI sedang dinonaktifkan pada pengaturan CUYARA."
		};
		if (status === 404 || code === "GEMINI_MODEL_NOT_FOUND" || lowerMsg.includes("model") && lowerMsg.includes("tidak ditemukan")) return {
			domain: "GEMINI",
			category: "GEMINI_MODEL_NOT_FOUND",
			retryable: false,
			affectsBackendReachability: false,
			userMessage: rawMsg || "Model Gemini yang dipilih tidak ditemukan."
		};
		if (!input.networkError && status !== 0) return {
			domain: "GEMINI",
			category: "GEMINI_FAILED",
			retryable: false,
			affectsBackendReachability: false,
			userMessage: rawMsg || "Permintaan Gemini API gagal diproses."
		};
	}
	if (input.timedOut || status === 504) return {
		domain: "BACKEND",
		category: "BACKEND_TIMEOUT",
		retryable: true,
		affectsBackendReachability: false,
		userMessage: rawMsg || "Permintaan ke backend melebihi batas waktu (timeout)."
	};
	if (input.networkError || status === 0) return {
		domain: "BACKEND",
		category: "BACKEND_UNREACHABLE",
		retryable: true,
		affectsBackendReachability: true,
		userMessage: rawMsg || "Koneksi ke server CUYARA terputus sementara atau backend belum merespons."
	};
	if (code === "API_ENDPOINT_NOT_FOUND") return {
		domain: "BACKEND",
		category: "BACKEND_ENDPOINT_NOT_FOUND",
		retryable: false,
		affectsBackendReachability: false,
		userMessage: rawMsg || `Endpoint API (${endpoint}) tidak ditemukan pada server.`
	};
	if (status === 404) return {
		domain: "VALIDATION",
		category: "RESOURCE_NOT_FOUND",
		retryable: false,
		affectsBackendReachability: false,
		userMessage: rawMsg || "Data atau resource yang diminta tidak ditemukan."
	};
	if (status === 503) return {
		domain: "BACKEND",
		category: "BACKEND_STARTING",
		retryable: true,
		affectsBackendReachability: true,
		userMessage: rawMsg || "Backend Node.js sedang memulai ulang atau belum siap menerima permintaan."
	};
	if (status !== null && status >= 500) return {
		domain: "BACKEND",
		category: "BACKEND_SERVER_ERROR",
		retryable: status === 502 || status === 503,
		affectsBackendReachability: false,
		userMessage: rawMsg || `Server mengalami gangguan internal (HTTP ${status}).`
	};
	if (status !== null && status >= 400) return {
		domain: "VALIDATION",
		category: "VALIDATION_ERROR",
		retryable: false,
		affectsBackendReachability: false,
		userMessage: rawMsg || `Permintaan ditolak (HTTP ${status}).`
	};
	return {
		domain: "UNKNOWN",
		category: "UNKNOWN_ERROR",
		retryable: false,
		affectsBackendReachability: false,
		userMessage: rawMsg || "Terjadi kesalahan saat memproses permintaan."
	};
}
var MAX_DIAGNOSTIC_EVENTS = 30;
var BackendReliabilityController = class {
	constructor() {
		this.lifecycleState = "STARTING";
		this.ready = false;
		this.reachable = true;
		this.bootStartedAtMs = Date.now();
		this.readyAtMs = null;
		this.startupDurationMs = null;
		this.restartCount = 0;
		this.lastRestartAtMs = null;
		this.lastRecoveredAtMs = null;
		this.lastHealthCheckAtMs = null;
		this.lastHealthLatencyMs = null;
		this.runtimeInstanceId = null;
		this.lastHeartbeatAtMs = null;
		this.restartReason = null;
		this.warningCount = 0;
		this.lastWarningMessage = null;
		this.lastError = null;
		this.diagnostics = [];
		this.lastBannerDedupeKey = "";
		this.lastBannerDedupeAtMs = 0;
		this.listeners = /* @__PURE__ */ new Set();
		this.inFlightReadyWait = null;
		this.healthProbeFn = null;
		this.localRuntimeStateGetter = null;
	}
	configure(options) {
		if (options.healthProbe) this.healthProbeFn = options.healthProbe;
		if (options.getLocalRuntimeStatus) this.localRuntimeStateGetter = options.getLocalRuntimeStatus;
	}
	getSnapshot() {
		return {
			lifecycleState: this.lifecycleState,
			ready: this.ready,
			reachable: this.reachable,
			bootStartedAtMs: this.bootStartedAtMs,
			readyAtMs: this.readyAtMs,
			startupDurationMs: this.startupDurationMs,
			restartCount: this.restartCount,
			lastRestartAtMs: this.lastRestartAtMs,
			lastRecoveredAtMs: this.lastRecoveredAtMs,
			lastHealthCheckAtMs: this.lastHealthCheckAtMs,
			lastHealthLatencyMs: this.lastHealthLatencyMs,
			runtimeInstanceId: this.runtimeInstanceId,
			lastHeartbeatAtMs: this.lastHeartbeatAtMs,
			restartReason: this.restartReason,
			warningCount: this.warningCount,
			lastWarningMessage: this.lastWarningMessage,
			lastError: this.lastError ? { ...this.lastError } : null,
			diagnostics: this.diagnostics.map((d) => ({ ...d }))
		};
	}
	subscribe(listener) {
		this.listeners.add(listener);
		listener(this.getSnapshot());
		return () => {
			this.listeners.delete(listener);
		};
	}
	emit() {
		const snap = this.getSnapshot();
		this.listeners.forEach((cb) => cb(snap));
	}
	markStarting(bootStartedAtMs) {
		const changed = this.lifecycleState !== "STARTING" || this.ready;
		this.lifecycleState = "STARTING";
		this.ready = false;
		if (bootStartedAtMs) this.bootStartedAtMs = bootStartedAtMs;
		else if (!this.bootStartedAtMs) this.bootStartedAtMs = Date.now();
		if (changed) this.emit();
	}
	markRestarting(reason, meta) {
		const now = Date.now();
		const alreadyRestartingSameInstance = this.lifecycleState === "RESTARTING" && (!meta?.instanceId || meta.instanceId === this.runtimeInstanceId) && this.lastRestartAtMs !== null && now - this.lastRestartAtMs < 4e3;
		if (typeof meta?.restartCount === "number" && meta.restartCount >= 0) this.restartCount = Math.max(this.restartCount, meta.restartCount);
		else if (!alreadyRestartingSameInstance) this.restartCount += 1;
		this.lastRestartAtMs = now;
		if (meta?.instanceId) this.runtimeInstanceId = meta.instanceId;
		this.restartReason = reason ? sanitizeDiagnosticText(reason, 200) : this.restartReason;
		this.lifecycleState = "RESTARTING";
		this.ready = false;
		this.reachable = false;
		if (!alreadyRestartingSameInstance) this.recordDiagnostic({
			domain: "BACKEND",
			category: "BACKEND_CRASH_OR_RESTART",
			endpoint: "/runtime/lifecycle",
			httpStatus: null,
			correlationId: createCorrelationId("rst"),
			message: reason || "Runtime Node.js sedang restart.",
			recoveryAction: "Menunggu runtime kembali READY dan memulihkan koneksi otomatis"
		});
		this.emit();
	}
	markReady(meta) {
		const now = Date.now();
		const wasDownOrRestarting = this.lifecycleState === "UNAVAILABLE" || this.lifecycleState === "ERROR" || this.lifecycleState === "RESTARTING" || !this.reachable;
		if (meta?.bootStartedAtMs) this.bootStartedAtMs = meta.bootStartedAtMs;
		this.readyAtMs = meta?.readyAtMs ?? this.readyAtMs ?? now;
		if (typeof meta?.startupDurationMs === "number" && meta.startupDurationMs >= 0) this.startupDurationMs = meta.startupDurationMs;
		else if (this.bootStartedAtMs && this.readyAtMs >= this.bootStartedAtMs) this.startupDurationMs = this.readyAtMs - this.bootStartedAtMs;
		if (typeof meta?.latencyMs === "number") this.lastHealthLatencyMs = meta.latencyMs;
		if (meta?.instanceId) this.runtimeInstanceId = meta.instanceId;
		if (typeof meta?.heartbeatAtMs === "number") this.lastHeartbeatAtMs = meta.heartbeatAtMs;
		this.lastHealthCheckAtMs = now;
		const changed = !this.ready || !this.reachable || this.lifecycleState !== "READY";
		this.lifecycleState = "READY";
		this.ready = true;
		this.reachable = true;
		if (wasDownOrRestarting) {
			this.lastRecoveredAtMs = now;
			this.lastError = null;
			this.restartReason = null;
			this.lastBannerDedupeKey = "";
			this.recordDiagnostic({
				domain: "BACKEND",
				category: "BACKEND_STARTING",
				endpoint: "/api/health",
				httpStatus: 200,
				correlationId: createCorrelationId("rec"),
				message: "Backend Node.js kembali siap (READY).",
				recoveryAction: "Recovered cleanly"
			});
		}
		if (changed || wasDownOrRestarting) this.emit();
	}
	markUnavailable(params) {
		const targetState = params.isFatalError ? "ERROR" : "UNAVAILABLE";
		const dedupeKey = `${targetState}|${params.category}|${params.endpoint}|${params.message}`;
		const now = Date.now();
		const isDuplicateSpam = this.lastBannerDedupeKey === dedupeKey && now - this.lastBannerDedupeAtMs < 4e3;
		this.lifecycleState = targetState;
		this.ready = false;
		this.reachable = false;
		if (!isDuplicateSpam) {
			this.lastBannerDedupeKey = dedupeKey;
			this.lastBannerDedupeAtMs = now;
			this.recordDiagnostic({
				domain: "BACKEND",
				category: params.category,
				endpoint: params.endpoint,
				httpStatus: params.httpStatus ?? null,
				correlationId: params.correlationId || createCorrelationId("err"),
				message: params.message
			});
			this.emit();
		}
	}
	recordNonFatalFailure(params) {
		this.recordDiagnostic({
			...params,
			correlationId: params.correlationId || createCorrelationId("nf")
		});
		this.emit();
	}
	recordDiagnostic(params) {
		const ts = Date.now();
		const event = {
			id: `${ts}-${Math.random().toString(36).slice(2, 7)}`,
			timestampMs: ts,
			localTime: formatLocalDiagnosticTimestamp(ts),
			lifecycleState: this.lifecycleState,
			domain: params.domain,
			category: params.category,
			endpoint: normalizeEndpointPath(params.endpoint) || params.endpoint,
			httpStatus: params.httpStatus ?? null,
			correlationId: params.correlationId,
			message: sanitizeDiagnosticText(params.message),
			recoveryAction: params.recoveryAction
		};
		if (params.recoveryAction !== "Recovered cleanly") this.lastError = event;
		this.diagnostics = [event, ...this.diagnostics].slice(0, MAX_DIAGNOSTIC_EVENTS);
	}
	handleLocalRuntimeStatusUpdate(status) {
		if (status.instanceId) this.runtimeInstanceId = status.instanceId;
		if (typeof status.heartbeatAtMs === "number" && status.heartbeatAtMs > 0) this.lastHeartbeatAtMs = status.heartbeatAtMs;
		if (typeof status.warningCount === "number") this.warningCount = status.warningCount;
		if (typeof status.lastWarningMessage === "string" && status.lastWarningMessage) this.lastWarningMessage = sanitizeDiagnosticText(status.lastWarningMessage, 200);
		const state = String(status.state ?? "").toUpperCase();
		if (state === "EXTRACTING" || state === "STARTING") this.markStarting(status.startedAtMs);
		else if (state === "RESTARTING") this.markRestarting(status.restartReason || status.lastError || void 0, {
			instanceId: status.instanceId,
			restartCount: status.restartCount
		});
		else if (state === "LISTENING" && (status.port ?? 0) > 0) this.markReady({
			bootStartedAtMs: status.startedAtMs ?? this.bootStartedAtMs,
			readyAtMs: status.readyAtMs ?? Date.now(),
			startupDurationMs: status.startupDurationMs ?? null,
			instanceId: status.instanceId ?? null,
			heartbeatAtMs: status.heartbeatAtMs ?? null
		});
		else if (state === "ERROR") this.markUnavailable({
			endpoint: "/runtime/android-node",
			category: "BACKEND_CRASH_OR_RESTART",
			message: status.lastError || "Runtime Node.js lokal Android mengalami error.",
			isFatalError: true
		});
		else if (state === "STOPPED") {
			const bootElapsedMs = this.bootStartedAtMs ? Date.now() - this.bootStartedAtMs : 0;
			if (!this.readyAtMs && !status.lastError && bootElapsedMs < 6e3) this.markStarting(status.startedAtMs);
			else this.markUnavailable({
				endpoint: "/runtime/android-node",
				category: "BACKEND_DISCONNECTED",
				message: status.lastError || "Runtime Node.js lokal Android sedang berhenti.",
				isFatalError: false
			});
		}
	}
	async waitForReady(options) {
		const forceProbe = Boolean(options?.forceProbe);
		if (this.ready && this.reachable && !forceProbe) return {
			ok: true,
			ready: true,
			lifecycleState: "READY",
			bootStartedAtMs: this.bootStartedAtMs,
			readyAtMs: this.readyAtMs,
			startupDurationMs: this.startupDurationMs,
			instanceId: this.runtimeInstanceId,
			heartbeatAtMs: this.lastHeartbeatAtMs
		};
		if (this.inFlightReadyWait && !forceProbe) return this.inFlightReadyWait;
		const runner = (async () => {
			const timeoutMs = Math.max(500, options?.timeoutMs ?? 8e3);
			const deadline = Date.now() + timeoutMs;
			let attempt = 0;
			let lastRes = {
				ok: false,
				ready: false,
				lifecycleState: this.lifecycleState
			};
			while (Date.now() <= deadline) {
				const localStatus = this.localRuntimeStateGetter?.();
				const localState = String(localStatus?.state ?? "").toUpperCase();
				const hasReachablePort = (localStatus?.port ?? 0) > 0;
				if (localStatus && localState) {
					if (localState === "ERROR") {
						lastRes = {
							ok: false,
							ready: false,
							lifecycleState: "ERROR",
							errorCategory: "BACKEND_CRASH_OR_RESTART",
							errorMessage: localStatus.lastError || "Runtime Node.js lokal Android gagal dimulai."
						};
						this.markUnavailable({
							endpoint: "/api/health",
							category: "BACKEND_CRASH_OR_RESTART",
							message: lastRes.errorMessage,
							isFatalError: true
						});
						return lastRes;
					}
					if (localState === "STOPPED") {
						if (!localStatus.lastError && attempt < 4 && Date.now() < deadline) {
							this.markStarting();
							const remaining = deadline - Date.now();
							if (remaining > 0) {
								const waitMs = Math.min(remaining, computeBackoffDelayMs(attempt, 250, 800));
								await new Promise((r) => setTimeout(r, waitMs));
								attempt += 1;
								continue;
							}
						}
						lastRes = {
							ok: false,
							ready: false,
							lifecycleState: "UNAVAILABLE",
							errorCategory: "BACKEND_DISCONNECTED",
							errorMessage: localStatus.lastError || "Runtime Node.js lokal Android sedang berhenti."
						};
						this.markUnavailable({
							endpoint: "/api/health",
							category: "BACKEND_DISCONNECTED",
							message: lastRes.errorMessage
						});
						return lastRes;
					}
					if (localState === "EXTRACTING" || (localState === "STARTING" || localState === "RESTARTING") && !hasReachablePort || !hasReachablePort) {
						if (localState === "RESTARTING") {
							if (this.lifecycleState !== "RESTARTING") this.markRestarting(void 0, { instanceId: localStatus.instanceId });
						} else this.markStarting();
						const remaining = deadline - Date.now();
						if (remaining <= 0) break;
						const waitMs = Math.min(remaining, computeBackoffDelayMs(attempt, 250, 1200));
						await new Promise((r) => setTimeout(r, waitMs));
						attempt += 1;
						continue;
					}
				}
				if (!this.healthProbeFn) {
					this.markReady();
					return {
						ok: true,
						ready: true,
						lifecycleState: "READY"
					};
				}
				const corrId = createCorrelationId("hlth");
				const probe = await this.healthProbeFn(corrId);
				lastRes = probe;
				if (probe.ok && probe.ready) {
					this.markReady({
						bootStartedAtMs: probe.bootStartedAtMs,
						readyAtMs: probe.readyAtMs,
						startupDurationMs: probe.startupDurationMs,
						latencyMs: probe.latencyMs,
						instanceId: probe.instanceId,
						heartbeatAtMs: probe.heartbeatAtMs
					});
					return probe;
				}
				const probeState = String(probe.lifecycleState ?? "").toUpperCase();
				if (probeState === "STARTING" || probeState === "RESTARTING" || probe.httpStatus === 503) {
					if (probeState === "RESTARTING") {
						if (this.lifecycleState !== "RESTARTING") this.markRestarting(void 0, { instanceId: probe.instanceId });
					} else this.markStarting(probe.bootStartedAtMs);
				}
				const remaining = deadline - Date.now();
				if (remaining <= 0) break;
				const delayMs = Math.min(remaining, computeBackoffDelayMs(attempt, 250, 1400));
				await new Promise((r) => setTimeout(r, delayMs));
				attempt += 1;
			}
			const finalMsg = lastRes.errorMessage || (this.lifecycleState === "RESTARTING" ? "Backend Node.js masih memulihkan layanan setelah restart." : "Backend Node.js belum merespons pemeriksaan kesiapan.");
			const finalCategory = lastRes.errorCategory ?? (this.lifecycleState === "RESTARTING" ? "BACKEND_CRASH_OR_RESTART" : this.lifecycleState === "STARTING" ? "BACKEND_STARTING" : "BACKEND_UNREACHABLE");
			this.markUnavailable({
				endpoint: "/api/health",
				category: finalCategory,
				httpStatus: lastRes.httpStatus ?? null,
				message: finalMsg
			});
			return {
				...lastRes,
				ok: false,
				ready: false,
				errorCategory: finalCategory,
				errorMessage: finalMsg
			};
		})().finally(() => {
			this.inFlightReadyWait = null;
		});
		this.inFlightReadyWait = runner;
		return runner;
	}
	resetForTests() {
		this.lifecycleState = "STARTING";
		this.ready = false;
		this.reachable = true;
		this.bootStartedAtMs = Date.now();
		this.readyAtMs = null;
		this.startupDurationMs = null;
		this.restartCount = 0;
		this.lastRestartAtMs = null;
		this.lastRecoveredAtMs = null;
		this.lastHealthCheckAtMs = null;
		this.lastHealthLatencyMs = null;
		this.runtimeInstanceId = null;
		this.lastHeartbeatAtMs = null;
		this.restartReason = null;
		this.warningCount = 0;
		this.lastWarningMessage = null;
		this.lastError = null;
		this.diagnostics = [];
		this.lastBannerDedupeKey = "";
		this.lastBannerDedupeAtMs = 0;
		this.inFlightReadyWait = null;
	}
};
var backendReliability = new BackendReliabilityController();
// src/core/apiBase.ts
var inMemorySessionToken = null;
var inMemoryOwnerToken = null;
var inMemoryOwnerReauthToken = null;
var inMemoryOwnerReauthExpiresAt = 0;
var inMemoryDashboardToken = null;
var inMemoryRemoteToken = null;
var inMemoryPendingRemotePairingCode = null;
var dashboardTokenCapturedFromUrl = false;
var inMemoryMediaTicket = "";
var inMemoryMediaTicketBotId = "";
var inMemoryMediaTicketExpiresAt = 0;
var inMemoryBackendBaseUrl = null;
var inMemoryLocalRuntimeOverride = null;
var unauthorizedListeners = /* @__PURE__ */ new Set();
var ownerLockedListeners = /* @__PURE__ */ new Set();
var ownerReauthListeners = /* @__PURE__ */ new Set();
var dashboardTokenInvalidListeners = /* @__PURE__ */ new Set();
var remoteTokenInvalidListeners = /* @__PURE__ */ new Set();
var mediaTicketListeners = /* @__PURE__ */ new Set();
var localRuntimeStatusListeners = /* @__PURE__ */ new Set();
var CANONICAL_REMOTE_PROXY_ORIGIN = "https://itsmecuya.vercel.app";
function isWorkersDevHostname(rawHostname) {
	const host = String(rawHostname ?? "").trim().toLowerCase().replace(/^\.+|\.+$/g, "").replace(/^\[|\]$/g, "");
	return host === "workers.dev" || host.endsWith(".workers.dev");
}
function getRemoteBasePathPrefix() {
	if (typeof window === "undefined") return "";
	const match = /^\/remote\/([^/]+)(?:\/|$)/.exec(window.location.pathname || "");
	if (!match || !match[1]) return "";
	return `/remote/${match[1]}`;
}
function isRemoteRelayUrlPath() {
	return getRemoteBasePathPrefix().length > 0;
}
function isRemoteBrowserClient() {
	if (typeof window === "undefined") return false;
	if (isRemoteRelayUrlPath()) return true;
	if (isAndroidAssetOrigin() || isLocalEmbeddedAndroidMode()) return false;
	if (isLanBrowserOrigin()) return false;
	const host = window.location.hostname.toLowerCase();
	if (host === "localhost" || host === "127.0.0.1" || host === "::1") return false;
	return Boolean(inMemoryRemoteToken || inMemoryPendingRemotePairingCode);
}
function captureDashboardTokenFromUrlOnce() {
	if (dashboardTokenCapturedFromUrl || typeof window === "undefined") return;
	dashboardTokenCapturedFromUrl = true;
	try {
		const url = new URL(window.location.href);
		let dirty = false;
		const dt = url.searchParams.get("dt")?.trim();
		if (dt) {
			inMemoryDashboardToken = dt;
			url.searchParams.delete("dt");
			dirty = true;
		}
		const rt = url.searchParams.get("rt")?.trim();
		if (rt) {
			inMemoryRemoteToken = rt;
			url.searchParams.delete("rt");
			dirty = true;
		}
		const rtPair = url.searchParams.get("rt_pair")?.trim();
		if (rtPair) {
			inMemoryPendingRemotePairingCode = rtPair.toUpperCase().replace(/[^A-Z0-9]/g, "");
			url.searchParams.delete("rt_pair");
			dirty = true;
		}
		if (dirty) {
			const nextUrl = `${url.pathname}${url.searchParams.toString() ? `?${url.searchParams.toString()}` : ""}${url.hash}`;
			window.history.replaceState(null, "", nextUrl);
		}
	} catch {}
}
captureDashboardTokenFromUrlOnce();
function isAndroidAssetOrigin() {
	return typeof window !== "undefined" && window.location?.origin === "https://appassets.androidplatform.net";
}
function getLocalRuntimeUrl() {
	if (typeof window === "undefined") return "";
	try {
		const bridgeUrl = window.__CuyaraCoreSystemBridge?.getLocalRuntimeUrl?.();
		if (bridgeUrl && bridgeUrl.trim()) return bridgeUrl.trim().replace(/\/+$/, "");
	} catch {}
	if (inMemoryLocalRuntimeOverride?.state === "LISTENING" && inMemoryLocalRuntimeOverride.localUrl) return inMemoryLocalRuntimeOverride.localUrl.trim().replace(/\/+$/, "");
	if (isLocalEmbeddedAndroidMode() && (window.location.hostname === "127.0.0.1" || window.location.hostname === "localhost")) return window.location.origin;
	return "";
}
function getLocalAuthToken() {
	if (typeof window === "undefined") return "";
	try {
		const token = window.__CuyaraCoreSystemBridge?.getLocalAuthToken?.();
		return token ? token.trim() : "";
	} catch {
		return "";
	}
}
function onLocalRuntimeStatusChange(listener) {
	localRuntimeStatusListeners.add(listener);
	return () => {
		localRuntimeStatusListeners.delete(listener);
	};
}
function updateLocalRuntimeStatusFromEvent(status) {
	if (status === null) {
		inMemoryLocalRuntimeOverride = null;
		localRuntimeStatusListeners.forEach((cb) => cb(null));
		return null;
	}
	if (!status || typeof status !== "object") return null;
	const normalized = {
		state: typeof status.state === "string" ? status.state : "STARTING",
		port: typeof status.port === "number" ? status.port : 0,
		localUrl: typeof status.localUrl === "string" ? status.localUrl.trim().replace(/\/+$/, "") : "",
		lastError: typeof status.lastError === "string" ? status.lastError : null,
		startedAtMs: typeof status.startedAtMs === "number" ? status.startedAtMs : null,
		readyAtMs: typeof status.readyAtMs === "number" ? status.readyAtMs : null,
		startupDurationMs: typeof status.startupDurationMs === "number" ? status.startupDurationMs : null,
		restartCount: typeof status.restartCount === "number" ? status.restartCount : null,
		runtimeEngine: typeof status.runtimeEngine === "string" ? status.runtimeEngine : void 0,
		instanceId: typeof status.instanceId === "string" && status.instanceId ? status.instanceId : null,
		heartbeatAtMs: typeof status.heartbeatAtMs === "number" ? status.heartbeatAtMs : null,
		restartReason: typeof status.restartReason === "string" ? status.restartReason : null,
		warningCount: typeof status.warningCount === "number" ? status.warningCount : 0,
		lastWarningMessage: typeof status.lastWarningMessage === "string" ? status.lastWarningMessage : null,
		bootRecoveryStatus: typeof status.bootRecoveryStatus === "string" ? status.bootRecoveryStatus : null,
		bootRecoveryAtMs: typeof status.bootRecoveryAtMs === "number" ? status.bootRecoveryAtMs : null,
		autoStartEnabled: typeof status.autoStartEnabled === "boolean" ? status.autoStartEnabled : void 0
	};
	if (inMemoryLocalRuntimeOverride?.instanceId && normalized.instanceId && normalized.instanceId !== inMemoryLocalRuntimeOverride.instanceId && inMemoryLocalRuntimeOverride.startedAtMs && normalized.startedAtMs && normalized.startedAtMs < inMemoryLocalRuntimeOverride.startedAtMs) return inMemoryLocalRuntimeOverride;
	inMemoryLocalRuntimeOverride = normalized;
	backendReliability.handleLocalRuntimeStatusUpdate(normalized);
	localRuntimeStatusListeners.forEach((cb) => cb(normalized));
	return normalized;
}
function getLocalRuntimeStatus() {
	if (typeof window === "undefined") return null;
	try {
		const raw = window.__CuyaraCoreSystemBridge?.getLocalRuntimeStatusJson?.();
		if (raw && raw.trim()) {
			const parsed = JSON.parse(raw);
			const bridgeState = typeof parsed.state === "string" ? parsed.state : "STARTING";
			const bridgePort = typeof parsed.port === "number" ? parsed.port : 0;
			const bridgeInstanceId = typeof parsed.instanceId === "string" && parsed.instanceId ? parsed.instanceId : null;
			if (inMemoryLocalRuntimeOverride?.state === "LISTENING" && bridgePort > 0 && inMemoryLocalRuntimeOverride.port === bridgePort && (bridgeState === "RESTARTING" || bridgeState === "STARTING") && (!bridgeInstanceId || !inMemoryLocalRuntimeOverride.instanceId || bridgeInstanceId === inMemoryLocalRuntimeOverride.instanceId)) return inMemoryLocalRuntimeOverride;
			if (bridgePort > 0 || !inMemoryLocalRuntimeOverride || bridgeState === "ERROR" || bridgeState === "STOPPED") return {
				state: bridgeState,
				port: bridgePort,
				localUrl: typeof parsed.localUrl === "string" ? parsed.localUrl : "",
				lastError: typeof parsed.lastError === "string" ? parsed.lastError : null,
				startedAtMs: typeof parsed.startedAtMs === "number" ? parsed.startedAtMs : null,
				readyAtMs: typeof parsed.readyAtMs === "number" ? parsed.readyAtMs : null,
				startupDurationMs: typeof parsed.startupDurationMs === "number" ? parsed.startupDurationMs : null,
				restartCount: typeof parsed.restartCount === "number" ? parsed.restartCount : null,
				runtimeEngine: typeof parsed.runtimeEngine === "string" ? parsed.runtimeEngine : void 0,
				instanceId: bridgeInstanceId,
				heartbeatAtMs: typeof parsed.heartbeatAtMs === "number" ? parsed.heartbeatAtMs : null,
				restartReason: typeof parsed.restartReason === "string" ? parsed.restartReason : null,
				warningCount: typeof parsed.warningCount === "number" ? parsed.warningCount : 0,
				lastWarningMessage: typeof parsed.lastWarningMessage === "string" ? parsed.lastWarningMessage : null
			};
		}
	} catch {}
	return inMemoryLocalRuntimeOverride;
}
function isLocalEmbeddedAndroidMode() {
	if (typeof window === "undefined") return false;
	const sys = window.__CuyaraCoreSystemBridge;
	if (!sys) return false;
	try {
		if (typeof sys.getLocalAuthToken === "function" && sys.getLocalAuthToken().trim().length > 0) return true;
		if (typeof sys.getLocalRuntimeUrl === "function" && sys.getLocalRuntimeUrl().trim().length > 0) return true;
		if (typeof sys.getLocalRuntimeStatusJson === "function") {
			const raw = sys.getLocalRuntimeStatusJson();
			if (raw && raw.trim().length > 0) return true;
		}
		if (isAndroidAssetOrigin()) return true;
	} catch {}
	return false;
}
function isLocalEmbeddedRuntimeReady() {
	if (!isLocalEmbeddedAndroidMode()) return true;
	const status = getLocalRuntimeStatus();
	if (status && (status.state === "RESTARTING" || status.state === "STARTING" || status.state === "EXTRACTING" || status.state === "ERROR" || status.state === "STOPPED")) return false;
	return getLocalRuntimeUrl().length > 0;
}
function getLocalEmbeddedUnavailableError() {
	const status = getLocalRuntimeStatus();
	if (status?.state === "ERROR" && status.lastError) return /* @__PURE__ */ new Error(`Runtime Node.js lokal Android gagal dimulai: ${status.lastError}`);
	if (status?.state === "RESTARTING") return /* @__PURE__ */ new Error("Runtime Node.js lokal Android sedang memulai ulang layanan. Mohon tunggu sebentar...");
	if (status?.state === "STARTING" || status?.state === "EXTRACTING") return /* @__PURE__ */ new Error("Runtime Node.js lokal Android sedang memulai server internal (127.0.0.1). Mohon tunggu beberapa detik...");
	return /* @__PURE__ */ new Error("Runtime Node.js lokal Android (127.0.0.1) belum aktif atau sedang memulai ulang. Ketuk Restart Runtime Lokal atau tunggu beberapa detik.");
}
function isLoopbackHostname(rawHostname) {
	const host = String(rawHostname ?? "").trim().toLowerCase().replace(/^\[|\]$/g, "");
	return host === "localhost" || host === "127.0.0.1" || host === "::1";
}
function isLoopbackHttpOrWsUrl(rawUrl) {
	const trimmed = String(rawUrl ?? "").trim();
	if (!trimmed || trimmed.startsWith("//")) return false;
	let parsed;
	try {
		parsed = new URL(trimmed);
	} catch {
		return false;
	}
	if (parsed.protocol !== "http:" && parsed.protocol !== "https:" && parsed.protocol !== "ws:" && parsed.protocol !== "wss:") return false;
	if (parsed.username || parsed.password || trimmed.split(/[/?#]/, 3)[2]?.includes("@")) return false;
	return isLoopbackHostname(parsed.hostname);
}
function normalizeBackendUrl(raw) {
	const trimmed = String(raw ?? "").trim().replace(/\/+$/, "");
	if (!trimmed) return "";
	let parsed;
	try {
		parsed = new URL(trimmed);
	} catch {
		throw new Error("URL server tidak valid. Contoh: https://bot.domainanda.com");
	}
	if (parsed.username || parsed.password || trimmed.split(/[/?#]/, 3)[2]?.includes("@")) throw new Error("URL server tidak boleh menyertakan kredensial (@).");
	if (parsed.protocol !== "https:" && parsed.protocol !== "http:") throw new Error("URL server harus menggunakan protokol https:// atau http://.");
	if (parsed.protocol === "http:") {
		const host = parsed.hostname.toLowerCase();
		if (!(host === "localhost" || host === "127.0.0.1" || host === "10.0.2.2" || host.startsWith("192.168.") || host.startsWith("10.") || /^172\.(1[6-9]|2\d|3[01])\./.test(host))) throw new Error("Untuk domain publik, wajib gunakan HTTPS (https://...) agar login dan data bot terenkripsi.");
	}
	if (isWorkersDevHostname(parsed.hostname)) throw new Error(`Browser tidak boleh terhubung langsung ke domain workers.dev. Gunakan proxy Vercel ${CANONICAL_REMOTE_PROXY_ORIGIN}/remote/{hostId}/.`);
	return `${parsed.origin}${parsed.pathname === "/" ? "" : parsed.pathname.replace(/\/+$/, "")}`;
}
function readInitialBackendBaseUrl() {
	if (isRemoteRelayUrlPath()) return "";
	const localRuntimeUrl = getLocalRuntimeUrl();
	if (localRuntimeUrl) try {
		return normalizeBackendUrl(localRuntimeUrl);
	} catch {
		return localRuntimeUrl;
	}
	if (isLocalEmbeddedAndroidMode()) return "";
	if (typeof window !== "undefined") try {
		const nativeUrl = window.__CuyaraCoreSystemBridge?.getBackendUrl?.();
		if (nativeUrl && nativeUrl.trim()) return normalizeBackendUrl(nativeUrl);
	} catch {}
	const envUrl = typeof import.meta !== "undefined" && void 0;
	if (envUrl && envUrl.trim()) try {
		return normalizeBackendUrl(envUrl);
	} catch {
		return "";
	}
	return "";
}
function getBackendBaseUrl() {
	if (isRemoteRelayUrlPath()) {
		inMemoryBackendBaseUrl = "";
		return "";
	}
	const localUrl = getLocalRuntimeUrl();
	if (localUrl) {
		inMemoryBackendBaseUrl = localUrl;
		return localUrl;
	}
	if (isLocalEmbeddedAndroidMode()) {
		inMemoryBackendBaseUrl = "";
		return "";
	}
	if (inMemoryBackendBaseUrl === null) inMemoryBackendBaseUrl = readInitialBackendBaseUrl();
	return inMemoryBackendBaseUrl;
}
function resolveCurrentBrowserOrigin() {
	if (typeof window === "undefined" || !window.location) return "";
	if (window.location.origin && window.location.origin !== "null") return window.location.origin;
	if (window.location.protocol && window.location.host) return `${window.location.protocol}//${window.location.host}`;
	if (window.location.href) try {
		return new URL(window.location.href).origin;
	} catch {
		return "";
	}
	return "";
}
function shouldAttachLocalTokenForTarget(targetUrlOrPath) {
	if (isRemoteRelayUrlPath() || isLanBrowserOrigin()) return false;
	const rawTarget = String(targetUrlOrPath ?? "").trim();
	if (rawTarget) {
		if (rawTarget.startsWith("//")) return false;
		if (/^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(rawTarget)) return isLoopbackHttpOrWsUrl(rawTarget);
	}
	const base = getBackendBaseUrl();
	if (base) return isLoopbackHttpOrWsUrl(base);
	return isLoopbackHttpOrWsUrl(resolveCurrentBrowserOrigin());
}
function getApiUrl(pathOrUrl) {
	const trimmed = String(pathOrUrl ?? "").trim();
	if (trimmed.startsWith("//")) return trimmed;
	if (/^https?:\/\//i.test(trimmed)) return trimmed;
	const normalizedPath = trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
	const base = getBackendBaseUrl();
	if (!base) {
		const remotePrefix = getRemoteBasePathPrefix();
		if (remotePrefix && normalizedPath !== remotePrefix && !normalizedPath.startsWith(`${remotePrefix}/`)) return `${remotePrefix}${normalizedPath}`;
		return pathOrUrl;
	}
	return `${base}${normalizedPath}`;
}
function getWsUrl(pathAndQuery) {
	captureDashboardTokenFromUrlOnce();
	const base = getBackendBaseUrl();
	const remotePrefix = !base ? getRemoteBasePathPrefix() : "";
	let targetOriginUrl = "";
	let resolvedPath = pathAndQuery.startsWith("/") ? pathAndQuery : `/${pathAndQuery}`;
	if (base) {
		const u = new URL(base);
		const wsProto = u.protocol === "https:" ? "wss:" : "ws:";
		const basePath = u.pathname === "/" ? "" : u.pathname.replace(/\/+$/, "");
		targetOriginUrl = `${wsProto}//${u.host}${basePath}`;
	} else if (typeof window !== "undefined") {
		if (remotePrefix && resolvedPath !== remotePrefix && !resolvedPath.startsWith(`${remotePrefix}/`)) resolvedPath = `${remotePrefix}${resolvedPath}`;
		targetOriginUrl = `${window.location.protocol === "https:" ? "wss:" : "ws:"}//${window.location.host}`;
	}
	const lt = targetOriginUrl && shouldAttachLocalTokenForTarget(targetOriginUrl) ? getLocalAuthToken() : !targetOriginUrl && shouldAttachLocalTokenForTarget() ? getLocalAuthToken() : "";
	if (lt && !/[?&]lt=/.test(resolvedPath)) resolvedPath += `${resolvedPath.includes("?") ? "&" : "?"}lt=${encodeURIComponent(lt)}`;
	if (inMemoryDashboardToken && !/[?&]dt=/.test(resolvedPath)) resolvedPath += `${resolvedPath.includes("?") ? "&" : "?"}dt=${encodeURIComponent(inMemoryDashboardToken)}`;
	if (inMemoryRemoteToken && !/[?&]rt=/.test(resolvedPath)) resolvedPath += `${resolvedPath.includes("?") ? "&" : "?"}rt=${encodeURIComponent(inMemoryRemoteToken)}`;
	if (inMemoryOwnerToken && !/[?&]ot=/.test(resolvedPath)) resolvedPath += `${resolvedPath.includes("?") ? "&" : "?"}ot=${encodeURIComponent(inMemoryOwnerToken)}`;
	return targetOriginUrl ? `${targetOriginUrl}${resolvedPath}` : resolvedPath;
}
function getSessionToken() {
	return inMemorySessionToken;
}
function setSessionToken(token) {
	inMemorySessionToken = token && token.trim() ? token.trim() : null;
	if (!inMemorySessionToken) {
		inMemoryMediaTicket = "";
		inMemoryMediaTicketBotId = "";
		inMemoryMediaTicketExpiresAt = 0;
	}
}
function getOwnerToken() {
	return inMemoryOwnerToken;
}
function setOwnerToken(token) {
	inMemoryOwnerToken = token && token.trim() ? token.trim() : null;
}
function getOwnerReauthToken() {
	if (inMemoryOwnerReauthToken && inMemoryOwnerReauthExpiresAt > 0 && Date.now() >= inMemoryOwnerReauthExpiresAt) {
		inMemoryOwnerReauthToken = null;
		inMemoryOwnerReauthExpiresAt = 0;
		return null;
	}
	return inMemoryOwnerReauthToken;
}
function setOwnerReauthToken(token, expiresAtMs) {
	inMemoryOwnerReauthToken = token && token.trim() ? token.trim() : null;
	inMemoryOwnerReauthExpiresAt = inMemoryOwnerReauthToken ? expiresAtMs && expiresAtMs > Date.now() ? expiresAtMs : Date.now() + 6e5 : 0;
}
function clearOwnerSecurityTokens() {
	inMemoryOwnerToken = null;
	inMemoryOwnerReauthToken = null;
	inMemoryOwnerReauthExpiresAt = 0;
}
function getDashboardToken() {
	captureDashboardTokenFromUrlOnce();
	return inMemoryDashboardToken;
}
function setDashboardToken(token) {
	inMemoryDashboardToken = token && token.trim() ? token.trim() : null;
}
function getRemoteToken() {
	captureDashboardTokenFromUrlOnce();
	return inMemoryRemoteToken;
}
function setRemoteToken(token) {
	inMemoryRemoteToken = token && token.trim() ? token.trim() : null;
}
function getPendingRemotePairingCode() {
	captureDashboardTokenFromUrlOnce();
	return inMemoryPendingRemotePairingCode;
}
function clearPendingRemotePairingCode() {
	inMemoryPendingRemotePairingCode = null;
}
function isLanBrowserOrigin() {
	if (typeof window === "undefined") return false;
	const host = window.location.hostname.toLowerCase();
	if (host === "localhost" || host === "127.0.0.1" || host === "::1" || isAndroidAssetOrigin()) return false;
	return host.startsWith("192.168.") || host.startsWith("10.") || /^172\.(1[6-9]|2\d|3[01])\./.test(host);
}
function getAuthHeaders(targetUrlOrPath) {
	captureDashboardTokenFromUrlOnce();
	const headers = {};
	const rawTarget = String(targetUrlOrPath ?? "").trim();
	if (rawTarget.startsWith("//") || /^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(rawTarget) && (() => {
		try {
			const parsed = new URL(rawTarget);
			const expectedBase = getBackendBaseUrl() || resolveCurrentBrowserOrigin();
			return !expectedBase || parsed.origin !== new URL(expectedBase).origin;
		} catch {
			return true;
		}
	})()) return headers;
	if (inMemorySessionToken) headers.Authorization = `Bearer ${inMemorySessionToken}`;
	if (shouldAttachLocalTokenForTarget(targetUrlOrPath)) {
		const localToken = getLocalAuthToken();
		if (localToken) headers["x-cuyara-local-token"] = localToken;
	}
	if (inMemoryDashboardToken) headers["x-cuyara-dashboard-token"] = inMemoryDashboardToken;
	if (inMemoryRemoteToken) {
		headers["x-cuyara-remote-token"] = inMemoryRemoteToken;
		headers["x-cuyara-remote-transport"] = isRemoteRelayUrlPath() ? "REMOTE_TUNNEL" : "REMOTE_DIRECT";
	}
	if (inMemoryOwnerToken) headers["x-cuyara-owner-token"] = inMemoryOwnerToken;
	const reauth = getOwnerReauthToken();
	if (reauth) headers["x-cuyara-owner-reauth"] = reauth;
	return headers;
}
function onUnauthorized(listener) {
	unauthorizedListeners.add(listener);
	return () => {
		unauthorizedListeners.delete(listener);
	};
}
function notifyUnauthorized() {
	setSessionToken(null);
	unauthorizedListeners.forEach((cb) => cb());
}
function onOwnerLocked(listener) {
	ownerLockedListeners.add(listener);
	return () => {
		ownerLockedListeners.delete(listener);
	};
}
function notifyOwnerLocked() {
	clearOwnerSecurityTokens();
	ownerLockedListeners.forEach((cb) => cb());
}
function onOwnerReauthRequired(listener) {
	ownerReauthListeners.add(listener);
	return () => {
		ownerReauthListeners.delete(listener);
	};
}
function notifyOwnerReauthRequired(message) {
	setOwnerReauthToken(null);
	ownerReauthListeners.forEach((cb) => cb(message));
}
function onDashboardTokenInvalid(listener) {
	dashboardTokenInvalidListeners.add(listener);
	return () => {
		dashboardTokenInvalidListeners.delete(listener);
	};
}
function notifyDashboardTokenInvalid(message) {
	setDashboardToken(null);
	dashboardTokenInvalidListeners.forEach((cb) => cb(message));
}
function onRemoteTokenInvalid(listener) {
	remoteTokenInvalidListeners.add(listener);
	return () => {
		remoteTokenInvalidListeners.delete(listener);
	};
}
function notifyRemoteTokenInvalid(message) {
	setRemoteToken(null);
	remoteTokenInvalidListeners.forEach((cb) => cb(message));
}
function getCachedMediaTicket() {
	if (inMemoryMediaTicket && Date.now() < inMemoryMediaTicketExpiresAt - 15e3) return inMemoryMediaTicket;
	return "";
}
function onMediaTicketChange(listener) {
	mediaTicketListeners.add(listener);
	return () => {
		mediaTicketListeners.delete(listener);
	};
}
async function refreshMediaTicket(botId, options) {
	if (!getSessionToken() && !options?.allowCookieSession && !isRemoteBrowserClient()) {
		inMemoryMediaTicket = "";
		return "";
	}
	try {
		const res = await fetch(getApiUrl("/api/auth/media-ticket"), {
			method: "POST",
			credentials: "include",
			headers: {
				"Content-Type": "application/json",
				...getAuthHeaders()
			},
			body: JSON.stringify({ botId: botId || void 0 })
		});
		if (!res.ok) return "";
		const data = await res.json();
		if (typeof data.ticket === "string" && data.ticket) {
			inMemoryMediaTicket = data.ticket;
			inMemoryMediaTicketBotId = botId || "";
			inMemoryMediaTicketExpiresAt = Date.now() + (Number(data.expiresInMs) || 6e5);
			mediaTicketListeners.forEach((cb) => cb(inMemoryMediaTicket));
			return inMemoryMediaTicket;
		}
	} catch {}
	return "";
}
async function ensureMediaTicket(botId, options) {
	if (inMemoryMediaTicket && Date.now() < inMemoryMediaTicketExpiresAt - 6e4 && (!botId || inMemoryMediaTicketBotId === botId)) return inMemoryMediaTicket;
	return refreshMediaTicket(botId, options);
}
function buildAuthenticatedMediaUrl(pathOrUrl, options) {
	const resolvedBaseUrl = getApiUrl(pathOrUrl);
	const trimmedOrig = String(pathOrUrl ?? "").trim();
	if (trimmedOrig.startsWith("//") || /^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(trimmedOrig) && (() => {
		try {
			const parsed = new URL(trimmedOrig);
			const expectedBase = getBackendBaseUrl() || resolveCurrentBrowserOrigin();
			return !expectedBase || parsed.origin !== new URL(expectedBase).origin;
		} catch {
			return true;
		}
	})()) return resolvedBaseUrl;
	let out = resolvedBaseUrl;
	const params = [];
	if (options?.download && !/[?&]download=1\b/.test(out)) params.push("download=1");
	if (options?.botId && !/[?&]botId=/.test(out)) params.push(`botId=${encodeURIComponent(options.botId)}`);
	const mt = getCachedMediaTicket();
	if (mt && !/[?&]mt=/.test(out)) params.push(`mt=${encodeURIComponent(mt)}`);
	if (shouldAttachLocalTokenForTarget(out)) {
		const lt = getLocalAuthToken();
		if (lt && !/[?&]lt=/.test(out)) params.push(`lt=${encodeURIComponent(lt)}`);
	}
	const dt = getDashboardToken();
	if (dt && !/[?&]dt=/.test(out)) params.push(`dt=${encodeURIComponent(dt)}`);
	const rt = getRemoteToken();
	if (rt && !/[?&]rt=/.test(out)) params.push(`rt=${encodeURIComponent(rt)}`);
	const ot = getOwnerToken();
	if (ot && !/[?&]ot=/.test(out)) params.push(`ot=${encodeURIComponent(ot)}`);
	if (params.length > 0) out += (out.includes("?") ? "&" : "?") + params.join("&");
	return out;
}
async function probeBackendHealth(correlationId = createCorrelationId("hlth"), timeoutMs = 3500) {
	const localStatus = getLocalRuntimeStatus();
	const hasActiveLoopbackPort = Boolean(localStatus && localStatus.port > 0 && localStatus.localUrl && localStatus.state !== "ERROR" && localStatus.state !== "STOPPED");
	if (isLocalEmbeddedAndroidMode() && !isLocalEmbeddedRuntimeReady() && !hasActiveLoopbackPort) return {
		ok: false,
		ready: false,
		lifecycleState: localStatus?.state || "STARTING",
		instanceId: localStatus?.instanceId ?? null,
		errorCategory: localStatus?.state === "ERROR" ? "BACKEND_CRASH_OR_RESTART" : localStatus?.state === "RESTARTING" ? "BACKEND_CRASH_OR_RESTART" : "BACKEND_STARTING",
		errorMessage: getLocalEmbeddedUnavailableError().message
	};
	const startedAt = Date.now();
	const controller = new AbortController();
	let timedOut = false;
	const timer = setTimeout(() => {
		timedOut = true;
		const timeoutErr = /* @__PURE__ */ new Error(`Health probe /api/health melebihi batas waktu (${timeoutMs}ms).`);
		timeoutErr.name = "TimeoutError";
		controller.abort(timeoutErr);
	}, timeoutMs);
	try {
		const res = await fetch(getApiUrl("/api/health"), {
			method: "GET",
			credentials: "include",
			signal: controller.signal,
			headers: {
				"x-cuyara-request-id": correlationId,
				...getAuthHeaders()
			}
		});
		const latencyMs = Math.max(0, Date.now() - startedAt);
		const text = await res.text();
		let payload = {};
		try {
			payload = text ? JSON.parse(text) : {};
		} catch {
			payload = {};
		}
		if (res.ok && payload.ok !== false && payload.ready !== false) {
			const instanceId = typeof payload.instanceId === "string" && payload.instanceId ? payload.instanceId : null;
			const heartbeatAtMs = typeof payload.heartbeatAtMs === "number" ? payload.heartbeatAtMs : null;
			if (isLocalEmbeddedAndroidMode() && localStatus && localStatus.port > 0 && localStatus.state !== "LISTENING") updateLocalRuntimeStatusFromEvent({
				...localStatus,
				state: "LISTENING",
				lastError: null,
				instanceId: instanceId ?? localStatus.instanceId ?? null,
				heartbeatAtMs: heartbeatAtMs ?? localStatus.heartbeatAtMs ?? Date.now()
			});
			return {
				ok: true,
				ready: true,
				lifecycleState: typeof payload.lifecycleState === "string" ? payload.lifecycleState : "READY",
				bootStartedAtMs: typeof payload.bootStartedAtMs === "number" ? payload.bootStartedAtMs : null,
				readyAtMs: typeof payload.readyAtMs === "number" ? payload.readyAtMs : null,
				startupDurationMs: typeof payload.startupDurationMs === "number" ? payload.startupDurationMs : null,
				instanceId,
				heartbeatAtMs,
				waConnectedCount: typeof payload.waConnectedCount === "number" ? payload.waConnectedCount : void 0,
				botOperationalCount: typeof payload.botOperationalCount === "number" ? payload.botOperationalCount : void 0,
				httpStatus: res.status,
				latencyMs
			};
		}
		const classified = classifyApiFailure({
			endpoint: "/api/health",
			httpStatus: res.status,
			code: typeof payload.code === "string" ? payload.code : void 0,
			message: typeof payload.error === "string" ? payload.error : `Health HTTP ${res.status}`,
			localRuntimeState: getLocalRuntimeStatus()?.state ?? null
		});
		return {
			ok: false,
			ready: false,
			lifecycleState: typeof payload.lifecycleState === "string" ? payload.lifecycleState : "UNAVAILABLE",
			httpStatus: res.status,
			latencyMs,
			errorCategory: classified.category,
			errorMessage: classified.userMessage
		};
	} catch (err) {
		const localState = getLocalRuntimeStatus()?.state ?? null;
		const classified = classifyApiFailure({
			endpoint: "/api/health",
			networkError: !timedOut,
			timedOut,
			message: err instanceof Error ? err.message : void 0,
			localRuntimeState: localState
		});
		return {
			ok: false,
			ready: false,
			lifecycleState: localState === "RESTARTING" ? "RESTARTING" : localState === "STARTING" ? "STARTING" : "UNAVAILABLE",
			errorCategory: classified.category,
			errorMessage: classified.userMessage
		};
	} finally {
		clearTimeout(timer);
	}
}
backendReliability.configure({
	healthProbe: (corrId) => probeBackendHealth(corrId),
	getLocalRuntimeStatus: () => getLocalRuntimeStatus()
});
export { onUnauthorized as A, classifyApiFailure as B, notifyUnauthorized as C, onOwnerLocked as D, onMediaTicketChange as E, setSessionToken as F, createTimeoutAbortReason as G, createCorrelationId as H, updateLocalRuntimeStatusFromEvent as I, isLifecycleAbortError as J, isGeminiOrAiEndpoint as K, CuyaraClassifiedError as L, setOwnerReauthToken as M, setOwnerToken as N, onOwnerReauthRequired as O, setRemoteToken as P, StaleBotContextError as R, notifyRemoteTokenInvalid as S, onLocalRuntimeStatusChange as T, createInitialPluginRegistryLoadState as U, computeBackoffDelayMs as V, createLifecycleAbortReason as W, normalizeAbortReason as X, isTimeoutAbortError as Y, isLocalEmbeddedRuntimeReady as _, ensureMediaTicket as a, notifyOwnerLocked as b, getDashboardToken as c, getOwnerToken as d, getPendingRemotePairingCode as f, isLocalEmbeddedAndroidMode as g, getWsUrl as h, clearPendingRemotePairingCode as i, setDashboardToken as j, onRemoteTokenInvalid as k, getLocalEmbeddedUnavailableError as l, getSessionToken as m, buildAuthenticatedMediaUrl as n, getApiUrl as o, getRemoteToken as p, isIdempotentRequest as q, clearOwnerSecurityTokens as r, getAuthHeaders as s, CANONICAL_REMOTE_PROXY_ORIGIN as t, getLocalRuntimeStatus as u, isRemoteBrowserClient as v, onDashboardTokenInvalid as w, notifyOwnerReauthRequired as x, notifyDashboardTokenInvalid as y, backendReliability as z };
