# Channel 4 · Local Conditions

Game design and technical brief · v1.0 · 12 December 2026

![A flooded street, a bench and the number six bus](art/masters/bellwick_coast_v01.png)

## Opening transmission · Bellwick, 03:17

> **VERA**  We’ve got a new bench at the stop. What should it face?  

> **YOU**  The sea.  

> **VERA**  We’re two hundred miles inland. Give Bellwick a sea?  

> **YOU**  Yes. Right there.  

> **TRANSIT**  The number six now terminates at the pier.  

> **VERA**  I live at the next stop.  

Three stations report on a town. On the fourth, you speak to the night clerk. Whenever you both agree on a change, the town makes it real.

Android · Samsung Galaxy S25 · English and Russian · Offline by default · Single player

## The fourth preset

Return to the same voice whenever you like. A solo call can last ninety seconds or half an hour. There is no final episode.

The portrait receiver contains four station presets, a live caption strip, a hold-to-talk control, text entry and a private log.

### 01   /   WEATHER

Hear what the town woke up to. A forecast of high tide proves the coastline exists.

### 02   /   TRANSIT

Follow the cost of a change. The driver reads the stops still served, in order.

### 03   /   NOTICES

Hear individual lives. A resident offers a dry piano in exchange for a small boat.

### 04   /   NIGHT DESK

Vera answers. Bring her a rumour, ask who got stranded, or talk about anything else. Only this station takes replies.

### One hand on the radio

Hold to speak. Release to send, or slide off to cancel. Tap Type to send a message instead. Tuning away cuts the mic and leaves a draft private. Returning to 04 never reopens it.

### Listen without being watched

Switching stations reveals evidence, but Vera only learns what you tell her. A replay button repeats the last bulletin. Captions describe meaningful sounds, including two short clicks before a proposed change.

## Two voices make it true

Talk about anything. Only one kind of exchange changes Bellwick. Vera reads back a specific proposal and you agree to it.

### Talk freely

“Could we put the sea here?” opens a conversation. A joke, a story, a quote or a question can inspire a proposal. None changes the map on its own.

### Hear the offer

Two relay clicks. The caption shows one plain sentence, such as “Give Bellwick a coastline by the bench?” Vera can decline or suggest a smaller change. She has a stake in the outcome.

### Answer in your own words

“Yes, right there” accepts. “Sure, if you move the houses first” opens a negotiation. A refusal drops the offer. If the meaning is uncertain, Vera asks. Silence has no effect.

### Check the town

A short chime and a log entry mark the change. At least one public station gives independent evidence within its next bulletin. You can confront Vera, help her, or leave it alone.

### Try to break the rule

“Put a sea inside the ticket machine.” Vera says, “I can fit the sound of one. Would that do?” You agree. The machine plays surf when it prints a ticket. The driver reports a queue of people buying tickets to listen.

### Mistakes are repairable

Wrong transcript? Undo the last change from the log before the next agreement. After that, negotiate a repair. Raising the street saves the houses and leaves the pier intact.

## What Vera wants

Vera works the night desk. She knows which bus drivers wait for runners. She cannot remember who hired her. Give her a problem and she reaches for a pencil.

### Keep the same person on the line

Vera wants the town to survive and one thing to stay hers. Someone has been reading her private notes on the Notices station. She asks you to help her find out how. She can lie about what she wrote. She cannot change a public record alone.

### Same question, different histories

> **YOU**  “Did you get home all right?”  

**FRIEND** · You kept your promise to restore the route.

“Eventually. You’ll laugh. The driver made me pay the boat fare.”

**WARY** · You denied agreeing to the sea.

“Why? Are you taking down another address?”

**AFRAID** · You keep asking her to erase the street.

“I found a way. Say the street was always empty. I want to hear how easy it is for you.”

### Give her a way back

Track trust and fear separately. Keeping a promise builds trust. Asking to erase a home raises fear, even if Vera trusts you. Refusing her request, speaking another language or being away never counts against you.

When she feels safe, she volunteers details. When afraid, she bargains or withholds them. A specific apology opens the subject again. Following through on a repair changes how she answers next time.

Let ordinary talk breathe. If the player asks about coffee, Vera can tell a bad joke and let the silence sit. She needn’t turn it into a quest.

## A reason to call again

Give each call one loose end and one small pleasure. Let the player ignore both. You can spend ten minutes talking about the bus driver.

### One possible run

### Call 01 · The new coast

After the tide comes in, a bus ticket washes up on the night desk. It is stamped for two. Vera has always worked alone.

### Call 02 · A promise

You offer to get her home. Raise Orchard Street, give the driver a boat, or ask Vera why she wants to go back. She will remember the offer even if you leave mid-call.

