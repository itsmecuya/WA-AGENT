package wa.agent.cuya.runtime

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.BlurMaskFilter
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.ImageDecoder
import android.graphics.Paint
import android.graphics.Path
import android.graphics.RectF
import android.graphics.Typeface
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.text.Layout
import android.text.StaticLayout
import android.text.TextPaint
import com.arthenica.ffmpegkit.FFmpegKit
import com.arthenica.ffmpegkit.FFprobeKit
import com.arthenica.ffmpegkit.ReturnCode
import com.caoccao.javet.annotations.V8Function
import wa.agent.cuya.storage.AppStorageLayout
import wa.agent.cuya.system.BackgroundReliabilityManager
import wa.agent.cuya.system.OnDemandLocationProvider
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.io.FileOutputStream
import java.util.UUID
import java.util.concurrent.ConcurrentHashMap

/**
 * Bridge fungsi native Android yang diekspos ke Embedded Node.js melalui `globalThis.__cuyaraAndroidHost`:
 * - Eksekusi FFmpegKit & FFprobeKit asinkron via pola start/poll (tidak memblokir thread Javet)
 * - Rendering Canvas/Bitmap native untuk #brat, #bratvideo, #toimg, QR logo composite, & normalisasi gambar PDF
 * - Callback kesiapan port loopback HTTP/WebSocket ke ForegroundService & MainActivity
 */
