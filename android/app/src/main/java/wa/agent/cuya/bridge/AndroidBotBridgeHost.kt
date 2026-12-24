package wa.agent.cuya.bridge

import android.content.Context
import android.webkit.JavascriptInterface
import android.webkit.WebView
import wa.agent.cuya.storage.AppStorageLayout
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.launch
import org.json.JSONObject

/**
 * Host @JavascriptInterface untuk komunikasi RPC antara WebView UI (WA AGENT)
 * dan service native Android.
 */
class AndroidBotBridgeHost(
    private val context: Context,
    private val webView: WebView,
    private val storage: AppStorageLayout
) {
    private val bridgeScope = CoroutineScope(SupervisorJob() + Dispatchers.IO)

    companion object {
        const val JS_INTERFACE_NAME = "__CuyaraCoreNativeRpc"

        private val ANSI_ESCAPE_REGEX = Regex("\\u001B\\[[;\\d]*m")
        private val SENSITIVE_KEY_REGEX = Regex(
            "(noiseKey|signedIdentityKey|signedPreKey|advSecretKey|pairingKey|privateKey|encKey|macKey|auth_info|creds\\.json|me\\.id)([\"']?\\s*[:=]\\s*[\"']?)[^\\s,\"'}]+",
            RegexOption.IGNORE_CASE
        )
        private val TOKEN_REGEX = Regex(
            "(bearer|token|secret|password|apikey|session_key)\\s*[:=]\\s*\\S+",
            RegexOption.IGNORE_CASE
        )

        fun sanitizeLogForUi(raw: String): String {
            return raw
                .replace(ANSI_ESCAPE_REGEX, "")
                .replace(SENSITIVE_KEY_REGEX, "$1=[REDACTED]")
                .replace(TOKEN_REGEX, "$1=[REDACTED]")
        }
    }

    @JavascriptInterface
    fun invokeAsync(requestId: String, method: String, paramsJson: String) {
        bridgeScope.launch {
            handleRpcOnIo(requestId, method, paramsJson)
        }
    }

    private fun handleRpcOnIo(requestId: String, method: String, paramsJson: String) {
        try {
            val params = if (paramsJson.isNotBlank()) {
                try {
                    JSONObject(paramsJson)
                } catch (_: Throwable) {
                    JSONObject()
                }
            } else {
                JSONObject()
            }

            when (method) {
                "getBotInfo",
                "getBotConfig",
                "deleteSession",
                "startBot",
                "stopBot",
                "reconnectBot",
                "requestPairingCode",
                "updateBotConfig",
                "getContacts",
                "syncContacts",
                "postStory",
                "executeBotCommand",
                "getCapturedMedia" -> {
                    resolveRpc(
                        requestId,
                        ok = false,
                        payload = JSONObject.quote(
                            "[$method] Gunakan Local HTTP/WS Runtime WA AGENT untuk eksekusi operasi bot langsung."
                        )
                    )
                }

                else -> {
                    resolveRpc(
                        requestId,
                        ok = false,
                        payload = JSONObject.quote("Unknown bridge method: $method")
                    )
                }
            }
        } catch (err: Throwable) {
            resolveRpc(
                requestId,
                ok = false,
                payload = JSONObject.quote(err.message ?: "Native bridge execution failure")
            )
        }
    }

    fun emitQr(qrData: String?) {
        val serialized = if (qrData == null) "null" else JSONObject.quote(qrData)
        dispatchEvent("qr", serialized)
    }

    fun emitConnectionStatus(status: String, infoJson: String) {
        val wrapper = JSONObject().apply {
            put("status", status)
            put("info", JSONObject(infoJson))
        }
        dispatchEvent("status", wrapper.toString())
    }

    fun emitBotLog(severity: String, category: String, rawMessage: String) {
        val safeEntry = JSONObject().apply {
            put("id", "android_core_${System.currentTimeMillis()}")
            put("timestampMs", System.currentTimeMillis())
            put("severity", severity)
            put("category", category)
            put("message", sanitizeLogForUi(rawMessage))
        }
        dispatchEvent("log", safeEntry.toString())
    }

    fun dispose() {
        bridgeScope.cancel()
    }

    private fun escapeInlineJsonForEvaluateJavascript(rawJson: String): String {
        val safe = rawJson.trim().ifEmpty { "null" }
        return safe
            .replace("\u2028", "\\u2028")
            .replace("\u2029", "\\u2029")
    }

    private fun resolveRpc(requestId: String, ok: Boolean, payload: String) {
        val safeReqId = escapeInlineJsonForEvaluateJavascript(JSONObject.quote(requestId))
        val safePayload = escapeInlineJsonForEvaluateJavascript(payload)
        val js = "window.__cuyaraResolveRpc && window.__cuyaraResolveRpc($safeReqId, $ok, $safePayload);"
        webView.post {
            webView.evaluateJavascript(js, null)
        }
    }

    private fun dispatchEvent(eventType: String, jsonPayload: String) {
        val safeType = escapeInlineJsonForEvaluateJavascript(JSONObject.quote(eventType))
        val safePayload = escapeInlineJsonForEvaluateJavascript(jsonPayload)
        val js = "window.__cuyaraDispatchEvent && window.__cuyaraDispatchEvent($safeType, $safePayload);"
        webView.post {
            webView.evaluateJavascript(js, null)
        }
    }
}