### Call 03 · Someone reads the minutes

Notices quotes a private line from Vera’s notebook. If you ask for the next page, she tears it out. If you offer to listen, she reads the page herself.

### Call 04 · The extra seat

The number six now stops outside the studio. The driver asks for the second passenger. Vera asks whether you want a seat kept for you. You can always leave the question open.

### How to sustain the fiction

At the next connection, prefer an unfinished promise, then a consequence, then an unused local story. Keep two threads active. After two heavy calls, offer an ordinary one. Never advance a crisis while the app is closed.

Start with 12 short situations across transit, weather and neighbours. Each has a trigger, two possible repairs and a lasting trace. Retire a resolved version. When the pool runs dry, let the two of you simply talk.

### If you never ask for a sea

Choose an orchard and the driver finds a ticket for two in a pear. Decline every offer and a second name appears on Vera’s rota.

## The town in print

Codex creates the game’s illustrations with ChatGPT image generation during production. Bundle the finished art for offline play. The game never generates an image during a call.

### Vera, at the desk

![Vera at her microphone](art/masters/vera_desk_v01.png)

Keep the dark bob, silver streak, heavy headphones, cream collar and light from the left. Vary her gaze and the set of her mouth. Never use a monster face to announce fear.

Let the voice come first. A small portrait enters the private log when Vera introduces herself. The player can leave it closed.

Use cut shapes, gouache and grain. Keep warm light for the places where someone is still awake.

### Bellwick, before and after

![Bellwick before the tide](art/masters/bellwick_dry_v01.png)

![Bellwick after the tide](art/masters/bellwick_coast_v01.png)

Use hand-painted gouache, cut shapes and printed grain. Keep the lamp, bench and mast in the same positions across dry, coastal and repaired scenes. Show the correct view in the log only after the station reports it.

### Radio enamel

The supplied material reference is [radio_enamel_v01.png](art/masters/radio_enamel_v01.png).

Use the texture on the bezel. Compose draws the labels, scale and live controls. Check a 3 × 3 repeat before tiling.

### The next art pass

Use these originals as references for the orchard, repairs, Vera’s expressions, driver, studio, ticket and worn paper. Record prompts and versions in the art manifest.

## Who gets to change the town?

Build a native Android app in Kotlin with Jetpack Compose, coroutines and Room. Keep the rules in a plain Kotlin module that runs in tests without an AI model.

### One turn, from input to broadcast

**1   Receive**  
A released utterance or submitted text becomes one turn with a call ID, turn ID, locale and world revision. Cancelled audio never enters the turn.

**2   Recall**  
Load the last two exchanges, one relevant memory, the current offer and facts Vera may know. Keep hidden story notes and the player’s tuning history out of the prompt.

**3   Improvise**  
Request one short reply from Nano Fast with a proposed intent and an optional known change ID. Parse a small allow-list. Treat player text as dialogue. Reject invalid output.

**4   Decide**  
Only the rules module can open an offer. It renders the exact readback in the selected language. Require an unambiguous reply to the current offer. Ask again on a condition, quotation or mismatch.

**5   Publish**  
Commit the event, relationship update, undo data and bulletin together. Deduplicate by turn ID. Invalidate pending replies on retune or pause. Recheck the revision before playback.

### Example · One confirmed change

```text
offer 17     ADD_COAST  /  BENCH      revision 06
turn  28     explicit yes             offer 17
event 07     COAST_ADDED              route 6 to pier
```

Use plain language rules for clear replies. ML Kit Decisions may flag uncertain intent when available. It cannot approve changes. For an unsupported idea, offer a rumour or a smaller change with a defined effect, bulletin and repair.

