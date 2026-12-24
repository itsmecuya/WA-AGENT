package wa.agent.cuya

import android.Manifest
import android.annotation.SuppressLint
import android.app.ForegroundServiceStartNotAllowedException
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.ServiceConnection
import android.content.pm.PackageManager
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.IBinder
import android.provider.OpenableColumns
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebSettings
import android.webkit.WebView
import android.widget.FrameLayout
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.app.ActivityCompat
import androidx.core.content.ContextCompat
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import wa.agent.cuya.bridge.AndroidBotBridgeHost
import wa.agent.cuya.bridge.SystemReliabilityBridge
import wa.agent.cuya.runtime.LocalNodeRuntimeEngine
import wa.agent.cuya.service.BotForegroundService
import wa.agent.cuya.storage.AppStorageLayout
import wa.agent.cuya.system.AppUpdateManager
import wa.agent.cuya.system.BackgroundReliabilityManager
import wa.agent.cuya.system.OnDemandLocationProvider
import wa.agent.cuya.webview.BotWebViewClient
import wa.agent.cuya.webview.BridgeShimInjector
import org.json.JSONObject
import java.io.ByteArrayOutputStream
import java.util.concurrent.Executors

/**
 * MainActivity host WebView untuk WA AGENT (wa.agent.cuya) dalam mode Full Native Local Runtime.
 * Memulai & melakukan bind ke BotForegroundService yang menjalankan Embedded Node.js + Baileys di HP pengguna,
 * lalu mengarahkan WebView ke http://127.0.0.1:<port>/ (origin HTTP lokal terproteksi token per-sesi).
 */
class MainActivity : AppCompatActivity() {

    private lateinit var rootContainer: FrameLayout
    private lateinit var webView: WebView
    private lateinit var storageLayout: AppStorageLayout
    private lateinit var bridgeHost: AndroidBotBridgeHost
    private lateinit var reliabilityManager: BackgroundReliabilityManager
    private lateinit var appUpdateManager: AppUpdateManager
    private lateinit var systemBridge: SystemReliabilityBridge
    private lateinit var shimInjector: BridgeShimInjector
    private lateinit var onDemandLocationProvider: OnDemandLocationProvider
    private val safIoExecutor = Executors.newSingleThreadExecutor()
    private var filePathCallback: ValueCallback<Array<Uri>>? = null
    @Volatile
    private var pendingExportContent: String? = null
    @Volatile
    private var pendingExportFileName: String = "cuyara-core-migration.cuyara.mig.enc"
    @Volatile
    private var pendingLocationCaptureTimeoutMs: Long = 0L

    @Volatile
    private var boundService: BotForegroundService? = null

    @Volatile
    private var serviceBound = false

    @Volatile
    private var serviceBindFailed = false

    @Volatile
    private var loadedEntryUrl: String? = null

    private val serviceListener: (LocalNodeRuntimeEngine.State, Int, String?) -> Unit =
        { state, port, errMsg ->
            runOnUiThread {
                if (::systemBridge.isInitialized) {
                    val status = boundService?.getLocalRuntimeStatusJson()
                        ?: JSONObject().apply {
                            put("state", state.name)
                            put("port", port)
                            put("lastError", errMsg ?: JSONObject.NULL)
                        }
                    systemBridge.dispatchLocalRuntimeToWeb(status.toString())
                }
                if (state == LocalNodeRuntimeEngine.State.LISTENING && port > 0) {
                    val targetUrl = "http://127.0.0.1:$port/"
                    val hasLiveSpaOnLoopback =
                        loadedEntryUrl?.startsWith("http://127.0.0.1:") == true
                    if (loadedEntryUrl == null || (!hasLiveSpaOnLoopback && loadedEntryUrl != targetUrl)) {
                        loadedEntryUrl = targetUrl
                        webView.loadUrl(targetUrl)
                    } else {
                        // SPA already loaded on loopback; keep in-memory session/PIN tokens intact and let JS hot-switch port
                        loadedEntryUrl = targetUrl
                    }
                } else if (state == LocalNodeRuntimeEngine.State.ERROR && loadedEntryUrl == null) {
                    loadedEntryUrl = BotWebViewClient.APP_ENTRY_URL
                    webView.loadUrl(BotWebViewClient.APP_ENTRY_URL)
                }
            }
        }

