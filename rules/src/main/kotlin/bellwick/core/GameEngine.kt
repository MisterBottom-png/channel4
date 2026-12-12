package bellwick.core

import kotlinx.serialization.Serializable

@Serializable
enum class Lang(val tag: String) { EN("en-US"), RU("ru-RU") }

@Serializable
enum class Station { WEATHER, TRANSIT, NOTICES, DESK }

enum class Act { ACCEPT, DECLINE, COUNTEROFFER, ASK, NO_COMMIT, CHAT, PROPOSE, PROMISE }

@Serializable
data class Line(val id: String, val en: String, val ru: String) {
    fun text(lang: Lang): String = if (lang == Lang.RU) ru else en
}

/** The engine never receives listening history, raw transcripts from earlier turns or player notes. */
@Serializable
data class Story(
    val trust: Int = 0,
    val fear: Int = 0,
    val thread: String = "",
    val active: List<String> = emptyList(),
    val resolved: Map<String, String> = emptyMap(),
    val facts: Set<String> = emptySet(),
    val known: Set<String> = emptySet(),
    val promises: Set<String> = emptySet(),
    val heavy: Int = 0,
    val calls: Int = 0,
    val tactics: List<String> = emptyList(),
    val chat: Int = 0,
    val topic: String? = null,
)

data class Proposal(val change: String, val target: String, val readback: Line)

/** An offer and its completion belong to one live session. Neither survives process death. */
data class Offer(
    val id: String,
    val callId: String,
    val turnId: String,
    val lang: Lang,
    val revision: Long,
    val proposal: Proposal,
    val complete: Boolean = false,
)

data class Turn(
    val callId: String,
    val turnId: String,
    val lang: Lang,
    val revision: Long,
    val text: String,
    val offerId: String?,
)

@Serializable
data class Agreement(
    val event: String,
    val log: Line,
    val reports: Map<Station, Line>,
    val art: String? = null,
    val extraArt: List<String> = emptyList(),
) {
    init {
        require(reports.isNotEmpty() && Station.DESK !in reports)
    }
}

data class Scene(
    val story: Story,
    val line: Line,
    val pencil: Boolean = false,
    val art: String? = null,
    val dependent: Boolean = false,
)

data class Decision(
    val story: Story,
    val act: Act,
    val line: Line,
    val proposal: Proposal? = null,
    val agreement: Agreement? = null,
    val pencil: Boolean = false,
    val improvise: Boolean = false,
    val art: String? = null,
    val dependent: Boolean = false,
)

interface GameEngine {
    fun opening(story: Story): Scene
    fun returnToDesk(story: Story): Scene
    fun station(story: Story, station: Station): Line

    /** [offer] is present only for the next answer to an uninterrupted, completed readback. */
    fun respond(story: Story, turn: Turn, offer: Offer?): Decision

    /** Remove any later story dependencies after the common inverse has been applied. */
    fun undo(story: Story, event: Event, before: Story): Story = story
}
