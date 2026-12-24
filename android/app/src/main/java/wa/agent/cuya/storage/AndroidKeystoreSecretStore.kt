package wa.agent.cuya.storage

import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyPermanentlyInvalidatedException
import android.security.keystore.KeyProperties
import android.util.Base64
import android.util.Log
import java.io.File
import java.io.IOException
import java.security.KeyStore
import java.security.KeyStoreException
import java.security.ProviderException
import java.security.SecureRandom
import javax.crypto.AEADBadTagException
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

/**
 * Mengelola master key 256-bit untuk WA AGENT menggunakan Android Keystore (terisolasi dari Lite).
 */
class AndroidKeystoreSecretStore(private val storage: AppStorageLayout) {

    enum class KeystoreErrorCode {
        NONE,
        KEYSTORE_UNAVAILABLE,
        KEY_PERMANENTLY_INVALIDATED,
        WRAPPED_KEY_CORRUPTED,
        DECRYPT_FAILED,
        IO_ERROR
    }

    class KeystoreStorageException(
        val errorCode: KeystoreErrorCode,
        message: String,
        cause: Throwable? = null
    ) : IllegalStateException(message, cause)

    data class MasterKeyResolution(
        val ok: Boolean,
        val masterKeyBase64: String,
        val errorCode: KeystoreErrorCode,
        val diagnosticMessage: String?
    )

    private val wrappedKeyFile: File
        get() = File(storage.botDir, WRAPPED_KEY_FILENAME)

    @Synchronized
    fun resolveOrCreateMasterKey(): MasterKeyResolution {
        return try {
            val keyB64 = getOrCreateMasterKeyBase64()
            MasterKeyResolution(
                ok = true,
                masterKeyBase64 = keyB64,
                errorCode = KeystoreErrorCode.NONE,
                diagnosticMessage = null
            )
        } catch (err: KeystoreStorageException) {
            val cleanMsg = sanitizeDiagnostic(
                err.message,
                "Android Keystore WA AGENT gagal membuka master key."
            )
            Log.e(TAG, "Android Keystore master key failure [${err.errorCode}]: $cleanMsg")
            MasterKeyResolution(
                ok = false,
                masterKeyBase64 = "",
                errorCode = err.errorCode,
                diagnosticMessage = cleanMsg
            )
        } catch (err: Throwable) {
            val classified = classifyThrowable(
                err,
                "Android Keystore WA AGENT mengalami kegagalan tak terduga."
            )
            val cleanMsg = sanitizeDiagnostic(classified.message, "Android Keystore gagal.")
            Log.e(TAG, "Android Keystore unexpected failure [${classified.errorCode}]: $cleanMsg")
            MasterKeyResolution(
                ok = false,
                masterKeyBase64 = "",
                errorCode = classified.errorCode,
                diagnosticMessage = cleanMsg
            )
        }
    }

    @Synchronized
    fun getOrCreateMasterKeyBase64(): String {
        try {
            storage.ensureDirectories()
        } catch (err: Throwable) {
            throw classifyThrowable(err, "Direktori penyimpanan Android Keystore tidak dapat diakses.")
        }

        // CRITICAL: If wrappedKeyFile exists at all (even 0 bytes or truncated), NEVER silently
        // overwrite it with a freshly generated master key, or existing encrypted secrets are lost.
        if (wrappedKeyFile.exists()) {
            val existing = try {
                unwrapExistingKeyStrict()
            } catch (firstErr: KeystoreStorageException) {
                if (firstErr.errorCode == KeystoreErrorCode.KEYSTORE_UNAVAILABLE ||
                    firstErr.errorCode == KeystoreErrorCode.IO_ERROR
                ) {
                    unwrapExistingKeyStrict()
                } else {
                    throw firstErr
                }
            }
            return Base64.encodeToString(existing, Base64.NO_WRAP)
        }

        val fresh = ByteArray(MASTER_KEY_BYTES)
        SecureRandom().nextBytes(fresh)
        wrapAndPersist(fresh)
        return Base64.encodeToString(fresh, Base64.NO_WRAP)
    }

