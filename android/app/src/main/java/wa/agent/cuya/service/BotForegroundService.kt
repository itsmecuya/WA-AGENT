package wa.agent.cuya.service

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.ServiceInfo
import android.net.ConnectivityManager
import android.net.Network
import android.net.NetworkCapabilities
import android.net.NetworkRequest
import android.os.BatteryManager
import android.os.Binder
import android.os.Build
import android.os.IBinder
import android.os.PowerManager
import androidx.core.app.NotificationCompat
import androidx.core.app.ServiceCompat
import wa.agent.cuya.MainActivity
import wa.agent.cuya.R
import wa.agent.cuya.runtime.LocalNodeRuntimeEngine
import wa.agent.cuya.runtime.RuntimeAssetExtractor
import wa.agent.cuya.storage.AndroidKeystoreSecretStore
import wa.agent.cuya.storage.AppStorageLayout
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.security.SecureRandom
import java.util.concurrent.CopyOnWriteArraySet
import java.util.concurrent.Executors
import java.util.concurrent.ScheduledExecutorService
import java.util.concurrent.TimeUnit

/**
 * BotForegroundService menghosting Embedded Node.js (Javet), Express, WebSocket, Multi-Bot,
 * dan @whiskeysockets/baileys untuk WA AGENT langsung di perangkat pengguna.
 */
class BotForegroundService : Service() {

    inner class LocalBinder : Binder() {
        fun getService(): BotForegroundService = this@BotForegroundService
    }

    private val binder = LocalBinder()
    private lateinit var storageLayout: AppStorageLayout
    private lateinit var assetExtractor: RuntimeAssetExtractor
    private lateinit var localAuthToken: String
    private var runtimeEngine: LocalNodeRuntimeEngine? = null

    private val ioExecutor = Executors.newSingleThreadExecutor()
    private val telemetryScheduler: ScheduledExecutorService = Executors.newSingleThreadScheduledExecutor()
    @Volatile
    private var telemetryStarted = false
    @Volatile
    private var telemetryFuture: java.util.concurrent.ScheduledFuture<*>? = null
    @Volatile
    private var watchdogFuture: java.util.concurrent.ScheduledFuture<*>? = null
    private val listeners = CopyOnWriteArraySet<(LocalNodeRuntimeEngine.State, Int, String?) -> Unit>()
    private var networkCallbackRegistered = false
    private var connectivityManager: ConnectivityManager? = null

    @Volatile
    var isForegroundActive: Boolean = false
        private set

    @Volatile
    var lastTimeoutEpochMs: Long? = null
        private set

    private val validatedNetworks = java.util.concurrent.ConcurrentHashMap<String, String>()
    @Volatile
    private var sawDisconnectOrSwitch = false
    @Volatile
    private var lastReportedTransportSignature: String? = null
    @Volatile
    private var lastKnownOnlineState: Boolean? = null
    @Volatile
    private var pendingRecoveryFuture: java.util.concurrent.ScheduledFuture<*>? = null
    @Volatile
    private var recoveryEpoch = 0L
    @Volatile
    private var sawEngineRestart = false
    @Volatile
    private var lastAlertRecoveryAtMs = 0L
    @Volatile
    private var lastAlertedFailureState: String? = null

    private val networkCallback = object : ConnectivityManager.NetworkCallback() {
        override fun onAvailable(network: Network) {
            syncActiveNetworkNow("network_available", force = false)
        }

        override fun onCapabilitiesChanged(network: Network, caps: NetworkCapabilities) {
            val hasInternet = caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
            val isValidated = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED)
            } else {
                true
            }
            val key = network.toString()
            if (!hasInternet || !isValidated) {
                if (validatedNetworks.remove(key) != null) {
                    sawDisconnectOrSwitch = true
                }
                if (validatedNetworks.isEmpty()) {
                    if (lastKnownOnlineState != false) {
                        lastKnownOnlineState = false
                        lastReportedTransportSignature = null
                        scheduleDebouncedNetworkState(
                            online = false,
                            transport = "NONE",
                            reason = "network_capabilities_lost",
                            delayMs = 500L
                        )
                    }
                } else {
                    val fallbackSig = validatedNetworks.values.firstOrNull()
                    if (fallbackSig != null && fallbackSig != lastReportedTransportSignature) {
                        lastReportedTransportSignature = fallbackSig
                        lastKnownOnlineState = true
                        scheduleDebouncedNetworkState(
                            online = true,
                            transport = fallbackSig,
                            reason = "network_fallback_active",
                            delayMs = 800L
                        )
                    }
                }
                return
            }

            val transportSig = buildTransportSignature(caps)
            val prevSig = validatedNetworks.put(key, transportSig)
            val isNewValidatedNetwork = prevSig == null || prevSig != transportSig
            val wasOfflineOrUnknown = lastKnownOnlineState != true
            val switchedActiveSignature =
                lastReportedTransportSignature != null && lastReportedTransportSignature != transportSig