class AndroidNativeMediaBridge(
    private val instanceId: String,
    private val onServerListening: (String, Int) -> Unit,
    private val onServerError: (String, String) -> Unit,
    private val onRuntimeWarning: (String, String) -> Unit = { _, _ -> },
    private val onRuntimeHeartbeat: (String, Long) -> Unit = { _, _ -> },
    private val appContext: Context? = null,
    private val storage: AppStorageLayout? = null
) {

    private data class JobEntry(
        @Volatile var status: String = "RUNNING",
        @Volatile var stdout: String = "",
        @Volatile var stderr: String = "",
        @Volatile var error: String? = null,
        @Volatile var returnCode: Int = -1
    )

    private val jobs = ConcurrentHashMap<String, JobEntry>()
    private val mainHandler = Handler(Looper.getMainLooper())
    private val locationProvider: OnDemandLocationProvider? =
        appContext?.let { OnDemandLocationProvider(it.applicationContext, null) }
    private val reliabilityManager: BackgroundReliabilityManager? =
        if (appContext != null && storage != null) BackgroundReliabilityManager(appContext.applicationContext, storage) else null

    @V8Function
    fun getEnvironmentInfoJson(): String {
        return JSONObject().apply {
            put("ffmpeg", true)
            put("ffprobe", true)
            put("androidBitmap", true)
            put("imagemagick", false)
            put("libreoffice", false)
            put("platform", "android")
            put("abi", Build.SUPPORTED_ABIS.firstOrNull() ?: "arm64-v8a")
            put("runtime", "javet-node-android")
        }.toString()
    }

    @V8Function
    fun startFfmpegJob(argsJson: String): String {
        return try {
            val args = parseArgsArray(argsJson)
            val jobId = "ff_${UUID.randomUUID().toString().replace("-", "").take(12)}"
            val entry = JobEntry()
            jobs[jobId] = entry

            FFmpegKit.executeWithArgumentsAsync(args) { session ->
                val rc = session.returnCode
                entry.returnCode = rc?.value ?: -1
                val logs = session.allLogsAsString ?: ""
                entry.stderr = logs
                if (ReturnCode.isSuccess(rc)) {
                    entry.stdout = session.output ?: ""
                    entry.status = "COMPLETED"
                } else {
                    entry.error = session.failStackTrace?.takeIf { it.isNotBlank() }
                        ?: logs.lineSequence().filter { it.isNotBlank() }.toList().takeLast(6).joinToString(" | ")
                        .ifBlank { "FFmpegKit exited with code ${entry.returnCode}" }
                    entry.status = "FAILED"
                }
            }

            JSONObject().put("jobId", jobId).toString()
        } catch (err: Throwable) {
            JSONObject().put("error", err.message ?: "Gagal memulai FFmpegKit job").toString()
        }
    }

    @V8Function
    fun startFfprobeJob(argsJson: String): String {
        return try {
            val args = parseArgsArray(argsJson)
            val jobId = "fp_${UUID.randomUUID().toString().replace("-", "").take(12)}"
            val entry = JobEntry()
            jobs[jobId] = entry

            FFprobeKit.executeWithArgumentsAsync(args) { session ->
                val rc = session.returnCode
                entry.returnCode = rc?.value ?: -1
                val rawOut = session.output?.trim() ?: ""
                val logs = session.allLogsAsString ?: ""
                val jsonPayload = if (rawOut.startsWith("{")) {
                    rawOut
                } else {
                    val idx = logs.indexOf('{')
                    if (idx >= 0) logs.substring(idx).trim() else rawOut
                }
                entry.stderr = logs
                if (ReturnCode.isSuccess(rc)) {
                    entry.stdout = jsonPayload
                    entry.status = "COMPLETED"
                } else {
                    entry.error = session.failStackTrace?.takeIf { it.isNotBlank() }
                        ?: logs.ifBlank { "FFprobeKit exited with code ${entry.returnCode}" }
                    entry.status = "FAILED"
                }
            }

            JSONObject().put("jobId", jobId).toString()
        } catch (err: Throwable) {
            JSONObject().put("error", err.message ?: "Gagal memulai FFprobeKit job").toString()
        }
    }

    @V8Function
    fun pollJobResult(jobId: String): String {
        val entry = jobs[jobId]
            ?: return JSONObject().apply {
                put("status", "FAILED")
                put("error", "Media job tidak ditemukan: $jobId")
            }.toString()

        if (entry.status == "RUNNING") {
            return JSONObject().put("status", "RUNNING").toString()
        }

        jobs.remove(jobId)
        return JSONObject().apply {
            put("status", entry.status)
            put("stdout", entry.stdout)
            put("stderr", entry.stderr)
            put("error", entry.error ?: JSONObject.NULL)
            put("returnCode", entry.returnCode)
        }.toString()
    }

    @V8Function
    fun renderStickerTextPngJson(paramsJson: String): String {
        return try {
            val obj = JSONObject(paramsJson)
            val text = obj.optString("text", "cuyara").ifBlank { "cuyara" }
            val outPath = obj.getString("outPath")
            val variant = obj.optString("variant", "white")
            val size = obj.optInt("size", 512).coerceIn(256, 1024)

            val bgColor = if (variant == "green") Color.parseColor("#8ACE00") else Color.WHITE
            val bitmap = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888)
            val canvas = Canvas(bitmap)
            canvas.drawColor(bgColor)

            val pad = (size * 0.085f)
            val boxWidth = (size - pad * 2).toInt().coerceAtLeast(100)
            val boxHeight = (size - pad * 2).toFloat()

            val textPaint = TextPaint(Paint.ANTI_ALIAS_FLAG).apply {
                color = Color.parseColor("#080808")
                typeface = Typeface.create(Typeface.SANS_SERIF, Typeface.NORMAL)
                maskFilter = BlurMaskFilter(1.1f, BlurMaskFilter.Blur.NORMAL)
            }

            var fontSize = when {
                text.length <= 12 -> 86f
                text.length <= 28 -> 66f
                text.length <= 60 -> 48f
                text.length <= 105 -> 36f
                else -> 28f
            } * (size / 512f)

            var layout: StaticLayout
            while (true) {
                textPaint.textSize = fontSize
                layout = StaticLayout.Builder.obtain(text, 0, text.length, textPaint, boxWidth)
                    .setAlignment(Layout.Alignment.ALIGN_CENTER)
                    .setLineSpacing(0f, 1.08f)
                    .setIncludePad(false)
                    .build()
                if (layout.height <= boxHeight || fontSize <= 18f) break
                fontSize -= 3f
            }

            canvas.save()
            val yOffset = (size - layout.height) / 2f
            canvas.translate(pad, yOffset.coerceAtLeast(pad / 2f))
            layout.draw(canvas)
            canvas.restore()

            saveBitmap(bitmap, outPath, Bitmap.CompressFormat.PNG, 100)
            bitmap.recycle()
            JSONObject().put("ok", true).put("outputPath", outPath).toString()
        } catch (err: Throwable) {
            JSONObject().put("ok", false).put("error", err.message ?: "Gagal render Brat PNG").toString()
        }
    }

    @V8Function
    fun renderAudioCardPngJson(paramsJson: String): String {
        return try {
            val obj = JSONObject(paramsJson)
            val title = obj.optString("title", "CUYARA AUDIO NOTE").ifBlank { "CUYARA AUDIO NOTE" }
            val badge = obj.optString("badgeLabel", "CUYARA AUDIO")
            val outPath = obj.getString("outPath")
            val size = obj.optInt("size", 512).coerceIn(256, 1024)
            val transparent = obj.optBoolean("transparent", true)
            val scale = size / 512f

            val bitmap = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888)
            val canvas = Canvas(bitmap)
            if (!transparent) {
                canvas.drawColor(Color.parseColor("#070B12"))
            }

            val cardPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = Color.parseColor("#0E1523")
                style = Paint.Style.FILL
            }
            val borderPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = Color.parseColor("#10B981")
                style = Paint.Style.STROKE
                strokeWidth = 6f * scale
            }
            val cardRect = RectF(28f * scale, 96f * scale, 484f * scale, 416f * scale)
            canvas.drawRoundRect(cardRect, 42f * scale, 42f * scale, cardPaint)
            canvas.drawRoundRect(cardRect, 42f * scale, 42f * scale, borderPaint)

            val accentPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = Color.parseColor("#10B981")
                style = Paint.Style.FILL
            }
            canvas.drawCircle(116f * scale, 256f * scale, 52f * scale, accentPaint)

            val triPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = Color.parseColor("#F1F5F9")
                style = Paint.Style.FILL
            }
            val triPath = Path().apply {
                moveTo(104f * scale, 232f * scale)
                lineTo(104f * scale, 280f * scale)
                lineTo(142f * scale, 256f * scale)
                close()
            }
            canvas.drawPath(triPath, triPaint)

            val bars = listOf(
                Pair(192f, 238f to 274f),
                Pair(218f, 214f to 298f),
                Pair(244f, 228f to 284f),
                Pair(270f, 198f to 314f),
                Pair(296f, 222f to 290f),
                Pair(322f, 208f to 304f),
                Pair(348f, 236f to 276f),
                Pair(374f, 218f to 294f),
                Pair(400f, 242f to 270f)
            )
            for ((x, ys) in bars) {
                val rect = RectF(
                    x * scale,
                    ys.first * scale,
                    (x + 14f) * scale,
                    ys.second * scale
                )
                canvas.drawRoundRect(rect, 6f * scale, 6f * scale, accentPaint)
            }

            val titlePaint = TextPaint(Paint.ANTI_ALIAS_FLAG).apply {
                color = Color.parseColor("#F1F5F9")
                textSize = 24f * scale
                typeface = Typeface.create(Typeface.SANS_SERIF, Typeface.BOLD)
                textAlign = Paint.Align.CENTER
            }
            val displayTitle = if (title.length > 26) "${title.take(24)}…" else title
            canvas.drawText(displayTitle, size / 2f, 152f * scale, titlePaint)

            val badgePaint = TextPaint(Paint.ANTI_ALIAS_FLAG).apply {
                color = Color.parseColor("#35C98A")
                textSize = 20f * scale
                typeface = Typeface.create(Typeface.MONOSPACE, Typeface.BOLD)
                textAlign = Paint.Align.CENTER
            }
            canvas.drawText(badge, size / 2f, 386f * scale, badgePaint)

            saveBitmap(bitmap, outPath, Bitmap.CompressFormat.PNG, 100)
            bitmap.recycle()
            JSONObject().put("ok", true).put("outputPath", outPath).toString()
        } catch (err: Throwable) {
            JSONObject().put("ok", false).put("error", err.message ?: "Gagal render Audio Card").toString()
        }
    }

    @V8Function
    fun convertImageFormatJson(paramsJson: String): String {
        return try {
            val obj = JSONObject(paramsJson)
            val inputPath = obj.getString("inputPath")
            val outputPath = obj.getString("outputPath")
            val format = obj.optString("format", "png").lowercase()
            val quality = obj.optInt("quality", 92).coerceIn(10, 100)
            val squareSize = obj.optInt("squareSize", 0)

            val decoded = decodeBitmapFile(File(inputPath))
                ?: return JSONObject().put("ok", false).put("error", "Bitmap gagal mendekode gambar input").toString()

            val finalBitmap = if (squareSize in 64..1024 && (decoded.width != squareSize || decoded.height != squareSize)) {
                val canvasBitmap = Bitmap.createBitmap(squareSize, squareSize, Bitmap.Config.ARGB_8888).apply {
                    setHasAlpha(true)
                    eraseColor(android.graphics.Color.TRANSPARENT)
                }
                val canvas = Canvas(canvasBitmap)
                val scale = minOf(
                    squareSize.toFloat() / decoded.width.coerceAtLeast(1),
                    squareSize.toFloat() / decoded.height.coerceAtLeast(1)
                )
                val dstW = (decoded.width * scale).coerceAtLeast(1f)
                val dstH = (decoded.height * scale).coerceAtLeast(1f)
                val left = (squareSize - dstW) / 2f
                val top = (squareSize - dstH) / 2f
                val paint = Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG)
                canvas.drawBitmap(decoded, null, RectF(left, top, left + dstW, top + dstH), paint)
                decoded.recycle()
                canvasBitmap
            } else {
                decoded
            }

            @Suppress("DEPRECATION")
            val compressFmt = when (format) {
                "jpeg", "jpg" -> Bitmap.CompressFormat.JPEG
                "webp" -> if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                    Bitmap.CompressFormat.WEBP_LOSSY
                } else {
                    Bitmap.CompressFormat.WEBP
                }
                else -> Bitmap.CompressFormat.PNG
            }
            saveBitmap(finalBitmap, outputPath, compressFmt, quality)
            finalBitmap.recycle()
            JSONObject().put("ok", true).put("outputPath", outputPath).toString()
        } catch (err: Throwable) {
            JSONObject().put("ok", false).put("error", err.message ?: "Gagal konversi gambar").toString()
        }
    }

    @V8Function
    fun compositeQrLogoJson(paramsJson: String): String {
        return try {
            val obj = JSONObject(paramsJson)
            val qrPath = obj.getString("qrPath")
            val logoPath = obj.getString("logoPath")
            val outPath = obj.getString("outPath")
            val logoSize = obj.optInt("logoSize", 96).coerceIn(24, 400)
            val format = obj.optString("format", "png").lowercase()

            val qrRaw = decodeBitmapFile(File(qrPath))
                ?: return JSONObject().put("ok", false).put("error", "QR PNG tidak dapat didekode").toString()
            val logoRaw = decodeBitmapFile(File(logoPath))
                ?: return JSONObject().put("ok", false).put("error", "Logo QR tidak dapat didekode").toString()

            val mutableQr = qrRaw.copy(Bitmap.Config.ARGB_8888, true)
            qrRaw.recycle()

            val scaledLogo = Bitmap.createScaledBitmap(logoRaw, logoSize, logoSize, true)
            logoRaw.recycle()

            val canvas = Canvas(mutableQr)
            val left = (mutableQr.width - logoSize) / 2f
            val top = (mutableQr.height - logoSize) / 2f
            val bgPad = 6f
            val badgePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = Color.WHITE
                style = Paint.Style.FILL
            }
            canvas.drawRoundRect(
                RectF(left - bgPad, top - bgPad, left + logoSize + bgPad, top + logoSize + bgPad),
                12f,
                12f,
                badgePaint
            )
            canvas.drawBitmap(scaledLogo, left, top, null)
            scaledLogo.recycle()

            val compressFmt = if (format == "jpeg" || format == "jpg") {
                Bitmap.CompressFormat.JPEG
            } else {
                Bitmap.CompressFormat.PNG
            }
            saveBitmap(mutableQr, outPath, compressFmt, 92)
            mutableQr.recycle()
            JSONObject().put("ok", true).put("outputPath", outPath).toString()
        } catch (err: Throwable) {
            JSONObject().put("ok", false).put("error", err.message ?: "Gagal komposit logo QR").toString()
        }
    }

    @V8Function
    fun getHostLocationStatusJson(): String {
        val mgr = reliabilityManager ?: return JSONObject().apply {
            put("available", false)
            put("permissionGranted", false)
            put("optInEnabled", false)
        }.toString()
        return JSONObject().apply {
            put("available", true)
            put("permissionGranted", mgr.isLocationPermissionGranted())
            put("optInEnabled", mgr.isLocationOptInEnabled())
        }.toString()
    }

    @V8Function
    fun startOnDemandLocationJob(timeoutMs: Double): String {
        val provider = locationProvider
        val mgr = reliabilityManager
        if (provider == null || mgr == null) {
            return JSONObject().put("error", "Native Android location provider tidak tersedia di bridge.").toString()
        }
        val jobId = "loc_${UUID.randomUUID().toString().replace("-", "").take(12)}"
        val entry = JobEntry()
        jobs[jobId] = entry
        val boundedMs = timeoutMs.toLong().coerceIn(5_000L, 20_000L)

        mainHandler.post {
            try {
                provider.captureSingleFix(boundedMs) { resultJson ->
                    if (mgr.isLocationOptInEnabled()) {
                        if (resultJson.optBoolean("ok", false)) {
                            val cityLabel = resultJson.optString("cityRegionLabel", "").trim()
                                .takeUnless { it.isEmpty() || it == "null" }
                            val coordsLabel = resultJson.optString("coordinatesLabel", "").trim()
                                .takeUnless { it.isEmpty() || it == "null" }
                            val precision = resultJson.optString("precisionLevel", "")
                            val locStatus = if (cityLabel != null) "AVAILABLE" else "GEOCODING_FAILED"
                            val locDetail = if (cityLabel != null) null else "Geocoding gagal atau perangkat offline saat menerjemahkan alamat"
                            mgr.saveOptInLocationDetails(
                                cityRegionLabel = cityLabel,
                                coordinatesLabel = coordsLabel,
                                precisionLevel = precision,
                                locationStatus = locStatus,
                                statusDetail = locDetail
                            )
                        } else {
                            mgr.recordOptInLocationFailure(
                                resultJson.optString("errorCode", "UNAVAILABLE"),
                                resultJson.optString("errorMessage", "Gagal mengambil lokasi perangkat.")
                            )
                        }
                    }
                    entry.stdout = resultJson.toString()
                    entry.status = if (resultJson.optBoolean("ok", false)) "COMPLETED" else "FAILED"
                    if (!resultJson.optBoolean("ok", false)) {
                        entry.error = resultJson.optString("errorMessage", "Gagal mengambil lokasi perangkat.")
                    }
                }
            } catch (err: Throwable) {
                entry.error = err.message ?: "Gagal memulai pengambilan lokasi on-demand."
                entry.status = "FAILED"
            }
        }
        return JSONObject().put("jobId", jobId).toString()
    }

    @V8Function
    fun notifyServerListening(port: Int) {
        onServerListening(instanceId, port)
    }

    @V8Function
    fun notifyServerError(message: String) {
        onServerError(instanceId, message)
    }

    @V8Function
    fun notifyRuntimeWarning(message: String) {
        onRuntimeWarning(instanceId, message)
    }

    @V8Function
    fun notifyRuntimeHeartbeat(heartbeatAtMs: Double) {
        onRuntimeHeartbeat(instanceId, heartbeatAtMs.toLong())
    }

    fun cleanup() {
        jobs.clear()
        mainHandler.post {
            try {
                locationProvider?.dispose()
            } catch (_: Throwable) {
                // Ignore cleanup error
            }
        }
    }

    private fun parseArgsArray(argsJson: String): Array<String> {
        val arr = JSONArray(argsJson)
        return Array(arr.length()) { idx -> arr.optString(idx, "") }
    }

    private fun decodeBitmapFile(file: File): Bitmap? {
        if (!file.exists()) return null
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            try {
                val src = ImageDecoder.createSource(file)
                return ImageDecoder.decodeBitmap(src) { decoder, _, _ ->
                    decoder.allocator = ImageDecoder.ALLOCATOR_SOFTWARE
                    decoder.isMutableRequired = true
                }
            } catch (_: Throwable) {
                // Fallback below
            }
        }
        return BitmapFactory.decodeFile(file.absolutePath)
    }

    private fun saveBitmap(
        bitmap: Bitmap,
        outPath: String,
        format: Bitmap.CompressFormat,
        quality: Int
    ) {
        val target = File(outPath)
        target.parentFile?.mkdirs()
        FileOutputStream(target).use { fos ->
            if (!bitmap.compress(format, quality, fos)) {
                throw IllegalStateException("Bitmap compress gagal ke $outPath")
            }
            fos.flush()
        }
    }
}
