package bellwick

import android.content.SharedPreferences
import bellwick.content.ui
import bellwick.core.*
import java.io.Closeable
import java.util.Locale
import java.util.UUID
import kotlinx.coroutines.*
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow

/**
 * One foreground receiver. Every replacement cancels the previous capture, delayed station
 * change and utterance as a unit. Radio independently checks the live offer and save revision.
 */
class Desk(
    private val scope: CoroutineScope,
    private val radio: Radio,
    private val prefs: SharedPreferences,
    private val microphone: () -> Boolean,
    private val install: () -> Unit,
    private val voice: Voice? = null,
    private val dialogue: Dialogue? = null,
) : Controls, Closeable {
    private val configured = BuildConfig.SERVICE_ORIGIN.isNotEmpty()
    private val mutable = MutableStateFlow(
        Receiver(
            lang = if (prefs.getString("language", Locale.getDefault().language) in listOf("ru", "ru-RU")) Lang.RU else Lang.EN,
            sound = prefs.getBoolean("sound", true),
            ambience = prefs.getFloat("ambience", 0.26f),
            preview = prefs.getBoolean("preview", false),
            jevAvailable = configured,
            onlineAvailable = configured,
            jev = false,
            online = false,
        )
    )
    val state = mutable.asStateFlow()
    private var screen: Receiver
        get() = mutable.value
        set(value) { mutable.value = value }
    private val live get() = radio.state.value
    private val recent = ArrayDeque<Exchange>()
    private var active = false
    private var ended = false
    private var task: Job? = null
    private var setup: Job? = null
    private var laidOut: CompletableDeferred<Unit>? = null
    private var serial = 0L
    private var recording: Input? = null
    private var replayText: Pair<Line, String>? = null
    private var held = false

    init {
        scope.launch {
            radio.state.collect { s -> screen = screen.copy(save = s.save, pending = s.offer?.complete == true) }
        }
    }

    private fun text(key: String) = ui(screen.lang, key)

    fun foreground() {
        active = true
        if (screen.page != Page.PAUSE) checkServices(false)
        if (prefs.getBoolean("jev", false)) service(jev = true, enable = true)
        if (prefs.getBoolean("online", false)) service(jev = false, enable = true)
    }

    private fun checkServices(download: Boolean) {
        if (!active) return
        setup?.cancel()
        val lang = screen.lang
        setup = scope.launch {
            launch {
                val status = limited(if (download) 120_000L else 8_000L) {
                    dialogue?.check(lang, screen.preview, download)
                }
                screen = screen.copy(reduced = status?.ready != true, model = status?.label ?: text("unavailable"))
            }
            launch {
                val status = limited(if (download) 120_000L else 8_000L) { voice?.check(lang, download) }
                screen = screen.copy(
                    speech = status?.speech ?: text("unavailable"), voice = status?.voice ?: text("captions"),
                )
            }
        }
    }

    /** Preserve cancellation from retuning even when a platform implementation swallows it. */
    private suspend fun <T> limited(ms: Long, work: suspend () -> T): T? {
        val result = try {
            withTimeoutOrNull(ms) { work() }
        } catch (cancelled: CancellationException) {
            throw cancelled
        } catch (_: Exception) {
            null
        }
        currentCoroutineContext().ensureActive()
        return result
    }

    private fun cancel() {
        task?.cancel()
        laidOut = null
        recording = null
        held = false
        voice?.stop()
        dialogue?.cancel()
        screen = screen.copy(signal = Signal.IDLE, message = "")
    }

    private fun replace(work: suspend () -> Unit) {
        cancel()
        runTurn(work)
    }

    private fun runTurn(work: suspend () -> Unit) {
        task = scope.launch {
            try {
                work()
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (_: Exception) {
                // Storage errors never become agreements or fallback saves.
                voice?.pause()
                screen = screen.copy(
                    signal = Signal.IDLE, page = Page.PAUSE,
                    message = text("log_error"),
                )
                ended = true
            }
        }
    }

    private fun mix() {
        voice?.mix(screen.sound && screen.page == Page.RADIO && active, screen.ambience)
    }

    private fun sound(cue: Cue) {
        if (active && screen.sound && screen.page == Page.RADIO) voice?.cue(cue)
    }

    override fun start() {
        if (!active || screen.page == Page.RADIO) return
        beginCall(new = true)
    }

    private fun beginCall(new: Boolean) {
        screen = screen.copy(page = Page.RADIO, typing = false, caption = "", cue = "", agreed = false)
        mix()
        replace {
            screen = screen.copy(signal = Signal.TUNING)
            val broadcast = if (new || live.callId.isEmpty()) {
                clearContext()
                radio.connect(screen.lang)
            } else radio.resume(screen.lang)
            ended = false
            deliver(broadcast, tuning = true)
        }
    }

    override fun tune(station: Station) {
        if (!active || !live.active || screen.page != Page.RADIO) return
        replace {
            screen = screen.copy(station = station, signal = Signal.TUNING, typing = false, caption = "", cue = "", agreed = false)
            deliver(radio.tune(station), tuning = true)
        }
    }

    override fun replay() {
        if (screen.page != Page.RADIO || !live.active) return
        replace {
            val playback = radio.replay() ?: return@replace
            deliver(playback)
        }
    }

    private suspend fun deliver(b: Broadcast, input: String? = null, tuning: Boolean = false) {
        currentCoroutineContext().ensureActive()
        if (!active || !radio.isCurrent(b) || screen.page != Page.RADIO) return
        val cue = when {
            b.proposal -> Cue.CLICKS
            b.agreed -> Cue.CHIME
            b.pencil -> Cue.PENCIL
            tuning -> Cue.valueOf(b.station.name)
            else -> null
        }
        val cueWords = when (cue) {
            Cue.CLICKS -> text("clicks")
            Cue.CHIME -> text("chime")
            Cue.PENCIL -> text("pencil")
            else -> ""
        }
        if (cue != null) sound(cue)
        if (b.pencil) {
            screen = screen.copy(caption = "", cue = cueWords)
            delay(1450)
        }
        val authored = b.line.text(b.lang)
        val rendered = when {
            b.replay -> replayText?.takeIf { it.first == b.line }?.second ?: authored
            b.improvise && input != null && !screen.reduced -> {
                val story = live.save.story
                val request = Conversation(
                    live.callId, b.lang, input, b.line.id, story.facts, story.topic,
                    live.save.memories.relevant(input), recent.toList(), story.trust, story.fear, story.tactics,
                )
                val reply = limited(5_500) {
                    withContext(Dispatchers.Default) { dialogue?.reply(request, screen.jev) }
                }
                if (reply == null) screen = screen.copy(reduced = true, model = text("unavailable"))
                reply ?: authored
            }
            else -> authored
        }
        if (!radio.isCurrent(b)) return
        val caption = CompletableDeferred<Unit>()
        laidOut = caption
        replayText = b.line to rendered
        val speak = screen.sound && voice != null
        screen = screen.copy(
            caption = rendered, station = b.station, cue = cueWords, agreed = b.agreed, readback = b.proposal,
            turn = ++serial, signal = if (speak) Signal.SPEAKING else Signal.IDLE,
        )
        var spoken = false
        if (speak) {
            if (cue == Cue.CLICKS) delay(300)
            if (cue == Cue.CHIME) delay(550)
            val audio = if (screen.online && !b.improvise && !b.replay) {
                limited(2_500) { dialogue?.audio(live.callId, b.line, b.lang) }
            } else null
            if (!radio.isCurrent(b)) return
            val completion = limited(24_000) { voice?.speak(rendered, b.lang, audio) }
            if (completion == null && b.proposal) {
                voice?.stop()
                radio.interrupt(dropOffer = true)
                screen = screen.copy(signal = Signal.IDLE, pending = false, cue = "",
                    message = text("readback_interrupted"))
                return
            }
            spoken = completion == true
            if (!spoken) {
                voice?.stop()
                screen = screen.copy(voice = text("captions"))
            }
        }
        // A visible caption is the delivery acknowledgement when synthesis is unavailable.
        if (!spoken) caption.await()
        if (!radio.isCurrent(b) || !radio.complete(b)) return
        currentCoroutineContext().ensureActive()
        screen = screen.copy(signal = Signal.IDLE, pending = live.offer?.complete == true, save = live.save)
        if (input != null) {
            recent.addLast(Exchange(input, rendered))
            while (recent.size > 2) recent.removeFirst()
        }
        // An interruptible station break. Leave the human consequence on screen indefinitely.
        if (b.agreed && b.line.id == "done.ADD_COAST") {
            delay(2_000)
            deliver(radio.tune(Station.TRANSIT), tuning = true)
            delay(4_000)
            deliver(radio.tune(Station.DESK), tuning = true)
        }
    }

    override fun presented(turn: Long) {
        if (turn == screen.turn && active && screen.page == Page.RADIO) laidOut?.complete(Unit)
    }

    override fun type() {
        if (!canReply()) return
        replace {
            screen = screen.copy(typing = true)
            radio.interrupt()
        }
    }

    override fun edit(text: String) {
        if (screen.typing) screen = screen.copy(draft = text)
    }

    override fun closeType() {
        screen = screen.copy(typing = false)
    }

    private fun canReply() = active && screen.page == Page.RADIO && screen.station == Station.DESK &&
        live.station == Station.DESK && live.active

    override fun send() {
        val input = screen.draft.trim()
        if (!canReply() || !screen.typing || input.isBlank()) return
        screen = screen.copy(typing = false, draft = "")
        replace {
            radio.interrupt()
            submit(input, radio.capture(), spoken = false)
        }
    }

    private suspend fun submit(input: String, token: Input?, spoken: Boolean) {
        if (token == null || !canReply()) return
        val id = UUID.randomUUID().toString()
        screen = screen.copy(
            signal = Signal.THINKING, cue = text("relay"), lastInput = input,
            lastSpoken = spoken, lastTurnId = id, agreed = false,
        )
        if (!spoken) sound(Cue.RELAY)
        val response = radio.submit(input, id, token, spoken) ?: return
        currentCoroutineContext().ensureActive()
        deliver(response, input)
    }

    override fun press() {
        if (!canReply() || screen.typing || screen.signal == Signal.CAPTURING) return
        replace {
            held = true
            radio.interrupt()
            if (!held || !microphone()) {
                held = false
                return@replace
            }
            val token = radio.capture() ?: return@replace
            screen = screen.copy(signal = Signal.TUNING)
            if (limited(4_000) { voice?.begin(screen.lang) } == true) {
                recording = token
                screen = screen.copy(signal = Signal.CAPTURING)
            } else {
                screen = screen.copy(signal = Signal.IDLE, message = text("speech_unavailable"))
            }
        }
    }

    fun permissionResult(allowed: Boolean) {
        screen = screen.copy(message = text(if (allowed) "mic_ready" else "mic_denied"))
    }

    override fun release(cancel: Boolean) {
        if (!held) return
        held = false
        val token = recording
        recording = null
        if (token == null) {
            if (screen.signal == Signal.TUNING) cancel()
            return
        }
        if (cancel || !canReply()) {
            cancel()
            return
        }
        screen = screen.copy(signal = Signal.TRANSCRIBING, cue = text("relay"))
        sound(Cue.RELAY)
        runTurn {
            val final = limited(6_000) { voice?.finish() }?.trim()
            if (final.isNullOrEmpty()) {
                voice?.stop()
                screen = screen.copy(signal = Signal.IDLE, message = text("speech_unavailable"))
            } else submit(final, token, spoken = true)
        }
    }

    override fun correct() {
        if (!canReply() || !screen.lastSpoken) return
        replace {
            val input = screen.lastInput
            screen.lastTurnId?.let { radio.correct(it) }
            radio.interrupt(dropOffer = true)
            clearContext()
            screen = screen.copy(draft = input, typing = true, caption = "", cue = "", agreed = false)
        }
    }

    override fun page(page: Page) {
        if (screen.page == page || page !in listOf(Page.RADIO, Page.LOG, Page.SETTINGS)) return
        if (page != Page.RADIO && !live.active && screen.signal == Signal.TUNING) {
            // Let the first Room read populate the log even if the player opens it immediately.
            screen = screen.copy(page = page, typing = false)
            mix()
            return
        }
        if (page == Page.RADIO && !live.active) {
            beginCall(new = ended)
            return
        }
        screen = screen.copy(page = page, typing = false)
        mix()
        replace {
            if (page != Page.RADIO) {
                radio.interrupt()
            } else if (live.active && live.lang != screen.lang) {
                deliver(radio.switchLanguage(screen.lang), tuning = true)
            } else if (screen.caption.isEmpty() && live.active) {
                deliver(radio.tune(live.station), tuning = true)
            }
        }
    }

    override fun endCall() {
        ended = true
        clearContext()
        suspendReceiver()
    }

    fun background() {
        if (!active) return
        active = false
        suspendReceiver()
    }

    fun lostAudio() {
        if (screen.page == Page.RADIO) suspendReceiver()
    }

    private fun suspendReceiver() {
        setup?.cancel()
        checks.values.forEach { it.cancel() }
        voice?.pause()
        if (screen.page == Page.SETUP || screen.page == Page.PAUSE) return
        screen = screen.copy(page = Page.PAUSE, signal = Signal.IDLE, typing = false, pending = false)
        replace { radio.pause() }
    }

    override fun resume() {
        if (!active || screen.page != Page.PAUSE) return
        checkServices(false)
        beginCall(new = ended)
    }

    override fun language(lang: Lang) {
        if (lang == screen.lang) return
        clearContext()
        screen = screen.copy(lang = lang, reduced = true, model = "", speech = "", voice = "",
            caption = "", cue = "", pending = false, message = "")
        prefs.edit().putString("language", lang.tag).apply()
        checkServices(false)
    }

    override fun sound(value: Boolean) {
        screen = screen.copy(sound = value)
        prefs.edit().putBoolean("sound", value).apply()
        mix()
    }

    override fun ambience(value: Float) {
        screen = screen.copy(ambience = value.coerceIn(0f, 1f))
        prefs.edit().putFloat("ambience", screen.ambience).apply()
        mix()
    }

    override fun retry() {
        screen = screen.copy(model = text("thinking"))
        checkServices(true)
    }

    override fun installVoice() {
        runCatching(install).onFailure { screen = screen.copy(message = text("voice_install")) }
    }

    override fun preview(value: Boolean) {
        screen = screen.copy(preview = value, reduced = true, model = "")
        prefs.edit().putBoolean("preview", value).apply()
        checkServices(false)
    }

    private val checks = mutableMapOf<Boolean, Job>()
    override fun online(value: Boolean) = service(false, value)
    override fun jev(value: Boolean) = service(true, value)

    private fun service(jev: Boolean, enable: Boolean) {
        if (!configured || !active) return
        val key = if (jev) "jev" else "online"
        checks[jev]?.cancel()
        checks[jev] = scope.launch {
            val enabled = enable && limited(3_000) { dialogue?.available(jev) } == true
            prefs.edit().putBoolean(key, enabled).apply()
            screen = if (jev) screen.copy(jev = enabled) else screen.copy(online = enabled)
            if (enable && !enabled) {
                screen = screen.copy(message = text(if (jev) "jev" else "online_voice") + " · " + text("unavailable"))
            }
        }
    }

    private fun clearContext() {
        recent.clear()
        replayText = null
        screen = screen.copy(lastTurnId = null, lastInput = "", lastSpoken = false)
    }

    override fun remember(turnId: String, text: String) = replace {
        if (radio.remember(turnId, text)) {
            clearContext()
            screen = screen.copy(caption = "", cue = "")
        }
    }

    override fun forget(turnId: String) = replace {
        radio.forget(turnId)
        clearContext()
        screen = screen.copy(caption = "", cue = "")
    }

    override fun undo() = replace {
        if (radio.undo()) {
            clearContext()
            screen = screen.copy(caption = "", cue = "", agreed = false, pending = false, save = live.save)
        }
    }

    override fun reset() = replace {
        radio.reset()
        clearContext()
        checks.values.forEach { it.cancel() }
        setup?.cancel()
        prefs.edit().clear().apply()
        screen = Receiver(lang = screen.lang, jevAvailable = configured, onlineAvailable = configured)
        checkServices(false)
    }

    override fun close() {
        active = false
        setup?.cancel()
        checks.values.forEach { it.cancel() }
        cancel()
        voice?.close()
        dialogue?.close()
    }
}
