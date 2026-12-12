package bellwick.core

import java.util.UUID
import kotlinx.coroutines.NonCancellable
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withContext

data class RadioState(
    val lang: Lang = Lang.EN,
    val station: Station = Station.DESK,
    val active: Boolean = false,
    val save: Save = Save(),
    val offer: Offer? = null,
    val callId: String = "",
    internal val generation: Long = 0,
) {
    val canUndo: Boolean get() = save.canUndo
}

/** Capture this immutable token before asynchronous transcription. */
class Input internal constructor(
    internal val generation: Long,
    internal val callId: String,
    internal val lang: Lang,
    internal val revision: Long,
    internal val offerId: String?,
)

class Broadcast internal constructor(
    val line: Line,
    val station: Station,
    val lang: Lang,
    val callId: String,
    val revision: Long,
    val act: Act? = null,
    val turnId: String? = null,
    val pencil: Boolean = false,
    val proposal: Boolean = false,
    val agreed: Boolean = false,
    val improvise: Boolean = false,
    val replay: Boolean = false,
    internal val reveal: Reveal? = null,
    internal val reports: List<Heard> = emptyList(),
)

/** Serializes deterministic turns and delivery acknowledgements. No lock spans speech or AI work. */
class Radio(private val engine: GameEngine, private val store: SaveStore) {
    private val lock = Mutex()
    private val mutable = MutableStateFlow(RadioState())
    val state: StateFlow<RadioState> = mutable.asStateFlow()
    private val current get() = mutable.value
    private var last: Broadcast? = null
    @Volatile private var playing: Broadcast? = null
    // At most one speech correction in a live call. Keep no transcript or copy of private notes.
    private data class Correction(
        val turnId: String,
        val frame: UndoFrame,
        val priorUndo: UndoFrame?,
        val reveal: Reveal?,
        val agreed: Boolean,
    )
    private var correction: Correction? = null

    fun isCurrent(broadcast: Broadcast): Boolean {
        val s = current
        return playing === broadcast && s.active && broadcast.callId == s.callId &&
            broadcast.revision == s.save.revision && broadcast.station == s.station && broadcast.lang == s.lang
    }

    fun capture(): Input? {
        val s = current
        if (!s.active || s.station != Station.DESK) return null
        return Input(s.generation, s.callId, s.lang, s.save.revision, s.offer?.takeIf { it.complete }?.id)
    }

    suspend fun connect(lang: Lang): Broadcast = lock.withLock {
        val save = store.load()
        correction = null
        val s = RadioState(lang = lang, active = true, save = save, callId = newId())
        present(s, engine.opening(save.story))
    }

    suspend fun tune(station: Station): Broadcast = lock.withLock {
        check(current.active)
        receive(current.copy(station = station, offer = null))
    }

    suspend fun switchLanguage(lang: Lang): Broadcast = lock.withLock {
        check(current.active)
        receive(current.copy(lang = lang, offer = null))
    }

    suspend fun pause() = lock.withLock {
        publish(current.copy(active = false, offer = null))
    }

    suspend fun resume(lang: Lang = current.lang): Broadcast = lock.withLock {
        check(current.callId.isNotBlank())
        receive(current.copy(active = true, offer = null, lang = lang))
    }

    @JvmOverloads
    suspend fun interrupt(dropOffer: Boolean = false) = lock.withLock {
        val prior = last
        publish(current.copy(offer = current.offer?.takeIf { it.complete && !dropOffer }))
        if (!dropOffer) last = prior
    }

    private suspend fun receive(s: RadioState): Broadcast {
        if (s.station == Station.DESK) return present(s, engine.returnToDesk(s.save.story))
        // Include all missed bulletins in chronological order, even after several agreements.
        val pending = s.save.pending(s.station)
        val regular = engine.station(s.save.story, s.station)
        val lines = pending.map { it.agreement.reports.getValue(s.station) }.toMutableList()
        if (lines.none { it.id == regular.id }) lines += regular
        val line = when (lines.size) {
            1 -> lines.single()
            else -> Line(
                lines.joinToString("+") { it.id },
                lines.joinToString(" ") { it.en },
                lines.joinToString(" ") { it.ru },
            )
        }
        val result = Broadcast(
            line, s.station, s.lang, s.callId, s.save.revision,
            reports = pending.map { Heard(it.turnId, s.station) },
        )
        publish(s, result)
        return result
    }

