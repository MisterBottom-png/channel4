package bellwick.story

import bellwick.content.line
import bellwick.core.Agreement
import bellwick.core.Proposal
import bellwick.core.Station
import bellwick.core.Story

/** IDs are also used in saved agreements, authored radio copy and illustration triggers. */
internal data class Change(
    val id: String,
    val problem: String,
    val target: String,
    val event: String,
    val station: Station? = null,
    val art: String? = null,
    val extraArt: List<String> = emptyList(),
) {
    fun proposal() = Proposal(id, target, line("offer.$id"))

    fun agreement() = Agreement(
        event, line("log.$id"),
        (station?.let { listOf(it) } ?: publicStations).associateWith { line("${it.name.lowercase()}.$id") },
        art, extraArt,
    )

    fun possible(story: Story): Boolean = problem !in story.resolved && when (problem) {
        "BENCH" -> true
        "RETURN" -> "STRANDED" in story.facts
        "MACHINE" -> "SURF" in story.facts
        else -> problem in story.active
    }
}

internal val publicStations = listOf(Station.WEATHER, Station.TRANSIT, Station.NOTICES)
internal val changes = listOf(
    Change("ADD_COAST", "BENCH", "BENCH", "COAST_ADDED", art = "bellwick_coast", extraArt = listOf("ticket_two")),
    Change("PLANT_ORCHARD", "BENCH", "BENCH", "ORCHARD_PLANTED", art = "bellwick_orchard", extraArt = listOf("ticket_two")),
    Change("PLAY_SURF", "BENCH", "TICKET_MACHINE", "SURF_ADDED"),
    Change("QUIET_MACHINE", "MACHINE", "TICKET_MACHINE", "MACHINE_QUIET"),
    Change("RAISE_STREET", "RETURN", "ORCHARD_STREET", "STREET_RAISED", art = "bellwick_raised"),
    Change("GIVE_BOAT", "RETURN", "DRIVER", "BOAT_GIVEN", art = "bellwick_boat"),
    Change("TEAR_PAGE", "NOTEBOOK", "VERA_NOTEBOOK", "PAGE_TORN", Station.NOTICES, "night_desk"),
    Change("READ_PAGE", "NOTEBOOK", "VERA_NOTEBOOK", "PAGE_READ", Station.NOTICES, "vera_warm"),
    Change("SAVE_SEAT", "SEAT", "BUS_SIX", "SEAT_SAVED", Station.TRANSIT),
    Change("FREE_SEAT", "SEAT", "BUS_SIX", "SEAT_FREED", Station.TRANSIT),
    Change("PAIR_GLOVES", "GLOVES", "LOST_PROPERTY", "GLOVES_PAIRED", Station.TRANSIT),
    Change("HANG_GLOVES", "GLOVES", "STOP_RAIL", "GLOVES_HUNG", Station.TRANSIT),
    Change("COVER_BEDS", "FROST", "SEEDLINGS", "BEDS_COVERED", Station.WEATHER),
    Change("WARM_GLASS", "FROST", "GREENHOUSE", "GLASS_WARMED", Station.WEATHER),
    Change("FIX_WASHER", "LAUNDRY", "WASHER", "WASHER_FIXED", Station.NOTICES),
    Change("KNIT_SOCK", "LAUNDRY", "LOST_SOCK", "SOCK_KNITTED", Station.NOTICES),
    Change("ADD_BOOKBOX", "LIBRARY", "LIBRARY_DOOR", "BOOKBOX_ADDED", Station.TRANSIT),
    Change("MOVE_STOP", "LIBRARY", "LIBRARY_STOP", "STOP_MOVED", Station.TRANSIT),
    Change("MUTE_BELL", "BELL", "BAKERY_BELL", "BELL_MUTED", Station.NOTICES),
    Change("LIGHT_WINDOW", "BELL", "BAKERY_WINDOW", "WINDOW_LIT", Station.NOTICES),
    Change("LINE_TUNNEL", "TUNNEL", "TUNNEL_WALLS", "TUNNEL_LINED", Station.TRANSIT),
    Change("FLASH_STOPS", "TUNNEL", "BUS_LIGHTS", "STOPS_FLASHED", Station.TRANSIT),
    Change("MOVE_RAIN", "RAIN", "PARK", "RAIN_MOVED", Station.WEATHER),
    Change("LEND_AWNING", "RAIN", "COURTYARD", "AWNING_LENT", Station.WEATHER),
    Change("SHADE_LAMP", "MOTHS", "TOWER_LAMP", "LAMP_SHADED", Station.WEATHER),
    Change("PLANT_FLOWERS", "MOTHS", "TOWER_GARDEN", "FLOWERS_PLANTED", Station.WEATHER),
).associateBy { it.id }

// Only the latest agreement is reversible. An older dependency must survive its undo.
internal fun Story.latest(problem: String) = resolved.keys.lastOrNull() == problem

internal val homePromises = setOf("HOME", "VERA_COAT")

internal fun Story.applyChange(change: Change): Story {
    val learned = when (change.id) {
        "ADD_COAST" -> setOf("PIER", "STRANDED", "TICKET_TWO")
        "PLANT_ORCHARD" -> setOf("TICKET_TWO")
        "PLAY_SURF" -> setOf("SURF")
        "GIVE_BOAT", "RAISE_STREET" -> setOf("HOME")
        else -> emptySet()
    }
    val cleared = when (change.problem) {
        "RETURN" -> setOf("STRANDED")
        "MACHINE" -> setOf("SURF")
        else -> emptySet()
    }
    val consequence = when (change.id) {
        "ADD_COAST" -> "RETURN"
        "PLAY_SURF" -> "MACHINE"
        else -> null
    }
    val kept = change.problem == "RETURN" && "HOME" in promises
    return copy(
        facts = facts + change.event + learned - cleared,
        known = if (kept) known - "DENIED" + "KEPT" else known,
        promises = if (kept) promises - homePromises else promises,
        trust = (trust + when {
            kept -> 2
            change.problem == "RETURN" || change.id == "READ_PAGE" -> 1
            else -> 0
        }).coerceAtMost(5),
        resolved = resolved + (change.problem to change.id),
        thread = consequence ?: change.problem,
        active = ((active - change.problem) + listOfNotNull(consequence)).distinct().takeLast(2),
        topic = null,
    )
}
