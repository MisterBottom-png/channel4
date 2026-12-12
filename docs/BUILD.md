# Building Channel 4

From the repository root, use a 64-bit JDK 17, Android SDK command-line tools and Python 3.10 or later. Set `JAVA_HOME` and `ANDROID_HOME` to those installations. The initial build downloads Gradle, AndroidX, Kotlin, ML Kit and Robolectric artifacts. No keys or account are required. The Gradle 8.13 distribution is pinned by SHA-256 in the wrapper. On Windows use `gradlew.bat`.

```sh
export PATH="$ANDROID_HOME/cmdline-tools/latest/bin:$ANDROID_HOME/platform-tools:$PATH"
sdkmanager 'platforms;android-36' 'build-tools;35.0.0' 'platform-tools'
python3 scripts/check_handoff.py
python3 -m unittest discover -s tests/extra -v
python3 -m unittest discover -s server -v
./gradlew :rules:test :app:testDebugUnitTest :app:lintDebug :app:assembleDebug :app:assembleDebugAndroidTest
python3 scripts/check_apk.py
```

The Python server tests open loopback sockets to a local stub. They never call a paid provider. The Android Gradle plugin is 8.11.1. The minimum, target and compile API levels are 31, 36 and 36. If only the rules are needed, run `./gradlew :rules:test` with the JDK. After priming the Gradle cache the rules suite also runs with `--offline`.

## Outputs

| File or directory | Purpose |
| --- | --- |
| `app/build/outputs/apk/debug/app-debug.apk` | Development installation, signed with the builder's debug key |
| `app/build/outputs/apk/androidTest/debug/app-debug-androidTest.apk` | Instrumentation package for a test device |
| `rules/build/reports/tests/test/index.html` | Rules, consent fixtures, playthroughs and repair matrix |
| `app/build/reports/tests/testDebugUnitTest/index.html` | Room, receiver, dialogue and audio checks |
| `app/build/reports/receiver/` | Native-rendered Compose screenshots from Robolectric API 35 |
| `app/build/reports/lint-results-debug.html` | Android lint findings |

The APK checker verifies the signature, permission allowlist, backup and cleartext flags, packaged art and mono cues, then prints the SHA-256. A different debug signing key changes the APK hash. Never add keys, APKs or local settings to Git. For installation and the first call see [Play](PLAY.md).

## Installed receiver

On an unlocked, freshly provisioned test device or emulator, enable airplane mode and leave USB debugging connected. Replace `SERIAL` below with its identifier. The script refuses to overwrite a save. It runs the English and Russian phases in different processes. For a single-process test on a separate clean installation, run `./gradlew :app:connectedDebugAndroidTest`.

```sh
adb devices
scripts/device-check.sh SERIAL
```

The [acceptance procedures](ACCEPTANCE.md) include the 120-turn acoustic latency protocol and five-player check. They contain story details. The [build log](BUILD-STATUS.md) distinguishes checks already run from those still requiring hardware.

## Where to work

- [Contracts](CONTRACTS.md) describe turn identity, readbacks, correction, Room, undo and playback. [Situations](SITUATIONS.md) lists triggers, callbacks and repairs. [Glossary](GLOSSARY.md) records bilingual terms.
- [Art](ART.md) covers the PNG masters, image-generation provenance and WebP conversion. [Audio](AUDIO.md) covers local speech support and original sound generation. Prebuilt resources ship with the project.
- [Dialogue](DIALOGUE.md) documents AICore readiness, languages, prompt boundaries and the two optional services. Leave `bellwickServiceOrigin` unset for the standard offline package. Only a separate build with a private HTTPS origin has Internet permission. Each service also requires explicit player opt-in and separate server activation.

The original handoff workflow and the Android checks run separately in GitHub Actions. A pull request should describe the change, tested devices and remaining checks. Work in a branch and keep publication, deployment and paid service activation separate.
