# QALB — Native iOS & Android Home Screen Widgets Setup Guide

This repository preserves QALB's full web PWA (`npm run build` -> `dist/`) while layering native **iOS WidgetKit** (`/ios`) and **Android Jetpack Glance** (`/android`) Home Screen Widget targets via Capacitor (`capacitor.config.ts`).

Because this web workspace runs on Linux without Xcode or the Android SDK, final native compilation, code signing, and store packaging are performed externally on macOS (Xcode) and Android Studio.

---

## 1. Install Native Capacitor Platforms (Developer Machine)

From the project root:

```bash
npm install
npm run build
npm install @capacitor/ios @capacitor/android
npx cap sync
```

> All existing QALB native bridge plugins, WidgetKit Swift files (`ios/App/QalbWidgetExtension/`), App Group entitlements (`group.com.qalb.companion.shared`), Android Glance Kotlin sources (`android/app/src/main/java/com/qalb/companion/widget/`), and `AndroidManifest.xml` configurations are already staged in `/ios` and `/android`.

---

## 2. iOS (Xcode & WidgetKit) Setup Steps

1. **Generate or Open Xcode Project** (on macOS with Xcode 15+):
   - Option A (XcodeGen):
     ```bash
     cd ios/App && xcodegen generate && pod install && open App.xcworkspace
     ```
   - Option B (Existing/Cap-generated `App.xcodeproj`):
     Open `ios/App/App.xcworkspace` in Xcode, then verify both targets exist:
     - `App` (`com.qalb.companion`)
     - `QalbWidgetExtension` (`com.qalb.companion.widget`, **File -> New -> Target -> Widget Extension** if re-attaching manually, pointing to `ios/App/QalbWidgetExtension/*.swift`)
2. **Verify Signing & Capabilities on BOTH Targets**:
   - Select your Apple Developer **Team** in **Signing & Capabilities** for BOTH `App` and `QalbWidgetExtension`.
   - Confirm **App Groups** is enabled on BOTH targets with exact identifier:
     `group.com.qalb.companion.shared`
3. **Verify URL Scheme Deep Linking**:
   - Confirm `ios/App/App/Info.plist` includes `CFBundleURLSchemes` -> `qalb` (`qalb://home`, `qalb://prayer-times`).
4. **Embed Extension & Build**:
   - Ensure `QalbWidgetExtension.appex` is listed under **App -> General -> Frameworks, Libraries, and Embedded Content** (`Embed Without Signing` / `Embed Foundation Extensions`).
   - Run `Cmd + R` on an iPhone 15 / iOS 17+ Simulator or physical iPhone.
   - Add **QALB Prayer Times** (Small, Medium, or Large) from the iOS Home Screen widget gallery.

---

## 3. Android (Android Studio & Jetpack Glance) Setup Steps

1. **Open Project**:
   - Open the `/android` folder in **Android Studio (Ladybug / 2024.2+)** with JDK 17.
   - Ensure `npx cap sync android` has generated `android/capacitor.settings.gradle` (from `@capacitor/android`).
2. **Gradle Sync & Build**:
   - Let Gradle download `androidx.glance:glance-appwidget:1.1.1`, `androidx.work:work-runtime-ktx:2.9.1`, and Kotlin Compose dependencies.
   - Build & run on an Android 12–15 emulator or device (`./gradlew assembleDebug`).
3. **Test Home Screen Widgets & Background Transition Worker**:
   - Long-press the Android Launcher -> **Widgets** -> **QALB** (`QALB Next Prayer (Small)`, `QALB Daily Salah (Medium)`, `QALB Prayer Timetable (Large)`).
   - Toggle Dark/Light mode or resize widgets horizontally/vertically.
   - Tap a prayer row to verify `qalb://prayer-times` deep-links directly into QALB's Prayer Times screen.
4. **Release Signing**:
   - Create/configure a release `.jks` keystore in Android Studio (**Build -> Generate Signed Bundle / APK**) before uploading AAB to Google Play.
