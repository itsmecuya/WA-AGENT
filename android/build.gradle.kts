plugins {
    // Android 17 (API 37) resmi didukung oleh AGP 9.1.1+ (rilis April 2026) dengan Gradle 9.3.1 dan JDK 17.
    // AGP 9.0+ menyertakan built-in Kotlin secara default (KGP 2.2.10), sehingga plugin
    // org.jetbrains.kotlin.android tidak lagi dideklarasikan terpisah.
    // Catatan: AGP 8.9.1 sebelumnya hanya mendukung maksimal compileSdk = 36, bukan 37.
    id("com.android.application") version "9.1.1" apply false
}
