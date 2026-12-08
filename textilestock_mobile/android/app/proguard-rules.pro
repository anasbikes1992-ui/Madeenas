# R8/ProGuard rules for the Madeena Tex release build.

# Flutter engine + embedding.
-keep class io.flutter.app.** { *; }
-keep class io.flutter.plugin.** { *; }
-keep class io.flutter.util.** { *; }
-keep class io.flutter.view.** { *; }
-keep class io.flutter.** { *; }
-keep class io.flutter.plugins.** { *; }

# Flutter's embedding references Play Core for deferred components (split
# installs). This app does not use them and does not depend on Play Core, so
# those references are unreachable — tell R8 not to fail on them.
-dontwarn com.google.android.play.core.**
-dontwarn io.flutter.embedding.engine.deferredcomponents.**
-dontwarn io.flutter.embedding.android.FlutterPlayStoreSplitApplication

# mobile_scanner (ML Kit barcode scanning). ML Kit loads model classes
# reflectively; without these the scanner fails only in release builds.
-keep class com.google.mlkit.** { *; }
-dontwarn com.google.mlkit.**

# flutter_secure_storage relies on androidx.security crypto.
-keep class androidx.security.crypto.** { *; }

# Keep annotations and generic signatures so reflection-based JSON handling
# keeps working after obfuscation.
-keepattributes *Annotation*
-keepattributes Signature
-keepattributes InnerClasses
-keepattributes EnclosingMethod

# Strip verbose logging from release builds.
-assumenosideeffects class android.util.Log {
    public static *** d(...);
    public static *** v(...);
}
