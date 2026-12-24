package wa.agent.cuya.runtime

import android.system.Os
import android.util.Log
import com.caoccao.javet.enums.V8AwaitMode
import com.caoccao.javet.exceptions.JavetExecutionException
import com.caoccao.javet.interop.NodeRuntime
import com.caoccao.javet.interop.V8Host
import com.caoccao.javet.interop.options.NodeRuntimeOptions
import com.caoccao.javet.node.modules.NodeModuleModule
import com.caoccao.javet.node.modules.NodeModuleProcess
import wa.agent.cuya.storage.AppStorageLayout
import org.json.JSONObject
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.atomic.AtomicBoolean
import java.util.concurrent.atomic.AtomicInteger
import java.util.concurrent.atomic.AtomicLong

/**
 * Mesin host Embedded Node.js (Javet arm64-v8a) untuk WA AGENT yang menjalankan seluruh runtime server Express,
 * WebSocket, Multi-Bot Manager, Plugin Host, dan Baileys 7.0.2 langsung di perangkat Android.
 */
class LocalNodeRuntimeEngine(
    private val appContext: android.content.Context,
    private val storage: AppStorageLayout,
    private val extractor: RuntimeAssetExtractor,
    private val localAuthToken: String,
    private val keystoreMasterKeyBase64: String,
    private val keystoreStatus: String = if (keystoreMasterKeyBase64.isNotBlank()) "OK" else "KEYSTORE_FAILED",
    private val keystoreErrorCode: String = "NONE",
    private val keystoreDiagnostic: String? = null,
    private val onStateChanged: (State, Int, String?) -> Unit
) {

    enum class State {
        STOPPED,
        EXTRACTING,
        STARTING,
        RESTARTING,
        LISTENING,
        ERROR
    }

    private val stopRequested = AtomicBoolean(false)
    private val restartRequested = AtomicBoolean(false)
    private val backoffLock = Object()
    private val instanceSeq = AtomicLong(0L)
    private val watchdogFailures = AtomicInteger(0)
    private val heartbeatDeferredStrikes = AtomicInteger(0)

    @Volatile
    private var workerThread: Thread? = null

    @Volatile
    var currentState: State = State.STOPPED
        private set

    @Volatile
    var boundPort: Int = 0
        private set

    @Volatile
    var lastError: String? = null
        private set

    @Volatile
    var startedAtMs: Long? = null
        private set

    @Volatile
    var readyAtMs: Long? = null
        private set

    @Volatile
    var startupDurationMs: Long? = null
        private set

    @Volatile
    var restartCount: Int = 0
        private set

    @Volatile
    var currentInstanceId: String = ""
        private set

    @Volatile
    var lastHeartbeatAtMs: Long = 0L
        private set

    @Volatile
    var lastRestartReason: String? = null
        private set

    @Volatile
    var warningCount: Int = 0
        private set

    @Volatile
    var lastWarningMessage: String? = null
        private set

    @Volatile
    private var attemptStartedAtMs: Long? = null

    @Volatile
    private var nextBootIsRestart: Boolean = false

    @Volatile
    private var restartResetBackoff: Boolean = false

    @Volatile
    private var lastRestartTriggerAtMs: Long = 0L

    @Volatile
    private var consecutiveRapidCrashes: Int = 0

    @Volatile
    private var initialBootReason: String = "android_service_start"

    @Volatile
    private var bootRecoveryStatus: String = "IDLE"

    fun setBootContext(bootReason: String?, recoveryStatus: String?) {
        if (!bootReason.isNullOrBlank()) {
            initialBootReason = sanitizeMessage(bootReason, "android_service_start")
        }
        if (!recoveryStatus.isNullOrBlank()) {
            bootRecoveryStatus = sanitizeMessage(recoveryStatus, "IDLE")
        }
    }

    fun start(bootReason: String? = null, recoveryStatus: String? = null) {
        setBootContext(bootReason, recoveryStatus)
        val prevThreadToWait: Thread?
        synchronized(this) {
            val existing = workerThread
            if (existing?.isAlive == true && !stopRequested.get()) {
                return
            }
            prevThreadToWait = if (existing?.isAlive == true && stopRequested.get()) {
                existing
            } else {
                null
            }
        }

        if (prevThreadToWait != null && Thread.currentThread() != prevThreadToWait) {
            try {
                prevThreadToWait.join(6000L)
            } catch (_: InterruptedException) {
                Thread.currentThread().interrupt()
                return
            }
        }

        synchronized(this) {
            val stillAlive = workerThread?.isAlive == true
            if (stillAlive) {
                if (!stopRequested.get()) {
                    return
                }
                Log.w(TAG, "Menahan start(): runtime Core lama masih menyelesaikan shutdown.")
                return
            }
            stopRequested.set(false)
            restartRequested.set(false)
            nextBootIsRestart = false
            restartResetBackoff = false
            consecutiveRapidCrashes = 0
            watchdogFailures.set(0)
            heartbeatDeferredStrikes.set(0)
            val thread = Thread({ runSupervisorLoop() }, "CuyaraCoreNodeRuntimeLoop")
            workerThread = thread
            thread.start()
        }
    }

    fun restart(reason: String = "manual_or_ui_restart", isManual: Boolean = true) {
        val cleanReason = sanitizeMessage(reason, "manual_restart")
        val now = System.currentTimeMillis()
        synchronized(this) {
            val existingAlive = workerThread?.isAlive == true
            if (existingAlive) {
                if (restartRequested.get()) {
                    Log.i(TAG, "Coalescing duplicate restart request (reason=$cleanReason)")
                    return
                }
                if (now - lastRestartTriggerAtMs < RESTART_COALESCE_WINDOW_MS &&
                    (currentState == State.RESTARTING || currentState == State.STARTING || currentState == State.EXTRACTING)
                ) {
                    Log.i(TAG, "Ignoring redundant restart during active transition (state=$currentState, reason=$cleanReason)")
                    return
                }
                lastRestartTriggerAtMs = now
                lastRestartReason = cleanReason
                restartCount += 1
                nextBootIsRestart = true
                restartResetBackoff = isManual
                if (isManual) {
                    consecutiveRapidCrashes = 0
                }
                watchdogFailures.set(0)
                heartbeatDeferredStrikes.set(0)
                restartRequested.set(true)
                stopRequested.set(true)
                Log.i(TAG, "Scheduling single coordinated restart #$restartCount (instance=$currentInstanceId, isManual=$isManual, reason=$cleanReason)")
                updateState(State.RESTARTING, 0, null)
                synchronized(backoffLock) {
                    backoffLock.notifyAll()
                }
                return
            }
            lastRestartTriggerAtMs = now
            lastRestartReason = cleanReason
            if (isManual) {
                consecutiveRapidCrashes = 0
            }
            restartCount += 1
        }
        start()
    }

    fun stop(waitMs: Long = 4500L) {
        val threadToJoin: Thread?
        synchronized(this) {
            restartRequested.set(false)
            nextBootIsRestart = false
            restartResetBackoff = false
            stopRequested.set(true)
            synchronized(backoffLock) {
                backoffLock.notifyAll()
            }
            threadToJoin = workerThread
        }
        if (threadToJoin != null && Thread.currentThread() != threadToJoin) {
            try {
                threadToJoin.join(waitMs)
            } catch (_: InterruptedException) {
                Thread.currentThread().interrupt()
            }
        }
    }

    fun evaluateHealthWatchdogTick() {
        val stateSnap = currentState
        val portSnap = boundPort
        val readyMs = readyAtMs
        if (stateSnap != State.LISTENING || portSnap <= 0 || stopRequested.get() || restartRequested.get()) {
            return
        }
        val now = System.currentTimeMillis()
        if (readyMs != null && now - readyMs < WATCHDOG_STARTUP_GRACE_MS) {
            return
        }

        val healthy = probeLocalHealthEndpoint(portSnap)
        if (healthy) {
            watchdogFailures.set(0)
            heartbeatDeferredStrikes.set(0)
            lastHeartbeatAtMs = System.currentTimeMillis()
            return
        }

        val hbSnapshot = lastHeartbeatAtMs
        val hbAgeMs = if (hbSnapshot > 0L) (now - hbSnapshot).coerceAtLeast(0L) else Long.MAX_VALUE
        if (hbAgeMs <= HEARTBEAT_FRESH_WINDOW_MS &&
            heartbeatDeferredStrikes.get() < MAX_HEARTBEAT_DEFER_STRIKES
        ) {
            val deferred = heartbeatDeferredStrikes.incrementAndGet()
            Log.w(
                TAG,
                "Watchdog /api/health probe timed out/failed while JS heartbeat is still fresh (${hbAgeMs}ms ago; deferred $deferred/$MAX_HEARTBEAT_DEFER_STRIKES, port=$portSnap, instance=$currentInstanceId)"
            )
            return
        }

        val failures = watchdogFailures.incrementAndGet()
        Log.w(
            TAG,
            "Watchdog loopback /api/health probe failed ($failures/$WATCHDOG_FAILURE_THRESHOLD, hbAgeMs=$hbAgeMs, port=$portSnap, instance=$currentInstanceId)"
        )
        if (failures >= WATCHDOG_FAILURE_THRESHOLD) {
            watchdogFailures.set(0)
            heartbeatDeferredStrikes.set(0)
            restart("watchdog_health_timeout_${failures}x", isManual = false)
        }
    }

    private fun probeLocalHealthEndpoint(port: Int): Boolean {
        var conn: HttpURLConnection? = null
        return try {
            val url = URL("http://127.0.0.1:$port/api/health")
            conn = (url.openConnection() as HttpURLConnection).apply {
                requestMethod = "GET"
                connectTimeout = 3000
                readTimeout = 5000
            }
            val code = conn.responseCode
            val body = try {
                if (code in 200..299) {
                    conn.inputStream?.bufferedReader()?.use { it.readText() } ?: ""
                } else {
                    conn.errorStream?.close()
                    ""
                }
            } catch (_: Throwable) {
                ""
            }
            if (code !in 200..299) {
                return false
            }
            val parsed = JSONObject(body)
            val isReady = parsed.optBoolean("ready", false)
            val srvHb = parsed.optLong("heartbeatAtMs", 0L)
            if (srvHb > 0L) {
                lastHeartbeatAtMs = srvHb
            }
            isReady
        } catch (_: Throwable) {
            false
        } finally {
            try {
                conn?.disconnect()
            } catch (_: Throwable) {
                // Ignore
            }
        }
    }

    fun buildStatusJson(): JSONObject {
        val freeStorageMb = try {
            storage.botDataDir.usableSpace / (1024L * 1024L)
        } catch (_: Throwable) {
            -1L
        }
        return JSONObject().apply {
            put("instanceId", currentInstanceId)
            put("state", currentState.name)
            put("port", boundPort)
            put("localUrl", if (boundPort > 0) "http://127.0.0.1:$boundPort" else "")
            put("lastError", lastError ?: JSONObject.NULL)
            put("startedAtMs", startedAtMs ?: JSONObject.NULL)
            put("readyAtMs", readyAtMs ?: JSONObject.NULL)
            put("startupDurationMs", startupDurationMs ?: JSONObject.NULL)
            put("heartbeatAtMs", if (lastHeartbeatAtMs > 0L) lastHeartbeatAtMs else JSONObject.NULL)
            put("restartCount", restartCount)
            put("restartReason", lastRestartReason ?: JSONObject.NULL)
            put("warningCount", warningCount)
            put("lastWarningMessage", lastWarningMessage ?: JSONObject.NULL)
            put("rapidCrashCount", consecutiveRapidCrashes)
            put("maxRapidCrashes", MAX_CONSECUTIVE_RAPID_CRASHES)
            put("crashLoopLocked", consecutiveRapidCrashes >= MAX_CONSECUTIVE_RAPID_CRASHES)
            put("cpuCores", Runtime.getRuntime().availableProcessors())
            put("freeStorageMb", freeStorageMb)
            put("keystoreAvailable", keystoreStatus == "OK" && keystoreMasterKeyBase64.isNotBlank())
            put("keystoreStatus", keystoreStatus)
            put("keystoreErrorCode", keystoreErrorCode)
            put("keystoreDiagnostic", keystoreDiagnostic ?: JSONObject.NULL)
            put("runtimeEngine", "Javet 6.0.4 (Node.js arm64-v8a)")
        }
    }

    private fun updateState(state: State, port: Int = boundPort, error: String? = lastError) {
        currentState = state
        boundPort = port
        lastError = error
        onStateChanged(state, port, error)
    }

    private fun runSupervisorLoop() {
        var backoffMs = 1500L
        while (true) {
            var exitGracefully = false
            val runtimeFailed = AtomicBoolean(false)
            var nodeRuntime: NodeRuntime? = null
            val mySeq = instanceSeq.incrementAndGet()
            val myInstanceId = "android-core-node-$mySeq-${System.currentTimeMillis()}"
            currentInstanceId = myInstanceId
            val nowBoot = System.currentTimeMillis()
            attemptStartedAtMs = nowBoot
            startedAtMs = nowBoot
            readyAtMs = null
            startupDurationMs = null
            watchdogFailures.set(0)
            heartbeatDeferredStrikes.set(0)
            val isRecoveryBoot = nextBootIsRestart
            nextBootIsRestart = false

            Log.i(TAG, "Booting Core runtime instanceId=$myInstanceId (isRecoveryBoot=$isRecoveryBoot, restartCount=$restartCount, rapidCrashes=$consecutiveRapidCrashes)")

            val mediaBridge = AndroidNativeMediaBridge(
                instanceId = myInstanceId,
                onServerListening = { callbackInstanceId, port ->
                    if (callbackInstanceId != currentInstanceId) {
                        Log.w(TAG, "Ignoring stale onServerListening from $callbackInstanceId (active=$currentInstanceId)")
                        return@AndroidNativeMediaBridge
                    }
                    backoffMs = 1500L
                    watchdogFailures.set(0)
                    heartbeatDeferredStrikes.set(0)
                    val nowReady = System.currentTimeMillis()
                    readyAtMs = nowReady
                    lastHeartbeatAtMs = nowReady
                    val bootOrigin = attemptStartedAtMs ?: nowReady
                    startupDurationMs = (nowReady - bootOrigin).coerceAtLeast(0L)
                    Log.i(TAG, "Core runtime LISTENING instanceId=$myInstanceId port=$port startupMs=$startupDurationMs")
                    updateState(State.LISTENING, port, null)
                },
                onServerError = { callbackInstanceId, msg ->
                    if (callbackInstanceId != currentInstanceId) {
                        Log.w(TAG, "Ignoring stale onServerError from $callbackInstanceId (active=$currentInstanceId)")
                        return@AndroidNativeMediaBridge
                    }
                    if (stopRequested.get()) {
                        return@AndroidNativeMediaBridge
                    }
                    val cleanMsg = sanitizeMessage(msg, "Node runtime reported fatal server error")
                    lastRestartReason = "fatal_server_error"
                    runtimeFailed.set(true)
                    Log.e(TAG, "Fatal Core runtime error instanceId=$myInstanceId: $cleanMsg")
                    updateState(State.ERROR, 0, cleanMsg)
                },
                onRuntimeWarning = { callbackInstanceId, msg ->
                    if (callbackInstanceId != currentInstanceId) return@AndroidNativeMediaBridge
                    warningCount += 1
                    lastWarningMessage = sanitizeMessage(msg, "Non-fatal runtime warning")
                    lastHeartbeatAtMs = System.currentTimeMillis()
                    Log.w(TAG, "Isolated non-fatal runtime warning ($warningCount) instanceId=$myInstanceId: $lastWarningMessage")
                },
                onRuntimeHeartbeat = { callbackInstanceId, hbMs ->
                    if (callbackInstanceId != currentInstanceId) return@AndroidNativeMediaBridge
                    lastHeartbeatAtMs = if (hbMs > 0L) hbMs else System.currentTimeMillis()
                },
                appContext = appContext,
                storage = storage
            )

            try {
                updateState(if (isRecoveryBoot) State.RESTARTING else State.EXTRACTING, 0, null)
                val extracted = extractor.ensureExtracted()
                if (stopRequested.get()) {
                    exitGracefully = true
                } else {
                    updateState(if (isRecoveryBoot) State.RESTARTING else State.STARTING, 0, null)

                    storage.ensureDirectories()
                    val verifiedTempDir = resolveWritablePrivateTempDir(
                        preferred = storage.nodeTempDir,
                        fallbackDir = File(storage.botDataDir, "tmp")
                    )
                    applyNativeProcessTempEnvironment(verifiedTempDir, storage.botDataDir)

                    val options = NodeRuntimeOptions()
                    nodeRuntime = V8Host.getNodeInstance().createV8Runtime(options)
                    nodeRuntime.allowEval(true)
                    verifyRuntimeCodeGeneration(nodeRuntime)

                    nodeRuntime.getNodeModule(NodeModuleProcess::class.java)
                        .setWorkingDirectory(extracted.runtimeDir)
                    nodeRuntime.getNodeModule(NodeModuleModule::class.java)
                        .setRequireRootDirectory(extracted.runtimeDir)

                    nodeRuntime.createV8ValueObject().use { hostObj ->
                        hostObj.bind(mediaBridge)
                        nodeRuntime.globalObject.set("__cuyaraAndroidHost", hostObj)
                    }

                    val envBootstrapJs = buildEnvBootstrapScript(
                        instanceId = myInstanceId,
                        runtimeDir = extracted.runtimeDir,
                        webDir = extracted.webDir,
                        dataDir = storage.botDataDir,
                        tempDir = verifiedTempDir,
                        token = localAuthToken,
                        isRecoveryBoot = isRecoveryBoot
                    )
                    nodeRuntime.getExecutor(envBootstrapJs).executeVoid()

                    val quotedBundlePath = JSONObject.quote(extracted.bundleFile.absolutePath)
                    val bootstrapEntryPath = File(extracted.runtimeDir, "__cuyara_entry__.cjs").absolutePath
                    nodeRuntime.getExecutor("require($quotedBundlePath);")
                        .setResourceName(bootstrapEntryPath)
                        .executeVoid()

                    while (!stopRequested.get() && !runtimeFailed.get() && !nodeRuntime.isStopping()) {
                        val hasMore = nodeRuntime.await(V8AwaitMode.RunNoWait)
                        if (!hasMore) {
                            Thread.sleep(12L)
                        }
                    }

                    if (stopRequested.get()) {
                        exitGracefully = true
                    }
                }
            } catch (err: Throwable) {
                if (!stopRequested.get()) {
                    val msg = sanitizeMessage(formatRuntimeError(err), "Runtime exception")
                    lastRestartReason = "runtime_exception"
                    Log.e(TAG, "Node runtime loop exception instanceId=$myInstanceId: $msg", err)
                    updateState(State.ERROR, 0, msg)
                } else {
                    exitGracefully = true
                }
            } finally {
                if (nodeRuntime != null && !nodeRuntime.isStopping()) {
                    triggerInRuntimeShutdown(nodeRuntime)
                }
                mediaBridge.cleanup()
                try {
                    nodeRuntime?.setStopping(true)
                } catch (_: Throwable) {
                    // Ignore
                }
                try {
                    nodeRuntime?.close()
                } catch (_: Throwable) {
                    // Ignore
                }
            }

            val requestedRestart = restartRequested.compareAndSet(true, false)
            val allowImmediateManualReset = requestedRestart && restartResetBackoff
            restartResetBackoff = false

            if (allowImmediateManualReset) {
                stopRequested.set(false)
                backoffMs = 1500L
                nextBootIsRestart = true
                continue
            }

            if (!requestedRestart && (stopRequested.get() || exitGracefully)) {
                updateState(State.STOPPED, 0, null)
                break
            }

            stopRequested.set(false)

            val ranStableMs = readyAtMs?.let { System.currentTimeMillis() - it } ?: 0L
            if (ranStableMs >= STABLE_UPTIME_THRESHOLD_MS) {
                consecutiveRapidCrashes = 0
                backoffMs = 1500L
            } else {
                consecutiveRapidCrashes += 1
            }

            if (consecutiveRapidCrashes >= MAX_CONSECUTIVE_RAPID_CRASHES) {
                val circuitMsg =
                    "Runtime Node.js berhenti setelah $consecutiveRapidCrashes kali gagal/restart beruntun (${lastError ?: lastRestartReason ?: "unknown error"}). Tekan Restart Runtime Lokal untuk mencoba lagi."
                Log.e(TAG, "Circuit breaker tripped instanceId=$myInstanceId: $circuitMsg")
                updateState(State.ERROR, 0, circuitMsg)
                break
            }

            if (!requestedRestart) {
                restartCount += 1
            }
            if (lastRestartReason.isNullOrBlank()) {
                lastRestartReason = "unexpected_runtime_exit"
            }
            nextBootIsRestart = true
            updateState(State.RESTARTING, 0, lastError)

            try {
                synchronized(backoffLock) {
                    if (!stopRequested.get() && !restartRequested.get()) {
                        backoffLock.wait(backoffMs)
                    }
                }
            } catch (_: InterruptedException) {
                Thread.currentThread().interrupt()
                updateState(State.STOPPED, 0, null)
                break
            }

            if (restartRequested.compareAndSet(true, false)) {
                stopRequested.set(false)
                if (restartResetBackoff) {
                    backoffMs = 1500L
                }
                restartResetBackoff = false
                nextBootIsRestart = true
                continue
            }
            if (stopRequested.get()) {
                updateState(State.STOPPED, 0, null)
                break
            }
            backoffMs = (backoffMs * 2L).coerceAtMost(15_000L)
        }
    }

    private fun sanitizeMessage(raw: String?, fallback: String): String {
        val cleaned = (raw ?: "").trim()
            .replace(Regex("(?i)\\b(bearer)\\s+\\S+"), "$1 [REDACTED]")
            .replace(Regex("(?i)(pin|password|secret|token|apikey|api_key|bearer|session)\\s*[:=]\\s*\\S+"), "$1=[REDACTED]")
            .replace(Regex("\\s+"), " ")
        return if (cleaned.isBlank()) fallback else cleaned.take(260)
    }

    private fun formatRuntimeError(err: Throwable): String {
        if (err is JavetExecutionException) {
            val se = err.scriptingError
            if (se != null) {
                val base = se.message?.takeIf { it.isNotBlank() } ?: err.message ?: err.javaClass.simpleName
                val line = se.lineNumber
                return if (line > 0) "$base (line $line)" else base
            }
        }
        return err.message?.takeIf { it.isNotBlank() } ?: err.javaClass.simpleName
    }

    private fun enforceOwnerOnlyDirectoryPermissions(dir: File) {
        try {
            dir.setReadable(true, true)
            dir.setWritable(true, true)
            dir.setExecutable(true, true)
        } catch (_: Throwable) {
            // Best-effort owner-only permissions via Java File API
        }
        try {
            Os.chmod(dir.absolutePath, 0b111_000_000) // 0700 least privilege
        } catch (err: Throwable) {
            Log.w(TAG, "Unable to chmod 0700 on ${dir.absolutePath}: ${err.message}")
        }
    }

    private fun applyNativeProcessTempEnvironment(tempDir: File, dataDir: File) {
        val envPairs = listOf(
            "TMPDIR" to tempDir.absolutePath,
            "TEMP" to tempDir.absolutePath,
            "TMP" to tempDir.absolutePath,
            "CUYARA_TEMP_DIR" to tempDir.absolutePath,
            "HOME" to dataDir.absolutePath,
            "BOT_STORAGE_DIR" to dataDir.absolutePath
        )
        for ((key, value) in envPairs) {
            try {
                Os.setenv(key, value, true)
            } catch (err: Throwable) {
                Log.w(TAG, "Native Os.setenv($key) failed: ${err.message}")
            }
        }
    }

    private fun resolveWritablePrivateTempDir(preferred: File, fallbackDir: File): File {
        for (candidate in listOf(preferred, fallbackDir)) {
            try {
                if (!candidate.exists()) {
                    candidate.mkdirs()
                }
                if (candidate.exists() && candidate.isDirectory) {
                    enforceOwnerOnlyDirectoryPermissions(candidate)
                    val probe = File(candidate, ".cuyara_probe_${System.nanoTime()}")
                    probe.writeText("ok")
                    probe.setReadable(true, true)
                    probe.setWritable(true, true)
                    val readBack = probe.readText()
                    probe.delete()
                    if (readBack == "ok") {
                        return candidate
                    }
                }
            } catch (err: Throwable) {
                Log.w(TAG, "Private temp dir probe failed for ${candidate.absolutePath}: ${err.message}")
            }
        }
        return preferred
    }

    private fun verifyRuntimeCodeGeneration(nodeRuntime: NodeRuntime) {
        val diagnosticOk = nodeRuntime.getExecutor(
            """
                (function() {
                  if (eval('1 + 1') !== 2) {
                    throw new Error('eval() code generation verification failed');
                  }
                  var fn = new Function('a', 'b', 'return a + b');
                  if (fn(2, 3) !== 5) {
                    throw new Error('new Function() code generation verification failed');
                  }
                  return true;
                })();
            """.trimIndent()
        ).executeBoolean()
        if (!diagnosticOk) {
            throw IllegalStateException("Diagnostik code generation pada NodeRuntime mengembalikan false.")
        }
        Log.i(TAG, "NodeRuntime allowEval(true) diagnostic passed (eval + new Function verified)")
    }

    private fun triggerInRuntimeShutdown(nodeRuntime: NodeRuntime) {
        try {
            nodeRuntime.getExecutor(
                """
                    (function() {
                      globalThis.__cuyaraShutdownDone = false;
                      if (typeof globalThis.__cuyaraShutdownServer === 'function') {
                        Promise.resolve(globalThis.__cuyaraShutdownServer())
                          .catch(function() {})
                          .finally(function() { globalThis.__cuyaraShutdownDone = true; });
                      } else {
                        globalThis.__cuyaraShutdownDone = true;
                      }
                    })();
                """.trimIndent()
            ).executeVoid()
            val deadline = System.currentTimeMillis() + 4500L
            while (System.currentTimeMillis() < deadline && !nodeRuntime.isStopping()) {
                nodeRuntime.await(V8AwaitMode.RunNoWait)
                val done = try {
                    nodeRuntime.getExecutor("Boolean(globalThis.__cuyaraShutdownDone)").executeBoolean()
                } catch (_: Throwable) {
                    true
                }
                if (done) break
                Thread.sleep(15L)
            }
        } catch (_: Throwable) {
            // Abaikan error teardown saat keluar
        }
    }

    private fun buildEnvBootstrapScript(
        instanceId: String,
        runtimeDir: File,
        webDir: File,
        dataDir: File,
        tempDir: File,
        token: String,
        isRecoveryBoot: Boolean
    ): String {
        val effectiveBootReason = if (!isRecoveryBoot) {
            initialBootReason
        } else {
            lastRestartReason ?: initialBootReason
        }
        val envPairs = JSONObject().apply {
            put("TMPDIR", tempDir.absolutePath)
            put("TEMP", tempDir.absolutePath)
            put("TMP", tempDir.absolutePath)
            put("HOME", dataDir.absolutePath)
            put("BOT_STORAGE_DIR", dataDir.absolutePath)
            put("HOST", "127.0.0.1")
            put("PORT", "0")
            put("NODE_ENV", "production")
            put("CUYARA_ANDROID_LOCAL_RUNTIME", "1")
            put("CUYARA_ANDROID_AUTOSTART", "1")
            put("CUYARA_LOCAL_OWNER_SECURITY", "1")
            put("CUYARA_REQUIRE_AUTH", "false")
            put("CUYARA_STATIC_DIST_DIR", webDir.absolutePath)
            put("CUYARA_LOCAL_RPC_TOKEN", token)
            put("CUYARA_RUNTIME_INSTANCE_ID", instanceId)
            put("CUYARA_BOOT_REASON", effectiveBootReason)
            put("CUYARA_BOOT_RECOVERY_STATUS", bootRecoveryStatus)
            put("CUYARA_STRICT_KEYSTORE", "1")
            put("CUYARA_KEYSTORE_STATUS", keystoreStatus)
            put("CUYARA_KEYSTORE_ERROR_CODE", keystoreErrorCode)
            if (!keystoreDiagnostic.isNullOrBlank()) {
                put("CUYARA_KEYSTORE_DIAGNOSTIC", keystoreDiagnostic)
            }
            if (keystoreStatus == "OK" && keystoreMasterKeyBase64.isNotBlank()) {
                put("CUYARA_KEYSTORE_MASTER_KEY", keystoreMasterKeyBase64)
            }
            val deviceTzId = java.util.TimeZone.getDefault().id
            if (!deviceTzId.isNullOrBlank()) {
                put("TZ", deviceTzId)
            }
            put("SESSION_NAMESPACE", "default")
        }
        val quotedCwd = JSONObject.quote(runtimeDir.absolutePath)
        return """
            (function() {
              const envMap = $envPairs;
              for (const [k, v] of Object.entries(envMap)) {
                process.env[k] = String(v);
              }
              try {
                const osMod = require('node:os');
                const modBuiltin = require('node:module');
                const targetTmp = String(envMap.TMPDIR || '');
                if (osMod && typeof osMod.tmpdir === 'function' && targetTmp && osMod.tmpdir() !== targetTmp) {
                  osMod.tmpdir = function cuyaraBootstrapTmpdir() {
                    return process.env.TMPDIR || targetTmp;
                  };
                  if (modBuiltin && typeof modBuiltin.syncBuiltinESMExports === 'function') {
                    modBuiltin.syncBuiltinESMExports();
                  }
                }
              } catch (_) {}
              try { process.chdir($quotedCwd); } catch (_) {}
              if (!globalThis.__cuyaraErrorHooksInstalled) {
                globalThis.__cuyaraErrorHooksInstalled = true;
                process.on('uncaughtException', function(err) {
                  if (typeof globalThis.__cuyaraProcessErrorClassifier === 'function') {
                    try {
                      globalThis.__cuyaraProcessErrorClassifier('uncaughtException', err);
                      return;
                    } catch (_) {}
                  }
                  const msg = err && err.message ? String(err.message) : String(err);
                  try {
                    globalThis.__cuyaraAndroidHost &&
                      globalThis.__cuyaraAndroidHost.notifyServerError &&
                      globalThis.__cuyaraAndroidHost.notifyServerError(msg);
                  } catch (_) {}
                });
                process.on('unhandledRejection', function(reason) {
                  if (typeof globalThis.__cuyaraProcessErrorClassifier === 'function') {
                    try {
                      globalThis.__cuyaraProcessErrorClassifier('unhandledRejection', reason);
                      return;
                    } catch (_) {}
                  }
                  const msg = reason && reason.message ? String(reason.message) : String(reason);
                  try { console.error('[CUYARA] unhandledRejection:', msg); } catch (_) {}
                });
              }
            })();
        """.trimIndent()
    }

    companion object {
        private const val TAG = "CoreNodeRuntimeEngine"
        private const val RESTART_COALESCE_WINDOW_MS = 2500L
        private const val WATCHDOG_STARTUP_GRACE_MS = 25_000L
        private const val WATCHDOG_FAILURE_THRESHOLD = 3
        private const val HEARTBEAT_FRESH_WINDOW_MS = 12_000L
        private const val MAX_HEARTBEAT_DEFER_STRIKES = 2
        private const val STABLE_UPTIME_THRESHOLD_MS = 60_000L
        private const val MAX_CONSECUTIVE_RAPID_CRASHES = 5
    }
}