    private suspend fun present(s: RadioState, scene: Scene): Broadcast {
        val dependency = if (scene.dependent) s.save.events.lastOrNull()?.turnId else null
        val result = Broadcast(
            scene.line, Station.DESK, s.lang, s.callId, s.save.revision, pencil = scene.pencil,
            reveal = scene.art?.let { Reveal(it, dependency) },
        )
        check(scene.story.facts == s.save.story.facts)
        val next = s.copy(save = s.save.copy(story = scene.story))
        check(persist(s.save, next, result)) { "Another receiver changed this save" }
        return result
    }

    suspend fun submit(text: String, turnId: String = newId(), input: Input? = capture(), spoken: Boolean = false): Broadcast? =
        lock.withLock {
            val s = current
            if (input == null || !s.active || s.station != Station.DESK ||
                input.generation != s.generation || input.callId != s.callId ||
                input.lang != s.lang || input.revision != s.save.revision ||
                turnId.isBlank() || store.receipt(turnId) != null
            ) return@withLock null

            val offer = s.offer?.takeIf {
                it.complete && it.id == input.offerId && it.callId == s.callId &&
                    it.lang == s.lang && it.revision == s.save.revision && it.turnId != turnId
            }
            val turn = Turn(s.callId, turnId, s.lang, s.save.revision, text, offer?.id)
            val decision = engine.respond(s.save.story, turn, offer)
            val agreement = decision.agreement
            val proposal = decision.proposal
            if ((decision.act == Act.ACCEPT) != (agreement != null) ||
                (agreement != null && (offer == null || proposal != null)) ||
                (agreement == null && decision.story.facts != s.save.story.facts)
            ) return@withLock null

            var save = s.save.copy(story = decision.story)
            if (agreement != null) {
                val accepted = requireNotNull(offer).proposal
                val event = Event(turnId, save.revision + 1, accepted.change, accepted.target, agreement)
                save = save.copy(
                    revision = event.revision, events = save.events + event,
                    undo = UndoFrame(s.save.story, decision.story),
                )
            }
            val nextOffer = proposal?.let { Offer(newId(), s.callId, turnId, s.lang, save.revision, it) }
            val dependency = if (agreement != null || decision.dependent) save.events.lastOrNull()?.turnId else null
            val result = Broadcast(
                proposal?.readback ?: decision.line, Station.DESK, s.lang, s.callId, save.revision, decision.act, turnId,
                pencil = decision.pencil, proposal = proposal != null, agreed = agreement != null,
                improvise = decision.improvise && decision.act == Act.CHAT && proposal == null,
                reveal = decision.art?.let { Reveal(it, dependency) },
            )
            val next = s.copy(save = save, offer = nextOffer)
            if (!persist(s.save, next, result, Receipt(turnId, dependency))) return@withLock null
            correction = if (spoken) Correction(
                turnId, UndoFrame(s.save.story, decision.story), s.save.undo,
                result.reveal?.takeUnless { it in s.save.reveals }, result.agreed,
            ) else null
            result
        }

    /** Revoke the last recognition result without losing independent reports or its retry receipt. */
    suspend fun correct(turnId: String): Boolean = lock.withLock {
        val s = current
        val c = correction?.takeIf { it.turnId == turnId } ?: return@withLock false
        val prior = if (c.agreed) {
            if (s.save.events.lastOrNull()?.turnId != turnId || !s.canUndo) return@withLock false
            s.save.rollBack(engine).copy(undo = c.priorUndo)
        } else s.save.copy(story = s.save.story.reverse(c.frame.before, c.frame.after))
        val corrected = prior.copy(
            reveals = prior.reveals.filterNot { it == c.reveal }.toSet(),
            memories = prior.memories.filterNot { it.turnId == turnId },
        )
        correction = null
        persist(s.save, s.copy(save = corrected, offer = null), null)
    }