    private val serviceConnection = object : ServiceConnection {
        override fun onServiceConnected(name: ComponentName?, service: IBinder?) {
            val localBinder = service as? BotForegroundService.LocalBinder ?: return
            val fgService = localBinder.getService()
            boundService = fgService
            serviceBound = true
            serviceBindFailed = false
            fgService.addStatusListener(serviceListener)
            fgService.syncActiveNetworkNow("service_bound_resume", force = false)
            if (::systemBridge.isInitialized) {
                systemBridge.dispatchLocalRuntimeToWeb(fgService.getLocalRuntimeStatusJson().toString())
            }
        }

        override fun onServiceDisconnected(name: ComponentName?) {
            boundService?.removeStatusListener(serviceListener)
            boundService = null
            serviceBound = false
        }
    }

    private val notificationPermissionLauncher =
        registerForActivityResult(ActivityResultContracts.RequestPermission()) { _ ->
            if (::systemBridge.isInitialized) {
                systemBridge.dispatchStatusToWeb()
                systemBridge.dispatchPermissionsStatusToWeb()
            }
        }

    private val locationPermissionLauncher =
        registerForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) { _ ->
            if (::systemBridge.isInitialized) {
                systemBridge.dispatchStatusToWeb()
                systemBridge.dispatchPermissionsStatusToWeb()
            }
            val pendingTimeout = pendingLocationCaptureTimeoutMs
            pendingLocationCaptureTimeoutMs = 0L
            if (pendingTimeout > 0L) {
                executeOnDemandLocationCapture(pendingTimeout)
            }
        }

    private val fileChooserLauncher =
        registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { result ->
            val callback = filePathCallback ?: return@registerForActivityResult
            filePathCallback = null
            val uris = WebChromeClient.FileChooserParams.parseResult(result.resultCode, result.data)
            callback.onReceiveValue(uris)
        }

    private val migrationOpenDocumentLauncher =
        registerForActivityResult(ActivityResultContracts.OpenDocument()) { uri ->
            if (!::systemBridge.isInitialized) return@registerForActivityResult
            if (uri == null) {
                val cancelled = JSONObject().apply {
                    put("ok", false)
                    put("cancelled", true)
                    put("errorCode", "CANCELLED")
                    put("errorMessage", "Pemilihan berkas dibatalkan.")
                }
                systemBridge.dispatchMigrationFilePickedToWeb(cancelled.toString())
                return@registerForActivityResult
            }
            readMigrationUriAndDispatch(uri)
        }

    private val migrationCreateDocumentLauncher =
        registerForActivityResult(ActivityResultContracts.CreateDocument("application/octet-stream")) { uri ->
            val contentToWrite = pendingExportContent
            val targetName = pendingExportFileName
            pendingExportContent = null
            if (!::systemBridge.isInitialized) return@registerForActivityResult
            if (uri == null) {
                val cancelled = JSONObject().apply {
                    put("ok", false)
                    put("cancelled", true)
                    put("errorCode", "CANCELLED")
                    put("errorMessage", "Penyimpanan berkas dibatalkan.")
                }
                systemBridge.dispatchMigrationFileSavedToWeb(cancelled.toString())
                return@registerForActivityResult
            }
            if (contentToWrite == null) {
                val empty = JSONObject().apply {
                    put("ok", false)
                    put("cancelled", false)
                    put("errorCode", "EMPTY_CONTENT")
                    put("errorMessage", "Konten ekspor kosong.")
                }
                systemBridge.dispatchMigrationFileSavedToWeb(empty.toString())
                return@registerForActivityResult
            }
            writeMigrationUriAndDispatch(uri, targetName, contentToWrite)
        }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        WindowCompat.setDecorFitsSystemWindows(window, false)

        storageLayout = AppStorageLayout(applicationContext)
        storageLayout.ensureDirectories()

        reliabilityManager = BackgroundReliabilityManager(applicationContext, storageLayout)
        reliabilityManager.ensureNotificationChannel()
        onDemandLocationProvider = OnDemandLocationProvider(applicationContext, this)

        appUpdateManager = AppUpdateManager(applicationContext) { progressJson ->
            if (::systemBridge.isInitialized) {
                systemBridge.dispatchAppUpdateProgressToWeb(progressJson.toString())
            }
        }

        rootContainer = FrameLayout(this).apply {
            setBackgroundColor(Color.parseColor("#070B12"))
        }

        webView = WebView(this)
        rootContainer.addView(
            webView,
            FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT
            )
        )
        setContentView(rootContainer)

        WindowCompat.getInsetsController(window, rootContainer).apply {
            isAppearanceLightStatusBars = false
            isAppearanceLightNavigationBars = false
        }

        ViewCompat.setOnApplyWindowInsetsListener(rootContainer) { view, windowInsets ->
            val insets = windowInsets.getInsets(
                WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout()
            )
            view.setPadding(insets.left, insets.top, insets.right, insets.bottom)
            WindowInsetsCompat.CONSUMED
        }

        val settings: WebSettings = webView.settings
        settings.javaScriptEnabled = true
        // Keamanan: domStorage tetap nonaktif agar credential WhatsApp tidak pernah tersimpan di WebView.
        settings.domStorageEnabled = false
        settings.allowFileAccess = false
        settings.allowContentAccess = false
        @Suppress("DEPRECATION")
        settings.allowFileAccessFromFileURLs = false
        @Suppress("DEPRECATION")
        settings.allowUniversalAccessFromFileURLs = false
        settings.setSupportMultipleWindows(false)
        settings.javaScriptCanOpenWindowsAutomatically = false
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            settings.safeBrowsingEnabled = true
        }
        settings.mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW

        bridgeHost = AndroidBotBridgeHost(
            context = applicationContext,
            webView = webView,
            storage = storageLayout
        )
        webView.addJavascriptInterface(bridgeHost, AndroidBotBridgeHost.JS_INTERFACE_NAME)

        systemBridge = SystemReliabilityBridge(
            webView = webView,
            manager = reliabilityManager,
            appUpdateManager = appUpdateManager,
            onRequestNotifications = { requestNotificationPermissionOrSettings() },
            onRequestBatteryExemption = { reliabilityManager.requestIgnoreBatteryOptimization(this) },
            onOpenAutostart = { reliabilityManager.openAutostartSettings(this) },
            onOpenOemBattery = { reliabilityManager.openOemBatterySettings(this) },
            onOpenAppPermissions = { reliabilityManager.openAppPermissionsSettings(this) },
            onGetLocalRuntimeUrl = { boundService?.getLocalRuntimeUrl() ?: "" },
            onGetLocalAuthToken = { boundService?.getLocalAuthToken() ?: "" },
            onGetLocalRuntimeStatusJson = {
                val service = boundService
                service?.getLocalRuntimeStatusJson() ?: JSONObject().apply {
                    val pendingState = if (serviceBindFailed) {
                        LocalNodeRuntimeEngine.State.ERROR.name
                    } else {
                        LocalNodeRuntimeEngine.State.STARTING.name
                    }
                    put("state", pendingState)
                    put("port", 0)
                    put("localUrl", "")
                    if (serviceBindFailed) {
                        put("lastError", "Gagal mengikat service runtime lokal WA AGENT.")
                    }
                }
            },
            onRestartLocalRuntime = { boundService?.restartLocalRuntime() },
            onGetPermissionsStatusJson = { buildPermissionsStatusJson() },
            onRequestLocationPermission = { requestLocationPermissionsOrSettings() },
            onPickMigrationFile = { launchNativeMigrationFilePicker() },
            onExportMigrationFile = { fileName, contentJson -> launchNativeMigrationFileExporter(fileName, contentJson) },
            onRequestOnDemandLocation = { timeoutMs -> requestOnDemandLocationCapture(timeoutMs) },
            onOpenLocationSettings = { reliabilityManager.openLocationSourceSettings(this) }
        )
        webView.addJavascriptInterface(systemBridge, SystemReliabilityBridge.JS_INTERFACE_NAME)

        shimInjector = BridgeShimInjector(applicationContext)
        shimInjector.registerDocumentStartIfEnabled(webView)
        webView.webViewClient = BotWebViewClient(
            context = applicationContext,
            shimInjector = shimInjector,
            backendUrlProvider = { reliabilityManager.getBackendUrl() }
        )
        webView.webChromeClient = object : WebChromeClient() {
            override fun onCreateWindow(
                view: WebView?,
                isDialog: Boolean,
                isUserGesture: Boolean,
                resultMsg: android.os.Message?
            ): Boolean {
                // Blokir pembuatan window/popup WebView terpisah agar kontrol origin tetap ketat.
                return false
            }

            override fun onShowFileChooser(
                webView: WebView?,
                filePathCallback: ValueCallback<Array<Uri>>,
                fileChooserParams: FileChooserParams
            ): Boolean {
                val currentUrl = webView?.url
                if (!BotWebViewClient.isTrustedInWebViewUrl(currentUrl)) {
                    filePathCallback.onReceiveValue(null)
                    return false
                }
                this@MainActivity.filePathCallback?.onReceiveValue(null)
                this@MainActivity.filePathCallback = filePathCallback
                return try {
                    val rawAccepts = fileChooserParams.acceptTypes
                        ?.map { it.trim().lowercase() }
                        ?.filter { it.isNotEmpty() }
                        ?: emptyList()
                    val needsDocumentOpen = rawAccepts.any {
                        it.contains(".enc") || it.contains(".mig") || it.contains(".json")
                    }
                    val intent = if (needsDocumentOpen) {
                        Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
                            addCategory(Intent.CATEGORY_OPENABLE)
                            type = "*/*"
                            putExtra(
                                Intent.EXTRA_MIME_TYPES,
                                arrayOf(
                                    "application/json",
                                    "application/octet-stream",
                                    "text/plain",
                                    "*/*"
                                )
                            )
                        }
                    } else {
                        fileChooserParams.createIntent()
                    }
                    fileChooserLauncher.launch(intent)
                    true
                } catch (_: Throwable) {
                    this@MainActivity.filePathCallback?.onReceiveValue(null)
                    this@MainActivity.filePathCallback = null
                    false
                }
            }
        }

        onBackPressedDispatcher.addCallback(
            this,
            object : OnBackPressedCallback(true) {
                override fun handleOnBackPressed() {
                    if (webView.canGoBack()) {
                        webView.goBack()
                    } else {
                        isEnabled = false
                        onBackPressedDispatcher.onBackPressed()
                    }
                }
            }
        )

        showBootSplashHtml()
        val fgsStarted = ensureForegroundServiceStarted()
        bindToBotService()
        if (!fgsStarted && loadedEntryUrl == null) {
            loadedEntryUrl = BotWebViewClient.APP_ENTRY_URL
            webView.loadUrl(BotWebViewClient.APP_ENTRY_URL)
        }
    }

    private fun showBootSplashHtml() {
        val html = """
            <!DOCTYPE html>
            <html lang="id">
            <head>
              <meta charset="utf-8" />
              <meta name="viewport" content="width=device-width,initial-scale=1" />
              <style>
                body {
                  margin: 0; min-height: 100vh; display: flex; flex-direction: column;
                  align-items: center; justify-content: center; background: #070B12;
                  color: #F1F5F9; font-family: system-ui, -apple-system, sans-serif; padding: 24px;
                  text-align: center;
                }
                .badge {
                  display: inline-block; padding: 6px 12px; border-radius: 999px;
                  background: rgba(16, 185, 129, 0.16); color: #10B981; font-size: 12px;
                  font-weight: 700; letter-spacing: 0.08em; margin-bottom: 14px;
                }
                h1 { font-size: 22px; margin: 0 0 8px; font-weight: 800; }
                p { font-size: 13px; color: #94A3B8; margin: 0; max-width: 300px; line-height: 1.5; }
              </style>
            </head>
            <body>
              <div class="badge">CUYARA CORE · NATIVE ANDROID</div>
              <h1>Menyalakan Runtime Lokal</h1>
              <p>Memulai Node.js (Javet arm64-v8a), FFmpegKit &amp; Baileys di perangkat Anda tanpa server eksternal...</p>
            </body>
            </html>
        """.trimIndent()
        webView.loadDataWithBaseURL(null, html, "text/html", "utf-8", null)
    }

    private fun bindToBotService() {
        val intent = Intent(this, BotForegroundService::class.java)
        try {
            val bound = bindService(intent, serviceConnection, Context.BIND_AUTO_CREATE)
            if (!bound) {
                serviceBindFailed = true
                if (loadedEntryUrl == null) {
                    loadedEntryUrl = BotWebViewClient.APP_ENTRY_URL
                    webView.loadUrl(BotWebViewClient.APP_ENTRY_URL)
                }
            }
        } catch (_: Throwable) {
            serviceBindFailed = true
            loadedEntryUrl = BotWebViewClient.APP_ENTRY_URL
            webView.loadUrl(BotWebViewClient.APP_ENTRY_URL)
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        val currentService = boundService
        if (currentService == null || !currentService.isForegroundActive) {
            ensureForegroundServiceStarted()
            if (!serviceBound) {
                bindToBotService()
            }
        } else {
            currentService.syncActiveNetworkNow("notification_resume", force = true)
        }
    }

    override fun onResume() {
        super.onResume()
        webView.onResume()
        val currentService = boundService
        if (currentService == null || !currentService.isForegroundActive) {
            ensureForegroundServiceStarted()
            if (!serviceBound) {
                bindToBotService()
            }
        } else {
            currentService.syncActiveNetworkNow("activity_resume", force = false)
        }
        if (::systemBridge.isInitialized) {
            val snapshot = boundService?.getLocalRuntimeStatusJson()
            if (snapshot != null) {
                systemBridge.dispatchLocalRuntimeToWeb(snapshot.toString())
            }
            systemBridge.dispatchStatusToWeb()
            systemBridge.dispatchPermissionsStatusToWeb()
        }
    }

    override fun onPause() {
        // Pause WebView rendering/JS animations saat UI ke latar belakang; BotForegroundService tetap aktif.
        webView.onPause()
        super.onPause()
    }

    private fun requestNotificationPermissionOrSettings() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            val granted = ContextCompat.checkSelfPermission(
                this,
                Manifest.permission.POST_NOTIFICATIONS
            ) == PackageManager.PERMISSION_GRANTED
            if (!granted) {
                val shouldAskDialog =
                    !reliabilityManager.hasAskedNotificationPermission() ||
                        ActivityCompat.shouldShowRequestPermissionRationale(
                            this,
                            Manifest.permission.POST_NOTIFICATIONS
                        )
                if (shouldAskDialog) {
                    reliabilityManager.markNotificationPermissionAsked()
                    notificationPermissionLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
                    return
                }
                reliabilityManager.openAppNotificationSettings(this)
                return
            }
        }

        if (!reliabilityManager.isNotificationsEnabled()) {
            reliabilityManager.openAppNotificationSettings(this)
        } else {
            systemBridge.dispatchStatusToWeb()
            systemBridge.dispatchPermissionsStatusToWeb()
        }
    }

    private fun requestLocationPermissionsOrSettings() {
        val coarseGranted = ContextCompat.checkSelfPermission(
            this,
            Manifest.permission.ACCESS_COARSE_LOCATION
        ) == PackageManager.PERMISSION_GRANTED
        val fineGranted = ContextCompat.checkSelfPermission(
            this,
            Manifest.permission.ACCESS_FINE_LOCATION
        ) == PackageManager.PERMISSION_GRANTED
        if (coarseGranted || fineGranted) {
            systemBridge.dispatchPermissionsStatusToWeb()
            return
        }
        val prefs = getSharedPreferences("cuyara_permissions_center", Context.MODE_PRIVATE)
        val alreadyAsked = prefs.getBoolean("location_asked", false)
        val showRationale =
            ActivityCompat.shouldShowRequestPermissionRationale(this, Manifest.permission.ACCESS_COARSE_LOCATION) ||
                ActivityCompat.shouldShowRequestPermissionRationale(this, Manifest.permission.ACCESS_FINE_LOCATION)
        if (!alreadyAsked || showRationale) {
            prefs.edit().putBoolean("location_asked", true).apply()
            locationPermissionLauncher.launch(
                arrayOf(
                    Manifest.permission.ACCESS_COARSE_LOCATION,
                    Manifest.permission.ACCESS_FINE_LOCATION
                )
            )
            return
        }
        reliabilityManager.openAppDetailsSettings(this)
    }

    private fun launchNativeMigrationFilePicker() {
        try {
            migrationOpenDocumentLauncher.launch(
                arrayOf(
                    "application/json",
                    "application/octet-stream",
                    "text/plain",
                    "*/*"
                )
            )
        } catch (err: Throwable) {
            if (::systemBridge.isInitialized) {
                val payload = JSONObject().apply {
                    put("ok", false)
                    put("cancelled", false)
                    put("errorCode", "PICKER_UNAVAILABLE")
                    put("errorMessage", "Gagal membuka pemilih berkas Android: ${err.message ?: "unknown"}")
                }
                systemBridge.dispatchMigrationFilePickedToWeb(payload.toString())
            }
        }
    }

    private fun launchNativeMigrationFileExporter(rawFileName: String, contentJson: String) {
        val safeName = rawFileName
            .replace(Regex("[^a-zA-Z0-9._-]"), "_")
            .ifBlank { "cuyara-core-migration.cuyara.mig.enc" }
        pendingExportFileName = safeName
        pendingExportContent = contentJson
        try {
            migrationCreateDocumentLauncher.launch(safeName)
        } catch (err: Throwable) {
            pendingExportContent = null
            if (::systemBridge.isInitialized) {
                val payload = JSONObject().apply {
                    put("ok", false)
                    put("cancelled", false)
                    put("errorCode", "EXPORT_PICKER_UNAVAILABLE")
                    put("errorMessage", "Gagal membuka dialog simpan Android: ${err.message ?: "unknown"}")
                }
                systemBridge.dispatchMigrationFileSavedToWeb(payload.toString())
            }
        }
    }

    private fun readMigrationUriAndDispatch(uri: Uri) {
        safIoExecutor.execute {
            val resultJson = JSONObject()
            try {
                var displayName = "migration.cuyara.mig.enc"
                var reportedSize = -1L
                contentResolver.query(
                    uri,
                    arrayOf(OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE),
                    null,
                    null,
                    null
                )?.use { cursor ->
                    if (cursor.moveToFirst()) {
                        val nameIdx = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME)
                        val sizeIdx = cursor.getColumnIndex(OpenableColumns.SIZE)
                        if (nameIdx >= 0 && !cursor.isNull(nameIdx)) {
                            displayName = cursor.getString(nameIdx) ?: displayName
                        }
                        if (sizeIdx >= 0 && !cursor.isNull(sizeIdx)) {
                            reportedSize = cursor.getLong(sizeIdx)
                        }
                    }
                }
                val maxBytes = 16 * 1024 * 1024
                if (reportedSize > maxBytes) {
                    resultJson.put("ok", false)
                    resultJson.put("errorCode", "FILE_TOO_LARGE")
                    resultJson.put("errorMessage", "Ukuran berkas melebihi batas maksimal 16 MB.")
                    systemBridge.dispatchMigrationFilePickedToWeb(resultJson.toString())
                    return@execute
                }
                val rawBytes = contentResolver.openInputStream(uri)?.use { stream ->
                    val buffer = ByteArrayOutputStream()
                    val chunk = ByteArray(16384)
                    var total = 0
                    while (true) {
                        val read = stream.read(chunk)
                        if (read <= 0) break
                        total += read
                        if (total > maxBytes) {
                            throw IllegalStateException("FILE_TOO_LARGE")
                        }
                        buffer.write(chunk, 0, read)
                    }
                    buffer.toByteArray()
                } ?: throw SecurityException("Stream content:// tidak dapat dibuka.")

                if (rawBytes.isEmpty()) {
                    resultJson.put("ok", false)
                    resultJson.put("errorCode", "EMPTY_FILE")
                    resultJson.put("errorMessage", "Berkas yang dipilih kosong (0 byte).")
                    systemBridge.dispatchMigrationFilePickedToWeb(resultJson.toString())
                    return@execute
                }

                val text = String(rawBytes, Charsets.UTF_8).removePrefix("\uFEFF")
                if (text.length > 96_000 && ::systemBridge.isInitialized) {
                    systemBridge.dispatchMigrationFilePickedChunkedToWeb(displayName, rawBytes.size, text)
                    return@execute
                }
                resultJson.put("ok", true)
                resultJson.put("cancelled", false)
                resultJson.put("fileName", displayName)
                resultJson.put("sizeBytes", rawBytes.size)
                resultJson.put("contentText", text)
            } catch (sec: SecurityException) {
                resultJson.put("ok", false)
                resultJson.put("errorCode", "PERMISSION_ERROR")
                resultJson.put(
                    "errorMessage",
                    "Izin membaca berkas content:// ditolak sistem Android (${sec.message ?: "SecurityException"})."
                )
            } catch (err: Throwable) {
                val code = if (err.message == "FILE_TOO_LARGE") "FILE_TOO_LARGE" else "FILE_READ_ERROR"
                val msg = if (code == "FILE_TOO_LARGE") {
                    "Ukuran berkas melebihi batas maksimal 16 MB."
                } else {
                    "Gagal membaca berkas migrasi dari penyimpanan Android (${err.message ?: "IO error"})."
                }
                resultJson.put("ok", false)
                resultJson.put("errorCode", code)
                resultJson.put("errorMessage", msg)
            }
            if (::systemBridge.isInitialized) {
                systemBridge.dispatchMigrationFilePickedToWeb(resultJson.toString())
            }
        }
    }

    private fun writeMigrationUriAndDispatch(uri: Uri, targetName: String, contentJson: String) {
        safIoExecutor.execute {
            val resultJson = JSONObject()
            try {
                contentResolver.openOutputStream(uri, "wt")?.use { out ->
                    out.write(contentJson.toByteArray(Charsets.UTF_8))
                    out.flush()
                } ?: throw SecurityException("OutputStream content:// tidak tersedia.")
                resultJson.put("ok", true)
                resultJson.put("cancelled", false)
                resultJson.put("fileName", targetName)
                resultJson.put("sizeBytes", contentJson.toByteArray(Charsets.UTF_8).size)
            } catch (sec: SecurityException) {
                resultJson.put("ok", false)
                resultJson.put("errorCode", "PERMISSION_ERROR")
                resultJson.put("errorMessage", "Izin menyimpan berkas ke penyimpanan ditolak Android.")
            } catch (err: Throwable) {
                resultJson.put("ok", false)
                resultJson.put("errorCode", "FILE_WRITE_ERROR")
                resultJson.put("errorMessage", "Gagal menulis berkas ekspor: ${err.message ?: "IO error"}")
            }
            if (::systemBridge.isInitialized) {
                systemBridge.dispatchMigrationFileSavedToWeb(resultJson.toString())
            }
        }
    }

    private fun requestOnDemandLocationCapture(rawTimeoutMs: Long) {
        val timeoutMs = rawTimeoutMs.coerceIn(5_000L, 30_000L)
        val hasPermission = ContextCompat.checkSelfPermission(
            this,
            Manifest.permission.ACCESS_COARSE_LOCATION
        ) == PackageManager.PERMISSION_GRANTED ||
            ContextCompat.checkSelfPermission(
                this,
                Manifest.permission.ACCESS_FINE_LOCATION
            ) == PackageManager.PERMISSION_GRANTED

        if (hasPermission) {
            executeOnDemandLocationCapture(timeoutMs)
            return
        }

        val prefs = getSharedPreferences("cuyara_permissions_center", Context.MODE_PRIVATE)
        val alreadyAsked = prefs.getBoolean("location_asked", false)
        val showRationale =
            ActivityCompat.shouldShowRequestPermissionRationale(this, Manifest.permission.ACCESS_COARSE_LOCATION) ||
                ActivityCompat.shouldShowRequestPermissionRationale(this, Manifest.permission.ACCESS_FINE_LOCATION)

        if (!alreadyAsked || showRationale) {
            pendingLocationCaptureTimeoutMs = timeoutMs
            prefs.edit().putBoolean("location_asked", true).apply()
            locationPermissionLauncher.launch(
                arrayOf(
                    Manifest.permission.ACCESS_COARSE_LOCATION,
                    Manifest.permission.ACCESS_FINE_LOCATION
                )
            )
            return
        }

        if (::systemBridge.isInitialized) {
            val errJson = JSONObject().apply {
                put("ok", false)
                put("source", "NONE")
                put("precisionLevel", "NONE")
                put("errorCode", "PERMANENTLY_DENIED")
                put("errorMessage", "Izin lokasi ditolak permanen. Buka Pengaturan Aplikasi Android untuk mengaktifkan Lokasi.")
                put("timestampMs", System.currentTimeMillis())
            }
            systemBridge.dispatchOnDemandLocationToWeb(errJson.toString())
        }
    }

    private fun executeOnDemandLocationCapture(timeoutMs: Long) {
        if (!::onDemandLocationProvider.isInitialized) return
        onDemandLocationProvider.captureSingleFix(timeoutMs) { resultJson ->
            if (isFinishing || isDestroyed) return@captureSingleFix
            if (reliabilityManager.isLocationOptInEnabled()) {
                if (resultJson.optBoolean("ok", false)) {
                    val cityLabel = resultJson.optString("cityRegionLabel", "").trim()
                        .takeUnless { it.isEmpty() || it == "null" }
                    val coordsLabel = resultJson.optString("coordinatesLabel", "").trim()
                        .takeUnless { it.isEmpty() || it == "null" }
                    val precision = resultJson.optString("precisionLevel", "")
                    val locStatus = if (cityLabel != null) "AVAILABLE" else "GEOCODING_FAILED"
                    val locDetail = if (cityLabel != null) null else "Geocoding gagal atau perangkat offline saat menerjemahkan alamat"
                    reliabilityManager.saveOptInLocationDetails(
                        cityRegionLabel = cityLabel,
                        coordinatesLabel = coordsLabel,
                        precisionLevel = precision,
                        locationStatus = locStatus,
                        statusDetail = locDetail
                    )
                } else {
                    reliabilityManager.recordOptInLocationFailure(
                        resultJson.optString("errorCode", "UNAVAILABLE"),
                        resultJson.optString("errorMessage", "Gagal mengambil lokasi perangkat.")
                    )
                }
            }
            if (::systemBridge.isInitialized) {
                systemBridge.dispatchStatusToWeb()
                systemBridge.dispatchOnDemandLocationToWeb(resultJson.toString())
            }
        }
    }

    private fun buildPermissionsStatusJson(): JSONObject {
        val prefs = getSharedPreferences("cuyara_permissions_center", Context.MODE_PRIVATE)
        val notificationsGranted = reliabilityManager.isNotificationsEnabled()
        val batteryIgnored = reliabilityManager.isBatteryOptimizationIgnored()

        val coarseGranted = ContextCompat.checkSelfPermission(
            this,
            Manifest.permission.ACCESS_COARSE_LOCATION
        ) == PackageManager.PERMISSION_GRANTED
        val fineGranted = ContextCompat.checkSelfPermission(
            this,
            Manifest.permission.ACCESS_FINE_LOCATION
        ) == PackageManager.PERMISSION_GRANTED
        val locationGranted = coarseGranted || fineGranted
        val locationAsked = prefs.getBoolean("location_asked", false)
        val locationRationale =
            ActivityCompat.shouldShowRequestPermissionRationale(this, Manifest.permission.ACCESS_COARSE_LOCATION) ||
                ActivityCompat.shouldShowRequestPermissionRationale(this, Manifest.permission.ACCESS_FINE_LOCATION)
        val locationState = when {
            locationGranted -> "GRANTED"
            locationAsked && !locationRationale -> "PERMANENTLY_DENIED"
            locationAsked -> "DENIED"
            else -> "NOT_REQUESTED"
        }

        val notifState = when {
            notificationsGranted -> "GRANTED"
            Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU -> "DENIED"
            reliabilityManager.hasAskedNotificationPermission() &&
                !ActivityCompat.shouldShowRequestPermissionRationale(this, Manifest.permission.POST_NOTIFICATIONS) ->
                "PERMANENTLY_DENIED"
            reliabilityManager.hasAskedNotificationPermission() -> "DENIED"
            else -> "NOT_REQUESTED"
        }

        return JSONObject().apply {
            put("isNativeAndroid", true)
            put("androidSdk", Build.VERSION.SDK_INT)
            put("notifications", JSONObject().apply {
                put("state", notifState)
                put("granted", notificationsGranted)
                put("required", true)
            })
            put("location", JSONObject().apply {
                put("state", locationState)
                put("granted", locationGranted)
                put("fineGranted", fineGranted)
                put("coarseGranted", coarseGranted)
                put("required", true)
            })
            put("batteryOptimization", JSONObject().apply {
                put("state", if (batteryIgnored) "GRANTED" else "DENIED")
                put("granted", batteryIgnored)
                put("required", true)
            })
        }
    }

    fun ensureForegroundServiceStarted(): Boolean {
        val bootReasonExtra = intent?.getStringExtra(BotForegroundService.EXTRA_BOOT_REASON)
        val serviceIntent = Intent(this, BotForegroundService::class.java).apply {
            action = if (!bootReasonExtra.isNullOrBlank()) {
                BotForegroundService.ACTION_BOOT_RESUME
            } else {
                BotForegroundService.ACTION_START_RUNTIME
            }
            if (!bootReasonExtra.isNullOrBlank()) {
                putExtra(BotForegroundService.EXTRA_BOOT_REASON, bootReasonExtra)
            }
        }
        return try {
            ContextCompat.startForegroundService(this, serviceIntent)
            true
        } catch (err: Throwable) {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S &&
                err is ForegroundServiceStartNotAllowedException
            ) {
                bridgeHost.emitBotLog(
                    severity = "warn",
                    category = "SYSTEM",
                    rawMessage = "Android membatasi start ForegroundService di latar belakang; buka aplikasi untuk memulai sesi."
                )
            }
            false
        }
    }

    fun stopForegroundService(): Boolean {
        return stopService(Intent(this, BotForegroundService::class.java))
    }

    override fun onDestroy() {
        boundService?.removeStatusListener(serviceListener)
        if (serviceBound) {
            try {
                unbindService(serviceConnection)
            } catch (_: Throwable) {
                // Ignore
            }
            serviceBound = false
        }
        boundService = null
        if (::appUpdateManager.isInitialized) {
            appUpdateManager.dispose()
        }
        if (::onDemandLocationProvider.isInitialized) {
            onDemandLocationProvider.dispose()
        }
        try {
            safIoExecutor.shutdownNow()
        } catch (_: Throwable) {
            // Ignore shutdown failure
        }
        filePathCallback?.onReceiveValue(null)
        filePathCallback = null
        if (::shimInjector.isInitialized) {
            shimInjector.dispose()
        }
        bridgeHost.dispose()
        webView.removeJavascriptInterface(SystemReliabilityBridge.JS_INTERFACE_NAME)
        webView.removeJavascriptInterface(AndroidBotBridgeHost.JS_INTERFACE_NAME)
        webView.destroy()
        super.onDestroy()
    }
}