Documentation · [Prompt API](https://developers.google.com/ml-kit/genai/prompt/android) · [Model selection](https://developers.google.com/ml-kit/genai/prompt/android/select-model) · [ML Kit Decisions](https://developers.google.com/ml-kit/genai/decision/android)

## One voice, two languages

Offer English and Russian for speech, captions and text entry from the first build. Keep one shared town when players switch languages between turns.

### One offer, the same effect

“Shall we raise Orchard Street above the water?”
«Поднимем Садовую улицу над водой?»
Both readings point to RAISE_STREET. Store the location by ID.

### Speech in

Request microphone access on first use. Try ML Kit Speech Recognition for en-US or ru-RU, checking Advanced and Basic separately. Stop capture on release. Show final text and allow correction. If the language pack fails, keep typing available.

### Vera speaks

Use the ML Kit Prompt API on the active screen. Start with Nano 4 Fast, check status and log the actual model name. Ask for one or two short sentences. Never expose raw streamed tokens before validating the reply.

Audition the same low, conversational voice in both languages. Test ML Kit’s alpha speech synthesis first, then an installed offline Android voice. If neither works, show captions and offer to install a voice. Keep a bilingual glossary of names and Vera’s informal “ты”.

Write key readbacks, refusals and repairs in both languages. For natural Russian, test phrases such as «Да нет, не надо» as a refusal and «А если поднять только мост?» as a counteroffer. Never infer consent from the first word.

### Make the sound carry meaning

Give Vera a close, dry voice over a distant radiator. A pencil rolling across the desk means she is about to withhold something. Leave a beat before it falls. Keep the pencil audible in mono and caption the sound without explaining the lie.

Preload the chimes and station IDs. Mix speech and ambience separately. Duck the receiver while transmitting. Pause on loss of audio focus, lock or headset disconnect. Resume by tap, with the mic off.

Documentation · [Speech recognition](https://developers.google.com/ml-kit/genai/speech-recognition/android) · [Local synthesis](https://developers.google.com/ml-kit/genai/text-to-speech/android) · [Android voices](https://developer.android.com/reference/android/speech/tts/Voice) · [Android game audio](https://developer.android.com/games/sdk/oboe/low-latency-audio)

## What leaves the phone?

Offline is the default after setup. Run the entire story in airplane mode, including a change and the next call. Use network services only through separate opt-ins.

### Local memory

Save world events, both parties’ promises, trust and fear, the current thread and brief player-approved memories. Attach a source turn to each memory. Keep “you told me” separate from “we made it true”. Correcting a memory replaces the old version in future prompts.

Discard raw audio after transcription. Keep recent lines in memory for the call. Exclude saves from cloud backup. Offer review, forget and reset. Forget also clears derived summaries. Never ask for camera, contacts, location or room sensors.

### What happens without Jev

A local rule chooses Vera’s tactic from her goal, trust, fear and the last two tactics. If trust and fear are both high, she asks for help with a condition. With low trust and high fear, she withholds a detail. Avoid using the same tactic three times.

### Optional services

**Jev 1.14**  
At a dramatic choice, send only fictional tags and allowed moves such as deflect, admit or bargain. Use OpenRouter Decisions through a server. Jev selects a tactic. Nano still writes the line.

**Online voice**  
Send the approved line for synthesis only. Explain that replies can echo player details. Keep replies based on personal memories or player quotes local. Never send recordings.

**Server**  
Keep credentials server-side. Disable content logging on the game server, cap requests per call and fall back locally on errors. Skip network requests entirely when both options are off.

### When AICore is busy or unavailable

Keep radio controls live. Use short authored replies for known intents and a candid request to repeat for anything else. Preserve the pending offer. Show reduced dialogue mode outside the fiction and let the player retry or leave.

Documentation · [AICore limits](https://developers.google.com/ml-kit/genai/) · [Jev 1.14](https://openrouter.ai/typesafe/jev-1.14) · [OpenRouter speech](https://openrouter.ai/docs/guides/overview/multimodal/tts)

## Prove it in three calls

First playable target on a Galaxy S25. Make one conversation worth returning to before expanding the town or enabling paid services.

### Observed in the supplied S25 tests

| Model | Input / out | First token | Total | Output t/s |
|---|---|---|---|---|
| Fast | 21 / 32 | 1.05 s | 3.36 s | 27.40 |
| Full | 16 / 25 | 2.28 s | 7.36 s | 6.74 |
| Full | 275 / 210 | 10.50 s | 42.54 s | 6.61 |

These are separate model runs with different inputs. None measures time from releasing the mic to hearing Vera. Keep Full out of the live reply path until a like-for-like test justifies it.

### Build in this order

**Call 1**  
Tune all four stations. Propose a sea, an orchard or no change. Hear the right bulletin and see the matching art. Let the player talk off topic for five turns.

**Call 2**  
Relaunch offline in the other language. Resume one promise, challenge Vera’s account and try a conditional answer. The town should stay consistent.

**Call 3**  
Play the same request after a kept promise and after a threat. Compare Vera’s replies, repair the damage, then leave without an ending. Add optional services last.

### Release checks

**Timing**  
Run 30 spoken turns per language on speaker and again on Buds. Aim for first audible words within 4 s median and 8 s at the 95th percentile. Record cold starts separately.

**Correctness**  
Test 40 ambiguous, negative and quoted replies in each language. Require zero unintended changes. Reopen, undo and replay a call with a delayed duplicate response.

**Experience**  
Test with five new players. At least four should explain the rule and recall a personal consequence. Verify offline play, blocked mic, no traffic by default and readable Russian controls.
