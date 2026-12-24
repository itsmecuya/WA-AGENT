package wa.agent.cuya.runtime

import android.content.Context
import android.content.pm.PackageManager
import android.os.Build
import wa.agent.cuya.storage.AppStorageLayout
import java.io.File
import java.io.FileOutputStream

/**
 * Mengekstrak aset runtime lokal (`assets/bot-runtime/` dan `assets/web/`) ke direktori internal
 * WA AGENT tanpa menyentuh direktori persisten `core_data/` maupun `auth_info_baileys/`.
 */
class RuntimeAssetExtractor(
    private val context: Context,
    private val storage: AppStorageLayout
) {

    data class ExtractionResult(
        val runtimeDir: File,
        val webDir: File,
        val bundleFile: File,
        val refreshed: Boolean
    )

    fun ensureExtracted(): ExtractionResult {
        storage.ensureDirectories()

        val bundleTarget = storage.runtimeBundleFile()
        val webIndexTarget = File(storage.extractedWebDir, "index.html")
        val stampFile = File(storage.extractedRuntimeDir, STAMP_MARKER_NAME)

        val expectedStamp = readApkStamp()
        val currentStamp = if (stampFile.exists()) {
            try {
                stampFile.readText().trim()
            } catch (_: Throwable) {
                ""
            }
        } else {
            ""
        }

        val needsExtract = !bundleTarget.exists() ||
            bundleTarget.length() == 0L ||
            !webIndexTarget.exists() ||
            currentStamp != expectedStamp

        if (!needsExtract) {
            return ExtractionResult(
                runtimeDir = storage.extractedBotRuntimeDir,
                webDir = storage.extractedWebDir,
                bundleFile = bundleTarget,
                refreshed = false
            )
        }

        val tempBotRuntime = File(storage.extractedRuntimeDir, "bot-runtime.staging")
        val tempWebDir = File(storage.extractedRuntimeDir, "web.staging")
        tempBotRuntime.deleteRecursively()
        tempWebDir.deleteRecursively()
        tempBotRuntime.mkdirs()
        tempWebDir.mkdirs()

        copyAssetTree("bot-runtime", tempBotRuntime)
        copyAssetTree("web", tempWebDir)

        if (!File(tempBotRuntime, "server-bundle.cjs").exists()) {
            throw IllegalStateException("Asset bot-runtime/server-bundle.cjs tidak ditemukan di APK.")
        }

        storage.extractedBotRuntimeDir.deleteRecursively()
        if (!tempBotRuntime.renameTo(storage.extractedBotRuntimeDir)) {
            tempBotRuntime.copyRecursively(storage.extractedBotRuntimeDir, overwrite = true)
            tempBotRuntime.deleteRecursively()
        }

        storage.extractedWebDir.deleteRecursively()
        if (!tempWebDir.renameTo(storage.extractedWebDir)) {
            tempWebDir.copyRecursively(storage.extractedWebDir, overwrite = true)
            tempWebDir.deleteRecursively()
        }

        stampFile.writeText(expectedStamp)

        return ExtractionResult(
            runtimeDir = storage.extractedBotRuntimeDir,
            webDir = storage.extractedWebDir,
            bundleFile = storage.runtimeBundleFile(),
            refreshed = true
        )
    }

    private fun readApkStamp(): String {
        val assetStamp = try {
            context.assets.open("bot-runtime/build-stamp.json").bufferedReader().use { it.readText().trim() }
        } catch (_: Throwable) {
            ""
        }
        val pkgVersion = try {
            val info = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                context.packageManager.getPackageInfo(
                    context.packageName,
                    PackageManager.PackageInfoFlags.of(0)
                )
            } else {
                @Suppress("DEPRECATION")
                context.packageManager.getPackageInfo(context.packageName, 0)
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                "${info.longVersionCode}:${info.lastUpdateTime}"
            } else {
                @Suppress("DEPRECATION")
                "${info.versionCode}:${info.lastUpdateTime}"
            }
        } catch (_: Throwable) {
            "unknown"
        }
        return "$pkgVersion|$assetStamp"
    }

    private fun copyAssetTree(assetPath: String, destDir: File) {
        val children = context.assets.list(assetPath) ?: return
        if (children.isEmpty()) {
            destDir.parentFile?.mkdirs()
            context.assets.open(assetPath).use { input ->
                FileOutputStream(destDir).use { output ->
                    input.copyTo(output)
                }
            }
            return
        }

        destDir.mkdirs()
        for (child in children) {
            val childAsset = if (assetPath.isEmpty()) child else "$assetPath/$child"
            val childDest = File(destDir, child)
            val subChildren = context.assets.list(childAsset)
            if (subChildren != null && subChildren.isNotEmpty()) {
                copyAssetTree(childAsset, childDest)
            } else {
                context.assets.open(childAsset).use { input ->
                    FileOutputStream(childDest).use { output ->
                        input.copyTo(output)
                    }
                }
            }
        }
    }

    companion object {
        private const val STAMP_MARKER_NAME = ".extracted-stamp.txt"
    }
}
