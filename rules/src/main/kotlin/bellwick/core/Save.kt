package bellwick.core

import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json

@Serializable
data class Event(
    val turnId: String,
    val revision: Long,
    val change: String,
    val target: String,
    val agreement: Agreement,
)

@Serializable
data class Heard(val turnId: String, val station: Station)

@Serializable
data class Reveal(val art: String, val dependency: String? = null)

@Serializable
data class Memory(val turnId: String, val text: String, val dependency: String? = null)

@Serializable
data class UndoFrame(val before: Story, val after: Story)

/**
 * The log and queued reports live on the event. An outstanding report is the absence of a
 * corresponding Heard record. That makes delivery and removing a change atomic with the save.
 */
@Serializable
data class Save(
    val revision: Long = 0,
    val sequence: Long = 0,
    val story: Story = Story(),
    val events: List<Event> = emptyList(),
    val heard: List<Heard> = emptyList(),
    val reveals: Set<Reveal> = emptySet(),
    val memories: List<Memory> = emptyList(),
    val undo: UndoFrame? = null,
) {
    val latestMemory: Memory? get() = memories.lastOrNull()
    val canUndo: Boolean get() = undo != null && events.isNotEmpty()

    fun isRevealed(event: Event): Boolean = heard.any { it.turnId == event.turnId }

    fun pending(station: Station): List<Event> = events.filter {
        station in it.agreement.reports && Heard(it.turnId, station) !in heard
    }

    val art: Set<String> get() = buildSet {
        add("bellwick_dry")
        reveals.forEach { add(it.art) }
        events.filter(::isRevealed).forEach {
            it.agreement.art?.let(::add)
            addAll(it.agreement.extraArt)
        }
    }

    val panorama: String get() = events.asReversed().firstNotNullOfOrNull {
        it.agreement.art?.takeIf { id -> id.startsWith("bellwick_") && isRevealed(it) }
    } ?: "bellwick_dry"

    internal fun rollBack(engine: GameEngine): Save {
        val frame = requireNotNull(undo)
        val event = events.last()
        val restored = story.reverse(frame.before, frame.after)
        return copy(
            revision = revision + 1,
            story = engine.undo(restored, event, frame.before),
            events = events.dropLast(1),
            heard = heard.filterNot { it.turnId == event.turnId },
            reveals = reveals.filterNot { it.dependency == event.turnId }.toSet(),
            memories = memories.filterNot { it.dependency == event.turnId },
            undo = null,
        )
    }

    companion object {
        private val codec = Json { ignoreUnknownKeys = true }

        fun decode(payload: String): Save = codec.decodeFromString(serializer(), payload)
    }

    fun encode(): String = codec.encodeToString(serializer(), this)
}

/** Revert fields touched by the agreement, preserving later independent changes. */
internal fun Story.reverse(before: Story, after: Story): Story {
    fun <T> restore(value: T, old: T, written: T): T = if (value == written) old else value
    fun <T> undoSet(now: Set<T>, old: Set<T>, written: Set<T>) =
        now - (written - old) + (old - written)

    val resolutions = resolved.toMutableMap()
    for (id in before.resolved.keys + after.resolved.keys) {
        if (resolutions[id] != after.resolved[id]) continue
        val old = before.resolved[id]
        if (old == null) resolutions.remove(id) else resolutions[id] = old
    }

    // Restored topics predate any conversation opened after this turn.
    val restored = before.active - after.active.toSet()
    val introduced = after.active - before.active.toSet()
    return copy(
        trust = trust - (after.trust - before.trust),
        fear = fear - (after.fear - before.fear),
        facts = undoSet(facts, before.facts, after.facts),
        known = undoSet(known, before.known, after.known),
        promises = undoSet(promises, before.promises, after.promises),
        resolved = resolutions,
        thread = restore(thread, before.thread, after.thread),
        active = if (active == after.active) before.active else (restored + (active - introduced.toSet())).distinct(),
        heavy = restore(heavy, before.heavy, after.heavy),
        tactics = restore(tactics, before.tactics, after.tactics),
        chat = restore(chat, before.chat, after.chat),
        topic = restore(topic, before.topic, after.topic),
    )
}

/** No utterance or generated reply is stored. The opaque turn ID is a durable idempotency key. */
data class Receipt(val turnId: String, val dependency: String? = null)

interface SaveStore {
    suspend fun load(): Save
    suspend fun receipt(turnId: String): Receipt?

    /** Compare sequence and insert the optional receipt in the same transaction as the save. */
    suspend fun write(expected: Long, save: Save, receipt: Receipt? = null, reset: Boolean = false): Boolean
}

/** JVM store with the same compare-and-set and retry semantics as the Android store. */
class MemoryStore(initial: Save = Save()) : SaveStore {
    private val lock = Mutex()
    private var save = initial
    private val receipts = mutableMapOf<String, Receipt>().apply {
        initial.events.forEach { put(it.turnId, Receipt(it.turnId, it.turnId)) }
        initial.memories.forEach { put(it.turnId, Receipt(it.turnId, it.dependency)) }
    }

    override suspend fun load(): Save = lock.withLock { save }
    override suspend fun receipt(turnId: String): Receipt? = lock.withLock { receipts[turnId] }

    override suspend fun write(expected: Long, save: Save, receipt: Receipt?, reset: Boolean) = lock.withLock {
        require(save.sequence == expected + 1)
        require(!reset || receipt == null)
        if (this.save.sequence != expected || receipt?.turnId in receipts) return@withLock false
        if (reset) receipts.clear()
        if (receipt != null) receipts[receipt.turnId] = receipt
        this.save = save
        true
    }
}
