package wa.agent.cuya.webview

import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.net.Uri
import android.net.http.SslError
import android.webkit.SslErrorHandler
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import androidx.webkit.WebViewAssetLoader
import androidx.webkit.WebViewClientCompat
import java.io.ByteArrayInputStream
import java.util.Locale

/**
 * Mengizinkan WebView memuat aplikasi WA AGENT hanya dari host loopback lokal Android
 * (`http://127.0.0.1:<port>/` / `http://localhost:<port>/`) yang dijalankan oleh Embedded Node.js (Javet),
 * serta fallback aset offline `https://appassets.androidplatform.net/assets/web/index.html`.
 *
 * Seluruh skema berbahaya (`javascript:`, `data:`, `blob:`, `file:`, `content:`, `intent:`, `about:`),
 * cleartext `http://` non-loopback, host spoofing userinfo (`@`), dan error SSL diblokir fail-closed.
 * Tautan eksternal `https://` yang aman dibuka di browser sistem di luar konteks `@JavascriptInterface`.
 */
class BotWebViewClient @JvmOverloads constructor(
    context: Context,
    private val shimInjector: BridgeShimInjector,
    private val backendUrlProvider: (() -> String?)? = null
) : WebViewClientCompat() {

    private val appContext = context.applicationContext

    private val assetLoader = WebViewAssetLoader.Builder()
        .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(appContext))
        .build()

    override fun shouldOverrideUrlLoading(
        view: WebView,
        request: WebResourceRequest
    ): Boolean {
        val uri = request.url ?: return true

        // Subframe tidak boleh menavigasi keluar dari origin aplikasi lokal tepercaya.
        if (!request.isForMainFrame) {
            return !isTrustedInWebViewUri(uri)
        }

        if (isTrustedInWebViewUri(uri)) {
            return false
        }

        if (isSafeExternalHttpsUri(uri)) {
            openExternalHttpsBrowser(uri)
        }
        return true
    }

    override fun shouldInterceptRequest(
        view: WebView,
        request: WebResourceRequest
    ): WebResourceResponse? {
        val uri = request.url ?: return forbiddenResponse()

        if (isTrustedLoopbackHttpUri(uri)) {
            return null
        }

        if (isTrustedAppAssetsUri(uri)) {
            return assetLoader.shouldInterceptRequest(uri) ?: notFoundResponse()
        }

        // Fail-closed: navigasi main-frame ke origin selain loopback/appassets tidak pernah diizinkan.
        if (request.isForMainFrame) {
            return forbiddenResponse()
        }

        val scheme = uri.scheme?.lowercase(Locale.US) ?: return forbiddenResponse()
        if (scheme == "data" || scheme == "blob") {
            // Izinkan resource data:/blob: non-dokumen (mis. preview QR SVG/PNG di SPA).
            return null
        }

        if (scheme == "https" && isAllowedHttpsSubresourceUri(uri)) {
            return null
        }

        return forbiddenResponse()
    }

    override fun onPageStarted(view: WebView, url: String, favicon: Bitmap?) {
        super.onPageStarted(view, url, favicon)
        if (isTrustedInWebViewUrl(url)) {
            shimInjector.injectFallbackOnPageStarted(view, url)
        }
    }

    override fun onReceivedSslError(
        view: WebView,
        handler: SslErrorHandler,
        error: SslError
    ) {
        // Fail-closed TLS: jangan pernah memanggil handler.proceed().
        handler.cancel()
    }

    private fun openExternalHttpsBrowser(uri: Uri) {
        if (!isSafeExternalHttpsUri(uri)) return
        try {
            val intent = Intent(Intent.ACTION_VIEW, uri).apply {
                addCategory(Intent.CATEGORY_BROWSABLE)
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            appContext.startActivity(intent)
        } catch (_: Throwable) {
            // Abaikan jika perangkat tidak memiliki aplikasi browser.
        }
    }

    private fun isAllowedHttpsSubresourceUri(uri: Uri): Boolean {
        if (!hasValidAuthorityWithoutUserInfo(uri)) return false
        val scheme = uri.scheme?.lowercase(Locale.US) ?: return false
        if (scheme != "https") return false
        val host = uri.host?.lowercase(Locale.US) ?: return false
        if (host.isEmpty() || host == APP_ASSETS_HOST) return false

        if (host in ALLOWED_SUBRESOURCE_HTTPS_HOSTS) {
            return true
        }

        val configuredBackend = backendUrlProvider?.invoke()?.trim().orEmpty()
        if (configuredBackend.startsWith("https://", ignoreCase = true)) {
            val backendUri = try {
                Uri.parse(configuredBackend)
            } catch (_: Throwable) {
                null
            }
            val backendHost = backendUri?.host?.lowercase(Locale.US)
            if (!backendHost.isNullOrEmpty() &&
                hasValidAuthorityWithoutUserInfo(backendUri) &&
                host == backendHost
            ) {
                return true
            }
        }
        return false
    }

    private fun forbiddenResponse(): WebResourceResponse {
        return WebResourceResponse(
            "text/plain",
            "utf-8",
            403,
            "Forbidden",
            mapOf("Cache-Control" to "no-store"),
            ByteArrayInputStream(ByteArray(0))
        )
    }

    private fun notFoundResponse(): WebResourceResponse {
        return WebResourceResponse(
            "text/plain",
            "utf-8",
            404,
            "Not Found",
            mapOf("Cache-Control" to "no-store"),
            ByteArrayInputStream(ByteArray(0))
        )
    }

    companion object {
        const val APP_ASSETS_HOST = "appassets.androidplatform.net"
        const val APP_ENTRY_URL = "https://appassets.androidplatform.net/assets/web/index.html"

        private val ALLOWED_SUBRESOURCE_HTTPS_HOSTS = setOf(
            "api.github.com",
            "raw.githubusercontent.com",
            "github.com",
            "objects.githubusercontent.com",
            "release-assets.githubusercontent.com",
            "avatars.githubusercontent.com",
            "camo.githubusercontent.com",
            "img.shields.io"
        )

        private fun hasValidAuthorityWithoutUserInfo(uri: Uri): Boolean {
            if (!uri.userInfo.isNullOrEmpty()) return false
            val authority = uri.encodedAuthority ?: return false
            return authority.isNotEmpty() && !authority.contains("@")
        }

        fun isTrustedLoopbackHttpUri(uri: Uri?): Boolean {
            if (uri == null || !hasValidAuthorityWithoutUserInfo(uri)) return false
            val scheme = uri.scheme?.lowercase(Locale.US) ?: return false
            if (scheme != "http") return false
            val host = uri.host?.lowercase(Locale.US) ?: return false
            if (host != "127.0.0.1" && host != "localhost") return false
            val port = uri.port
            return port == -1 || (port in 1..65535)
        }

        fun isTrustedAppAssetsUri(uri: Uri?): Boolean {
            if (uri == null || !hasValidAuthorityWithoutUserInfo(uri)) return false
            val scheme = uri.scheme?.lowercase(Locale.US) ?: return false
            if (scheme != "https") return false
            val host = uri.host?.lowercase(Locale.US) ?: return false
            if (host != APP_ASSETS_HOST) return false
            val port = uri.port
            return port == -1 || port == 443
        }

        fun isTrustedInWebViewUri(uri: Uri?): Boolean {
            return isTrustedLoopbackHttpUri(uri) || isTrustedAppAssetsUri(uri)
        }

        fun isTrustedInWebViewUrl(rawUrl: String?): Boolean {
            val trimmed = rawUrl?.trim() ?: return false
            if (trimmed.isEmpty()) return false
            val parsed = try {
                Uri.parse(trimmed)
            } catch (_: Throwable) {
                return false
            }
            return isTrustedInWebViewUri(parsed)
        }

        fun isSafeExternalHttpsUri(uri: Uri?): Boolean {
            if (uri == null || !hasValidAuthorityWithoutUserInfo(uri)) return false
            val scheme = uri.scheme?.lowercase(Locale.US) ?: return false
            if (scheme != "https") return false
            val host = uri.host?.lowercase(Locale.US) ?: return false
            if (host.isEmpty() || host == APP_ASSETS_HOST) return false
            if (host == "127.0.0.1" || host == "localhost" || host == "::1") return false
            val port = uri.port
            return port == -1 || (port in 1..65535)
        }
    }
}
