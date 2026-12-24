package wa.agent.cuya.webview

import android.content.Context
import android.net.Uri
import android.webkit.WebView
import androidx.webkit.WebViewFeature
import java.util.Locale
import java.util.concurrent.atomic.AtomicBoolean

/**
 * Origin-scoped helper lifecycle untuk bridge WebView WA AGENT (`wa.agent.cuya`).
 *
 * Arsitektur WA AGENT mengikat interface native secara langsung melalui
 * `webView.addJavascriptInterface(...)` (`__CuyaraCoreNativeRpc` dan `__CuyaraCoreSystemBridge`),
 * serta berkomunikasi dengan runtime Node.js lokal lewat HTTP/WS loopback terproteksi token.
 * Kelas ini tidak menyuntikkan shim legacy `window.AndroidBotBridge`, tidak menambahkan
 * kapabilitas baru, dan hanya menandai kesiapan bridge secara idempoten pada origin lokal resmi.
 */
class BridgeShimInjector(context: Context) {

    @Suppress("unused")
    private val appContext: Context = context.applicationContext
    private val disposed = AtomicBoolean(false)
    private val documentStartChecked = AtomicBoolean(false)

    fun registerDocumentStartIfEnabled(webView: WebView) {
        if (disposed.get()) return
        // Jangan mendaftarkan WebViewCompat.addDocumentStartJavaScript dengan pola wildcard port
        // yang tidak konsisten pada port loopback acak; interface @JavascriptInterface sudah
        // terpasang langsung pada WebView sebelum navigasi pertama.
        if (!documentStartChecked.getAndSet(true)) {
            try {
                WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)
            } catch (_: Throwable) {
                // Abaikan jika implementasi WebView sistem tidak melaporkan fitur ini.
            }
        }
        // Verifikasi konteks WebView tetap hidup secara aman tanpa eksekusi script sebelum origin tepercaya dimuat.
        webView.tag
    }

    fun injectFallbackOnPageStarted(view: WebView, url: String? = view.url) {
        if (disposed.get()) return
        val targetUrl = url ?: view.url
        if (!isTrustedOrigin(targetUrl)) return

        try {
            view.evaluateJavascript(READY_FLAG_SCRIPT, null)
        } catch (_: Throwable) {
            // Abaikan jika WebView sudah dihancurkan saat navigasi berlangsung.
        }
    }

    fun isTrustedOrigin(rawUrl: String?): Boolean {
        val trimmed = rawUrl?.trim() ?: return false
        if (trimmed.isEmpty()) return false

        val uri = try {
            Uri.parse(trimmed)
        } catch (_: Throwable) {
            return false
        }

        // Tolak userinfo spoofing (mis. http://127.0.0.1@evil.com) atau authority tidak valid.
        if (!uri.userInfo.isNullOrEmpty()) return false
        val rawAuthority = uri.encodedAuthority ?: return false
        if (rawAuthority.contains("@")) return false

        val scheme = uri.scheme?.lowercase(Locale.US) ?: return false
        val host = uri.host?.lowercase(Locale.US) ?: return false
        val port = uri.port

        return when (scheme) {
            "http" -> {
                val isLoopbackHost = host == "127.0.0.1" || host == "localhost"
                val validPort = port == -1 || (port in 1..65535)
                isLoopbackHost && validPort
            }
            "https" -> {
                val isAssetsHost = host == BotWebViewClient.APP_ASSETS_HOST
                val validPort = port == -1 || port == 443
                isAssetsHost && validPort
            }
            else -> false
        }
    }

    fun dispose() {
        disposed.set(true)
    }

    companion object {
        private const val READY_FLAG_SCRIPT =
            "(function(){try{window.__cuyaraCoreBridgeReady=true;}catch(e){}})();"
    }
}
