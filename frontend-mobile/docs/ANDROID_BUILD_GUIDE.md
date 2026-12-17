# Android Build Guide

1. **EAS Cloud Preview Build (Recommended for Managed Expo)**:
   - Profile: `eas.json` -> `build.preview` (`distribution: "internal"`, `developmentClient: false`, `android.buildType: "apk"`).
   - Commands: `npx eas-cli@latest login`, then `npx eas-cli@latest build --platform android --profile preview`.
2. **Local Prebuild Alternative (Requires Android SDK + Gradle)**:
   - Install Android Studio / Android SDK (`ANDROID_HOME`), run `npx expo prebuild --platform android`, and build `./gradlew assembleRelease` inside `android/`.
3. **Metro Verification**: `npx expo export --platform android --output-dir .expo-verify-dist` verifies JS/Hermes bundling (`5.9 MB` `.hbc`, `92` assets).
