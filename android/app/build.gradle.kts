import org.gradle.api.GradleException
import java.io.File
import java.util.Properties

plugins {
    // Built-in Kotlin aktif secara default di AGP 9.1.1 (KGP 2.2.10);
    // plugin org.jetbrains.kotlin.android dihapus agar tidak bentrok dengan DSL AGP 9.x.
    id("com.android.application")
}

val releaseKeystorePropsFile = rootProject.file("keystore.properties")
val releaseKeystoreProps = Properties().apply {
    if (releaseKeystorePropsFile.exists()) {
        releaseKeystorePropsFile.inputStream().use { load(it) }
    }
}

val debugKeystorePropsFile = rootProject.file("debug-keystore.properties")
val debugKeystoreProps = Properties().apply {
    if (debugKeystorePropsFile.exists()) {
        debugKeystorePropsFile.inputStream().use { load(it) }
    }
}

fun resolveSigningValue(
    props: Properties,
    propKeys: List<String>,
    envKeys: List<String>
): String? {
    for (propKey in propKeys) {
        val fromProp = props.getProperty(propKey)?.trim()
        if (!fromProp.isNullOrEmpty()) return fromProp
    }
    for (envKey in envKeys) {
        val fromEnv = System.getenv(envKey)?.trim()
        if (!fromEnv.isNullOrEmpty()) return fromEnv
    }
    return null
}

fun resolveKeystoreFile(rawPath: String?): File? {
    if (rawPath.isNullOrBlank()) return null
    val candidate = File(rawPath)
    return if (candidate.isAbsolute) candidate else rootProject.file(rawPath)
}

val releaseStoreFilePath = resolveSigningValue(
    releaseKeystoreProps,
    listOf("storeFile", "CUYARA_CORE_RELEASE_KEYSTORE_PATH"),
    listOf("CUYARA_CORE_STORE_FILE", "CUYARA_CORE_RELEASE_KEYSTORE_PATH")
)
val releaseStoreFile = resolveKeystoreFile(releaseStoreFilePath)
val releaseStorePassword = resolveSigningValue(
    releaseKeystoreProps,
    listOf("storePassword", "CUYARA_CORE_RELEASE_STORE_PASSWORD"),
    listOf("CUYARA_CORE_STORE_PASSWORD", "CUYARA_CORE_RELEASE_STORE_PASSWORD")
)
val releaseKeyAlias = resolveSigningValue(
    releaseKeystoreProps,
    listOf("keyAlias", "CUYARA_CORE_RELEASE_KEY_ALIAS"),
    listOf("CUYARA_CORE_KEY_ALIAS", "CUYARA_CORE_RELEASE_KEY_ALIAS")
)
val releaseKeyPassword = resolveSigningValue(
    releaseKeystoreProps,
    listOf("keyPassword", "CUYARA_CORE_RELEASE_KEY_PASSWORD"),
    listOf("CUYARA_CORE_KEY_PASSWORD", "CUYARA_CORE_RELEASE_KEY_PASSWORD")
)
val hasReleaseSigning = releaseStoreFile != null &&
    releaseStoreFile.isFile &&
    !releaseStorePassword.isNullOrEmpty() &&
    !releaseKeyAlias.isNullOrEmpty() &&
    !releaseKeyPassword.isNullOrEmpty()

val debugStoreFilePath = resolveSigningValue(
    debugKeystoreProps,
    listOf("storeFile"),
    listOf("CUYARA_CORE_DEBUG_STORE_FILE")
)
val debugStoreFile = resolveKeystoreFile(debugStoreFilePath)
val debugStorePassword = resolveSigningValue(
    debugKeystoreProps,
    listOf("storePassword"),
    listOf("CUYARA_CORE_DEBUG_STORE_PASSWORD")
)
val debugKeyAlias = resolveSigningValue(
    debugKeystoreProps,
    listOf("keyAlias"),
    listOf("CUYARA_CORE_DEBUG_KEY_ALIAS")
)
val debugKeyPassword = resolveSigningValue(
    debugKeystoreProps,
    listOf("keyPassword"),
    listOf("CUYARA_CORE_DEBUG_KEY_PASSWORD")
)
val hasCustomDebugSigning = debugStoreFile != null &&
    debugStoreFile.isFile &&
    !debugStorePassword.isNullOrEmpty() &&
    !debugKeyAlias.isNullOrEmpty() &&
    !debugKeyPassword.isNullOrEmpty()

