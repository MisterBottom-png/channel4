# Channel 4 — Local Conditions

> *“I was starting to think you’d forgotten the frequency.”*

Three stations tell you what’s happening in town. The fourth waits for you to answer.

Speak or type in your own words, in English or Russian. One night, you might stay up just to hear that voice again. Another night, you might turn the volume down the moment it says your name.

## Project status

**Pre-production · Android**

The first game brief is complete. There’s no playable build in this repository yet.

## Start developing

Read the [game brief](Channel-4-Game-Brief.md) for the story and rules, then
follow the [implementation plan](START-HERE.md). Both contain spoilers.

The first development milestone is a portrait Android receiver and a pure
Kotlin rules engine. Start with a typed conversation on channel 04. Verify
that a question, a conditional reply or a repeated turn cannot accidentally
change the town. Use the [English and Russian cases](tests/turns.json) as
inputs for engine tests as the engine takes shape.

### Check the project files

Run these commands with Git and Python 3.9 or newer. No Android SDK, API
keys or Python packages are needed for this check.

```sh
git clone https://github.com/MisterBottom-png/channel4.git
cd channel4
python3 scripts/check_handoff.py
```

GitHub Actions runs the same check on pushes and pull requests. It verifies
artwork checksums, dimensions, references and illustration captions, then
checks the dialogue fixtures for consistency. Gameplay and device testing
will require the Android implementation.

### Make a change

Create a branch from `main` for each change and open a pull request.
Include the checks you ran and identify any device tests still pending.
Keep signing keys, service credentials and player recordings out of Git.

For new art, follow the [art direction](art/ART-DIRECTION.md) and update
the [manifest](art/manifest.json) alongside the versioned PNG in
[art/masters](art/masters/).
