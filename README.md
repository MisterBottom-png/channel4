# Channel 4 — Local Conditions

> *“I was starting to think you’d forgotten the frequency.”*

Three stations tell you what’s happening in town. The fourth waits for you to answer.

Speak or type in your own words, in English or Russian. One night, you might stay up just to hear that voice again. Another night, you might turn the volume down the moment it says your name.

## Play on Android

The development build runs on Android 12 or later. Choose English or Russian,
then press **Start**. Tune to **04** to speak or type. Captions and typing work
offline without a microphone or a downloaded model.

See the [installation and first call guide](docs/PLAY.md) for a quick start.

## Start developing

Use JDK 17, Android SDK 36 and the checked-in Gradle wrapper. See
[build instructions](docs/BUILD.md) and [verification status](docs/BUILD-STATUS.md).
The [game brief](Channel-4-Game-Brief.md), [creative handoff](START-HERE.md)
and [acceptance procedures](docs/ACCEPTANCE.md) contain spoilers.

Run the original artwork and fixture check with Python 3.9 or newer.

```sh
python3 scripts/check_handoff.py
```

The JVM tests exercise the production rules. GitHub Actions also builds the
Android app, runs lint, checks the packaged resources and runs receiver tests.
The standard build requires no service credentials.

### Make a change

Create a branch from `main` for each change and open a pull request.
Include the checks you ran and identify any device tests still pending.
Keep signing keys, service credentials and player recordings out of Git.

For new art, follow the [art direction](art/ART-DIRECTION.md) and update
the [manifest](art/manifest.json) alongside the versioned PNG in
[art/masters](art/masters/).
