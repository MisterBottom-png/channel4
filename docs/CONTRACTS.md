# Channel 4 contracts

The Kotlin code in `rules/src/main/kotlin/bellwick/core` runs on a JVM. One `Radio`
owns the live call. Use `RoomStore.open(context)` in Android and `MemoryStore()`
for JVM tests. Both stores keep the same language-independent save.

## An example with captions only

```kotlin
val radio = Radio(BellwickEngine(), MemoryStore())
val opening = radio.connect(Lang.EN)
radio.complete(opening) // after the full caption has been shown
val offer = checkNotNull(radio.submit("The sea.", "turn-1"))
check(offer.proposal)
radio.complete(offer)
val agreement = checkNotNull(radio.submit("Yes. Right there.", "turn-2"))
check(agreement.agreed)
radio.complete(agreement)
check(radio.submit("Yes. Right there.", "turn-2") == null)
val transit = radio.tune(Station.TRANSIT)
check(radio.state.value.save.panorama == "bellwick_dry")
radio.complete(transit)
check(radio.state.value.save.panorama == "bellwick_coast")
check(radio.undo())
check(radio.state.value.save.panorama == "bellwick_dry")
```

## Receiver lifecycle

- `connect(lang)` opens a new call at the desk. Use it again for a new conversation.
  `pause()` invalidates callbacks and offers. `resume(lang)` returns to the same call and station in the selected language.
  `tune(station)` and `switchLanguage(lang)` invalidate the prior readback.
- For typing or recording, `interrupt()` cancels a pending transmission. A completed
  readback remains valid for the next answer. For a final speech result pass `spoken = true`. The current call can use
  `correct(turnId)` to reverse that recognition and remove its note and art.
  The retry receipt survives. Then use `interrupt(dropOffer = true)` to revoke
  even a completed proposal. Obtain `val input = radio.capture()`
  **after** interrupting. Pass `input` to `submit(text, turnId, input)` once
  transcription is final. A correction starts a new typed turn. A null result means stale, duplicate
  or unavailable. Never submit partial or cancelled audio. Use opaque turn IDs.
- The receiver collects `radio.state` and presents `Broadcast.line.text(lang)`.
  Only `improvise` permits replacing the authored fallback with validated local
  dialogue. Keep drafts and recent exchanges outside the save. Discard local
  conversation context on a new call, undo, correction, forget or reset.
- Check `isCurrent(broadcast)` before launching speech and after any delay.
  Give proposals two clicks, agreements one chime and `pencil` lines a pencil cue.
  Call `complete(broadcast)` only **after** speech finishes, or after the entire
  caption has been presented in caption-only mode. Interruption invalidates this
  callback. A completed `replay()` can finish the first delivery of a missed report. It never
  duplicates effects or reactivates an interrupted offer.
- Render the log from `save.events` and `event.agreement.log`. Use `save.isRevealed(event)`
  before showing event illustrations. Use `save.panorama` for the latest reported
  location, `save.art` for unlocked assets and `state.canUndo` for undo availability.
  Notes use `remember(turnId, text)` with explicit approval. The same turn ID replaces
  an existing note. `forget(turnId)` removes one. `reset()` clears the save and ends the call.

## Rules and persistence

`GameEngine` receives only a `Story` and the current `Turn` with its eligible
`Offer`. Content uses `Line(id, en, ru)` plus stable change, target, event and
art IDs. Return a `Proposal` to open a fresh readback. The engine classifies the
entire next utterance. Only an `ACCEPT` with an eligible offer and an authored
`Agreement` may change public facts. The engine tags subsequent dependent notes
and art through `Decision.dependent` or `Scene.dependent`. Its `undo` hook removes
further story-specific dependencies after the common field changes are reversed.

The saved world revision increases on agreement and undo. A separate save sequence
serializes every write. Pending bulletins are derived from events and completed
station reports. The event, relationship, log, reversible changes, station queue
and turn receipt commit together. Retain the receipt even after undo. Neither the
microphone, live offer, current language nor unfinished callbacks survive relaunch.

## Android integration

`bellwick.Receiver` and `Controls` in `Receiver.kt` carry the front panel state
and input gestures. `Desk` coordinates those controls with the core and the ports in
`Ports.kt`. A `Voice` produces final text from a held recording, plays cues and
reports whether playback finished. A `Dialogue` receives an ephemeral
`Conversation` for eligible chat. Its validated result can replace spoken words
only. Neither adapter has a reference to the save store. Each `Broadcast` carries
its call, revision, station and language for the playback check.

`RoomStore` writes one serialized world row with a sequence number and a separate
table of opaque turn IDs. Version 2 adds an optional dependency to those IDs. The
upgrade keeps the old rows and backfills links from existing events and notes.
There is no destructive fallback. The Robolectric suite creates an actual SQLite
file from the exported v1 schema, migrates it, reopens it and exercises undo.
It also forces a write to fail between inserting the receipt and replacing the
world. Both tables must roll back.

Run the focused checks from the repository root with the Android SDK configured.

```sh
./gradlew :rules:test --tests 'bellwick.core.*'
./gradlew :app:testDebugUnitTest --tests 'bellwick.store.*'
```
