package bellwick.audio

import android.content.Context
import android.media.AudioAttributes
import android.media.MediaDataSource
import android.media.MediaPlayer
import android.os.Bundle
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import android.speech.tts.Voice
import bellwick.core.Lang
import com.google.mlkit.genai.common.FeatureStatus
import com.google.mlkit.genai.texttospeech.*
import java.util.Locale
import java.util.concurrent.ConcurrentHashMap
import kotlinx.coroutines.*

internal enum class Playback { DONE, INTERRUPTED, UNAVAILABLE }

internal class Utterance {
    @Volatile private var started = false
    private var done = false
    private var interrupted = false

    fun start() { started = true }
    fun complete() { done = true }
    fun stop() { interrupted = true }

    fun outcome(): Playback = when {
        interrupted -> Playback.INTERRUPTED
        started && done -> Playback.DONE
        started -> Playback.INTERRUPTED
        else -> Playback.UNAVAILABLE
    }
}

// Reject legacy network-only engines as well as current network voices.
@Suppress("DEPRECATION")
internal fun isLocal(
    lang: Lang, locale: Locale, requiresNetwork: Boolean, features: Set<String>,
): Boolean = locale.stripExtensions().toLanguageTag() == lang.tag && !requiresNetwork &&
    TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED !in features &&
    TextToSpeech.Engine.KEY_FEATURE_NETWORK_SYNTHESIS !in features

