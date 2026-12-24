package wa.agent.cuya.system

import android.content.Context
import android.content.Intent
import android.content.pm.PackageInfo
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.provider.Settings
import androidx.core.content.FileProvider
import androidx.core.content.pm.PackageInfoCompat
import org.json.JSONObject
import java.io.File
import java.io.FileOutputStream
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest
import java.util.Locale
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicBoolean

/**
 * Manajer pembaruan APK resmi WA AGENT dari GitHub Releases (itsmecuya/CUYARA-Core).
 */
class AppUpdateManager(
    private val context: Context,
    private val onProgressUpdate: (JSONObject) -> Unit
) {
    companion object {
        const val OFFICIAL_PACKAGE_ID = "wa.agent.cuya"
        private const val UPDATES_SUBDIR = "updates"
        private const val MAX_REDIRECTS = 5
        private const val CONNECT_TIMEOUT_MS = 15_000
        private const val READ_TIMEOUT_MS = 30_000
        private val SHA256_HEX_REGEX = Regex("^[0-9a-f]{64}$")
    }

    private val executor = Executors.newSingleThreadExecutor()
    private val isBusy = AtomicBoolean(false)
    private val cancelRequested = AtomicBoolean(false)

    @Volatile
    private var lastVerifiedApkFile: File? = null

    @Volatile
    private var lastApkVersionName: String? = null

    @Volatile
    private var lastApkVersionCode: Long = 0L

    @Volatile
    private var lastApkSha256: String? = null

    fun getInstalledVersionInfoJson(): JSONObject {
        val pkgInfo = getInstalledPackageInfo(withSigning = false)
        val versionName = pkgInfo?.versionName ?: "1.2.0"
        val versionCode = if (pkgInfo != null) PackageInfoCompat.getLongVersionCode(pkgInfo) else 3L
        val canInstall = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            context.packageManager.canRequestPackageInstalls()
        } else {
            true
        }
        return JSONObject().apply {
            put("packageName", context.packageName)
            put("versionName", versionName)
            put("versionCode", versionCode)
            put("canRequestPackageInstalls", canInstall)
            put("isNativeAndroid", true)
        }
    }

    fun startDownloadAndVerify(
        rawUrl: String,
        expectedVersionCode: Long,
        expectedSha256: String,
        rawFileName: String
    ): JSONObject {
        val cleanUrl = rawUrl.trim()
        if (!isOfficialReleaseAssetUrl(cleanUrl)) {
            val err = buildStatusJson(
                state = "ERROR",
                errorMessage = "URL update ditolak karena bukan berasal dari rilis resmi GitHub CUYARA-Core."
            )
            onProgressUpdate(err)
            return err
        }

        val normalizedSha256 = expectedSha256.trim().lowercase(Locale.US)
        if (!SHA256_HEX_REGEX.matches(normalizedSha256)) {
            val err = buildStatusJson(
                state = "ERROR",
                errorMessage = "Checksum SHA-256 rilis tidak valid atau tidak tersedia. Pembaruan otomatis dibatalkan demi keamanan."
            )
            onProgressUpdate(err)
            return err
        }

        if (!isBusy.compareAndSet(false, true)) {
            return buildStatusJson(
                state = "DOWNLOADING",
                errorMessage = "Proses pengunduhan pembaruan masih berjalan."
            )
        }

        cancelRequested.set(false)
        lastVerifiedApkFile = null

        val safeName = sanitizeApkFileName(rawFileName)
        val initial = buildStatusJson(
            state = "DOWNLOADING",
            progressPercent = 0,
            fileName = safeName
        )
        onProgressUpdate(initial)

        executor.execute {
            try {
                downloadAndVerifyInternal(
                    url = cleanUrl,
                    expectedVersionCode = expectedVersionCode,
                    expectedSha256 = normalizedSha256,
                    safeFileName = safeName
                )
            } catch (err: Throwable) {
                val msg = if (cancelRequested.get()) {
                    "Unduhan pembaruan dibatalkan."
                } else {
                    err.message?.takeIf { it.isNotBlank() }
                        ?: "Gagal mengunduh atau memverifikasi file pembaruan."
                }
                onProgressUpdate(
                    buildStatusJson(
                        state = if (cancelRequested.get()) "CANCELLED" else "ERROR",
                        fileName = safeName,
                        errorMessage = msg
                    )
                )
            } finally {
                isBusy.set(false)
            }
        }

        return initial
    }

    fun cancelDownload(): JSONObject {
        cancelRequested.set(true)
        val status = buildStatusJson(
            state = "CANCELLED",
            errorMessage = "Unduhan dibatalkan oleh pengguna."
        )
        onProgressUpdate(status)
        return status
    }

    fun installDownloadedApk(): JSONObject {
        val apkFile = lastVerifiedApkFile
        if (apkFile == null || !apkFile.exists()) {
            val err = buildStatusJson(
                state = "ERROR",
                errorMessage = "File APK terverifikasi belum siap. Silakan unduh ulang pembaruan."
            )
            onProgressUpdate(err)
            return err
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O &&
            !context.packageManager.canRequestPackageInstalls()
        ) {
            val permStatus = buildStatusJson(
                state = "NEEDS_INSTALL_PERMISSION",
                progressPercent = 100,
                fileName = apkFile.name,
                apkVersionName = lastApkVersionName,
                apkVersionCode = lastApkVersionCode,
                sha256 = lastApkSha256,
                errorMessage = "Izinkan pemasangan aplikasi dari sumber ini di Pengaturan Android untuk melanjutkan update."
            )
            onProgressUpdate(permStatus)
            return permStatus
        }

        return try {
            val authority = "${context.packageName}.fileprovider"
            val uri = FileProvider.getUriForFile(context, authority, apkFile)
            val intent = Intent(Intent.ACTION_VIEW).apply {
                setDataAndType(uri, "application/vnd.android.package-archive")
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            context.startActivity(intent)
            val launched = buildStatusJson(
                state = "INSTALLER_LAUNCHED",
                progressPercent = 100,
                fileName = apkFile.name,
                apkVersionName = lastApkVersionName,
                apkVersionCode = lastApkVersionCode,
                sha256 = lastApkSha256
            )
            onProgressUpdate(launched)
            launched
        } catch (err: Throwable) {
            val fail = buildStatusJson(
                state = "ERROR",
                fileName = apkFile.name,
                errorMessage = "Gagal membuka Android Package Installer: ${err.message ?: "unknown error"}"
            )
            onProgressUpdate(fail)
            fail
        }
    }

    fun openUnknownSourcesSettings(): Boolean {
        return try {
            val intent = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES).apply {
                    data = Uri.parse("package:${context.packageName}")
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                }
            } else {
                Intent(Settings.ACTION_SECURITY_SETTINGS).apply {
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                }
            }
            context.startActivity(intent)
            true
        } catch (_: Throwable) {
            false
        }
    }

    fun dispose() {
        cancelRequested.set(true)
        executor.shutdownNow()
    }

    private fun downloadAndVerifyInternal(
        url: String,
        expectedVersionCode: Long,
        expectedSha256: String,
        safeFileName: String
    ) {
        val updatesDir = File(context.filesDir, UPDATES_SUBDIR)
        if (!updatesDir.exists()) {
            updatesDir.mkdirs()
        }
        updatesDir.listFiles()?.forEach { existing ->
            if (existing.isFile && existing.name.endsWith(".apk")) {
                existing.delete()
            }
        }

        val tempFile = File(updatesDir, "$safeFileName.part")
        val targetFile = File(updatesDir, safeFileName)
        if (tempFile.exists()) tempFile.delete()
        if (targetFile.exists()) targetFile.delete()

        val conn = openOfficialConnectionFollowingRedirects(url)
        try {
            val statusCode = conn.responseCode
            if (statusCode !in 200..299) {
                throw IllegalStateException("Server mengembalikan status HTTP $statusCode saat mengunduh APK.")
            }

            val totalBytes = conn.contentLengthLong.coerceAtLeast(-1L)
            val digest = MessageDigest.getInstance("SHA-256")
            var downloaded = 0L
            var lastEmitAt = 0L

            conn.inputStream.use { input ->
                FileOutputStream(tempFile).use { output ->
                    val buffer = ByteArray(16 * 1024)
                    while (true) {
                        if (cancelRequested.get()) {
                            tempFile.delete()
                            throw InterruptedException("Dibatalkan")
                        }
                        val read = input.read(buffer)
                        if (read <= 0) break
                        output.write(buffer, 0, read)
                        digest.update(buffer, 0, read)
                        downloaded += read

                        val now = System.currentTimeMillis()
                        if (now - lastEmitAt >= 180L || (totalBytes > 0 && downloaded >= totalBytes)) {
                            lastEmitAt = now
                            val percent = if (totalBytes > 0) {
                                ((downloaded * 100L) / totalBytes).toInt().coerceIn(0, 99)
                            } else {
                                -1
                            }
                            onProgressUpdate(
                                buildStatusJson(
                                    state = "DOWNLOADING",
                                    progressPercent = percent,
                                    bytesDownloaded = downloaded,
                                    totalBytes = totalBytes,
                                    fileName = safeFileName
                                )
                            )
                        }
                    }
                    output.flush()
                }
            }

            if (downloaded <= 0L || !tempFile.exists()) {
                tempFile.delete()
                throw IllegalStateException("File APK yang diunduh kosong.")
            }

            onProgressUpdate(
                buildStatusJson(
                    state = "VERIFYING",
                    progressPercent = 100,
                    bytesDownloaded = downloaded,
                    totalBytes = if (totalBytes > 0) totalBytes else downloaded,
                    fileName = safeFileName
                )
            )

            val header = ByteArray(2)
            tempFile.inputStream().use { it.read(header) }
            if (header[0] != 0x50.toByte() || header[1] != 0x4B.toByte()) {
                tempFile.delete()
                throw IllegalStateException("File yang diunduh bukan paket APK Android yang valid.")
            }

            val actualSha256 = digest.digest().joinToString("") { "%02x".format(it) }
            if (!SHA256_HEX_REGEX.matches(expectedSha256) || actualSha256 != expectedSha256) {
                tempFile.delete()
                throw IllegalStateException("Checksum SHA-256 APK tidak valid atau tidak cocok. File dihapus demi keamanan.")
            }

            val installedPkg = getInstalledPackageInfo(withSigning = true)
            val installedVersionCode = if (installedPkg != null) {
                PackageInfoCompat.getLongVersionCode(installedPkg)
            } else {
                1L
            }

            val archivePkg = getArchivePackageInfo(tempFile.absolutePath)
            if (archivePkg == null) {
                tempFile.delete()
                throw IllegalStateException("Tidak dapat membaca metadata paket dari file APK.")
            }

            if (archivePkg.packageName != OFFICIAL_PACKAGE_ID) {
                tempFile.delete()
                throw IllegalStateException(
                    "Package ID APK (${archivePkg.packageName}) tidak cocok dengan $OFFICIAL_PACKAGE_ID."
                )
            }

            val archiveVersionCode = PackageInfoCompat.getLongVersionCode(archivePkg)
            if (archiveVersionCode <= installedVersionCode) {
                tempFile.delete()
                throw IllegalStateException(
                    "Versi APK ($archiveVersionCode) tidak lebih baru dari versi terpasang ($installedVersionCode). Downgrade diblokir."
                )
            }

            if (expectedVersionCode > 0 && archiveVersionCode < expectedVersionCode) {
                tempFile.delete()
                throw IllegalStateException(
                    "Build APK ($archiveVersionCode) lebih rendah dari build rilis yang diharapkan ($expectedVersionCode)."
                )
            }

            if (installedPkg != null) {
                val installedDigests = extractSigningDigests(installedPkg)
                val archiveDigests = extractSigningDigests(archivePkg)
                if (installedDigests.isNotEmpty() && archiveDigests.isNotEmpty()) {
                    val sharesSigner = installedDigests.any { it in archiveDigests }
                    if (!sharesSigner) {
                        tempFile.delete()
                        throw IllegalStateException(
                            "Sertifikat penandatanganan APK tidak cocok dengan aplikasi terpasang. Pembaruan dibatalkan agar data & sesi WhatsApp tetap aman."
                        )
                    }
                }
            }

            if (!tempFile.renameTo(targetFile)) {
                tempFile.copyTo(targetFile, overwrite = true)
                tempFile.delete()
            }

            lastVerifiedApkFile = targetFile
            lastApkVersionName = archivePkg.versionName ?: ""
            lastApkVersionCode = archiveVersionCode
            lastApkSha256 = actualSha256

            val canInstall = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                context.packageManager.canRequestPackageInstalls()
            } else {
                true
            }

            val readyState = if (canInstall) "READY_TO_INSTALL" else "NEEDS_INSTALL_PERMISSION"
            onProgressUpdate(
                buildStatusJson(
                    state = readyState,
                    progressPercent = 100,
                    bytesDownloaded = downloaded,
                    totalBytes = downloaded,
                    fileName = targetFile.name,
                    apkVersionName = lastApkVersionName,
                    apkVersionCode = archiveVersionCode,
                    sha256 = actualSha256,
                    errorMessage = if (canInstall) null else "Izinkan pemasangan dari sumber ini agar installer Android dapat dibuka."
                )
            )
        } finally {
            conn.disconnect()
        }
    }

    private fun openOfficialConnectionFollowingRedirects(initialUrl: String): HttpURLConnection {
        var currentUrl = initialUrl
        for (hop in 0..MAX_REDIRECTS) {
            if (!isOfficialReleaseAssetUrl(currentUrl)) {
                throw SecurityException("Redirect URL tidak berasal dari host rilis resmi GitHub: $currentUrl")
            }
            val conn = (URL(currentUrl).openConnection() as HttpURLConnection).apply {
                instanceFollowRedirects = false
                connectTimeout = CONNECT_TIMEOUT_MS
                readTimeout = READ_TIMEOUT_MS
                requestMethod = "GET"
                setRequestProperty("User-Agent", "CUYARA-Core-Updater/1.0")
            }
            val code = conn.responseCode
            if (code in 300..399) {
                val location = conn.getHeaderField("Location")?.trim()
                conn.disconnect()
                if (location.isNullOrEmpty()) {
                    throw IllegalStateException("Redirect kosong dari server GitHub.")
                }
                currentUrl = URL(URL(currentUrl), location).toString()
                continue
            }
            return conn
        }
        throw IllegalStateException("Terlalu banyak redirect saat mengunduh APK.")
    }

    private fun isOfficialReleaseAssetUrl(rawUrl: String): Boolean {
        return try {
            val uri = Uri.parse(rawUrl.trim())
            if (!uri.userInfo.isNullOrEmpty()) return false
            val authority = uri.encodedAuthority ?: return false
            if (authority.contains("@")) return false
            if (!"https".equals(uri.scheme, ignoreCase = true)) return false
            val host = uri.host?.lowercase(Locale.US) ?: return false
            if (host == "github.com") {
                val path = uri.path?.lowercase(Locale.US) ?: return false
                return path.startsWith("/itsmecuya/cuyara-core/releases/download/")
            }
            host == "objects.githubusercontent.com" ||
                host == "release-assets.githubusercontent.com" ||
                host == "github-releases.githubusercontent.com"
        } catch (_: Throwable) {
            false
        }
    }

    private fun sanitizeApkFileName(raw: String): String {
        val cleaned = raw.trim().replace(Regex("[^A-Za-z0-9._-]"), "_")
        val base = if (cleaned.isNotBlank()) cleaned else "cuyara-core-update.apk"
        return if (base.lowercase(Locale.US).endsWith(".apk")) base else "$base.apk"
    }

    @Suppress("DEPRECATION")
    private fun getInstalledPackageInfo(withSigning: Boolean): PackageInfo? {
        val pm = context.packageManager
        return try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P && withSigning) {
                pm.getPackageInfo(context.packageName, PackageManager.GET_SIGNING_CERTIFICATES)
            } else if (withSigning) {
                pm.getPackageInfo(context.packageName, PackageManager.GET_SIGNATURES)
            } else {
                pm.getPackageInfo(context.packageName, 0)
            }
        } catch (_: Throwable) {
            null
        }
    }

    @Suppress("DEPRECATION")
    private fun getArchivePackageInfo(apkPath: String): PackageInfo? {
        val pm = context.packageManager
        return try {
            val flags = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                PackageManager.GET_SIGNING_CERTIFICATES or PackageManager.GET_SIGNATURES
            } else {
                PackageManager.GET_SIGNATURES
            }
            val info = pm.getPackageArchiveInfo(apkPath, flags)
            info?.applicationInfo?.apply {
                sourceDir = apkPath
                publicSourceDir = apkPath
            }
            info
        } catch (_: Throwable) {
            null
        }
    }

    @Suppress("DEPRECATION")
    private fun extractSigningDigests(pkgInfo: PackageInfo): Set<String> {
        val result = mutableSetOf<String>()
        val sha = MessageDigest.getInstance("SHA-256")
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            val signingInfo = pkgInfo.signingInfo
            if (signingInfo != null) {
                val sigs = if (signingInfo.hasMultipleSigners()) {
                    signingInfo.apkContentsSigners
                } else {
                    signingInfo.signingCertificateHistory
                }
                sigs?.forEach { sig ->
                    val bytes = sig.toByteArray()
                    if (bytes.isNotEmpty()) {
                        result.add(sha.digest(bytes).joinToString("") { "%02x".format(it) })
                    }
                }
            }
        }
        if (result.isEmpty()) {
            pkgInfo.signatures?.forEach { sig ->
                val bytes = sig.toByteArray()
                if (bytes.isNotEmpty()) {
                    result.add(sha.digest(bytes).joinToString("") { "%02x".format(it) })
                }
            }
        }
        return result
    }

    private fun buildStatusJson(
        state: String,
        progressPercent: Int = 0,
        bytesDownloaded: Long = 0L,
        totalBytes: Long = -1L,
        fileName: String? = null,
        apkVersionName: String? = null,
        apkVersionCode: Long = 0L,
        sha256: String? = null,
        errorMessage: String? = null
    ): JSONObject {
        val canInstall = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            context.packageManager.canRequestPackageInstalls()
        } else {
            true
        }
        return JSONObject().apply {
            put("state", state)
            put("progressPercent", progressPercent)
            put("bytesDownloaded", bytesDownloaded)
            put("totalBytes", totalBytes)
            put("fileName", fileName ?: JSONObject.NULL)
            put("apkVersionName", apkVersionName ?: JSONObject.NULL)
            put("apkVersionCode", apkVersionCode)
            put("sha256", sha256 ?: JSONObject.NULL)
            put("canRequestPackageInstalls", canInstall)
            put("errorMessage", errorMessage ?: JSONObject.NULL)
        }
    }
}