    suspend fun complete(broadcast: Broadcast): Boolean = lock.withLock {
        if (!isCurrent(broadcast)) return@withLock false
        val s = current
        val save = s.save.copy(
            heard = s.save.heard + broadcast.reports,
            reveals = broadcast.reveal?.let { s.save.reveals + it } ?: s.save.reveals,
        )
        val offer = if (broadcast.proposal) s.offer?.copy(complete = true) else s.offer
        val ok = persist(s.save, s.copy(save = save, offer = offer), null)
        if (ok) last = broadcast
        ok
    }

    suspend fun replay(): Broadcast? = lock.withLock {
        val prior = last ?: return@withLock null
        if (!current.active) return@withLock null
        val replay = Broadcast(
            prior.line, prior.station, prior.lang, prior.callId, prior.revision, pencil = prior.pencil, replay = true,
            // Replay can finish a first delivery. Never repeat an acknowledgement or rearm an offer.
            reports = prior.reports.filterNot { it in current.save.heard },
            reveal = prior.reveal?.takeUnless { it in current.save.reveals },
        )
        publish(current.copy(offer = current.offer?.takeIf { it.complete }), replay)
        replay
    }

    suspend fun undo(): Boolean = lock.withLock {
        val s = current
        if (!s.canUndo) return@withLock false
        correction = null
        persist(s.save, s.copy(save = s.save.rollBack(engine), offer = null), null)
    }

    suspend fun remember(turnId: String, text: String): Boolean = lock.withLock {
        val note = text.trim()
        if (note.isEmpty() || note.length > 160) return@withLock false
        val s = current
        val source = store.receipt(turnId) ?: return@withLock false
        if (source.dependency != null && s.save.events.none { it.turnId == source.dependency }) return@withLock false
        val notes = s.save.memories.filterNot { it.turnId == turnId } + Memory(turnId, note, source.dependency)
        editNotes(s, notes)
    }

    suspend fun forget(turnId: String): Boolean = lock.withLock {
        val s = current
        val notes = s.save.memories.filterNot { it.turnId == turnId }
        notes.size != s.save.memories.size && editNotes(s, notes)
    }

    private suspend fun editNotes(s: RadioState, notes: List<Memory>) = persist(
        s.save, s.copy(save = s.save.copy(memories = notes), offer = s.offer?.takeIf { it.complete }), null,
    )

    suspend fun reset() = lock.withLock {
        val save = store.load()
        correction = null
        val next = RadioState(lang = current.lang, save = Save(revision = save.revision + 1))
        check(persist(save, next, null, reset = true))
    }

    // Do not publish a commit or enable a readback until its write has succeeded. If another
    // process won the comparison, reload the winning save and invalidate the obsolete callback.
    private suspend fun persist(
        previous: Save,
        next: RadioState,
        broadcast: Broadcast?,
        receipt: Receipt? = null,
        reset: Boolean = false,
    ): Boolean = withContext(NonCancellable) {
        if (receipt == null && !reset && next.save == previous) {
            publish(next, broadcast)
        } else {
            val save = next.save.copy(sequence = previous.sequence + 1)
            if (!store.write(previous.sequence, save, receipt, reset)) {
                correction = null
                publish(current.copy(save = store.load(), offer = null))
                return@withContext false
            }
            publish(next.copy(save = save), broadcast)
        }
        true
    }

    private fun publish(next: RadioState, broadcast: Broadcast? = null) {
        playing = broadcast
        last = broadcast
        mutable.value = next.copy(generation = current.generation + 1)
    }
}

private fun newId(): String = UUID.randomUUID().toString()
