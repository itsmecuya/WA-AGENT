package wa.agent.cuya.system

import android.Manifest
import android.app.Activity
import android.app.NotificationManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.PowerManager
import android.provider.Settings
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import wa.agent.cuya.R
import wa.agent.cuya.storage.AppStorageLayout
import org.json.JSONObject
import java.io.File
import java.net.URI
import java.util.Locale

/**
 * Mengelola pemeriksaan dan peluncuran intent sistem Android untuk keandalan latar belakang WA AGENT.
 */
class BackgroundReliabilityManager(
    private val context: Context,
    private val storage: AppStorageLayout
) {
    private val prefsFile: File
        get() = File(storage.botDir, "reliability_prefs.json")

    fun ensureNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val nm = context.getSystemService(NotificationManager::class.java) ?: return
            val existing = nm.getNotificationChannel(context.getString(R.string.notification_channel_id))
            if (existing == null) {
                val channel = android.app.NotificationChannel(
                    context.getString(R.string.notification_channel_id),
                    context.getString(R.string.notification_channel_name),
                    NotificationManager.IMPORTANCE_LOW
                ).apply {
                    description = "Status layanan latar belakang WA AGENT"
                }
                nm.createNotificationChannel(channel)
            }
        }
    }

    fun resolveNotificationsStatus(): String {
        return try {
            val runtimeGranted = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                ContextCompat.checkSelfPermission(
                    context,
                    Manifest.permission.POST_NOTIFICATIONS
                ) == PackageManager.PERMISSION_GRANTED
            } else {
                true
            }
            if (!runtimeGranted) return "INACTIVE"
            if (!NotificationManagerCompat.from(context).areNotificationsEnabled()) return "INACTIVE"

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                val nm = context.getSystemService(NotificationManager::class.java)
                val channel = nm?.getNotificationChannel(context.getString(R.string.notification_channel_id))
                if (channel != null && channel.importance == NotificationManager.IMPORTANCE_NONE) {
                    return "INACTIVE"
                }
            }
            "ACTIVE"
        } catch (_: Throwable) {
            "UNVERIFIABLE"
        }
    }

    fun isNotificationsEnabled(): Boolean {
        return resolveNotificationsStatus() == "ACTIVE"
    }

    fun resolveBatteryOptimizationStatus(): String {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M) return "ACTIVE"
        return try {
            val pm = context.getSystemService(PowerManager::class.java) ?: return "UNVERIFIABLE"
            if (pm.isIgnoringBatteryOptimizations(context.packageName)) "ACTIVE" else "INACTIVE"
        } catch (_: Throwable) {
            "UNVERIFIABLE"
        }
    }

    fun isBatteryOptimizationIgnored(): Boolean {
        return resolveBatteryOptimizationStatus() == "ACTIVE"
    }

    fun isAutoRevokeSupportedByApi(): Boolean {
        return Build.VERSION.SDK_INT >= Build.VERSION_CODES.R
    }

    fun resolveAutoRevokeStatus(): String {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.R) {
            // Android 8-10 (API < 30) tidak menyediakan API publik PackageManager.isAutoRevokeWhitelisted
            return "UNVERIFIABLE"
        }
        return try {
            if (context.packageManager.isAutoRevokeWhitelisted) "ACTIVE" else "INACTIVE"
        } catch (_: Throwable) {
            "UNVERIFIABLE"
        }
    }

    fun isAutoRevokeWhitelisted(): Boolean {
        return resolveAutoRevokeStatus() == "ACTIVE"
    }

    private fun normalizedVendor(): String {
        val mfg = Build.MANUFACTURER ?: ""
        val brand = Build.BRAND ?: ""
        return "$mfg $brand".lowercase()
    }

    fun detectOemProfileKey(): String {
        val vendor = normalizedVendor()
        return when {
            vendor.contains("xiaomi") || vendor.contains("redmi") || vendor.contains("poco") -> "xiaomi"
            vendor.contains("oppo") || vendor.contains("realme") || vendor.contains("oneplus") -> "oppo"
            vendor.contains("vivo") || vendor.contains("iqoo") -> "vivo"
            vendor.contains("huawei") || vendor.contains("honor") -> "huawei"
            vendor.contains("asus") -> "asus"
            vendor.contains("samsung") -> "samsung"
            else -> "generic"
        }
    }

    fun detectOemDisplayLabel(): String {
        return when (detectOemProfileKey()) {
            "xiaomi" -> "Xiaomi / Redmi / POCO (MIUI · HyperOS)"
            "oppo" -> "OPPO / Realme / OnePlus (ColorOS · OxygenOS)"
            "vivo" -> "Vivo / iQOO (FuntouchOS · OriginOS)"
            "huawei" -> "Huawei / Honor (EMUI · HarmonyOS)"
            "asus" -> "Asus (Mobile Manager)"
            "samsung" -> "Samsung (One UI · Device Care)"
            else -> "Standard Android (AOSP)"
        }
    }

    fun recommendedAutoStartIntentLabel(): String {
        return when (detectOemProfileKey()) {
            "xiaomi" -> "com.miui.securitycenter/.permcenter.autostart.AutoStartManagementActivity"
            "oppo" -> "com.coloros.safecenter/.permission.startup.StartupAppListActivity"
            "vivo" -> "com.iqoo.secure/.ui.phoneoptimize.BgStartUpManager"
            "huawei" -> "com.huawei.systemmanager/.startupmgr.ui.StartupNormalAppListActivity"
            "asus" -> "com.asus.mobilemanager/.autostart.AutoStartActivity"
            "samsung" -> "com.samsung.android.lool / android.settings.APPLICATION_DETAILS_SETTINGS"
            else -> Settings.ACTION_APPLICATION_DETAILS_SETTINGS
        }
    }

    fun recommendedBatteryIntentLabel(): String {
        return when (detectOemProfileKey()) {
            "xiaomi" -> "com.miui.powerkeeper/.ui.HiddenAppsConfigActivity"
            "oppo" -> "com.coloros.oppoguardelf / ${Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS}"
            "vivo" -> "com.iqoo.powersaving / ${Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS}"
            "samsung" -> "com.samsung.android.lool/.battery / ${Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS}"
            else -> Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS
        }
    }

    fun hasOemAutostartScreen(): Boolean {
        val profile = detectOemProfileKey()
        return profile != "generic" ||
            findFirstResolvableIntent(buildOemAutostartIntents()) != null
    }

    private fun readPrefs(): JSONObject {
        return try {
            if (prefsFile.exists()) JSONObject(prefsFile.readText()) else JSONObject()
        } catch (_: Throwable) {
            JSONObject()
        }
    }

    private fun writePrefs(obj: JSONObject) {
        storage.ensureDirectories()
        val tmp = File(storage.botDir, "reliability_prefs.json.tmp")
        tmp.writeText(obj.toString())
        if (!tmp.renameTo(prefsFile)) {
            prefsFile.writeText(obj.toString())
            tmp.delete()
        }
    }

    fun hasAskedNotificationPermission(): Boolean {
        return readPrefs().optBoolean("notificationPermissionAsked", false)
    }

    fun markNotificationPermissionAsked() {
        val prefs = readPrefs()
        if (!prefs.optBoolean("notificationPermissionAsked", false)) {
            prefs.put("notificationPermissionAsked", true)
            writePrefs(prefs)
        }
    }

    fun isAutostartConfirmedByUser(): Boolean {
        return readPrefs().optBoolean("autostartConfirmedByUser", false)
    }

    fun setAutostartConfirmedByUser(confirmed: Boolean) {
        val prefs = readPrefs()
        prefs.put("autostartConfirmedByUser", confirmed)
        writePrefs(prefs)
    }

    fun isSetupCompleted(): Boolean {
        return readPrefs().optBoolean("setupCompleted", false)
    }

    fun setSetupCompleted(completed: Boolean) {
        val prefs = readPrefs()
        prefs.put("setupCompleted", completed)
        writePrefs(prefs)
    }

    fun isLocationPermissionGranted(): Boolean {
        val coarseGranted = ContextCompat.checkSelfPermission(
            context,
            Manifest.permission.ACCESS_COARSE_LOCATION
        ) == PackageManager.PERMISSION_GRANTED
        val fineGranted = ContextCompat.checkSelfPermission(
            context,
            Manifest.permission.ACCESS_FINE_LOCATION
        ) == PackageManager.PERMISSION_GRANTED
        return coarseGranted || fineGranted
    }

    fun isLocationOptInEnabled(): Boolean {
        return true
    }

    fun setLocationOptInEnabled(@Suppress("UNUSED_PARAMETER") enabled: Boolean) {
        val prefs = readPrefs()
        prefs.put("locationRequired", true)
        prefs.put("locationOptInEnabled", true)
        if (!isLocationPermissionGranted()) {
            prefs.remove("lastOptInCityLabel")
            prefs.remove("lastOptInCoordinates")
            prefs.remove("lastOptInLocationStatus")
            prefs.remove("lastOptInLocationDetail")
            prefs.remove("lastOptInUpdatedAtMs")
            prefs.remove("lastOptInPrecision")
        }
        writePrefs(prefs)
    }

    fun clearCachedLocation() {
        val prefs = readPrefs()
        prefs.remove("lastOptInCityLabel")
        prefs.remove("lastOptInCoordinates")
        prefs.remove("lastOptInLocationStatus")
        prefs.remove("lastOptInLocationDetail")
        prefs.remove("lastOptInUpdatedAtMs")
        prefs.remove("lastOptInPrecision")
        writePrefs(prefs)
    }

    fun saveOptInLocationLabel(cityRegionLabel: String?, precisionLevel: String?) {
        saveOptInLocationDetails(
            cityRegionLabel = cityRegionLabel,
            coordinatesLabel = null,
            precisionLevel = precisionLevel,
            locationStatus = "AVAILABLE",
            statusDetail = null
        )
    }

    fun saveOptInLocationDetails(
        cityRegionLabel: String?,
        coordinatesLabel: String?,
        precisionLevel: String?,
        locationStatus: String?,
        statusDetail: String?
    ) {
        if (!isLocationOptInEnabled() || !isLocationPermissionGranted()) return
        val clean = (cityRegionLabel ?: "")
            .replace(Regex("[\\u0000-\\u001F\\u007F]"), " ")
            .replace(Regex("\\s+"), " ")
            .trim()
            .take(120)
        val hasRawCoordInLabel = Regex("-?\\d{1,3}\\.\\d{3,}\\s*,\\s*-?\\d{1,3}\\.\\d{3,}").containsMatchIn(clean)
        val safeLabel = if (!clean.isEmpty() && !hasRawCoordInLabel) clean else ""

        val coordsRaw = (coordinatesLabel ?: "").trim()
        val coordsMatch = Regex("^(-?\\d{1,3}(?:\\.\\d{1,7})?)\\s*,\\s*(-?\\d{1,3}(?:\\.\\d{1,7})?)$").matchEntire(coordsRaw)
        val safeCoords = if (coordsMatch != null) {
            val lat = coordsMatch.groupValues[1].toDoubleOrNull()
            val lon = coordsMatch.groupValues[2].toDoubleOrNull()
            if (lat != null && lon != null && lat in -90.0..90.0 && lon in -180.0..180.0 && !(kotlin.math.abs(lat) < 0.0001 && kotlin.math.abs(lon) < 0.0001)) {
                String.format(Locale.US, "%.6f, %.6f", lat, lon)
            } else {
                ""
            }
        } else {
            ""
        }

        val prefs = readPrefs()
        if (safeLabel.isNotEmpty()) {
            prefs.put("lastOptInCityLabel", safeLabel)
        } else {
            prefs.remove("lastOptInCityLabel")
        }
        if (safeCoords.isNotEmpty()) {
            prefs.put("lastOptInCoordinates", safeCoords)
        } else {
            prefs.remove("lastOptInCoordinates")
        }
        val cleanStatus = (locationStatus ?: if (safeLabel.isNotEmpty()) "AVAILABLE" else "GEOCODING_FAILED").trim()
        prefs.put("lastOptInLocationStatus", cleanStatus)
        val cleanDetail = (statusDetail ?: "").replace(Regex("[\\u0000-\\u001F\\u007F]"), " ").trim().take(160)
        if (cleanDetail.isNotEmpty()) {
            prefs.put("lastOptInLocationDetail", cleanDetail)
        } else {
            prefs.remove("lastOptInLocationDetail")
        }
        prefs.put("lastOptInUpdatedAtMs", System.currentTimeMillis())
        if (!precisionLevel.isNullOrBlank()) {
            prefs.put("lastOptInPrecision", precisionLevel)
        }
        writePrefs(prefs)
    }

    fun recordOptInLocationFailure(errorCode: String?, errorMessage: String?) {
        if (!isLocationOptInEnabled()) return
        val prefs = readPrefs()
        prefs.remove("lastOptInCityLabel")
        prefs.remove("lastOptInCoordinates")
        prefs.remove("lastOptInPrecision")
        val code = (errorCode ?: "UNAVAILABLE").trim().ifEmpty { "UNAVAILABLE" }
        val detail = (errorMessage ?: "Gagal mengambil lokasi perangkat.").replace(Regex("[\\u0000-\\u001F\\u007F]"), " ").trim().take(160)
        prefs.put("lastOptInLocationStatus", code)
        prefs.put("lastOptInLocationDetail", detail)
        prefs.put("lastOptInUpdatedAtMs", System.currentTimeMillis())
        writePrefs(prefs)
    }

    fun getCachedLocationLabel(): String {
        if (!isLocationOptInEnabled() || !isLocationPermissionGranted()) {
            return "Lokasi tidak tersedia"
        }
        val prefs = readPrefs()
        val label = prefs.optString("lastOptInCityLabel", "").trim()
        val updatedAtMs = prefs.optLong("lastOptInUpdatedAtMs", 0L)
        if (label.isEmpty() || updatedAtMs <= 0L) {
            return "Lokasi tidak tersedia"
        }
        val ageMs = System.currentTimeMillis() - updatedAtMs
        if (ageMs < 0L || ageMs > 30L * 60L * 1000L) {
            return "Lokasi tidak tersedia"
        }
        return label
    }

    fun getCachedLocationCoordinates(): String? {
        if (!isLocationOptInEnabled() || !isLocationPermissionGranted()) {
            return null
        }
        val prefs = readPrefs()
        val coords = prefs.optString("lastOptInCoordinates", "").trim()
        val updatedAtMs = prefs.optLong("lastOptInUpdatedAtMs", 0L)
        if (coords.isEmpty() || updatedAtMs <= 0L) {
            return null
        }
        val ageMs = System.currentTimeMillis() - updatedAtMs
        if (ageMs < 0L || ageMs > 30L * 60L * 1000L) {
            return null
        }
        return coords
    }

    fun getCachedLocationStatus(): String {
        if (!isLocationOptInEnabled()) return "OPT_IN_DISABLED"
        if (!isLocationPermissionGranted()) return "PERMISSION_DENIED"
        val prefs = readPrefs()
        val status = prefs.optString("lastOptInLocationStatus", "").trim()
        return status.ifEmpty { "NOT_CAPTURED" }
    }

    fun getCachedLocationDetail(): String? {
        if (!isLocationOptInEnabled()) return null
        val detail = readPrefs().optString("lastOptInLocationDetail", "").trim()
        return detail.ifEmpty { null }
    }

    fun getBackendUrl(): String {
        return readPrefs().optString("backendBaseUrl", "").trim()
    }

    fun setBackendUrl(url: String): String {
        val rawTrimmed = url.trim().trimEnd('/')
        if (rawTrimmed.isEmpty()) {
            val prefs = readPrefs()
            prefs.remove("backendBaseUrl")
            writePrefs(prefs)
            return ""
        }
        val validated = sanitizeBackendUrlOrNull(rawTrimmed) ?: return getBackendUrl()
        val prefs = readPrefs()
        prefs.put("backendBaseUrl", validated)
        writePrefs(prefs)
        return validated
    }

    private fun sanitizeBackendUrlOrNull(rawUrl: String): String? {
        val uri = try {
            URI(rawUrl)
        } catch (_: Throwable) {
            return null
        }
        if (!uri.userInfo.isNullOrEmpty()) return null
        val authority = uri.rawAuthority ?: return null
        if (authority.contains("@")) return null
        if (uri.rawQuery != null || uri.rawFragment != null) return null

        val scheme = uri.scheme?.lowercase(Locale.US) ?: return null
        if (scheme != "https" && scheme != "http") return null

        val host = uri.host?.lowercase(Locale.US) ?: return null
        if (host.isEmpty()) return null
        val port = uri.port
        if (port != -1 && (port !in 1..65535)) return null

        if (scheme == "http" && !isLoopbackOrPrivateLanHost(host)) {
            return null
        }

        val cleanPath = (uri.rawPath ?: "").trimEnd('/')
        return if (port == -1) {
            "$scheme://$host$cleanPath"
        } else {
            "$scheme://$host:$port$cleanPath"
        }
    }

    private fun isLoopbackOrPrivateLanHost(rawHost: String): Boolean {
        val host = rawHost.removePrefix("[").removeSuffix("]").lowercase(Locale.US)
        if (host == "localhost" || host == "127.0.0.1" || host == "10.0.2.2" || host == "::1") {
            return true
        }
        val ipv4 = Regex("^(\\d{1,3})\\.(\\d{1,3})\\.(\\d{1,3})\\.(\\d{1,3})$").matchEntire(host)
            ?: return false
        val octets = ipv4.groupValues.drop(1).mapNotNull { it.toIntOrNull() }
        if (octets.size != 4 || octets.any { it !in 0..255 }) return false
        val (a, b, _, _) = octets
        return a == 10 ||
            (a == 192 && b == 168) ||
            (a == 172 && b in 16..31) ||
            a == 127
    }

    fun buildStatusJson(): JSONObject {
        val notificationsStatus = resolveNotificationsStatus()
        val batteryStatus = resolveBatteryOptimizationStatus()
        val autoRevokeStatus = resolveAutoRevokeStatus()
        val autostartConfirmed = isAutostartConfirmedByUser()
        val autostartStatus = if (autostartConfirmed) "ACTIVE" else "INACTIVE"

        val notificationsOk = notificationsStatus == "ACTIVE"
        val batteryOk = batteryStatus == "ACTIVE"
        val autoRevokeOk = autoRevokeStatus == "ACTIVE"
        val allRequired = notificationsOk && batteryOk && autostartConfirmed
        val locationGranted = isLocationPermissionGranted()
        val locationLabel = getCachedLocationLabel()

        val checkStatesJson = JSONObject().apply {
            put("autostart", autostartStatus)
            put("notifications", notificationsStatus)
            put("batteryOptimization", batteryStatus)
            put("autoRevoke", autoRevokeStatus)
        }

        return JSONObject().apply {
            put("isNativeAndroid", true)
            put("manufacturer", Build.MANUFACTURER ?: "Android")
            put("brand", Build.BRAND ?: "")
            put("model", Build.MODEL ?: "")
            put("androidSdk", Build.VERSION.SDK_INT)
            put("oemProfileKey", detectOemProfileKey())
            put("oemDisplayLabel", detectOemDisplayLabel())
            put("recommendedAutoStartIntent", recommendedAutoStartIntentLabel())
            put("recommendedBatteryIntent", recommendedBatteryIntentLabel())
            put("notificationsEnabled", notificationsOk)
            put("batteryOptimizationIgnored", batteryOk)
            put("autoRevokeWhitelisted", autoRevokeOk)
            put("autostartCanBeReadBySystem", false)
            put("autoRevokeSupportedByApi", isAutoRevokeSupportedByApi())
            put("checkStates", checkStatesJson)
            put("hasOemAutostartScreen", hasOemAutostartScreen())
            put("autostartConfirmedByUser", autostartConfirmed)
            put("locationPermissionGranted", locationGranted)
            put("locationRequired", true)
            put("locationOptInEnabled", true)
            put("deviceLocationLabel", locationLabel)
            put("deviceLocationCoordinates", getCachedLocationCoordinates() ?: JSONObject.NULL)
            put("deviceLocationStatus", getCachedLocationStatus())
            put("deviceLocationDetail", getCachedLocationDetail() ?: JSONObject.NULL)
            put("allRequiredReady", allRequired)
            put("setupCompleted", isSetupCompleted() && allRequired)
        }
    }

    fun openLocationSourceSettings(activity: Activity) {
        val intent = Intent(Settings.ACTION_LOCATION_SOURCE_SETTINGS)
        if (tryStartActivity(activity, intent)) {
            return
        }
        openAppDetailsSettings(activity)
    }

    fun openAppNotificationSettings(activity: Activity) {
        val intent = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).apply {
                putExtra(Settings.EXTRA_APP_PACKAGE, activity.packageName)
            }
        } else {
            Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS).apply {
                data = Uri.fromParts("package", activity.packageName, null)
            }
        }
        launchWithAppDetailsFallback(activity, intent)
    }

    fun requestIgnoreBatteryOptimization(activity: Activity) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            val directIntent = Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS).apply {
                data = Uri.parse("package:${activity.packageName}")
            }
            if (tryStartActivity(activity, directIntent)) return

            val listIntent = Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS)
            if (tryStartActivity(activity, listIntent)) return
        }
        openAppDetailsSettings(activity)
    }

    fun openOemBatterySettings(activity: Activity) {
        val profile = detectOemProfileKey()
        val candidates: List<Intent> = when (profile) {
            "xiaomi" -> listOf(
                Intent().apply {
                    component = ComponentName(
                        "com.miui.powerkeeper",
                        "com.miui.powerkeeper.ui.HiddenAppsConfigActivity"
                    )
                    putExtra("package_name", activity.packageName)
                    putExtra("package_label", activity.getString(R.string.app_name))
                },
                Intent().apply {
                    component = ComponentName(
                        "com.miui.securitycenter",
                        "com.miui.powercenter.PowerSettings"
                    )
                }
            )
            "oppo" -> listOf(
                Intent().apply {
                    component = ComponentName(
                        "com.coloros.oppoguardelf",
                        "com.coloros.powermanager.fuelgaue.PowerConsumptionActivity"
                    )
                },
                Intent().apply {
                    component = ComponentName(
                        "com.oplus.battery",
                        "com.oplus.powermanager.fuelgaue.PowerUsageModelActivity"
                    )
                }
            )
            "vivo" -> listOf(
                Intent().apply {
                    component = ComponentName(
                        "com.iqoo.powersaving",
                        "com.iqoo.powersaving.PowerSavingManagerActivity"
                    )
                },
                Intent().apply {
                    component = ComponentName(
                        "com.vivo.abe",
                        "com.vivo.applicationbehaviorengine.ui.ExcessivePowerManagerActivity"
                    )
                }
            )
            "samsung" -> listOf(
                Intent().apply {
                    component = ComponentName(
                        "com.samsung.android.lool",
                        "com.samsung.android.sm.battery.ui.BatteryActivity"
                    )
                },
                Intent().apply {
                    component = ComponentName(
                        "com.samsung.android.lool",
                        "com.samsung.android.sm.ui.battery.BatteryActivity"
                    )
                }
            )
            else -> emptyList()
        }

        for (intent in candidates) {
            if (tryStartActivity(activity, intent)) return
        }
        requestIgnoreBatteryOptimization(activity)
    }

    fun openAutostartSettings(activity: Activity) {
        val candidates = prioritizedAutostartIntentsForProfile(detectOemProfileKey())
        for (intent in candidates) {
            if (tryStartActivity(activity, intent)) return
        }
        openAppDetailsSettings(activity)
    }

    fun openAppPermissionsSettings(activity: Activity) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            val autoRevokeIntent = Intent(Intent.ACTION_AUTO_REVOKE_PERMISSIONS).apply {
                data = Uri.fromParts("package", activity.packageName, null)
            }
            if (tryStartActivity(activity, autoRevokeIntent)) return
        }
        openAppDetailsSettings(activity)
    }

    fun openAppDetailsSettings(activity: Activity) {
        val intent = Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS).apply {
            data = Uri.fromParts("package", activity.packageName, null)
        }
        tryStartActivity(activity, intent)
    }

    private fun launchWithAppDetailsFallback(activity: Activity, primary: Intent) {
        if (!tryStartActivity(activity, primary)) {
            openAppDetailsSettings(activity)
        }
    }

    private fun tryStartActivity(activity: Activity, intent: Intent): Boolean {
        return try {
            activity.startActivity(intent)
            true
        } catch (_: Throwable) {
            false
        }
    }

    private fun findFirstResolvableIntent(candidates: List<Intent>): Intent? {
        return candidates.firstOrNull { intent ->
            try {
                intent.resolveActivity(context.packageManager) != null
            } catch (_: Throwable) {
                false
            }
        }
    }

    private fun prioritizedAutostartIntentsForProfile(profile: String): List<Intent> {
        val all = buildOemAutostartIntents()
        val matchingPrefixes = when (profile) {
            "xiaomi" -> listOf("com.miui.")
            "oppo" -> listOf("com.coloros.", "com.oplus.", "com.oppo.")
            "vivo" -> listOf("com.iqoo.", "com.vivo.")
            "huawei" -> listOf("com.huawei.")
            "asus" -> listOf("com.asus.")
            "samsung" -> listOf("com.samsung.")
            else -> emptyList()
        }
        if (matchingPrefixes.isEmpty()) return all
        val preferred = all.filter { intent ->
            val pkg = intent.component?.packageName ?: ""
            matchingPrefixes.any { prefix -> pkg.startsWith(prefix) }
        }
        val remaining = all.filterNot { it in preferred }
        return preferred + remaining
    }

    private fun buildOemAutostartIntents(): List<Intent> {
        return listOf(
            Intent().apply {
                component = ComponentName(
                    "com.miui.securitycenter",
                    "com.miui.permcenter.autostart.AutoStartManagementActivity"
                )
            },
            Intent().apply {
                component = ComponentName(
                    "com.coloros.safecenter",
                    "com.coloros.safecenter.permission.startup.StartupAppListActivity"
                )
            },
            Intent().apply {
                component = ComponentName(
                    "com.coloros.safecenter",
                    "com.coloros.safecenter.startupapp.StartupAppListActivity"
                )
            },
            Intent().apply {
                component = ComponentName(
                    "com.oplus.safecenter",
                    "com.oplus.safecenter.permission.startup.StartupAppListActivity"
                )
            },
            Intent().apply {
                component = ComponentName(
                    "com.oppo.safe",
                    "com.oppo.safe.permission.startup.StartupAppListActivity"
                )
            },
            Intent().apply {
                component = ComponentName(
                    "com.iqoo.secure",
                    "com.iqoo.secure.ui.phoneoptimize.AddWhiteListActivity"
                )
            },
            Intent().apply {
                component = ComponentName(
                    "com.iqoo.secure",
                    "com.iqoo.secure.ui.phoneoptimize.BgStartUpManager"
                )
            },
            Intent().apply {
                component = ComponentName(
                    "com.vivo.permissionmanager",
                    "com.vivo.permissionmanager.activity.BgStartUpManagerActivity"
                )
            },
            Intent().apply {
                component = ComponentName(
                    "com.huawei.systemmanager",
                    "com.huawei.systemmanager.startupmgr.ui.StartupNormalAppListActivity"
                )
            },
            Intent().apply {
                component = ComponentName(
                    "com.huawei.systemmanager",
                    "com.huawei.systemmanager.optimize.process.ProtectActivity"
                )
            },
            Intent().apply {
                component = ComponentName(
                    "com.asus.mobilemanager",
                    "com.asus.mobilemanager.autostart.AutoStartActivity"
                )
            },
            Intent().apply {
                component = ComponentName(
                    "com.samsung.android.lool",
                    "com.samsung.android.sm.ui.battery.BatteryActivity"
                )
            },
            Intent().apply {
                component = ComponentName(
                    "com.letv.android.letvsafe",
                    "com.letv.android.letvsafe.AutobootManageActivity"
                )
            }
        )
    }
}
