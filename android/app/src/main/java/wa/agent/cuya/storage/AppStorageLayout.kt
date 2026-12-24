package wa.agent.cuya.storage

import android.content.Context
import java.io.File

/**
 * Manajemen struktur penyimpanan internal on-device independen untuk WA AGENT (wa.agent.cuya).
 * Terpisah total dari penyimpanan CUYARA Lite (com.cuyara.lite) dan tidak pernah membaca session Lite.
 */
class AppStorageLayout(context: Context) {

    val filesRoot: File = context.filesDir
    val cacheRoot: File = context.cacheDir

    // Direktori sesi auth Baileys (/data/user/0/wa.agent.cuya/files/auth_info_baileys)
    val authDir: File = File(filesRoot, "auth_info_baileys")

    // Direktori runtime bot & konfigurasi (/data/user/0/wa.agent.cuya/files/core_bot)
    val botDir: File = File(filesRoot, "core_bot")
    val configFile: File = File(botDir, "config.json")
    val contactsCacheFile: File = File(botDir, "contacts.json")
    val extractedRuntimeDir: File = File(botDir, "runtime")
    val extractedBotRuntimeDir: File = File(extractedRuntimeDir, "bot-runtime")
    val extractedWebDir: File = File(extractedRuntimeDir, "web")

    // Direktori persisten Multi-Bot, vault & auth Baileys milik Embedded Node.js (core_data)
    val botDataDir: File = File(filesRoot, "core_data")

    // Direktori temp khusus Embedded Node.js (os.tmpdir() diarahkan ke sini karena /data/local/tmp terkunci)
    val nodeTempDir: File = File(cacheRoot, "node_tmp")

    // Direktori unduhan media status & view-once (/data/user/0/wa.agent.cuya/files/core_downloads)
    val downloadsDir: File = File(filesRoot, "core_downloads")
    val statusMediaDir: File = File(downloadsDir, "status")
    val viewOnceMediaDir: File = File(downloadsDir, "viewonce")
    val capturedMediaIndexFile: File = File(downloadsDir, "index.json")

    // Direktori sementara transfer media #poststory dari WebView
    val postStoryTempCacheDir: File = File(cacheRoot, "post_story_temp")

    fun runtimeBundleFile(): File = File(extractedBotRuntimeDir, "server-bundle.cjs")

    fun ensureDirectories() {
        listOf(
            authDir,
            botDir,
            extractedRuntimeDir,
            extractedBotRuntimeDir,
            extractedWebDir,
            botDataDir,
            nodeTempDir,
            statusMediaDir,
            viewOnceMediaDir,
            postStoryTempCacheDir
        ).forEach { dir ->
            if (!dir.exists()) {
                dir.mkdirs()
            }
        }
    }

    private fun isCredsFilePopulated(file: File): Boolean {
        if (!file.exists() || !file.isFile || file.length() <= 2L) return false
        return try {
            val raw = file.readText(Charsets.UTF_8).trim()
            if (raw.isEmpty()) return false
            val obj = org.json.JSONObject(raw)
            val registered = obj.optBoolean("registered", false)
            val meObj = obj.optJSONObject("me")
            val hasMeId = meObj != null && meObj.optString("id", "").isNotBlank()
            val hasAccount = obj.optJSONObject("account") != null
            val sigIds = obj.optJSONArray("signalIdentities")
            val hasSignalIdentities = sigIds != null && sigIds.length() > 0
            hasMeId && (registered || hasAccount || hasSignalIdentities)
        } catch (_: Throwable) {
            false
        }
    }

    private fun isSessionMetaRegistered(authFolder: File): Boolean {
        val metaFile = File(authFolder, "session-meta.json")
        if (!metaFile.exists() || !metaFile.isFile || metaFile.length() <= 2L) return false
        return try {
            val obj = org.json.JSONObject(metaFile.readText(Charsets.UTF_8))
            obj.optBoolean("registered", false) &&
                (File(authFolder, "creds.json").exists() || File(authFolder, "creds.json.bak").exists())
        } catch (_: Throwable) {
            false
        }
    }

    private fun hasValidCredsPair(authFolder: File): Boolean {
        return isCredsFilePopulated(File(authFolder, "creds.json")) ||
            isCredsFilePopulated(File(authFolder, "creds.json.bak")) ||
            isSessionMetaRegistered(authFolder)
    }