            if (wasOfflineOrUnknown || (isNewValidatedNetwork && (sawDisconnectOrSwitch || switchedActiveSignature))) {
                sawDisconnectOrSwitch = false
                lastReportedTransportSignature = transportSig
                lastKnownOnlineState = true
                val reason = if (switchedActiveSignature) "network_transport_switch" else "network_validated"
                scheduleDebouncedNetworkState(
                    online = true,
                    transport = transportSig,
                    reason = reason,
                    delayMs = 700L
                )
            } else if (lastReportedTransportSignature == null) {
                lastReportedTransportSignature = transportSig
                lastKnownOnlineState = true
            }
        }

        override fun onLost(network: Network) {
            validatedNetworks.remove(network.toString())
            sawDisconnectOrSwitch = true
            if (validatedNetworks.isEmpty()) {
                if (lastKnownOnlineState != false) {
                    lastKnownOnlineState = false
                    lastReportedTransportSignature = null
                    scheduleDebouncedNetworkState(
                        online = false,
                        transport = "NONE",
                        reason = "network_lost",
                        delayMs = 500L
                    )
                }
            } else {
                val survivingSig = validatedNetworks.values.firstOrNull()
                if (survivingSig != null) {
                    lastKnownOnlineState = true
                    lastReportedTransportSignature = survivingSig
                    scheduleDebouncedNetworkState(
                        online = true,
                        transport = survivingSig,
                        reason = "network_failover_surviving",
                        delayMs = 800L
                    )
                }
            }
        }
    }

    private fun buildTransportSignature(caps: NetworkCapabilities): String {
        val parts = ArrayList<String>(4)
        if (caps.hasTransport(NetworkCapabilities.TRANSPORT_WIFI)) parts.add("WIFI")
        if (caps.hasTransport(NetworkCapabilities.TRANSPORT_CELLULAR)) parts.add("CELL")
        if (caps.hasTransport(NetworkCapabilities.TRANSPORT_ETHERNET)) parts.add("ETH")
        if (caps.hasTransport(NetworkCapabilities.TRANSPORT_VPN)) parts.add("VPN")
        return if (parts.isEmpty()) "OTHER" else parts.joinToString("+")
    }

    override fun onCreate() {
        super.onCreate()
        storageLayout = AppStorageLayout(applicationContext)
        storageLayout.ensureDirectories()
        assetExtractor = RuntimeAssetExtractor(applicationContext, storageLayout)
        localAuthToken = generatePerLaunchToken()
        createNotificationChannel()
        registerConnectivityWatcher()

        val keystoreResolution = AndroidKeystoreSecretStore(storageLayout).resolveOrCreateMasterKey()

        runtimeEngine = LocalNodeRuntimeEngine(
            appContext = applicationContext,
            storage = storageLayout,
            extractor = assetExtractor,
            localAuthToken = localAuthToken,
            keystoreMasterKeyBase64 = keystoreResolution.masterKeyBase64,
            keystoreStatus = if (keystoreResolution.ok) "OK" else "KEYSTORE_FAILED",
            keystoreErrorCode = keystoreResolution.errorCode.name,
            keystoreDiagnostic = keystoreResolution.diagnosticMessage,
            onStateChanged = { state, port, errMsg ->
                handleEngineStateChanged(state, port, errMsg)
            }
        )
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent?.action == ACTION_STOP_SERVICE) {
            setManualStopFlag(true)
            setDesiredRunningFlag(false)
            stopServiceGracefully(startId)
            return START_NOT_STICKY
        }

        if (intent == null && isManualStopFlagSet()) {
            stopSelf(startId)
            return START_NOT_STICKY
        }

        setManualStopFlag(false)
        val lifecyclePrefs = getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        if (!lifecyclePrefs.contains(KEY_DESIRED_RUNNING) && storageLayout.hasSavedAuthSession()) {
            setDesiredRunningFlag(true)
        }

        val incomingBootReason = intent?.getStringExtra(EXTRA_BOOT_REASON)?.trim()?.takeIf { it.isNotEmpty() }
        val bootStatusSnapshot = if (intent?.action == ACTION_BOOT_RESUME || incomingBootReason != null) {
            "SERVICE_STARTED_AFTER_BOOT"
        } else {
            readBootRecoveryStatus()
        }
        if (intent?.action == ACTION_BOOT_RESUME || incomingBootReason != null) {
            recordBootRecoveryStatus("SERVICE_STARTED_AFTER_BOOT", incomingBootReason ?: "boot_completed")
        }

        val notification = buildStatusNotification("Menyiapkan runtime lokal WA AGENT...")
        val fgsType = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC
        } else {
            0
        }

        val foregroundStarted = try {
            ServiceCompat.startForeground(this, NOTIFICATION_ID, notification, fgsType)
            isForegroundActive = true
            true
        } catch (_: Throwable) {
            isForegroundActive = false
            stopSelf(startId)
            false
        }

        if (foregroundStarted) {
            runtimeEngine?.start(incomingBootReason, bootStatusSnapshot)
            startBatteryTelemetryLoop()
            startRuntimeHealthWatchdog()
            if (intent?.action == ACTION_SYNC_NETWORK) {
                syncActiveNetworkNow("intent_sync_network", force = true)
            } else {
                syncActiveNetworkNow("service_start_sync", force = false)
            }
        }
        return START_STICKY
    }

    override fun onTimeout(startId: Int, fgsType: Int) {
        lastTimeoutEpochMs = System.currentTimeMillis()
        isForegroundActive = false
        stopBatteryTelemetryLoop()
        runtimeEngine?.stop(1500L)
        ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_REMOVE)
        postTimeoutInfoNotification()
        stopSelf(startId)
        super.onTimeout(startId, fgsType)
    }

    override fun onTaskRemoved(rootIntent: Intent?) {
        // Keep KEY_MANUAL_STOP untouched when user swipes app from recents so service/boot recovery keeps running
        val lifecyclePrefs = getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        if (!lifecyclePrefs.contains(KEY_DESIRED_RUNNING) &&
            !isManualStopFlagSet() &&
            storageLayout.hasSavedAuthSession()
        ) {
            setDesiredRunningFlag(true)
        }
        super.onTaskRemoved(rootIntent)
    }

    override fun onBind(intent: Intent?): IBinder = binder

    override fun onDestroy() {
        stopRuntimeHealthWatchdog()
        stopBatteryTelemetryLoop()
        unregisterConnectivityWatcher()
        telemetryScheduler.shutdownNow()
        runtimeEngine?.stop(4500L)
        ioExecutor.shutdownNow()
        isForegroundActive = false
        super.onDestroy()
    }

    fun getLocalAuthToken(): String = localAuthToken

    fun getLocalRuntimeUrl(): String {
        val port = runtimeEngine?.boundPort ?: 0
        return if (port > 0) "http://127.0.0.1:$port" else ""
    }

    fun getLocalRuntimeStatusJson(): JSONObject {
        val base = runtimeEngine?.buildStatusJson() ?: JSONObject().apply {
            put("state", LocalNodeRuntimeEngine.State.STOPPED.name)
            put("port", 0)
            put("localUrl", "")
            put("lastError", JSONObject.NULL)
            put("runtimeEngine", "Javet 6.0.4 (Node.js arm64-v8a)")
        }
        val prefs = getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val hasSavedSession = try {
            storageLayout.hasSavedAuthSession()
        } catch (_: Throwable) {
            false
        }
        base.put("bootRecoveryStatus", prefs.getString(KEY_BOOT_RECOVERY_STATUS, "IDLE") ?: "IDLE")
        val bootAtMs = prefs.getLong(KEY_BOOT_RECOVERY_AT_MS, 0L)
        base.put("bootRecoveryAtMs", if (bootAtMs > 0L) bootAtMs else JSONObject.NULL)
        val desiredRunning = prefs.getBoolean(KEY_DESIRED_RUNNING, hasSavedSession)
        base.put("autoStartEnabled", !isManualStopFlagSet() && hasSavedSession && desiredRunning)
        return base
    }

    fun restartLocalRuntime(reason: String = "manual_bridge_request") {
        runtimeEngine?.restart(reason, isManual = true)
    }

    fun addStatusListener(listener: (LocalNodeRuntimeEngine.State, Int, String?) -> Unit) {
        listeners.add(listener)
        val engine = runtimeEngine
        if (engine != null) {
            listener(engine.currentState, engine.boundPort, engine.lastError)
        }
    }

    fun removeStatusListener(listener: (LocalNodeRuntimeEngine.State, Int, String?) -> Unit) {
        listeners.remove(listener)
    }

    private fun handleEngineStateChanged(
        state: LocalNodeRuntimeEngine.State,
        port: Int,
        errMsg: String?
    ) {
        if (state == LocalNodeRuntimeEngine.State.RESTARTING || state == LocalNodeRuntimeEngine.State.ERROR) {
            if (storageLayout.hasSavedAuthSession() && !isManualStopFlagSet()) {
                sawEngineRestart = true
            }
        }
        val text = when (state) {
            LocalNodeRuntimeEngine.State.EXTRACTING -> "Mengekstrak aset runtime lokal WA AGENT..."
            LocalNodeRuntimeEngine.State.STARTING -> "Menjalankan Node.js & WhatsApp host WA AGENT..."
            LocalNodeRuntimeEngine.State.RESTARTING -> "Memulai ulang runtime Node.js WA AGENT..."
            LocalNodeRuntimeEngine.State.LISTENING -> "Core Host Lokal Aktif (127.0.0.1:$port)"
            LocalNodeRuntimeEngine.State.ERROR -> "Runtime error: ${errMsg ?: "gagal memulai"}"
            LocalNodeRuntimeEngine.State.STOPPED -> "WA AGENT berhenti"
        }
        updateOngoingNotification(text)
        for (listener in listeners) {
            try {
                listener(state, port, errMsg)
            } catch (_: Throwable) {
                // Ignore UI callback exceptions
            }
        }
        if (state == LocalNodeRuntimeEngine.State.LISTENING && port > 0 && !isManualStopFlagSet()) {
            syncActiveNetworkNow("engine_listening_sync", force = true)
            if (sawEngineRestart && storageLayout.hasSavedAuthSession()) {
                sawEngineRestart = false
                postCoreAlertNotification(
                    notifId = ALERT_RUNTIME_RECOVERED_ID,
                    title = "Runtime WA AGENT Dipulihkan",
                    message = "Host Node.js lokal pulih otomatis dan sedang menyinkronkan sesi WhatsApp Anda."
                )
            }
        }
    }

    fun syncActiveNetworkNow(reason: String = "manual_sync", force: Boolean = false) {
        if (isManualStopFlagSet()) return
        val cm = connectivityManager ?: (getSystemService(ConnectivityManager::class.java)?.also {
            connectivityManager = it
        }) ?: return

        val prevOnline = lastKnownOnlineState
        val prevTransport = lastReportedTransportSignature
        var isOnlineNow = false
        var transportNow = "NONE"

        try {
            val freshValidated = LinkedHashMap<String, String>()
            val activeNet = cm.activeNetwork
            val networks = try {
                @Suppress("DEPRECATION")
                cm.allNetworks
            } catch (_: Throwable) {
                emptyArray<Network>()
            }
            for (net in networks) {
                val caps = cm.getNetworkCapabilities(net) ?: continue
                if (!caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)) continue
                val validated = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                    caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED)
                } else {
                    true
                }
                if (validated) {
                    freshValidated[net.toString()] = buildTransportSignature(caps)
                }
            }
            if (activeNet != null && !freshValidated.containsKey(activeNet.toString())) {
                val activeCaps = cm.getNetworkCapabilities(activeNet)
                if (activeCaps != null && activeCaps.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)) {
                    val validated = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                        activeCaps.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED)
                    } else {
                        true
                    }
                    if (validated) {
                        freshValidated[activeNet.toString()] = buildTransportSignature(activeCaps)
                    }
                }
            }

            validatedNetworks.keys.retainAll(freshValidated.keys)
            validatedNetworks.putAll(freshValidated)

            if (freshValidated.isNotEmpty()) {
                isOnlineNow = true
                val activeKey = activeNet?.toString()
                transportNow = (if (activeKey != null) freshValidated[activeKey] else null)
                    ?: freshValidated.values.first()
            } else {
                validatedNetworks.clear()
            }
        } catch (_: Throwable) {
            isOnlineNow = !validatedNetworks.isEmpty()
            transportNow = if (isOnlineNow) (prevTransport ?: "ONLINE") else "NONE"
        }

        lastKnownOnlineState = isOnlineNow
        lastReportedTransportSignature = if (isOnlineNow) transportNow else null

        val changed = prevOnline != isOnlineNow || (isOnlineNow && prevTransport != transportNow)
        if (force || changed) {
            scheduleDebouncedNetworkState(
                online = isOnlineNow,
                transport = transportNow,
                reason = reason,
                delayMs = 250L
            )
        }
    }

    private fun scheduleDebouncedNetworkState(
        online: Boolean,
        transport: String,
        reason: String,
        delayMs: Long = 1000L
    ) {
        if (isManualStopFlagSet()) return
        val epoch = ++recoveryEpoch
        pendingRecoveryFuture?.cancel(false)
        try {
            pendingRecoveryFuture = telemetryScheduler.schedule(
                { notifyNetworkStateToLocalServer(epoch, online, transport, reason, 0) },
                delayMs,
                TimeUnit.MILLISECONDS
            )
        } catch (_: Throwable) {
            // Service shutting down
        }
    }

    private fun notifyNetworkStateToLocalServer(
        epoch: Long,
        online: Boolean,
        transport: String,
        reason: String,
        attempt: Int
    ) {
        if (epoch != recoveryEpoch || isManualStopFlagSet()) return
        if (online && validatedNetworks.isEmpty()) return
        if (!online && !validatedNetworks.isEmpty()) return

        val port = runtimeEngine?.boundPort ?: 0
        if (port <= 0) {
            scheduleNetworkStateRetry(epoch, online, transport, reason, attempt)
            return
        }
        val token = localAuthToken
        val payload = JSONObject().apply {
            put("online", online)
            put("transport", transport)
            put("reason", reason)
        }.toString()

        ioExecutor.execute {
            if (epoch != recoveryEpoch || isManualStopFlagSet()) return@execute
            var delivered = false
            var conn: HttpURLConnection? = null
            try {
                val url = URL("http://127.0.0.1:$port/api/bots/network-state")
                conn = (url.openConnection() as HttpURLConnection).apply {
                    requestMethod = "POST"
                    connectTimeout = 2500
                    readTimeout = 5000
                    doOutput = true
                    setRequestProperty("Content-Type", "application/json")
                    setRequestProperty("x-cuyara-local-token", token)
                }
                conn.outputStream.use { it.write(payload.toByteArray()) }
                val code = conn.responseCode
                delivered = code in 200..299
            } catch (_: Throwable) {
                delivered = false
            } finally {
                conn?.disconnect()
            }
            if (delivered) {
                if (epoch == recoveryEpoch) {
                    pendingRecoveryFuture = null
                }
            } else {
                scheduleNetworkStateRetry(epoch, online, transport, reason, attempt)
            }
        }
    }

    private fun scheduleNetworkStateRetry(
        epoch: Long,
        online: Boolean,
        transport: String,
        reason: String,
        attempt: Int
    ) {
        if (epoch != recoveryEpoch || isManualStopFlagSet()) return
        val delayMs = when (attempt) {
            0 -> 1500L
            1 -> 3000L
            2 -> 5000L
            3 -> 8000L
            4 -> 12000L
            else -> 15000L
        }
        try {
            pendingRecoveryFuture = telemetryScheduler.schedule(
                { notifyNetworkStateToLocalServer(epoch, online, transport, reason, attempt + 1) },
                delayMs,
                TimeUnit.MILLISECONDS
            )
        } catch (_: Throwable) {
            // Service shutting down
        }
    }

    private fun setManualStopFlag(stopped: Boolean) {
        try {
            getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                .edit()
                .putBoolean(KEY_MANUAL_STOP, stopped)
                .commit()
        } catch (_: Throwable) {
            // Non-fatal
        }
    }

    private fun recordBootRecoveryStatus(status: String, reason: String) {
        try {
            getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                .edit()
                .putString(KEY_BOOT_RECOVERY_STATUS, status)
                .putLong(KEY_BOOT_RECOVERY_AT_MS, System.currentTimeMillis())
                .putString(KEY_LAST_BOOT_REASON, reason)
                .commit()
        } catch (_: Throwable) {
            // Non-fatal
        }
    }

    private fun readBootRecoveryStatus(): String {
        return try {
            getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                .getString(KEY_BOOT_RECOVERY_STATUS, "IDLE") ?: "IDLE"
        } catch (_: Throwable) {
            "IDLE"
        }
    }

    private fun isManualStopFlagSet(): Boolean {
        return try {
            getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                .getBoolean(KEY_MANUAL_STOP, false)
        } catch (_: Throwable) {
            false
        }
    }

    private fun setDesiredRunningFlag(desired: Boolean) {
        try {
            getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                .edit()
                .putBoolean(KEY_DESIRED_RUNNING, desired)
                .commit()
        } catch (_: Throwable) {
            // Non-fatal
        }
    }

    private fun startRuntimeHealthWatchdog() {
        if (watchdogFuture != null && watchdogFuture?.isCancelled == false) return
        try {
            watchdogFuture = telemetryScheduler.scheduleWithFixedDelay(
                {
                    if (!isForegroundActive || isManualStopFlagSet()) return@scheduleWithFixedDelay
                    syncActiveNetworkNow("watchdog_network_sync", force = false)
                    runtimeEngine?.evaluateHealthWatchdogTick()
                    pollLocalBotStatusAlerts()
                },
                20L,
                15L,
                TimeUnit.SECONDS
            )
        } catch (_: Throwable) {
            watchdogFuture = null
        }
    }

    private fun pollLocalBotStatusAlerts() {
        val engine = runtimeEngine ?: return
        val port = engine.boundPort
        if (engine.currentState != LocalNodeRuntimeEngine.State.LISTENING || port <= 0) return
        val token = localAuthToken
        ioExecutor.execute {
            if (!isForegroundActive || isManualStopFlagSet()) return@execute
            var conn: HttpURLConnection? = null
            try {
                val botsUrl = URL("http://127.0.0.1:$port/api/bots")
                conn = (botsUrl.openConnection() as HttpURLConnection).apply {
                    requestMethod = "GET"
                    connectTimeout = 2000
                    readTimeout = 3000
                    setRequestProperty("x-cuyara-local-token", token)
                }
                val infoEntries = ArrayList<Pair<String, JSONObject>>()
                if (conn.responseCode in 200..299) {
                    val body = conn.inputStream.bufferedReader().use { it.readText() }
                    val json = JSONObject(body)
                    val botsArr = json.optJSONArray("bots")
                    if (botsArr != null) {
                        for (i in 0 until botsArr.length()) {
                            val botObj = botsArr.optJSONObject(i) ?: continue
                            if (!botObj.optBoolean("enabled", true)) continue
                            val infoObj = botObj.optJSONObject("info") ?: continue
                            val label = botObj.optString("label", botObj.optString("id", "Bot")).ifBlank { "Bot" }
                            infoEntries.add(label to infoObj)
                        }
                    }
                }
                conn.disconnect()
                conn = null

                if (infoEntries.isEmpty()) {
                    val url = URL("http://127.0.0.1:$port/api/bot/info")
                    conn = (url.openConnection() as HttpURLConnection).apply {
                        requestMethod = "GET"
                        connectTimeout = 2000
                        readTimeout = 3000
                        setRequestProperty("x-cuyara-local-token", token)
                    }
                    if (conn.responseCode !in 200..299) return@execute
                    val body = conn.inputStream.bufferedReader().use { it.readText() }
                    val json = JSONObject(body)
                    val info = json.optJSONObject("info") ?: json
                    val label = info.optString("botLabel", "Bot Utama").ifBlank { "Bot Utama" }
                    infoEntries.add(label to info)
                }

                var anyAutoStart = false
                var needsNetworkHeal = false
                var anyConnected = false
                var latestRecoveredAt = 0L
                var latestRecoveryCause = ""
                var latestRecoveredLabel = ""
                var sessionInvalidLabel: String? = null
                var recoveryFailedLabel: String? = null

                for ((label, info) in infoEntries) {
                    val unified = info.optString("unifiedConnectionState", "")
                    val connState = info.optString("connectionState", "")
                    val autoStartEnabled = info.optBoolean("autoStartEnabled", false)
                    val stoppedByUser = info.optBoolean("stoppedByUser", false)
                    val desiredState = info.optString("desiredState", "")
                    val lastRecoveredAtMs = info.optLong("lastRecoveredAtMs", 0L)
                    val lastRecoveryCause = info.optString("lastRecoveryCause", "")

                    val shouldAutoStart = if (info.has("autoStartEnabled")) {
                        autoStartEnabled && !stoppedByUser
                    } else {
                        desiredState == "STARTED" && !stoppedByUser
                    }
                    if (shouldAutoStart) {
                        anyAutoStart = true
                    }

                    if (shouldAutoStart &&
                        (connState == "NETWORK_OFFLINE" || connState == "ERROR" || connState == "DISCONNECTED")
                    ) {
                        needsNetworkHeal = true
                    }

                    if (unified == "CONNECTED") {
                        anyConnected = true
                        if (lastRecoveredAtMs > 0L && lastRecoveredAtMs > latestRecoveredAt && lastRecoveryCause.isNotEmpty()) {
                            latestRecoveredAt = lastRecoveredAtMs
                            latestRecoveryCause = lastRecoveryCause
                            latestRecoveredLabel = label
                        }
                    } else if ((unified == "SESSION_INVALID" || connState == "LOGGED_OUT") && sessionInvalidLabel == null) {
                        sessionInvalidLabel = label
                    } else if (unified == "RECOVERY_FAILED" && recoveryFailedLabel == null) {
                        recoveryFailedLabel = label
                    }
                }

                setDesiredRunningFlag(anyAutoStart)

                if (needsNetworkHeal && !validatedNetworks.isEmpty() && pendingRecoveryFuture == null) {
                    syncActiveNetworkNow("watchdog_heal_online", force = true)
                }

                if (anyConnected && recoveryFailedLabel == null && sessionInvalidLabel == null) {
                    lastAlertedFailureState = null
                }

                if (latestRecoveredAt > lastAlertRecoveryAtMs && latestRecoveryCause.isNotEmpty()) {
                    lastAlertRecoveryAtMs = latestRecoveredAt
                    val prefix = if (infoEntries.size > 1) "$latestRecoveredLabel: " else ""
                    postCoreAlertNotification(
                        notifId = ALERT_BOT_ONLINE_RESTORED_ID,
                        title = "WA AGENT Online Kembali",
                        message = "${prefix}WhatsApp tersambung kembali ($latestRecoveryCause) menggunakan sesi sebelumnya."
                    )
                }

                if (sessionInvalidLabel != null) {
                    if (lastAlertedFailureState != "SESSION_INVALID") {
                        lastAlertedFailureState = "SESSION_INVALID"
                        val prefix = if (infoEntries.size > 1) "$sessionInvalidLabel: " else ""
                        postCoreAlertNotification(
                            notifId = ALERT_SESSION_INVALID_ID,
                            title = "Sesi WhatsApp Keluar (401)",
                            message = "${prefix}Perangkat keluar dari WhatsApp. Buka WA AGENT untuk menautkan ulang."
                        )
                    }
                } else if (recoveryFailedLabel != null) {
                    if (lastAlertedFailureState != "RECOVERY_FAILED") {
                        lastAlertedFailureState = "RECOVERY_FAILED"
                        val prefix = if (infoEntries.size > 1) "$recoveryFailedLabel: " else ""
                        postCoreAlertNotification(
                            notifId = ALERT_RECOVERY_FAILED_ID,
                            title = "Pemulihan WhatsApp Terhambat",
                            message = "${prefix}Bot gagal menyambung ulang. Buka WA AGENT untuk mengecek diagnosa jaringan/sesi."
                        )
                    }
                }
            } catch (_: Throwable) {
                // Non-fatal watchdog status read error
            } finally {
                conn?.disconnect()
            }
        }
    }

    private fun stopRuntimeHealthWatchdog() {
        watchdogFuture?.cancel(false)
        watchdogFuture = null
    }

    private fun startBatteryTelemetryLoop() {
        if (telemetryStarted) return
        telemetryStarted = true
        scheduleNextTelemetryTick(45L)
    }

    private fun stopBatteryTelemetryLoop() {
        telemetryStarted = false
        telemetryFuture?.cancel(false)
        telemetryFuture = null
    }

    private fun scheduleNextTelemetryTick(delaySeconds: Long) {
        if (!telemetryStarted || telemetryScheduler.isShutdown) return
        telemetryFuture?.cancel(false)
        try {
            telemetryFuture = telemetryScheduler.schedule(
                { reportBatteryTelemetryOnce() },
                delaySeconds.coerceIn(30L, 600L),
                TimeUnit.SECONDS
            )
        } catch (_: Throwable) {
            telemetryStarted = false
        }
    }

    private fun readAndroidThermalStatus(): Pair<String, Int> {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
            return "UNKNOWN" to -1
        }
        return try {
            val pm = getSystemService(PowerManager::class.java)
            val code = pm?.currentThermalStatus ?: -1
            val label = when (code) {
                PowerManager.THERMAL_STATUS_NONE -> "NONE"
                PowerManager.THERMAL_STATUS_LIGHT -> "LIGHT"
                PowerManager.THERMAL_STATUS_MODERATE -> "MODERATE"
                PowerManager.THERMAL_STATUS_SEVERE -> "SEVERE"
                PowerManager.THERMAL_STATUS_CRITICAL -> "CRITICAL"
                PowerManager.THERMAL_STATUS_EMERGENCY -> "EMERGENCY"
                PowerManager.THERMAL_STATUS_SHUTDOWN -> "SHUTDOWN"
                else -> "UNKNOWN"
            }
            label to code
        } catch (_: Throwable) {
            "UNKNOWN" to -1
        }
    }

    private fun reportBatteryTelemetryOnce() {
        if (!telemetryStarted || !isForegroundActive || isManualStopFlagSet()) return
        var nextDelaySec = 300L
        try {
            val port = runtimeEngine?.boundPort ?: 0
            if (port <= 0) {
                nextDelaySec = 45L
                return
            }
            val token = localAuthToken
            val statusIntent = registerReceiver(null, IntentFilter(Intent.ACTION_BATTERY_CHANGED)) ?: return
            val level = statusIntent.getIntExtra(BatteryManager.EXTRA_LEVEL, -1)
            val scale = statusIntent.getIntExtra(BatteryManager.EXTRA_SCALE, 100).coerceAtLeast(1)
            if (level < 0) return
            val batteryPercent = ((level * 100f) / scale).toInt().coerceIn(0, 100)
            val status = statusIntent.getIntExtra(BatteryManager.EXTRA_STATUS, -1)
            val isCharging = status == BatteryManager.BATTERY_STATUS_CHARGING ||
                status == BatteryManager.BATTERY_STATUS_FULL
            val tempTenths = statusIntent.getIntExtra(BatteryManager.EXTRA_TEMPERATURE, 300)
            val temperatureC = tempTenths / 10.0
            val (thermalStatus, thermalStatusCode) = readAndroidThermalStatus()

            nextDelaySec = when {
                temperatureC >= 41.0 || thermalStatus in setOf("MODERATE", "SEVERE", "CRITICAL", "EMERGENCY", "SHUTDOWN") -> 120L
                isCharging -> 180L
                else -> 300L
            }

            val body = JSONObject().apply {
                put("batteryPercent", batteryPercent)
                put("isCharging", isCharging)
                put("temperatureC", temperatureC)
                put("thermalStatus", thermalStatus)
                if (thermalStatusCode >= 0) {
                    put("thermalStatusCode", thermalStatusCode)
                }
                put("source", "ANDROID")
            }.toString()

            ioExecutor.execute {
                if (!isForegroundActive || isManualStopFlagSet()) return@execute
                var conn: HttpURLConnection? = null
                try {
                    val url = URL("http://127.0.0.1:$port/api/bot/ops/device-health/report")
                    conn = (url.openConnection() as HttpURLConnection).apply {
                        requestMethod = "POST"
                        connectTimeout = 2500
                        readTimeout = 4000
                        doOutput = true
                        setRequestProperty("Content-Type", "application/json")
                        setRequestProperty("x-cuyara-local-token", token)
                    }
                    conn.outputStream.use { it.write(body.toByteArray()) }
                    conn.responseCode
                    try {
                        conn.inputStream?.close()
                    } catch (_: Throwable) {
                        // Ignore stream close errors
                    }
                } catch (_: Throwable) {
                    // Non-fatal
                } finally {
                    conn?.disconnect()
                }
            }
        } catch (_: Throwable) {
            // Non-fatal
        } finally {
            if (telemetryStarted && isForegroundActive && !isManualStopFlagSet()) {
                scheduleNextTelemetryTick(nextDelaySec)
            }
        }
    }

    private fun registerConnectivityWatcher() {
        if (networkCallbackRegistered) return
        val cm = getSystemService(ConnectivityManager::class.java) ?: return
        connectivityManager = cm
        try {
            val activeNet = cm.activeNetwork
            val activeCaps = if (activeNet != null) cm.getNetworkCapabilities(activeNet) else null
            if (activeNet != null && activeCaps != null && activeCaps.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)) {
                val validated = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                    activeCaps.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED)
                } else {
                    true
                }
                if (validated) {
                    val sig = buildTransportSignature(activeCaps)
                    validatedNetworks[activeNet.toString()] = sig
                    lastReportedTransportSignature = sig
                    lastKnownOnlineState = true
                } else {
                    lastKnownOnlineState = false
                }
            } else {
                lastKnownOnlineState = false
            }
            val req = NetworkRequest.Builder()
                .addCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
                .build()
            cm.registerNetworkCallback(req, networkCallback)
            networkCallbackRegistered = true
        } catch (_: Throwable) {
            networkCallbackRegistered = false
        }
    }

    private fun unregisterConnectivityWatcher() {
        pendingRecoveryFuture?.cancel(false)
        pendingRecoveryFuture = null
        validatedNetworks.clear()
        if (!networkCallbackRegistered) return
        try {
            connectivityManager?.unregisterNetworkCallback(networkCallback)
        } catch (_: Throwable) {
            // Ignore
        }
        networkCallbackRegistered = false
    }

    private fun stopServiceGracefully(startId: Int) {
        isForegroundActive = false
        stopRuntimeHealthWatchdog()
        stopBatteryTelemetryLoop()
        pendingRecoveryFuture?.cancel(false)
        pendingRecoveryFuture = null
        runtimeEngine?.stop(2500L)
        ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_REMOVE)
        stopSelf(startId)
    }

    private fun updateOngoingNotification(contentText: String) {
        if (!isForegroundActive) return
        val nm = getSystemService(NotificationManager::class.java) ?: return
        try {
            nm.notify(NOTIFICATION_ID, buildStatusNotification(contentText))
        } catch (_: SecurityException) {
            // Ignore if POST_NOTIFICATIONS denied
        }
    }

    private fun createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val nm = getSystemService(NotificationManager::class.java)
            val channel = NotificationChannel(
                getString(R.string.notification_channel_id),
                getString(R.string.notification_channel_name),
                NotificationManager.IMPORTANCE_LOW
            ).apply {
                description = "Status layanan host bot WhatsApp lokal WA AGENT"
            }
            nm.createNotificationChannel(channel)

            val alertsChannel = NotificationChannel(
                ALERT_CHANNEL_ID,
                "WA AGENT Pemulihan",
                NotificationManager.IMPORTANCE_HIGH
            ).apply {
                description = "Notifikasi status koneksi & pemulihan sesi WA AGENT"
            }
            nm.createNotificationChannel(alertsChannel)
        }
    }

    private fun postCoreAlertNotification(notifId: Int, title: String, message: String) {
        val nm = getSystemService(NotificationManager::class.java) ?: return
        val alert = NotificationCompat.Builder(this, ALERT_CHANNEL_ID)
            .setContentTitle(title)
            .setContentText(message)
            .setStyle(NotificationCompat.BigTextStyle().bigText(message))
            .setSmallIcon(R.mipmap.ic_launcher)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setContentIntent(createLaunchAppPendingIntent())
            .setAutoCancel(true)
            .build()
        try {
            nm.notify(notifId, alert)
        } catch (_: SecurityException) {
            // POST_NOTIFICATIONS denied on Android 13+
        }
    }

    private fun createLaunchAppPendingIntent(): PendingIntent {
        val launchIntent = Intent(this, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP
        }
        val immutableFlag = PendingIntent.FLAG_IMMUTABLE
        return PendingIntent.getActivity(
            this,
            0,
            launchIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or immutableFlag
        )
    }

    private fun createStopServicePendingIntent(): PendingIntent {
        val stopIntent = Intent(this, BotForegroundService::class.java).apply {
            action = ACTION_STOP_SERVICE
        }
        return PendingIntent.getService(
            this,
            1,
            stopIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
    }

    private fun buildStatusNotification(contentText: String): Notification {
        return NotificationCompat.Builder(this, getString(R.string.notification_channel_id))
            .setContentTitle(getString(R.string.app_name))
            .setContentText(contentText)
            .setSmallIcon(android.R.drawable.stat_notify_sync)
            .setContentIntent(createLaunchAppPendingIntent())
            .addAction(0, "Hentikan", createStopServicePendingIntent())
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .build()
    }

    private fun postTimeoutInfoNotification() {
        val nm = getSystemService(NotificationManager::class.java) ?: return
        val infoNotification = NotificationCompat.Builder(this, getString(R.string.notification_channel_id))
            .setContentTitle(getString(R.string.app_name))
            .setContentText("Batas 6 jam sinkronisasi latar belakang Android tercapai. Sesi tetap tersimpan; buka aplikasi untuk melanjutkan.")
            .setSmallIcon(android.R.drawable.stat_notify_sync)
            .setContentIntent(createLaunchAppPendingIntent())
            .setAutoCancel(true)
            .setOngoing(false)
            .build()
        try {
            nm.notify(TIMEOUT_NOTIFICATION_ID, infoNotification)
        } catch (_: SecurityException) {
            // Abaikan bila POST_NOTIFICATIONS ditolak pengguna pada Android 13+.
        }
    }

    private fun generatePerLaunchToken(): String {
        val bytes = ByteArray(24)
        SecureRandom().nextBytes(bytes)
        return bytes.joinToString("") { "%02x".format(it) }
    }

    companion object {
        const val PREFS_NAME = "cuyara_core_service_lifecycle"
        const val KEY_MANUAL_STOP = "manual_stop"
        const val KEY_DESIRED_RUNNING = "desired_running"
        const val KEY_BOOT_RECOVERY_STATUS = "boot_recovery_status"
        const val KEY_BOOT_RECOVERY_AT_MS = "boot_recovery_at_ms"
        const val KEY_LAST_BOOT_REASON = "last_boot_reason"
        const val ACTION_START_STANDBY = "wa.agent.cuya.action.START_STANDBY"
        const val ACTION_START_RUNTIME = "wa.agent.cuya.action.START_RUNTIME"
        const val ACTION_BOOT_RESUME = "wa.agent.cuya.action.BOOT_RESUME"
        const val ACTION_SYNC_NETWORK = "wa.agent.cuya.action.SYNC_NETWORK"
        const val ACTION_STOP_SERVICE = "wa.agent.cuya.action.STOP_SERVICE"
        const val EXTRA_BOOT_REASON = "extra_boot_reason"
        private const val ALERT_CHANNEL_ID = "cuyara_core_alerts"
        private const val NOTIFICATION_ID = 5101
        private const val TIMEOUT_NOTIFICATION_ID = 5102
        private const val ALERT_BOT_ONLINE_RESTORED_ID = 5111
        private const val ALERT_RUNTIME_RECOVERED_ID = 5112
        private const val ALERT_SESSION_INVALID_ID = 5113
        private const val ALERT_RECOVERY_FAILED_ID = 5114
    }
}
