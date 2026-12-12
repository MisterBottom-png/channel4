package bellwick.story

import bellwick.content.line
import bellwick.core.Scene
import bellwick.core.Station
import bellwick.core.Story

private val localStories = listOf(
    "NOTEBOOK", "SEAT", "GLOVES", "FROST", "LAUNDRY", "LIBRARY", "BELL", "TUNNEL", "RAIN", "MOTHS",
)

private val heavyProblems = setOf("RETURN", "NOTEBOOK", "SEAT")

/** Two live subjects. An older unanswered question can always be recalled by name. */
internal fun Story.focus(problem: String) = copy(
    active = ((active - problem) + problem).takeLast(2),
    thread = problem,
    known = known + "introduced.$problem",
)

private fun Story.nextProblem(): String? = when {
    "STRANDED" in facts && "introduced.RETURN" !in known -> "RETURN"
    "SURF" in facts && "introduced.MACHINE" !in known -> "MACHINE"
    else -> localStories.firstOrNull { "introduced.$it" !in known && it !in resolved }
}

/** Exactly one beat per new call, never a timer or a background transition. */
internal fun Story.newCall(): Scene {
    val next = copy(calls = calls + 1)
    if (calls == 0) return Scene(next.focus("BENCH"), line("bench.open"), art = "vera_desk")
    if (heavy >= 2) return Scene(next.copy(heavy = 0, thread = ""), line("open.ordinary"))
    if ("HOME" in promises) {
        return Scene(next.focus("RETURN").copy(heavy = heavy + 1), line("promise.resume"), dependent = latest("BENCH"))
    }
    next.personalBeat()?.let { return it }
    val problem = nextProblem() ?: return Scene(next.copy(heavy = 0, thread = ""), line("open.after"), art = "vera_desk")
    return Scene(
        next.focus(problem).copy(heavy = if (problem in heavyProblems) heavy + 1 else 0),
        line("open.$problem"),
        art = if (problem == "SEAT") "driver" else null,
        dependent = (problem == "RETURN" || problem == "MACHINE") && latest("BENCH"),
    )
}

/** Independent of which preset the player last used. Never consult the player's listening log. */
private fun Story.personalBeat(): Scene? {
    val flag = when {
        "STRANDED" in facts && "ADDRESS" !in known -> "ADDRESS"
        "ORCHARD_PLANTED" in facts && "PEAR" !in known -> "PEAR"
        else -> return null
    }
    return Scene(copy(known = known + flag), line(if (flag == "ADDRESS") "next.stop" else "ticket.orchard"),
        dependent = latest("BENCH"))
}

internal fun Story.backToDesk(): Scene {
    personalBeat()?.let { return it }
    val last = resolved.values.lastOrNull()
    if (last != null && "recalled.$last" !in known) {
        return Scene(copy(known = known + "recalled.$last"), line("callback.$last"), dependent = true)
    }
    return Scene(this, line("desk.back"), art = "vera_desk")
}

internal fun Story.bulletin(station: Station): String {
    require(station in publicStations)
    if (station == Station.TRANSIT && "SEAT" in active && "SEAT" !in resolved) return "driver.question"
    if (station == Station.NOTICES && "NOTEBOOK" in active && "NOTEBOOK" !in resolved) return "notebook.quote"
    val last = resolved.values.lastOrNull {
        changes[it]?.station == null || changes[it]?.station == station
    }
    val channel = station.name.lowercase()
    return if (last == null) "dry.$channel" else "$channel.$last"
}
