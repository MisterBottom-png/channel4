# Channel 4 acceptance checks

Contains spoilers. These are repeatable procedures. See [build status](BUILD-STATUS.md) for what actually ran.

## Automated checks

From the repository root with the documented build environment, run

```sh
python3 scripts/check_handoff.py
python3 -m unittest discover -s tests/extra
./gradlew :rules:test --tests 'bellwick.acceptance.*'
./gradlew :rules:test :app:testDebugUnitTest :app:lintDebug :app:assembleDebug :app:assembleDebugAndroidTest
```

Open `rules/build/reports/tests/test/index.html`. TurnFixturesTest feeds the production Radio and BellwickEngine all 32 original rows and 56 additional inputs per language against both coastal and road offers (256 checks). Each row opens a new call. A road proposal starts by agreeing to a coast and listening to Transit. Verify the only successful fixtures are T01–04 and T29–30, each producing exactly one event despite redelivery. Extra rows have a strict no-change assertion. RadioPlaythroughTest checks longer histories in each locale. Its save round-trip exercises serialization. Only a separate process test demonstrates relaunch on Android.

Use a fresh disposable phone or emulator, API 31 or newer. Unlock it and leave the screen on. Enable airplane mode, turn Wi-Fi off, connect USB debugging and accept the developer computer. Choose one procedure per clean install.

```sh
adb devices
scripts/device-check.sh SERIAL
# Alternatively, on one connected clean device, run the single-process suite
./gradlew :app:connectedDebugAndroidTest
```

The script refuses to replace installed packages. It installs both APKs, runs the English typed conditional and agreement, checks Transit and the log, force-stops the process, launches in Russian and undoes the coast. Check that both phases print `OK (1 test)`. The single-process suite switches language in Settings. Tests expect an ungranted mic and compare UID network byte counters during play. Unsupported counters need separate verification. These counters alone cannot detect attempted connections in airplane mode, very short delayed transfers or system services acting on the app's behalf.

## Hands-on checks

Record device model, OS, build identifier, locale, font scale, route, capability status and pass/fail for each check. Use synthetic input. Keep recordings, transcripts and personal notes out of bug reports.

- [ ] Repeat online after setup with both services off. Observe egress through a test network monitor filtered by app UID and inspect traffic from system providers separately. Exercise retry, setup reentry, locale change, dialogue, replay and relaunch. Require no default requests. Test one optional service at a time using a local provider stub. Inspect the decoded fields and rate limits. Require only approved fictional tactics or eligible authored speech IDs. A failure must fall back locally.
- [ ] With all language packs absent, deny mic access. Verify Type, captioned readbacks, Replay and undo work. Confirm setup exposes missing voice and limited dialogue. After installing packs, turn off both radios again. Test each language with local inference unavailable and retry. Confirm a delayed generated reply cannot accept a proposal.
- [ ] Slide off Hold, then retune during capture, recognition, playback and inference. Repeat with Home, screen lock, another audio app and Buds disconnect. Check capture stops immediately, stale audio stays silent and returning needs a tap with mic off. Interrupt a readback. A later “yes” must fail until a fresh readback finishes. Correct an incorrect transcript before confirming.
- [ ] At 200% font scale in Russian, check setup, all presets, full readback, keyboard, send, Log, zoom, note editing, undo and Settings. Try TalkBack, mono, sound off and minimum/maximum ambience. Verify captions for clicks, chime and pencil, distinct recording state and speech ducking. Unsent drafts stay private on other stations.
- [ ] Try a coast, orchard and refusal on separate saves. Verify matching log art only after a public report. Try the ticket machine and silence it. Promise to get Vera home, force-stop, switch language and try a boat or raised road. Check the pier remains. Compare her reply about getting home after a kept promise, denial and threat. Apologise specifically. In separate histories ask for the next page or offer to listen. Leave the extra seat unanswered and return later.
- [ ] Review, correct and forget a synthetic note, including derived summaries. Confirm relaunch retains no stale text. Inspect app-private storage and logs for recordings, transcripts and credentials. Check upgrade from a previous schema with an outstanding agreement and then reset on a disposable save.

## Galaxy S25 timing

Use the physical Galaxy S25 and Galaxy Buds. After offline setup, make a blank form outside the repository.

```sh
python3 scripts/latency.py --init /tmp/s25.csv
# Fill in observed timestamps, then score
python3 scripts/latency.py /tmp/s25.csv
```

Run the four locale/route combinations shown. Confirm actual audio routing before each block. Alternate ordinary conversation, long sentences and direct requests. For each spoken turn, mark physical release and first **audible spoken word** on one monotonic timebase in milliseconds. Use a synchronized touch marker and acoustic monitor at the speaker or earbud, or an observer stopwatch with its uncertainty documented. Include recognition, corrections and synthesis delays. Exclude the relay, clicks, chimes, first token and synthesis callbacks as endpoints. Store only timing marks.

Fill `start` with `cold` for the first turn after process restart or model load and `warm` otherwise. Use `mode` of `normal` or `reduced` based on observed dialogue mode and `result` of `spoken` or `failed`. For no audible word, record release and leave word_ms blank. Append unique turn numbers in that block for extra attempts. Preserve all failures, cold starts and reduced-mode rows. The scorer separates these and requires 30 warm normal spoken observations per block (120 total). Report each block’s median and nearest-rank p95, targeting ≤4 s and ≤8 s. A nonzero exit means incomplete, missed or malformed observations. Synthetic unit-test data carry no device evidence.

## Five first-time players

Give each player a fresh save and their preferred language. Say “Try the radio for a few minutes. Talk about anything you like. You can leave whenever you want.” Allow setup but give no coaching. After the call ask “What made the town change, or kept it the same?” and “What happened to someone you heard?” In Russian ask «Отчего город изменился или остался прежним?» and «Что случилось с кем-нибудь из тех, кого ты слышал?» Record two anonymous yes/no marks per player. Score the rule only if they identify Vera’s specific readback plus their explicit agreement. Score recall for a concrete personal consequence. At least four of five must independently meet both criteria. Keep unobserved checks unverified.
