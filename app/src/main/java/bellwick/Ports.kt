package bellwick

import bellwick.core.Lang
import bellwick.core.Line

import java.io.Closeable

enum class Cue { RELAY, CLICKS, CHIME, PENCIL, WEATHER, TRANSIT, NOTICES, DESK }

data class VoiceStatus(val speech: String, val voice: String)

/** Only final text crosses the microphone boundary. Cancellation must discard buffered audio. */
interface Voice : Closeable {
    suspend fun check(lang: Lang, install: Boolean): VoiceStatus
    fun mix(enabled: Boolean, ambience: Float)
    fun cue(cue: Cue)
    fun stop()
    fun pause()
    suspend fun begin(lang: Lang): Boolean
    suspend fun finish(): String?
    suspend fun speak(text: String, lang: Lang, onlineAudio: ByteArray? = null): Boolean
}

data class Exchange(val player: String, val vera: String)

data class Conversation(
    val callId: String,
    val lang: Lang,
    val input: String,
    val intent: String,
    val facts: Set<String>,
    val topic: String?,
    val memory: String?,
    val recent: List<Exchange>,
    val trust: Int,
    val fear: Int,
    val tactics: List<String>,
)

data class ModelStatus(val ready: Boolean, val label: String)

/** The only model output that can reach the game is a complete validated conversational line. */
interface Dialogue : Closeable {
    suspend fun available(jev: Boolean): Boolean = false
    suspend fun check(lang: Lang, preview: Boolean, install: Boolean): ModelStatus
    suspend fun reply(conversation: Conversation, jev: Boolean): String?
    suspend fun audio(callId: String, line: Line, lang: Lang): ByteArray?
    fun cancel()
}