    private fun getOrCreateKeystoreKey(): SecretKey {
        return try {
            val ks = KeyStore.getInstance(ANDROID_KEYSTORE_PROVIDER).apply { load(null) }
            val existing = ks.getKey(KEY_ALIAS, null) as? SecretKey
            if (existing != null) return existing

            val keyGen = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, ANDROID_KEYSTORE_PROVIDER)
            val spec = KeyGenParameterSpec.Builder(
                KEY_ALIAS,
                KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT
            )
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .setKeySize(256)
                .setRandomizedEncryptionRequired(true)
                .build()
            keyGen.init(spec)
            keyGen.generateKey()
        } catch (err: Throwable) {
            throw classifyThrowable(err, "Android Keystore tidak dapat mengakses atau membuat kunci pembungkus.")
        }
    }

    private fun wrapAndPersist(rawKey: ByteArray) {
        try {
            val wrappingKey = getOrCreateKeystoreKey()
            val cipher = Cipher.getInstance(CIPHER_TRANSFORMATION)
            cipher.init(Cipher.ENCRYPT_MODE, wrappingKey)
            val iv = cipher.iv
            val ciphertext = cipher.doFinal(rawKey)

            val payload = ByteArray(1 + iv.size + ciphertext.size)
            payload[0] = iv.size.toByte()
            System.arraycopy(iv, 0, payload, 1, iv.size)
            System.arraycopy(ciphertext, 0, payload, 1 + iv.size, ciphertext.size)

            val tmp = File(storage.botDir, "$WRAPPED_KEY_FILENAME.tmp")
            tmp.writeBytes(payload)
            if (!tmp.renameTo(wrappedKeyFile)) {
                wrappedKeyFile.writeBytes(payload)
                tmp.delete()
            }
        } catch (err: KeystoreStorageException) {
            throw err
        } catch (err: Throwable) {
            throw classifyThrowable(err, "Gagal membungkus dan menyimpan master key Android Keystore.")
        }
    }

    private fun unwrapExistingKeyStrict(): ByteArray {
        val payload = try {
            wrappedKeyFile.readBytes()
        } catch (err: IOException) {
            throw KeystoreStorageException(
                KeystoreErrorCode.IO_ERROR,
                "Gagal membaca file master key terenkripsi pada penyimpanan aplikasi.",
                err
            )
        }
        if (payload.size < 16) {
            throw KeystoreStorageException(
                KeystoreErrorCode.WRAPPED_KEY_CORRUPTED,
                "File master key Android Keystore rusak atau terpotong; file tetap dipertahankan."
            )
        }
        val ivLen = payload[0].toInt() and 0xFF
        if (ivLen < 12 || payload.size <= 1 + ivLen + 16) {
            throw KeystoreStorageException(
                KeystoreErrorCode.WRAPPED_KEY_CORRUPTED,
                "Header file master key Android Keystore tidak valid; file tetap dipertahankan."
            )
        }
        val iv = payload.copyOfRange(1, 1 + ivLen)
        val ciphertext = payload.copyOfRange(1 + ivLen, payload.size)

        return try {
            val ks = KeyStore.getInstance(ANDROID_KEYSTORE_PROVIDER).apply { load(null) }
            val wrappingKey = ks.getKey(KEY_ALIAS, null) as? SecretKey
                ?: throw KeystoreStorageException(
                    KeystoreErrorCode.KEY_PERMANENTLY_INVALIDATED,
                    "Kunci pembungkus Android Keystore tidak ditemukan untuk master key yang tersimpan; file kunci tetap dipertahankan."
                )
            val cipher = Cipher.getInstance(CIPHER_TRANSFORMATION)
            cipher.init(Cipher.DECRYPT_MODE, wrappingKey, GCMParameterSpec(GCM_TAG_BITS, iv))
            val unwrapped = cipher.doFinal(ciphertext)
            if (unwrapped.size != MASTER_KEY_BYTES) {
                throw KeystoreStorageException(
                    KeystoreErrorCode.WRAPPED_KEY_CORRUPTED,
                    "Ukuran master key Android Keystore hasil dekripsi tidak valid; file kunci tetap dipertahankan."
                )
            }
            unwrapped
        } catch (err: KeystoreStorageException) {
            throw err
        } catch (err: Throwable) {
            throw classifyThrowable(
                err,
                "Android Keystore gagal membuka master key tersimpan; file kunci tetap dipertahankan."
            )
        }
    }

    private fun classifyThrowable(err: Throwable, fallbackMessage: String): KeystoreStorageException {
        if (err is KeystoreStorageException) return err
        if (err is KeyPermanentlyInvalidatedException) {
            return KeystoreStorageException(
                KeystoreErrorCode.KEY_PERMANENTLY_INVALIDATED,
                "Kunci Android Keystore tidak lagi valid akibat perubahan keamanan perangkat; file master key tetap dipertahankan.",
                err
            )
        }
        if (err is AEADBadTagException) {
            return KeystoreStorageException(
                KeystoreErrorCode.DECRYPT_FAILED,
                "Verifikasi integritas master key Android Keystore gagal (AEAD tag tidak cocok); file kunci tetap dipertahankan.",
                err
            )
        }
        if (err is IOException) {
            return KeystoreStorageException(
                KeystoreErrorCode.IO_ERROR,
                "Operasi I/O Android Keystore gagal.",
                err
            )
        }
        if (err is KeyStoreException || err is ProviderException) {
            return KeystoreStorageException(
                KeystoreErrorCode.KEYSTORE_UNAVAILABLE,
                "Layanan Android Keystore tidak tersedia atau menolak permintaan.",
                err
            )
        }
        return KeystoreStorageException(KeystoreErrorCode.KEYSTORE_UNAVAILABLE, fallbackMessage, err)
    }

    private fun sanitizeDiagnostic(raw: String?, fallback: String): String {
        val cleaned = (raw ?: "").trim().replace(Regex("\\s+"), " ")
        return if (cleaned.isBlank()) fallback else cleaned.take(220)
    }

    companion object {
        private const val TAG = "CoreKeystoreStore"
        private const val ANDROID_KEYSTORE_PROVIDER = "AndroidKeyStore"
        private const val KEY_ALIAS = "cuyara_core_master_wrap_v1"
        private const val WRAPPED_KEY_FILENAME = ".keystore_core_master.enc"
        private const val CIPHER_TRANSFORMATION = "AES/GCM/NoPadding"
        private const val GCM_TAG_BITS = 128
        private const val MASTER_KEY_BYTES = 32
    }
}