// Fail fast on Release tasks if permanent Core release signing is missing or invalid.
// Never fall back to Lite credentials or silently emit an unsigned/Debug-signed Release APK.
// Debug builds remain completely independent of Release signing configuration.
gradle.taskGraph.whenReady {
    val runningReleaseTask = allTasks.any { task ->
        val name = task.name.lowercase()
        name.contains("release") && (
            name.contains("assemble") ||
                name.contains("bundle") ||
                name.contains("package") ||
                name.contains("validatesigning") ||
                name.contains("sign")
            )
    }
    if (runningReleaseTask && !hasReleaseSigning) {
        val missing = mutableListOf<String>()
        if (releaseStoreFile == null) {
            missing += "storeFile / CUYARA_CORE_STORE_FILE / CUYARA_CORE_RELEASE_KEYSTORE_PATH"
        } else if (!releaseStoreFile.isFile) {
            missing += "keystore file does not exist at '${releaseStoreFile.path}'"
        }
        if (releaseStorePassword.isNullOrEmpty()) {
            missing += "storePassword / CUYARA_CORE_STORE_PASSWORD / CUYARA_CORE_RELEASE_STORE_PASSWORD"
        }
        if (releaseKeyAlias.isNullOrEmpty()) {
            missing += "keyAlias / CUYARA_CORE_KEY_ALIAS / CUYARA_CORE_RELEASE_KEY_ALIAS"
        }
        if (releaseKeyPassword.isNullOrEmpty()) {
            missing += "keyPassword / CUYARA_CORE_KEY_PASSWORD / CUYARA_CORE_RELEASE_KEY_PASSWORD"
        }
        throw GradleException(
            "WA AGENT release signing configuration is missing or invalid (${missing.joinToString("; ")}). " +
                "Configure untracked android/keystore.properties or Core CI release signing environment variables. " +
                "See docs/ANDROID-RELEASE-SIGNING.md."
        )
    }

    val runningPackagingTask = allTasks.any { task ->
        val name = task.name.lowercase()
        name.contains("assemble") || name.contains("bundle") || name.contains("package")
    }
    if (runningPackagingTask) {
        val assetsRoot = file("src/main/assets")
        val requiredAssets = listOf(
            "bot-runtime/server-bundle.cjs",
            "bot-runtime/build-stamp.json",
            "web/index.html"
        )
        val missingAssets = requiredAssets.filter { rel ->
            val target = File(assetsRoot, rel)
            !target.isFile || target.length() <= 0L
        }
        if (missingAssets.isNotEmpty()) {
            throw GradleException(
                "WA AGENT bundled Android assets are missing (${missingAssets.joinToString(", ")}). " +
                    "Run 'npm run build && npm run bundle:android-assets' before building Debug or Release APKs."
            )
        }
    }
}

android {
    namespace = "wa.agent.cuya"
    compileSdk = 36

    defaultConfig {
        applicationId = "wa.agent.cuya"
        // Audit minSdk = 26 (Android 8.0 Oreo):
        // AAR Javet 6.0.4, FFmpegKit 8.1.9, & WebKit 1.18.0 mendukung minimum API 24,
        // namun minSdk = 26 tetap dipertahankan secara sengaja sesuai baseline v1.0.0 karena:
        // (1) ikon launcher memakai res/mipmap-anydpi-v26 (adaptive-icon API 26+ tanpa fallback raster <26),
        // (2) NotificationChannel native, SafeBrowsing, & Hardware-backed Keystore AES-GCM v26+ tersedia konsisten.
        minSdk = 26
        targetSdk = 36
        versionCode = 1
        versionName = "1.0.0"

        // Target ABI ARM64 utama (Redmi Note 8 Pro Helio G90T & perangkat Android 13-17 modern).
        ndk {
            abiFilters += listOf("arm64-v8a")
        }
    }

    signingConfigs {
        if (hasCustomDebugSigning) {
            getByName("debug") {
                storeFile = debugStoreFile!!
                storePassword = debugStorePassword
                keyAlias = debugKeyAlias
                keyPassword = debugKeyPassword
                enableV1Signing = false
                enableV2Signing = true
                enableV3Signing = true
            }
        }
        if (hasReleaseSigning) {
            create("release") {
                storeFile = releaseStoreFile!!
                storePassword = releaseStorePassword
                keyAlias = releaseKeyAlias
                keyPassword = releaseKeyPassword
                enableV1Signing = false
                enableV2Signing = true
                enableV3Signing = true
            }
        }
    }

    buildTypes {
        debug {
            applicationIdSuffix = ".debug"
            versionNameSuffix = "-debug"
            signingConfig = signingConfigs.getByName("debug")
        }
        release {
            // RELEASE BLOCKER (F-11): R8 minification tetap nonaktif hingga dapat diuji langsung
            // lewat Gradle build & perangkat arm64-v8a terhadap refleksi JNI Javet 6.0.4 & FFmpegKit 8.1.9.
            isMinifyEnabled = false
            if (hasReleaseSigning) {
                signingConfig = signingConfigs.getByName("release")
            }
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
        }
    }

    packaging {
        jniLibs {
            // Menyimpan .so tidak terkompresi di APK/AAB agar kompatibel dengan mmap 16 KB (Android 15+).
            useLegacyPackaging = false
        }
        resources {
            excludes += listOf("META-INF/INDEX.LIST", "META-INF/DEPENDENCIES")
        }
    }

    // Pada AGP 9.0+ built-in Kotlin, jvmTarget otomatis mengikuti targetCompatibility (VERSION_17),
    // menggantikan blok android.kotlinOptions yang telah dideprekasi.
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}

dependencies {
    // AndroidX Core 1.17.0 kompatibel dengan compileSdk 36 (Android 16).
    implementation("androidx.core:core-ktx:1.17.0")
    implementation("androidx.appcompat:appcompat:1.7.1")
    implementation("androidx.activity:activity-ktx:1.13.0")
    implementation("androidx.webkit:webkit:1.18.0")
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.11.0")

    // Embedded Node.js (arm64-v8a) via Javet 6.0.4 (16 KB ELF aligned)
    implementation("com.caoccao.javet:javet-node-android:6.0.4")

    // Native FFmpeg + FFprobe di perangkat Android (LGPL full codec set)
    implementation("dev.ffmpegkit-maintained:ffmpeg-kit-full:8.1.9")
}
