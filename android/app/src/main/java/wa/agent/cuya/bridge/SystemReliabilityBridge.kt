package wa.agent.cuya.bridge

import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import android.webkit.JavascriptInterface
import android.webkit.WebView
import wa.agent.cuya.service.StudentAlarmScheduler
import wa.agent.cuya.system.AppUpdateManager
import wa.agent.cuya.system.BackgroundReliabilityManager
import org.json.JSONObject
import java.util.concurrent.ConcurrentHashMap

/**
 * Bridge reliabilitas latar belakang & runtime lokal on-device (`window.__CuyaraCoreSystemBridge`).
 */
class SystemReliabilityBridge(
    private val webView: WebView,
    private val manager: BackgroundReliabilityManager,
    private val appUpdateManager: AppUpdateManager,
    private val onRequestNotifications: () -> Unit,
    private val onRequestBatteryExemption: () -> Unit,
    private val onOpenAutostart: () -> Unit,
    private val onOpenOemBattery: () -> Unit,
    private val onOpenAppPermissions: () -> Unit,
    private val onGetLocalRuntimeUrl: () -> String,
    private val onGetLocalAuthToken: () -> String,
    private val onGetLocalRuntimeStatusJson: () -> JSONObject,
    private val onRestartLocalRuntime: () -> Unit,
    private val onGetPermissionsStatusJson: () -> JSONObject = { JSONObject() },
    private val onRequestLocationPermission: () -> Unit = {},
    private val onPickMigrationFile: () -> Unit = {},
    private val onExportMigrationFile: (String, String) -> Unit = { _, _ -> },
    private val onRequestOnDemandLocation: (Long) -> Unit = {},
    private val onOpenLocationSettings: () -> Unit = {}
) {
    companion object {
        const val JS_INTERFACE_NAME = "__CuyaraCoreSystemBridge"
        private const val MANUAL_RESTART_DEBOUNCE_MS = 2500L
        private const val MAX_CHUNKED_MIGRATION_BYTES = 16 * 1024 * 1024
        private const val PICK_CHUNK_SIZE = 65536
    }

    private data class ExportTransferBuffer(
        val fileName: String,
        val builder: StringBuilder
    )

    private val exportTransferBuffers = ConcurrentHashMap<String, ExportTransferBuffer>()

    @JavascriptInterface
    fun getReliabilityStatusJson(): String {
        return manager.buildStatusJson().toString()
    }

    @JavascriptInterface
    fun getLocalRuntimeUrl(): String {
        return onGetLocalRuntimeUrl()
    }

    @JavascriptInterface
    fun getLocalAuthToken(): String {
        return onGetLocalAuthToken()
    }

    @JavascriptInterface
    fun getLocalRuntimeStatusJson(): String {
        return onGetLocalRuntimeStatusJson().toString()
    }

    @Volatile
    private var lastRestartTriggerAtMs: Long = 0L

    @JavascriptInterface
    fun restartLocalRuntime() {
        val now = System.currentTimeMillis()
        if (now - lastRestartTriggerAtMs < MANUAL_RESTART_DEBOUNCE_MS) return
        lastRestartTriggerAtMs = now
        webView.post { onRestartLocalRuntime() }
    }

    @JavascriptInterface
    fun requestNotifications() {
        webView.post { onRequestNotifications() }
    }

    @JavascriptInterface
    fun requestDisableBatteryOptimization() {
        webView.post { onRequestBatteryExemption() }
    }

    @JavascriptInterface
    fun openAutostartSettings() {
        webView.post { onOpenAutostart() }
    }

    @JavascriptInterface
    fun openOemBatterySettings() {
        webView.post { onOpenOemBattery() }
    }

    @JavascriptInterface
    fun openAppPermissionsSettings() {
        webView.post { onOpenAppPermissions() }
    }

    @JavascriptInterface
    fun getPermissionsStatusJson(): String {
        return onGetPermissionsStatusJson().toString()
    }

    @JavascriptInterface
    fun requestLocationPermission() {
        webView.post { onRequestLocationPermission() }
    }

    @JavascriptInterface
    fun openLocationSourceSettings() {
        webView.post { onOpenLocationSettings() }
    }

    @JavascriptInterface
    fun requestOnDemandLocation(timeoutMs: Double) {
        val bounded = if (timeoutMs.isFinite() && timeoutMs > 0) timeoutMs.toLong() else 15_000L
        webView.post { onRequestOnDemandLocation(bounded) }
    }

    @JavascriptInterface
    fun setLocationOptInEnabled(enabled: Boolean): String {
        manager.setLocationOptInEnabled(enabled)
        val json = manager.buildStatusJson().toString()
        dispatchStatusToWeb(json)
        return json
    }

    @JavascriptInterface
    fun clearCachedLocation(): String {
        manager.clearCachedLocation()
        val json = manager.buildStatusJson().toString()
        dispatchStatusToWeb(json)
        return json
    }

    @JavascriptInterface
    fun pickMigrationFile() {
        webView.post { onPickMigrationFile() }
    }

    @JavascriptInterface
    fun exportMigrationFile(fileName: String, contentJson: String) {
        webView.post { onExportMigrationFile(fileName, contentJson) }
    }

    @JavascriptInterface
    fun beginMigrationExport(transferId: String, fileName: String): Boolean {
        if (transferId.isBlank() || exportTransferBuffers.size > 8) return false
        exportTransferBuffers[transferId] = ExportTransferBuffer(fileName, StringBuilder())
        return true
    }

    @JavascriptInterface
    fun appendMigrationExportChunk(transferId: String, chunk: String): Boolean {
        val entry = exportTransferBuffers[transferId] ?: return false
        if (entry.builder.length + chunk.length > MAX_CHUNKED_MIGRATION_BYTES) {
            exportTransferBuffers.remove(transferId)
            return false
        }
        entry.builder.append(chunk)
        return true
    }

    @JavascriptInterface
    fun commitMigrationExport(transferId: String): Boolean {
        val entry = exportTransferBuffers.remove(transferId) ?: return false
        val fullJson = entry.builder.toString()
        webView.post { onExportMigrationFile(entry.fileName, fullJson) }
        return true
    }

    @JavascriptInterface
    fun confirmAutostartEnabled(confirmed: Boolean): String {
        manager.setAutostartConfirmedByUser(confirmed)
        val json = manager.buildStatusJson().toString()
        dispatchStatusToWeb(json)
        return json
    }

    @JavascriptInterface
    fun completeSetup(): String {
        val current = manager.buildStatusJson()
        val allReady = current.optBoolean("allRequiredReady", false)
        if (allReady) {
            manager.setSetupCompleted(true)
        }
        val updated = manager.buildStatusJson().toString()
        dispatchStatusToWeb(updated)
        return updated
    }

    @JavascriptInterface
    fun getBackendUrl(): String {
        val localUrl = onGetLocalRuntimeUrl()
        if (localUrl.isNotEmpty()) return localUrl
        return manager.getBackendUrl()
    }

    @JavascriptInterface
    fun setBackendUrl(url: String): String {
        return manager.setBackendUrl(url)
    }

    @JavascriptInterface
    fun scheduleStudentAlarm(
        alarmId: String,
        title: String,
        body: String,
        triggerAtMs: Double,
        category: String,
        accountId: String
    ): String {
        val appCtx = webView.context.applicationContext
        return StudentAlarmScheduler.scheduleAlarm(
            context = appCtx,
            alarmId = alarmId,
            title = title,
            body = body,
            triggerAtMs = triggerAtMs.toLong(),
            category = category,
            accountId = accountId
        ).toString()
    }

    @JavascriptInterface
    fun cancelStudentAlarm(alarmId: String): String {
        val appCtx = webView.context.applicationContext
        return StudentAlarmScheduler.cancelAlarm(appCtx, alarmId).toString()
    }

    @JavascriptInterface
    fun syncStudentAlarmsJson(alarmsJson: String, accountId: String): String {
        val appCtx = webView.context.applicationContext
        return StudentAlarmScheduler.syncAlarmsFromJson(appCtx, alarmsJson, accountId).toString()
    }

    @JavascriptInterface
    fun getStudentAlarmCapabilitiesJson(): String {
        val appCtx = webView.context.applicationContext
        return StudentAlarmScheduler.getCapabilitiesJson(appCtx).toString()
    }

    @JavascriptInterface
    fun openExactAlarmSettings() {
        webView.post {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                val ctx = webView.context
                try {
                    val intent = Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM).apply {
                        data = Uri.parse("package:${ctx.packageName}")
                        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                    }
                    ctx.startActivity(intent)
                } catch (_: Throwable) {
                    onOpenAppPermissions()
                }
            } else {
                onOpenAppPermissions()
            }
        }
    }

    @JavascriptInterface
    fun getAppVersionInfoJson(): String {
        return appUpdateManager.getInstalledVersionInfoJson().toString()
    }

    @JavascriptInterface
    fun startAppUpdateDownload(
        downloadUrl: String,
        expectedVersionCode: Double,
        expectedSha256: String,
        fileName: String
    ): String {
        return appUpdateManager.startDownloadAndVerify(
            rawUrl = downloadUrl,
            expectedVersionCode = expectedVersionCode.toLong(),
            expectedSha256 = expectedSha256,
            rawFileName = fileName
        ).toString()
    }

    @JavascriptInterface
    fun cancelAppUpdateDownload(): String {
        return appUpdateManager.cancelDownload().toString()
    }

    @JavascriptInterface
    fun installDownloadedApk(): String {
        return appUpdateManager.installDownloadedApk().toString()
    }

    @JavascriptInterface
    fun openUnknownSourcesSettings(): Boolean {
        return appUpdateManager.openUnknownSourcesSettings()
    }

    private fun escapeInlineJsonForEvaluateJavascript(rawJson: String): String {
        val safe = rawJson.trim().ifEmpty { "{}" }
        return safe
            .replace("\u2028", "\\u2028")
            .replace("\u2029", "\\u2029")
    }

    fun dispatchStatusToWeb(statusJson: String = manager.buildStatusJson().toString()) {
        val safeJson = escapeInlineJsonForEvaluateJavascript(statusJson)
        val js = "window.__cuyaraOnReliabilityChanged && window.__cuyaraOnReliabilityChanged($safeJson);"
        webView.post {
            webView.evaluateJavascript(js, null)
        }
    }

    fun dispatchLocalRuntimeToWeb(statusJson: String = onGetLocalRuntimeStatusJson().toString()) {
        val safeJson = escapeInlineJsonForEvaluateJavascript(statusJson)
        val js = "window.__cuyaraOnLocalRuntimeChanged && window.__cuyaraOnLocalRuntimeChanged($safeJson);"
        webView.post {
            webView.evaluateJavascript(js, null)
        }
    }

    fun dispatchAppUpdateProgressToWeb(progressJson: String) {
        val safeJson = escapeInlineJsonForEvaluateJavascript(progressJson)
        val js = "window.__cuyaraOnAppUpdateProgress && window.__cuyaraOnAppUpdateProgress($safeJson);"
        webView.post {
            webView.evaluateJavascript(js, null)
        }
    }

    fun dispatchPermissionsStatusToWeb(permissionsJson: String = onGetPermissionsStatusJson().toString()) {
        val safeJson = escapeInlineJsonForEvaluateJavascript(permissionsJson)
        val js = "window.__cuyaraOnPermissionsChanged && window.__cuyaraOnPermissionsChanged($safeJson);"
        webView.post {
            webView.evaluateJavascript(js, null)
        }
    }

    fun dispatchMigrationFilePickedToWeb(payloadJson: String) {
        val safeJson = escapeInlineJsonForEvaluateJavascript(payloadJson)
        val js = "window.__cuyaraOnMigrationFilePicked && window.__cuyaraOnMigrationFilePicked($safeJson);"
        webView.post {
            webView.evaluateJavascript(js, null)
        }
    }

    fun dispatchMigrationFilePickedChunkedToWeb(fileName: String, sizeBytes: Int, contentText: String) {
        val transferId = "pick-${System.nanoTime()}"
        val totalChunks = ((contentText.length + PICK_CHUNK_SIZE - 1) / PICK_CHUNK_SIZE).coerceAtLeast(1)
        val startJson = escapeInlineJsonForEvaluateJavascript(
            JSONObject().apply {
                put("transferId", transferId)
                put("fileName", fileName)
                put("sizeBytes", sizeBytes)
                put("totalChunks", totalChunks)
            }.toString()
        )
        webView.post {
            webView.evaluateJavascript(
                "window.__cuyaraOnMigrationFilePickedChunkStart && window.__cuyaraOnMigrationFilePickedChunkStart($startJson);",
                null
            )
            var idx = 0
            var offset = 0
            while (offset < contentText.length) {
                val end = kotlin.math.min(offset + PICK_CHUNK_SIZE, contentText.length)
                val chunkPayload = escapeInlineJsonForEvaluateJavascript(
                    JSONObject().apply {
                        put("transferId", transferId)
                        put("index", idx)
                        put("chunk", contentText.substring(offset, end))
                    }.toString()
                )
                webView.evaluateJavascript(
                    "window.__cuyaraOnMigrationFilePickedChunkData && window.__cuyaraOnMigrationFilePickedChunkData($chunkPayload);",
                    null
                )
                offset = end
                idx += 1
            }
            val endJson = escapeInlineJsonForEvaluateJavascript(
                JSONObject().apply {
                    put("transferId", transferId)
                }.toString()
            )
            webView.evaluateJavascript(
                "window.__cuyaraOnMigrationFilePickedChunkEnd && window.__cuyaraOnMigrationFilePickedChunkEnd($endJson);",
                null
            )
        }
    }

    fun dispatchMigrationFileSavedToWeb(payloadJson: String) {
        val safeJson = escapeInlineJsonForEvaluateJavascript(payloadJson)
        val js = "window.__cuyaraOnMigrationFileSaved && window.__cuyaraOnMigrationFileSaved($safeJson);"
        webView.post {
            webView.evaluateJavascript(js, null)
        }
    }

    fun dispatchOnDemandLocationToWeb(resultJson: String) {
        val safeJson = escapeInlineJsonForEvaluateJavascript(resultJson)
        val js = "window.__cuyaraOnLocationResult && window.__cuyaraOnLocationResult($safeJson);"
        webView.post {
            webView.evaluateJavascript(js, null)
        }
    }
}
