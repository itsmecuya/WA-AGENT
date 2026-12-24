package wa.agent.cuya.service

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.content.ContextCompat
import wa.agent.cuya.MainActivity
import wa.agent.cuya.R
import wa.agent.cuya.storage.AppStorageLayout

/**
 * Restarts WA AGENT BotForegroundService after device reboot or app update unless the user
 * explicitly pressed Stop in the app. On Android 15+ (API 35+), if silent
 * DATA_SYNC start is restricted from BOOT_COMPLETED, posts a 1-tap notification
 * so the owner can resume Core immediately.
 */
class BootCompletedReceiver : BroadcastReceiver() {

    override fun onReceive(context: Context, intent: Intent?) {
        val action = intent?.action ?: return
        val isBootEvent =
            action == Intent.ACTION_BOOT_COMPLETED ||
                action == ACTION_QUICKBOOT_POWERON ||
                action == ACTION_HTC_QUICKBOOT_POWERON ||
                action == Intent.ACTION_USER_UNLOCKED
        val isPackageReplace = action == Intent.ACTION_MY_PACKAGE_REPLACED
        val isBootOrReplace = isBootEvent || isPackageReplace
        val isTimeOrZoneChange =
            action == Intent.ACTION_TIME_CHANGED ||
                action == Intent.ACTION_TIMEZONE_CHANGED

        if (!isBootOrReplace && !isTimeOrZoneChange) {
            return
        }

        try {
            StudentAlarmScheduler.rescheduleAllPersisted(context)
        } catch (_: Throwable) {
            // Non-fatal alarm reschedule error
        }

        if (!isBootOrReplace) {
            return
        }

        val storageLayout = AppStorageLayout(context)
        val hasSavedSession = try {
            storageLayout.hasSavedAuthSession()
        } catch (_: Throwable) {
            false
        }

        val prefs = context.getSharedPreferences(BotForegroundService.PREFS_NAME, Context.MODE_PRIVATE)
        val manuallyStopped = prefs.getBoolean(BotForegroundService.KEY_MANUAL_STOP, !hasSavedSession)
        val desiredRunning = prefs.getBoolean(BotForegroundService.KEY_DESIRED_RUNNING, hasSavedSession)
        val nowMs = System.currentTimeMillis()
        val bootReason = when (action) {
            Intent.ACTION_MY_PACKAGE_REPLACED -> "app_updated_restart"
            Intent.ACTION_USER_UNLOCKED -> "user_unlocked_boot"
            else -> "boot_completed"
        }

        if (action == Intent.ACTION_USER_UNLOCKED) {
            val prevStatus = prefs.getString(BotForegroundService.KEY_BOOT_RECOVERY_STATUS, "") ?: ""
            val prevAtMs = prefs.getLong(BotForegroundService.KEY_BOOT_RECOVERY_AT_MS, 0L)
            val bootStartedRecently = (nowMs - prevAtMs) in 0L..120_000L
            if (bootStartedRecently && prevStatus == "SERVICE_STARTED_AFTER_BOOT") {
                return
            }
        }

        if (!hasSavedSession) {
            prefs.edit()
                .putString(BotForegroundService.KEY_BOOT_RECOVERY_STATUS, "SKIPPED_NO_SAVED_SESSION")
                .putLong(BotForegroundService.KEY_BOOT_RECOVERY_AT_MS, nowMs)
                .putString(BotForegroundService.KEY_LAST_BOOT_REASON, bootReason)
                .commit()
            return
        }

        if (manuallyStopped || !desiredRunning) {
            prefs.edit()
                .putString(BotForegroundService.KEY_BOOT_RECOVERY_STATUS, "SKIPPED_MANUAL_STOP")
                .putLong(BotForegroundService.KEY_BOOT_RECOVERY_AT_MS, nowMs)
                .putString(BotForegroundService.KEY_LAST_BOOT_REASON, bootReason)
                .commit()
            return
        }

        val serviceIntent = Intent(context, BotForegroundService::class.java).apply {
            this.action = BotForegroundService.ACTION_BOOT_RESUME
            putExtra(BotForegroundService.EXTRA_BOOT_REASON, bootReason)
        }

        try {
            ContextCompat.startForegroundService(context, serviceIntent)
            prefs.edit()
                .putString(BotForegroundService.KEY_BOOT_RECOVERY_STATUS, "SERVICE_STARTED_AFTER_BOOT")
                .putLong(BotForegroundService.KEY_BOOT_RECOVERY_AT_MS, nowMs)
                .putString(BotForegroundService.KEY_LAST_BOOT_REASON, bootReason)
                .commit()
        } catch (_: Throwable) {
            prefs.edit()
                .putString(
                    BotForegroundService.KEY_BOOT_RECOVERY_STATUS,
                    "BACKGROUND_RESTRICTED_NOTIFICATION_POSTED"
                )
                .putLong(BotForegroundService.KEY_BOOT_RECOVERY_AT_MS, nowMs)
                .putString(BotForegroundService.KEY_LAST_BOOT_REASON, bootReason)
                .commit()
            postResumeFallbackNotification(context, bootReason)
        }
    }

    private fun postResumeFallbackNotification(context: Context, bootReason: String) {
        val nm = context.getSystemService(NotificationManager::class.java) ?: return
        val channelId = "cuyara_core_alerts"
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val ch = NotificationChannel(
                channelId,
                "WA AGENT Pemulihan",
                NotificationManager.IMPORTANCE_HIGH
            )
            nm.createNotificationChannel(ch)
        }

        val openIntent = Intent(context, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
            putExtra(BotForegroundService.EXTRA_BOOT_REASON, bootReason)
        }
        val pi = PendingIntent.getActivity(
            context,
            5021,
            openIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val notif = NotificationCompat.Builder(context, channelId)
            .setSmallIcon(R.mipmap.ic_launcher)
            .setContentTitle("Pulihkan Sesi WhatsApp WA AGENT")
            .setContentText("HP baru dinyalakan. Ketuk untuk menyalakan kembali bot WA AGENT secara otomatis.")
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setAutoCancel(true)
            .setContentIntent(pi)
            .build()

        try {
            nm.notify(5021, notif)
        } catch (_: SecurityException) {
            // POST_NOTIFICATIONS not granted
        }
    }

    companion object {
        private const val ACTION_QUICKBOOT_POWERON = "android.intent.action.QUICKBOOT_POWERON"
        private const val ACTION_HTC_QUICKBOOT_POWERON = "com.htc.intent.action.QUICKBOOT_POWERON"
    }
}
