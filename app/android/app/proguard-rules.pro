# Add project specific ProGuard rules here.
# By default, the flags in this file are appended to flags specified
# in /usr/local/Cellar/android-sdk/24.3.3/tools/proguard/proguard-android.txt
# You can edit the include path and order by changing the proguardFiles
# directive in build.gradle.
#
# For more details, see
#   http://developer.android.com/guide/developing/tools/proguard.html

# react-native-reanimated
-keep class com.swmansion.reanimated.** { *; }
-keep class com.facebook.react.turbomodule.** { *; }

# Add any project specific keep options here:

# Crash hardening (v1.0.1): keep classes loaded by reflection / TurboModules.
# R8 minify is ON for release builds (app.json expo-build-properties +
# gradle.properties); these rules are mirrored in extraProguardRules so
# they survive `expo prebuild` regeneration in CI.
-keep class com.revenuecat.purchases.** { *; }
-keep class com.revenuecat.purchases.react.** { *; }
-keep class expo.modules.** { *; }
-keep class com.facebook.react.** { *; }
-keep class com.swmansion.rnscreens.** { *; }
-keep class com.th3rdwave.safeareacontext.** { *; }
-keep class com.reactnativecommunity.asyncstorage.** { *; }