    fun hasSavedAuthSession(): Boolean {
        if (hasValidCredsPair(authDir)) return true
        if (hasValidCredsPair(File(botDataDir, "auth_info_baileys"))) return true

        val sessionsDir = File(botDataDir, "sessions")
        if (sessionsDir.exists() && sessionsDir.isDirectory) {
            for (child in sessionsDir.listFiles() ?: emptyArray()) {
                if (child.isDirectory && hasValidCredsPair(File(child, "auth_info_baileys"))) {
                    return true
                }
            }
        }

        val botsDir = File(botDataDir, "bots")
        if (botsDir.exists() && botsDir.isDirectory) {
            for (child in botsDir.listFiles() ?: emptyArray()) {
                if (child.isDirectory && hasValidCredsPair(File(child, "auth_info_baileys"))) {
                    return true
                }
            }
        }

        val usersDir = File(botDataDir, "users")
        if (usersDir.exists() && usersDir.isDirectory) {
            for (userDir in usersDir.listFiles() ?: emptyArray()) {
                if (!userDir.isDirectory) continue
                val userBots = File(userDir, "bots")
                if (userBots.exists() && userBots.isDirectory) {
                    for (botDir in userBots.listFiles() ?: emptyArray()) {
                        if (botDir.isDirectory && hasValidCredsPair(File(botDir, "auth_info_baileys"))) {
                            return true
                        }
                    }
                }
            }
        }
        return false
    }

    companion object {
        private val SCOPED_ID_REGEX = Regex("^[a-zA-Z0-9_-]{1,64}$")
    }

    fun isValidScopedId(id: String): Boolean = SCOPED_ID_REGEX.matches(id)

    private fun isSafeChildOrEqual(root: File, target: File): Boolean {
        return try {
            val rootPath = root.canonicalFile.toPath()
            val targetPath = target.canonicalFile.toPath()
            targetPath == rootPath || targetPath.startsWith(rootPath)
        } catch (_: Throwable) {
            false
        }
    }

    private fun wipeBotDirectoryAuthArtifacts(botRoot: File): Boolean {
        if (!botRoot.exists() || !botRoot.isDirectory) return true
        if (!isSafeChildOrEqual(filesRoot, botRoot)) return false
        var allOk = true

        val directAuth = File(botRoot, "auth_info_baileys")
        if (directAuth.exists()) {
            allOk = directAuth.deleteRecursively() && allOk
        }

        val nestedSessions = File(botRoot, "sessions")
        if (nestedSessions.exists() && nestedSessions.isDirectory) {
            for (child in nestedSessions.listFiles() ?: emptyArray()) {
                if (!child.isDirectory) continue
                val childAuth = File(child, "auth_info_baileys")
                if (childAuth.exists()) {
                    allOk = childAuth.deleteRecursively() && allOk
                }
                for (sub in child.listFiles() ?: emptyArray()) {
                    if (sub.isFile && sub.name.startsWith("session-") && sub.name.endsWith(".lock")) {
                        allOk = sub.delete() && allOk
                    }
                }
            }
        }

        for (entry in botRoot.listFiles() ?: emptyArray()) {
            if (entry.isFile && entry.name.startsWith("session-") && entry.name.endsWith(".lock")) {
                allOk = entry.delete() && allOk
            }
        }
        return allOk
    }

    fun deleteBotAuthSession(botId: String, ownerUserId: String = "admin"): Boolean {
        if (!isValidScopedId(botId) || !isValidScopedId(ownerUserId)) {
            return false
        }
        var allOk = true
        val targetRoot = when {
            ownerUserId == "admin" && botId == "default" -> {
                if (authDir.exists()) {
                    allOk = authDir.deleteRecursively() && allOk
                }
                authDir.mkdirs()
                botDataDir
            }
            ownerUserId == "admin" -> File(File(botDataDir, "bots"), botId)
            else -> File(File(File(File(botDataDir, "users"), ownerUserId), "bots"), botId)
        }
        if (!isSafeChildOrEqual(filesRoot, targetRoot)) {
            return false
        }
        allOk = wipeBotDirectoryAuthArtifacts(targetRoot) && allOk
        return allOk
    }

    fun deleteAuthSession(): Boolean {
        var allOk = true
        if (authDir.exists()) {
            allOk = authDir.deleteRecursively() && allOk
        }
        if (!authDir.exists()) {
            allOk = authDir.mkdirs() && allOk
        }

        // Wipe default core_data auth, sessions/*, and session-*.lock files (without touching global-config/bots/users/owner-lock)
        allOk = wipeBotDirectoryAuthArtifacts(botDataDir) && allOk

        // Wipe multi-bot sessions under core_data/bots/<botId>/
        val botsDir = File(botDataDir, "bots")
        if (botsDir.exists() && botsDir.isDirectory) {
            for (botChild in botsDir.listFiles() ?: emptyArray()) {
                if (botChild.isDirectory) {
                    allOk = wipeBotDirectoryAuthArtifacts(botChild) && allOk
                }
            }
        }

        // Wipe multi-tenant bot sessions under core_data/users/<userId>/bots/<botId>/
        val usersDir = File(botDataDir, "users")
        if (usersDir.exists() && usersDir.isDirectory) {
            for (userChild in usersDir.listFiles() ?: emptyArray()) {
                if (!userChild.isDirectory) continue
                val userBotsDir = File(userChild, "bots")
                if (userBotsDir.exists() && userBotsDir.isDirectory) {
                    for (botChild in userBotsDir.listFiles() ?: emptyArray()) {
                        if (botChild.isDirectory) {
                            allOk = wipeBotDirectoryAuthArtifacts(botChild) && allOk
                        }
                    }
                }
            }
        }

        return allOk && !hasSavedAuthSession()
    }
}
