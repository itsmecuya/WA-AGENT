# Pertahankan atribut anotasi & metadata diagnosa stack trace untuk WebView @JavascriptInterface, JNI, dan Javet @V8Function
-keepattributes JavascriptInterface,*Annotation*,Signature,InnerClasses,EnclosingMethod,SourceFile,LineNumberTable

# Kontrak WebView @JavascriptInterface untuk WA AGENT
-keepclassmembers class wa.agent.cuya.bridge.AndroidBotBridgeHost {
    @android.webkit.JavascriptInterface <methods>;
}
-keepclassmembers class wa.agent.cuya.bridge.SystemReliabilityBridge {
    @android.webkit.JavascriptInterface <methods>;
}

# Bridge Embedded Node.js (Javet) @V8Function / @V8Property & callback native Android
-keep class wa.agent.cuya.runtime.AndroidNativeMediaBridge {
    @com.caoccao.javet.annotations.V8Function <methods>;
    @com.caoccao.javet.annotations.V8Property <methods>;
}

# Komponen Android Manifest eksplisit agar aman saat R8 diaktifkan setelah uji APK/device
-keep class wa.agent.cuya.MainActivity { *; }
-keep class wa.agent.cuya.service.BotForegroundService { *; }
-keep class wa.agent.cuya.service.BootCompletedReceiver { *; }
-keep class wa.agent.cuya.service.StudentAlarmReceiver { *; }

# Pertahankan kelas JNI Javet & FFmpegKit agar refleksi / native lookup tidak terpangkas oleh R8
-keep class com.caoccao.javet.** { *; }
-dontwarn com.caoccao.javet.**
-keep class com.arthenica.ffmpegkit.** { *; }
-dontwarn com.arthenica.ffmpegkit.**
