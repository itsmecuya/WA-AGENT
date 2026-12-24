package wa.agent.cuya.service

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build
import org.json.JSONArray
import org.json.JSONObject

/**
 * Schedules and persists offline Student Workspace alarms & Pomodoro/assignment reminders
 * for WA AGENT using AlarmManager with isolated preferences and action IDs.
 */
object StudentAlarmScheduler {
    private const val PREFS_NAME = "cuyara_core_student_alarms_v1"
    private const val KEY_ALARMS_JSON = "scheduled_alarms_json"

    data class ScheduledAlarmRecord(
        val alarmId: String,
        val title: String,
        val body: String,
        val triggerAtMs: Long,
        val category: String,
        val accountId: String
    )

    fun canScheduleExactAlarms(context: Context): Boolean {
        val am = context.getSystemService(Context.ALARM_SERVICE) as? AlarmManager ?: return false
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            am.canScheduleExactAlarms()
        } else {
            true
        }
    }

    private fun stableRequestCode(alarmId: String): Int {
        val h = alarmId.hashCode() and 0x7fffffff
        return 10_000 + (h % 900_000)
    }

    private fun buildPendingIntent(
        context: Context,
        alarmId: String,
        title: String,
        body: String,
        category: String,
        accountId: String
    ): PendingIntent {
        val intent = Intent(context, StudentAlarmReceiver::class.java).apply {
            action = "wa.agent.cuya.ACTION_STUDENT_ALARM"
            putExtra(StudentAlarmReceiver.EXTRA_ALARM_ID, alarmId)
            putExtra(StudentAlarmReceiver.EXTRA_TITLE, title)
            putExtra(StudentAlarmReceiver.EXTRA_BODY, body)
            putExtra(StudentAlarmReceiver.EXTRA_CATEGORY, category)
            putExtra(StudentAlarmReceiver.EXTRA_ACCOUNT_ID, accountId)
        }
        val flags = PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        return PendingIntent.getBroadcast(
            context.applicationContext,
            stableRequestCode(alarmId),
            intent,
            flags
        )
    }

    @Synchronized
    fun scheduleAlarm(
        context: Context,
        alarmId: String,
        title: String,
        body: String,
        triggerAtMs: Long,
        category: String = "ASSIGNMENT",
        accountId: String = "default"
    ): JSONObject {
        val appCtx = context.applicationContext
        val cleanId = alarmId.trim()
        if (cleanId.isEmpty()) {
            return JSONObject().apply {
                put("ok", false)
                put("error", "alarmId kosong")
            }
        }

        val now = System.currentTimeMillis()
        if (triggerAtMs < now - 60_000L) {
            cancelAlarm(appCtx, cleanId)
            return JSONObject().apply {
                put("ok", false)
                put("skippedPast", true)
            }
        }

        val effectiveTrigger = maxOf(now + 2_000L, triggerAtMs)
        val record = ScheduledAlarmRecord(
            alarmId = cleanId,
            title = title.ifBlank { "Pengingat Belajar WA AGENT" },
            body = body.ifBlank { "Waktunya memeriksa jadwal atau tugas Anda." },
            triggerAtMs = effectiveTrigger,
            category = category.ifBlank { "ASSIGNMENT" },
            accountId = accountId.ifBlank { "default" }
        )

        val records = loadAllRecords(appCtx).filterNot { it.alarmId == cleanId }.toMutableList()
        records.add(record)
        saveAllRecords(appCtx, records)

        val exactUsed = scheduleNativeAlarm(appCtx, record)
        return JSONObject().apply {
            put("ok", true)
            put("alarmId", cleanId)
            put("triggerAtMs", effectiveTrigger)
            put("exact", exactUsed)
            put("scheduledCount", records.size)
        }
    }

    @Synchronized
    fun cancelAlarm(context: Context, alarmId: String): JSONObject {
        val appCtx = context.applicationContext
        val cleanId = alarmId.trim()
        val am = appCtx.getSystemService(Context.ALARM_SERVICE) as? AlarmManager
        if (am != null && cleanId.isNotEmpty()) {
            val pi = buildPendingIntent(appCtx, cleanId, "", "", "ASSIGNMENT", "default")
            am.cancel(pi)
            pi.cancel()
        }
        val remaining = loadAllRecords(appCtx).filterNot { it.alarmId == cleanId }
        saveAllRecords(appCtx, remaining)
        return JSONObject().apply {
            put("ok", true)
            put("alarmId", cleanId)
            put("scheduledCount", remaining.size)
        }
    }

    @Synchronized
    fun syncAlarmsFromJson(context: Context, alarmsJson: String, accountId: String = "default"): JSONObject {
        val appCtx = context.applicationContext
        val arr = try {
            JSONArray(alarmsJson)
        } catch (_: Throwable) {
            JSONArray()
        }
        val cleanAccount = accountId.ifBlank { "default" }
        val existing = loadAllRecords(appCtx)

        for (old in existing.filter { it.accountId == cleanAccount }) {
            val am = appCtx.getSystemService(Context.ALARM_SERVICE) as? AlarmManager
            if (am != null) {
                val pi = buildPendingIntent(appCtx, old.alarmId, old.title, old.body, old.category, old.accountId)
                am.cancel(pi)
                pi.cancel()
            }
        }

        val keptOtherAccounts = existing.filter { it.accountId != cleanAccount }.toMutableList()
        val now = System.currentTimeMillis()
        var scheduledForAccount = 0

        for (i in 0 until arr.length()) {
            val item = arr.optJSONObject(i) ?: continue
            val alarmId = item.optString("alarmId", "").trim()
            val triggerAtMs = item.optLong("triggerAtMs", 0L)
            if (alarmId.isEmpty() || triggerAtMs < now - 60_000L) continue
            val rec = ScheduledAlarmRecord(
                alarmId = alarmId,
                title = item.optString("title", "Pengingat Tugas").ifBlank { "Pengingat Tugas" },
                body = item.optString("body", item.optString("course", "Segera cek tenggat tugas.")),
                triggerAtMs = maxOf(now + 2_000L, triggerAtMs),
                category = item.optString("category", "ASSIGNMENT"),
                accountId = cleanAccount
            )
            keptOtherAccounts.add(rec)
            scheduleNativeAlarm(appCtx, rec)
            scheduledForAccount += 1
        }

        saveAllRecords(appCtx, keptOtherAccounts)
        return JSONObject().apply {
            put("ok", true)
            put("accountId", cleanAccount)
            put("scheduledForAccount", scheduledForAccount)
            put("totalScheduled", keptOtherAccounts.size)
            put("canScheduleExactAlarms", canScheduleExactAlarms(appCtx))
        }
    }

    @Synchronized
    fun rescheduleAllPersisted(context: Context) {
        val appCtx = context.applicationContext
        val now = System.currentTimeMillis()
        val active = loadAllRecords(appCtx).filter { it.triggerAtMs >= now - 60_000L }
        saveAllRecords(appCtx, active)
        for (rec in active) {
            val adjusted = if (rec.triggerAtMs <= now) rec.copy(triggerAtMs = now + 5_000L) else rec
            scheduleNativeAlarm(appCtx, adjusted)
        }
    }

    @Synchronized
    fun markFired(context: Context, alarmId: String) {
        val appCtx = context.applicationContext
        val remaining = loadAllRecords(appCtx).filterNot { it.alarmId == alarmId }
        saveAllRecords(appCtx, remaining)
    }

    @Synchronized
    fun getCapabilitiesJson(context: Context): JSONObject {
        val appCtx = context.applicationContext
        val records = loadAllRecords(appCtx)
        return JSONObject().apply {
            put("canScheduleExactAlarms", canScheduleExactAlarms(appCtx))
            put("scheduledCount", records.size)
        }
    }

    private fun scheduleNativeAlarm(context: Context, rec: ScheduledAlarmRecord): Boolean {
        val am = context.getSystemService(Context.ALARM_SERVICE) as? AlarmManager ?: return false
        val pi = buildPendingIntent(context, rec.alarmId, rec.title, rec.body, rec.category, rec.accountId)
        val canExact = canScheduleExactAlarms(context)
        return try {
            if (canExact) {
                am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, rec.triggerAtMs, pi)
                true
            } else {
                am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, rec.triggerAtMs, pi)
                false
            }
        } catch (_: SecurityException) {
            try {
                am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, rec.triggerAtMs, pi)
            } catch (_: Throwable) {
                // Non-fatal fallback
            }
            false
        } catch (_: Throwable) {
            false
        }
    }

    private fun loadAllRecords(context: Context): List<ScheduledAlarmRecord> {
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val raw = prefs.getString(KEY_ALARMS_JSON, "[]") ?: "[]"
        val arr = try {
            JSONArray(raw)
        } catch (_: Throwable) {
            JSONArray()
        }
        val list = mutableListOf<ScheduledAlarmRecord>()
        for (i in 0 until arr.length()) {
            val o = arr.optJSONObject(i) ?: continue
            val alarmId = o.optString("alarmId", "")
            val triggerAtMs = o.optLong("triggerAtMs", 0L)
            if (alarmId.isBlank() || triggerAtMs <= 0L) continue
            list.add(
                ScheduledAlarmRecord(
                    alarmId = alarmId,
                    title = o.optString("title", "Pengingat"),
                    body = o.optString("body", ""),
                    triggerAtMs = triggerAtMs,
                    category = o.optString("category", "ASSIGNMENT"),
                    accountId = o.optString("accountId", "default")
                )
            )
        }
        return list
    }

    private fun saveAllRecords(context: Context, records: List<ScheduledAlarmRecord>) {
        val arr = JSONArray()
        for (r in records.take(200)) {
            arr.put(
                JSONObject().apply {
                    put("alarmId", r.alarmId)
                    put("title", r.title)
                    put("body", r.body)
                    put("triggerAtMs", r.triggerAtMs)
                    put("category", r.category)
                    put("accountId", r.accountId)
                }
            )
        }
        context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            .edit()
            .putString(KEY_ALARMS_JSON, arr.toString())
            .apply()
    }
}