internal class SpeechOutput(private val app: Context) {
    private val preferred = ConcurrentHashMap<Lang, VoiceInfo>()
    private val checked = ConcurrentHashMap.newKeySet<Lang>()
    private val speech = AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_GAME)
        .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build()

    private fun synth(locale: Locale) = SpeechSynthesis.getClient(
        SpeechSynthesizerOptions.builder(locale).setVoiceFallbackEnabled(false).build()
    )

    suspend fun check(lang: Lang, install: Boolean): String = withContext(Dispatchers.IO) {
        val locale = Locale.forLanguageTag(lang.tag)
        val android = async { attempt(3_000) { platform { localVoice(it, lang)?.name } } }
        val model = attempt(if (install) 110_000 else 4_000) {
            synth(locale).use { client ->
                val voices = client.getSupportedVoices(locale)
                val options = listOf("star08", "star16", "star02", "star12").mapNotNull { name ->
                    voices.firstOrNull { it.locale == locale && it.name == name }
                }
                var status = FeatureStatus.UNAVAILABLE
                for (voice in options) {
                    var availability = client.checkStatus(voice).status
                    if (install && availability == FeatureStatus.DOWNLOADABLE) {
                        client.download(voice).collect {}
                        availability = client.checkStatus(voice).status
                    }
                    if (availability == FeatureStatus.AVAILABLE) {
                        preferred[lang] = voice
                        return@use "ML Kit · ${voice.name}"
                    }
                    if (availability != FeatureStatus.UNAVAILABLE) status = availability
                    if (install && status != FeatureStatus.UNAVAILABLE) break
                }
                preferred.remove(lang)
                "ML Kit · ${lang.describe(status)}"
            }
        }
        checked += lang
        val fallback = android.await()
        if (preferred[lang] != null && model != null) model else {
            val label = fallback?.let { lang.pick("Android offline", "Android без сети") }
                ?: lang.pick("Captions", "Субтитры")
            "$label / ${model ?: "ML Kit · " + lang.describe(null)}"
        }
    }

    /** Each request owns its clients. A delayed cleanup can never stop a newer readback. */
    suspend fun speak(text: String, lang: Lang, audio: ByteArray?, firstRange: () -> Unit): Playback =
        withContext(Dispatchers.IO) {
            if (audio != null && audio.isNotEmpty()) {
                val online = playClip(audio)
                if (online != Playback.UNAVAILABLE) return@withContext online
            }
            if (lang !in checked) attempt(2_000) { check(lang, install = false) }
            preferred[lang]?.let { voice ->
                val local = playModel(text, voice, firstRange)
                if (local != Playback.UNAVAILABLE) return@withContext local
            }
            playPlatform(text, lang, firstRange)
        }

    private suspend fun playModel(text: String, voice: VoiceInfo, firstRange: () -> Unit): Playback {
        val state = Utterance()
        attempt(16_000) {
            synth(voice.locale).use { client ->
                if (client.checkStatus(voice).status != FeatureStatus.AVAILABLE) return@use
                val request = SpeechSynthesizerRequest(
                    input = SpeechSynthesizerRequest.Input.Text(text, voice), audioAttributes = speech,
                )
                try {
                    currentCoroutineContext().ensureActive()
                    client.synthesize(request).collect { response ->
                        when (response) {
                            is SpeechSynthesizerResponse.RangeStart -> firstRange()
                            is SpeechSynthesizerResponse.StatusUpdate -> when (response.status) {
                                SpeechSynthesizerResponse.Status.START -> state.start()
                                SpeechSynthesizerResponse.Status.STOP -> state.stop()
                                SpeechSynthesizerResponse.Status.DONE -> state.complete()
                            }
                            is SpeechSynthesizerResponse.Error -> error("synthesis failed")
                            else -> Unit
                        }
                    }
                } finally {
                    client.stop()
                }
            }
        }
        return state.outcome()
    }

    private suspend fun <T> platform(action: suspend (TextToSpeech) -> T): T? {
        val init = CompletableDeferred<Int>()
        val tts = TextToSpeech(app) { init.complete(it) }
        return try {
            if (withTimeoutOrNull(2_500) { init.await() } == TextToSpeech.SUCCESS) action(tts) else null
        } finally {
            tts.stop()
            tts.shutdown()
        }
    }

    private fun localVoice(tts: TextToSpeech, lang: Lang): Voice? = tts.voices.orEmpty()
        .filter { isLocal(lang, it.locale, it.isNetworkConnectionRequired, it.features.orEmpty()) }
        .sortedWith(compareByDescending<Voice> { it.quality }.thenBy { it.latency }.thenBy { it.name })
        .firstOrNull()

    private suspend fun playPlatform(text: String, lang: Lang, firstRange: () -> Unit): Playback {
        val state = Utterance()
        attempt(16_000) {
            platform { tts ->
                val chosen = localVoice(tts, lang) ?: return@platform
                if (tts.setVoice(chosen) != TextToSpeech.SUCCESS || tts.voice != chosen) return@platform
                tts.setAudioAttributes(speech)
                tts.setPitch(.9f)
                tts.setSpeechRate(.96f)
                val end = CompletableDeferred<Boolean>()
                tts.setOnUtteranceProgressListener(object : UtteranceProgressListener() {
                    override fun onStart(id: String) = state.start()
                    override fun onRangeStart(id: String, start: Int, end: Int, frame: Int) = firstRange()
                    override fun onDone(id: String) { end.complete(true) }
                    override fun onStop(id: String, interrupted: Boolean) {
                        state.stop()
                        end.complete(false)
                    }
                    @Deprecated("Compatibility callback for older engines")
                    override fun onError(id: String) { end.complete(false) }
                    override fun onError(id: String, errorCode: Int) { end.complete(false) }
                })
                // Older engines use this hint in addition to the selected offline voice.
                @Suppress("DEPRECATION")
                val params = Bundle().apply {
                    putString(TextToSpeech.Engine.KEY_FEATURE_EMBEDDED_SYNTHESIS, "true")
                }
                currentCoroutineContext().ensureActive()
                val code = tts.speak(text, TextToSpeech.QUEUE_FLUSH, params, "line")
                if (code == TextToSpeech.SUCCESS && end.await()) state.complete()
            }
        }
        return state.outcome()
    }

    private suspend fun playClip(bytes: ByteArray): Playback {
        val state = Utterance()
        attempt(16_000) {
            val player = MediaPlayer()
            val ready = CompletableDeferred<Boolean>()
            val finished = CompletableDeferred<Boolean>()
            try {
                player.setAudioAttributes(speech)
                player.setOnPreparedListener { ready.complete(true) }
                player.setOnCompletionListener { finished.complete(true) }
                player.setOnErrorListener { _, _, _ ->
                    ready.complete(false)
                    finished.complete(false)
                    true
                }
                player.setDataSource(object : MediaDataSource() {
                    override fun getSize() = bytes.size.toLong()
                    override fun close() = Unit
                    override fun readAt(position: Long, buffer: ByteArray, offset: Int, size: Int): Int {
                        if (position !in 0L until getSize()) return -1
                        val from = position.toInt()
                        val n = minOf(size, bytes.size - from)
                        bytes.copyInto(buffer, offset, from, from + n)
                        return n
                    }
                })
                player.prepareAsync()
                if (withTimeoutOrNull(1_500) { ready.await() } == true && player.duration > 0) {
                    currentCoroutineContext().ensureActive()
                    player.start()
                    state.start()
                    if (finished.await()) state.complete()
                }
            } finally {
                player.release()
            }
        }
        return state.outcome()
    }
}
