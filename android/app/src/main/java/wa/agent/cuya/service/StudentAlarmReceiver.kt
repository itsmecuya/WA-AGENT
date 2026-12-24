package wa.agent.cuya.service

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.Build
import androidx.core.app.NotificationCompat
import wa.agent.cuya.MainActivity
import wa.agent.cuya.R

/**
 * Handles fired Student Workspace / Pomodoro / Assignment alarms and renders local Android notifications for WA AGENT.
 */
class StudentAlarmReceiver : BroadcastReceiver() {

    companion object {
        const val CHANNEL_ID = "cuyara_core_student_reminders"
        const val EXTRA_ALARM_ID = "alarm_id"
        const val EXTRA_TITLE = "alarm_title"
        const val EXTRA_BODY = "alarm_body"
        const val EXTRA_CATEGORY = "alarm_category"
        const val EXTRA_ACCOUNT_ID = "alarm_account_id"
    }

    override fun onReceive(context: Context, intent: Intent?) {
        val alarmId = intent?.getStringExtra(EXTRA_ALARM_ID)?.trim().orEmpty()
        val title = intent?.getStringExtra(EXTRA_TITLE)?.takeIf { it.isNotBlank() }
            ?: "Pengingat Belajar WA AGENT"
        val body = intent?.getStringExtra(EXTRA_BODY)?.takeIf { it.isNotBlank() }
            ?: "Waktunya meninjau jadwal atau tugas kuliah Anda."
        val category = intent?.getStringExtra(EXTRA_CATEGORY).orEmpty()

        if (alarmId.isNotEmpty()) {
            StudentAlarmScheduler.markFired(context, alarmId)
        }

        val nm = context.getSystemService(NotificationManager::class.java) ?: return
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val ch = NotificationChannel(
                CHANNEL_ID,
                "WA AGENT · Pengingat Akademik & Fokus",
                NotificationManager.IMPORTANCE_HIGH
            ).apply {
                description = "Notifikasi tugas, jadwal kuliah, dan sesi fokus Pomodoro WA AGENT"
                enableVibration(true)
            }
            nm.createNotificationChannel(ch)
        }

        val openIntent = Intent(context, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
            putExtra("open_tab", "student")
            putExtra("alarm_category", category)
        }
        val notifId = 30_000 + ((alarmId.ifEmpty { title }.hashCode() and 0x7fffffff) % 500_000)
        val contentPi = PendingIntent.getActivity(
            context,
            notifId,
            openIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val notif = NotificationCompat.Builder(context, CHANNEL_ID)
            .setSmallIcon(R.mipmap.ic_launcher)
            .setContentTitle(title)
            .setContentText(body)
            .setStyle(NotificationCompat.BigTextStyle().bigText(body))
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setCategory(NotificationCompat.CATEGORY_REMINDER)
            .setAutoCancel(true)
            .setContentIntent(contentPi)
            .build()

        try {
            nm.notify(notifId, notif)
        } catch (_: SecurityException) {
            // POST_NOTIFICATIONS runtime permission not granted yet
        }
    }
}
