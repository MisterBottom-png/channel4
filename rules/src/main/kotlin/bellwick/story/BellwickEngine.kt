package bellwick.story

import bellwick.content.line
import bellwick.core.Act
import bellwick.core.Decision
import bellwick.core.Event
import bellwick.core.GameEngine
import bellwick.core.Offer
import bellwick.core.Station
import bellwick.core.Story
import bellwick.core.Turn

/** One pure transition per completed turn. The session owns delivery and idempotence. */
class BellwickEngine : GameEngine {
    override fun opening(story: Story) = story.newCall()
    override fun returnToDesk(story: Story) = story.backToDesk()
    override fun station(story: Story, station: Station) = line(story.bulletin(station))

    override fun undo(story: Story, event: Event, before: Story): Story {
        // The store reversed the agreement itself. Remove consequences discovered afterwards.
        val removed = when (event.change) {
            "ADD_COAST" -> setOf("ADDRESS", "introduced.RETURN", "DENIED")
            "PLAY_SURF" -> setOf("introduced.MACHINE")
            "PLANT_ORCHARD" -> setOf("PEAR")
            else -> emptySet()
        } + "recalled.${event.change}"
        val invalid = buildSet {
            if ("STRANDED" !in story.facts) add("RETURN")
            if ("SURF" !in story.facts) add("MACHINE")
        }
        return story.copy(
            known = story.known - (removed - before.known),
            active = (story.active - invalid).takeLast(2),
            thread = if (story.thread in invalid) before.thread else story.thread,
            promises = if ("RETURN" in invalid) story.promises - homePromises else story.promises,
            topic = null,
        )
    }

    override fun respond(story: Story, turn: Turn, offer: Offer?): Decision {
        val input = Utterance(turn.text, turn.lang)
        val pending = offer?.takeIf {
            it.complete && it.callId == turn.callId && it.turnId != turn.turnId && it.lang == turn.lang &&
                it.revision == turn.revision && it.id == turn.offerId
        }?.let {
            changes[it.proposal.change]?.takeIf { change -> change.possible(story) && it.proposal == change.proposal() }
        }

        when (val act = input.answer(pending?.id)) {
            Act.ACCEPT -> {
                checkNotNull(pending)
                return Decision(story.applyChange(pending), act, line("done.${pending.id}"),
                    agreement = pending.agreement(), dependent = true)
            }
            Act.DECLINE -> return decline(story, pending)
            Act.COUNTEROFFER -> return Decision(story, act, line("negotiate"))
            Act.ASK -> return Decision(story, act, line("repeat"))
            Act.NO_COMMIT -> {
                // A topic may survive a break. Authorization never does.
                if (input.bareYes && pending == null) {
                    val resume = story.topic ?: when (story.thread) {
                        "SEAT" -> "SAVE_SEAT"
                        "NOTEBOOK" -> "READ_PAGE"
                        else -> null
                    }
                    val change = changes[resume]
                    if (change != null && change.possible(story)) return propose(story, change, act)
                }
                return Decision(story, act, line(if (input.quiet) "pause" else "repeat"))
            }
            else -> Unit
        }

        val words = input.words
        story.personal(words, input.question)?.let { return it }
        if (words.mentions("what happened", "how did that", "что случилось", "что вышло", "как там", "что стало")) {
            val answer = story.resolved[subject(words)] ?: story.resolved.values.lastOrNull()
            if (answer != null) return callback(story, answer)
        }
        if (words.mentions("again", "read back", "repeat", "повтори", "еще раз")) {
            val old = changes[story.topic]
            if (old != null && old.possible(story)) return propose(story, old)
        }
        val choice = changes[story.suggestion(words)]
        if (choice != null) {
            val done = story.resolved[choice.problem]
            if (done != null) return callback(story, done)
            val named = "introduced.${choice.problem}" in story.known
            val next = if (named) story.focus(choice.problem) else story
            if (choice.possible(next)) {
                val act = if (pending != null && choice != pending) Act.COUNTEROFFER else Act.PROPOSE
                return propose(next, choice, act)
            }
        }
        if (words.mentions("ticket", "билет", "pear", "груш") && "TICKET_TWO" in story.facts) {
            val key = if ("COAST_ADDED" in story.facts) "ticket.coast" else "ticket.orchard"
            return Decision(story, Act.CHAT, line(key), dependent = story.latest("BENCH"))
        }
        if (words.mentions("rota", "name", "график", "фамил", "второе имя") && "ROTA" in story.known) {
            return Decision(story, Act.CHAT, line("rota"))
        }
        val problem = subject(words)
        if (problem != null) {
            story.resolved[problem]?.let { return callback(story, it) }
            if (problem in story.active || "introduced.$problem" in story.known) {
                val next = story.focus(problem)
                return Decision(next, Act.CHAT, line("open.$problem"),
                    dependent = problem in setOf("RETURN", "MACHINE") && story.latest("BENCH"))
            }
        }
        if (words.mentions("help", "how do", "what can", "помо", "что делать", "как мне", "чем я")) {
            val focus = story.active.lastOrNull()
            return Decision(story, Act.CHAT, line(if (focus == null) "ask.how" else "open.$focus"),
                dependent = focus in setOf("RETURN", "MACHINE") && story.latest("BENCH"))
        }
        return story.conversation(words)
    }

    private fun decline(story: Story, pending: Change?): Decision {
        val subject = pending?.problem ?: story.thread
        val bench = subject == "BENCH" && "BENCH" !in story.resolved
        val next = story.copy(
            topic = null,
            active = story.active - subject,
            known = if (bench) story.known + "ROTA" else story.known,
            promises = if (pending == null && subject == "RETURN") story.promises - homePromises else story.promises,
        )
        return Decision(next, Act.DECLINE, line(if (bench) "bench.decline" else "decline"))
    }

    private fun propose(story: Story, change: Change, act: Act = Act.PROPOSE): Decision {
        if (change.problem == "NOTEBOOK" && story.fear > 0) return story.privateQuestion()
        val proposal = change.proposal()
        return Decision(story.copy(topic = change.id), act, proposal.readback, proposal,
            dependent = change.problem in setOf("RETURN", "MACHINE") && story.latest("BENCH"))
    }

    private fun callback(story: Story, change: String): Decision =
        Decision(story.copy(known = story.known + "recalled.$change"), Act.CHAT,
            line("callback.$change"), dependent = change == story.resolved.values.lastOrNull())
}
