# Dialogue, privacy and optional services

## On the phone

The normal APK omits Internet permission. On an updated Galaxy S25, choose a language, start the receiver and open **Settings**. Select **Retry** to request a downloadable local model. AICore handles setup downloads. Once installed, test each language again in airplane mode. The receiver can use typed turns and authored replies even with no AICore.

The adapter uses `com.google.mlkit:genai-prompt:1.0.0` and explicitly selects FAST, with STABLE or the user's PREVIEW setting. Google lists the S25 for direct model access. OEM configuration, AICore version and enrollment affect Fast availability. Stable Fast can be unavailable on single-model devices. To try Preview, follow [Google's enrollment steps](https://developers.google.com/ml-kit/genai/aicore-dev-preview), update AICore, make the Fast preview available and switch on Preview in the game. Keep quota enforcement on.

- Check `checkStatus()`, the actual `getBaseModelName()`, available features and `getTokenLimit()`. Only the documented `nano-v4-fast` name or a numerical suffix passes. Other names require verification. The only model log is the recognized name. No prompt, response, error body or transcript is logged.
- Direct access exposes no language list. A synthetic question about tea exercises the selected language and reply contract at setup. Invalid output leaves the reduced indicator on. This checks one sample, with no guarantee of fluency. An English check never enables Russian.
- The system instruction is separate when supported. All caller material is JSON data. Allowlisted facts, a held change ID, at most one relevant approved note and the last two desk exchanges are the only story context. The caller's newest line is bounded separately. Input is counted with the device tokenizer, reserving 80 output tokens. Drop the older exchange first, then the newer one, then the note. Oversized requests fail locally.
- The rules choose which lines permit improvisation. Fear and trust guide a short list of tactics, excluding a third consecutive repetition. With both fear and trust high the first choice is a conditional request. With fear and low trust it is withholding. Only a complete, validated first-person reply reaches the receiver. The envelope is `CHAT|-|reply` or `REFLECT|-|reply`. A known held change ID can replace the dash. Only text survives parsing. No tools, sessions, streaming UI, bulletin generation, readback generation, model-driven consent or world writes are available.
- Validation checks alphabet, length, sentence count, personal phrasing, action words, claims about the listener and story terms. Each sentence must begin with a personal taste or habit. A second clause after a comma, dash or conjunction needs a fresh checked predicate or a short allowlisted modifier. Open-ended reports such as “I think” and “I have” are excluded. This conservative language filter can reject benign prose and cannot prove semantic truth. Test fresh paraphrases on-device in both locales before relaxing it. World changes always require a separate deterministic turn.
- Local reply work is bounded to 5.3 seconds including optional Jev. Setup has 7.5 seconds, or 115 seconds with explicit installation. Busy and battery quota errors respect AICore's retry delay. With no supplied delay, busy failures back off from one second to a minute and battery quota pauses for an hour. There is no automatic retry loop. On failure the receiver keeps the authored fallback and offers Retry. Held topics never authorize changes after an interruption.

Check [direct access](https://developers.google.com/ml-kit/genai/prompt/android/get-started), [model selection](https://developers.google.com/ml-kit/genai/prompt/android/select-model) and [device support and quotas](https://developers.google.com/ml-kit/genai/). A physical S25 is needed to verify model routing, actual completions, latency, quota behavior and airplane-mode operation with installed packs.

## Optional bridge

Both features start off. An empty `BuildConfig.SERVICE_ORIGIN` disables the client. A separate build can take `-PbellwickServiceOrigin=https://<private-host>` with a bare HTTPS origin, no embedded credential and no path. No status request is made until the player tries to enable a feature or restores one previously enabled. Each service has its own status route. Only successful status enables its traffic. A backend outage leaves the local path available.

| Feature | Client request | Upstream request | Per-call limit |
| --- | --- | --- | --- |
| Jev | `GET /jev/status`, then `POST /jev` with an enumerated goal and allowed moves | `POST /api/alpha/decisions` with one choice question | 2 attempts |
| Speech | `GET /speech/status`, then `POST /speech` with a reviewed line ID and locale | `POST /api/v1/audio/speech` with the server's copy of that authored line | 4 attempts |

Call IDs stay on the phone. Jev only participates at a guarded or help-seeking conversational moment with a genuine choice. Its answer must belong to the supplied moves on the server and on the phone. Nano still writes the reply. Jev gets no free text from the game. Online voice can read only five fixed desk lines in two locales. The client matches both translations against the live catalogue before sending an ID. The server independently resolves its own reviewed copy. Replay, agreements, generated replies, quotations, notes, recordings and player input are ineligible.

The Python bridge binds to loopback port 8040. Run `python3 server/gateway.py` in a private environment. With no configuration it returns unavailable and makes no upstream requests. This is a private backend, with no public user authentication. Keep it behind an access-controlled HTTPS reverse proxy. Disable proxy access and body logging, set a provider spending cap and keep secrets solely in a server-side secret manager. Never expose the loopback service directly. It accepts a single pending operation per service, with process-wide hourly limits of 60 Jev and 120 speech attempts. These limits reset at restart. Errors block the affected route for a minute and fail locally without retry. A timeout cannot undo a provider charge for a request already sent.

### Activation checks

Paid use needs separate explicit authorization. A server key in `OPENROUTER_API_KEY` alone cannot enable either route. Each route requires its own enable flag set to `1` and exact approved prompt price, then checks public model metadata at first use and every five minutes during use. A changed pricing record or missing route, format or voice blocks that route. Server policy requests no data collection and no fallback provider. Provider eligibility under account policy, credit balance and actual voice quality remain unverified. Review the current model cards, provider policies and costs before any activation.

| Service | Enable flag | Approved-rate variable | Read-only metadata seen on 2026-12-12 |
| --- | --- | --- | --- |
| `typesafe/jev-1.14` | `ENABLE_JEV` | `JEV_APPROVED_RATE` | TypeSafe ZDR, USD 0.000000042 per input token, USD 0 completion |
| `elevenlabs/eleven-flash-v2.5` | `ENABLE_SPEECH` | `SPEECH_APPROVED_RATE` | ElevenLabs, USD 0.00004 per input character, USD 0 completion, `sarah`, MP3 |

The checks use OpenRouter's [OpenAPI document](https://openrouter.ai/openapi.json), [Jev endpoints](https://openrouter.ai/api/v1/models/typesafe/jev-1.14/endpoints), [speech endpoints](https://openrouter.ai/api/v1/models/elevenlabs/eleven-flash-v2.5/endpoints), [speech catalogue](https://openrouter.ai/api/v1/audio/speech/models/elevenlabs/eleven-flash-v2.5), [speech guide](https://openrouter.ai/docs/guides/overview/multimodal/tts) and [ElevenLabs language support](https://elevenlabs.io/docs/overview/models). Flash v2.5 lists English and Russian. A documented example model was absent from the live speech catalogue. No paid call, live synthesis, deployment or voice audition was performed.

## Reproducible checks

```sh
./gradlew :app:testDebugUnitTest --tests 'bellwick.dialogue.*'
python3 -m unittest discover -s server -v
```

The JVM tests exercise prompt isolation, token trimming, output rejection, tactics, quota and one-service-only payloads. The server tests use two loopback HTTP listeners and synthetic responses, with no real credentials or external provider calls. They check exact paths, envelopes, allowlists, malformed and duplicate fields, catalogue parity, provider status, price and voice changes, quota and failed responses. Separately, both generated request envelopes passed the retrieved OpenAPI schemas and both live public metadata snapshots passed the activation filters. Those checks do not verify paid endpoint behavior.
