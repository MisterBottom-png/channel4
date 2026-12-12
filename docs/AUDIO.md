# Channel 4 audio

## Source and rights

All nine WAVs in `app/src/main/res/raw` are original procedural recordings created for this game. The source is [scripts/sound.py](../scripts/sound.py). It uses seeded noise, filtered friction and damped sine oscillators. There are no borrowed samples, commercial loops, recorded actors or redistributed voice models. Run `python3 scripts/sound.py` from the repository root to regenerate them using the Python standard library. The generated masters double as the offline game assets.

| File stem | Time | Purpose |
| --- | ---: | --- |
| relay | 190 ms | Contact rebound and short squelch on send |
| clicks | 280 ms | Two pitched leaf switches 152 ms apart before an offer |
| chime | 1.02 s | Paired glass resonances for an agreement |
| weather, transit, notices, desk | 450 ms each | Rising, descending, repeated and low two-note station IDs |
| pencil | 1.42 s | Slowing wooden roll, a beat of silence and a bounce |
| radiator | 16 s | Loop of circulating water, mains hum and expansion ticks |

The assets are mono signed PCM16 at 24 kHz. SoundPool preloads them and plays equal gains on both channels. The ambience slider controls only the radiator. Speech reduces its gain to 24% of the selected level, and the microphone cuts it completely. The master switch silences all playback.

## Setup and fallback

* [ML Kit speech recognition](https://developers.google.com/ml-kit/genai/speech-recognition/android) uses `genai-speech-recognition:1.0.0-beta1`. The app checks Advanced and Basic separately for the selected locale, including on a language change. Both list en-US and ru-RU. Russian Basic is beta. API level alone cannot establish Advanced support. The game prefers a ready Advanced client and selects Basic if only Basic is ready.
* [ML Kit synthesis](https://developers.google.com/ml-kit/genai/text-to-speech/android) uses `genai-text-to-speech:1.0.0-alpha2`. Google lists the S25 and both languages. Availability also depends on installed Google speech services. Both languages prefer low female `star08` and then `star16`, `star02`, `star12`. The app only requests voices reported by the SDK. The device must report the voice as available before synthesis. SDK fallback is disabled.
* If that fails before playback, the platform fallback checks [Android Voice](https://developer.android.com/reference/android/speech/tts/Voice) for a matching language and country, rejects network and uninstalled voices, then verifies the chosen voice after selection. Pitch is 0.90 and rate 0.96. Platform voice identity and gender vary by installed engine. If there is no suitable voice, use captions and the install action in Settings. Install the offline language packs in the preferred system speech engine, then return to the receiver. Typing remains available without speech packs.
* Ordinary capability checks never call download. Explicit setup retry may download recognition packs and a synthesis voice. Verify service installation and both languages before flying offline. Google services and the configured platform TTS engine are external OS components. Audit their traffic separately on hardware.
* Optional approved audio arrives as bytes for a single line. MediaPlayer reads them from memory and falls back locally if preparation fails. The audio package has no HTTP client, credentials, text export or file cache. The dialogue adapter handles the optional request.

## Recording and cancellation

The Activity owns the first-use permission dialog. Only Hold on channel 04 can start a capture. Wait for the recording indicator, speak, then release to send or slide off to discard. The audio source uses Android's speech recognition input route. The system chooses the active output route. No Bluetooth scanning, pairing or forced call mode is required.

The microphone records 16 kHz mono PCM16 in RAM. The release relay follows a synchronous microphone stop. A nonblocking pipe carries the buffer to one-shot recognition on an IO worker. A turn requires a completed stream, every final segment in order and no unresolved trailing partial. A 60-second overrun, interrupted stream, silence or recognition failure produces no player turn. The buffer is zeroed on completion or cancellation. No audio or transcript is logged.

Each spoken line owns its clients. Only completed playback succeeds. An interrupted line pauses the receiver. The caption-only path is acknowledged by the screen after the caption is presented. A loss of focus, audio becoming noisy, headset removal, backgrounding or lock stops transport. Resume requires user action and never opens the mic.

## Checks

Run `./gradlew :app:testDebugUnitTest --tests 'bellwick.audio.*'` to exercise transcript assembly, playback completion, cancellation, offline filters, mix gains and WAV format/headroom. These are JVM checks. They do not establish acoustic quality, ML Kit readiness or actual device timing.

Use the [hardware checklist](ACCEPTANCE.md#galaxy-s25-timing) for the speaker and Galaxy Buds in both languages. Listen for both clicks and the pencil in mono at minimum and maximum ambience. Interrupt a readback with typing, retune during recognition and unplug a headset during playback. Confirm that speaking “yes” cannot commit an interrupted offer. Audition the same low voice and the pronunciation of Bellwick, Orchard Street and Садовая улица in both languages.

A system trace can include the counter `Channel4 release to word range ms` when local synthesis supplies a first word boundary. This optional diagnostic excludes the relay, chimes and station IDs. It misses hardware and Bluetooth buffering, and some engines estimate or omit word ranges. Use synchronized physical release and acoustic observations for the actual median and p95. No hardware timings or listening results are claimed here.
