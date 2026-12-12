package bellwick

import bellwick.core.Lang
import bellwick.core.Save
import bellwick.core.Station

enum class Page { SETUP, RADIO, LOG, SETTINGS, PAUSE }
enum class Signal { IDLE, TUNING, THINKING, SPEAKING, CAPTURING, TRANSCRIBING }

/** Ephemeral front panel. Player text and mic results never enter preferences or savedState. */
data class Receiver(
    val page: Page = Page.SETUP,
    val lang: Lang = Lang.EN,
    val station: Station = Station.DESK,
    val save: Save = Save(),
    val signal: Signal = Signal.IDLE,
    val caption: String = "",
    val cue: String = "",
    val turn: Long = 0,
    val readback: Boolean = false,
    val pending: Boolean = false,
    val agreed: Boolean = false,
    val typing: Boolean = false,
    val draft: String = "",
    val lastInput: String = "",
    val lastTurnId: String? = null,
    val lastSpoken: Boolean = false,
    val sound: Boolean = true,
    val ambience: Float = 0.26f,
    val reduced: Boolean = true,
    val model: String = "",
    val speech: String = "",
    val voice: String = "",
    val message: String = "",
    val onlineAvailable: Boolean = false,
    val jevAvailable: Boolean = false,
    val online: Boolean = false,
    val jev: Boolean = false,
    val preview: Boolean = false,
)

/** Only the Activity owns permission prompts. The screen never starts a capture on resume. */
interface Controls {
    fun start()
    fun tune(station: Station)
    fun replay()
    fun page(page: Page)
    fun endCall()
    fun resume()
    fun type()
    fun edit(text: String)
    fun send()
    fun closeType()
    fun press()
    fun release(cancel: Boolean)
    fun correct()
    fun presented(turn: Long)
    fun language(lang: Lang)
    fun sound(value: Boolean)
    fun ambience(value: Float)
    fun retry()
    fun installVoice()
    fun preview(value: Boolean)
    fun online(value: Boolean)
    fun jev(value: Boolean)
    fun undo()
    fun remember(turnId: String, text: String)
    fun forget(turnId: String)
    fun reset()
}
