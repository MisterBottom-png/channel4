package bellwick.story

import bellwick.core.Act
import bellwick.core.Broadcast
import bellwick.core.Lang
import bellwick.core.MemoryStore
import bellwick.core.Offer
import bellwick.core.Radio
import bellwick.core.Station
import bellwick.core.Story
import bellwick.core.Turn
import kotlinx.coroutines.test.runTest
import org.junit.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertNotNull
import kotlin.test.assertNull
import kotlin.test.assertTrue

class RelationshipTest {
    private val radio = Radio(BellwickEngine(), MemoryStore())
    private val save get() = radio.state.value.save

    private suspend fun play(broadcast: Broadcast): Broadcast {
        assertTrue(radio.complete(broadcast))
        return broadcast
    }

    private suspend fun call() = play(radio.connect(Lang.EN)).line.id
    private suspend fun say(words: String) = play(assertNotNull(radio.submit(words)))

    private suspend fun coast() {
        call()
        say("The sea.")
        assertTrue(say("Yes").agreed)
        play(radio.tune(Station.TRANSIT))
        assertEquals("next.stop", play(radio.tune(Station.DESK)).line.id)
    }

    @Test
    fun undoRestoresOlderThreadsBehindLaterConversations() = runTest {
        coast()
        repeat(4) { call() }
        assertEquals(listOf("NOTEBOOK", "SEAT"), save.story.active)
        assertTrue(radio.undo())
        assertEquals(listOf("NOTEBOOK", "SEAT"), save.story.active)
        assertEquals("notebook.quote", play(radio.tune(Station.NOTICES)).line.id)
        play(radio.tune(Station.DESK))
        assertEquals("offer.READ_PAGE", say("I'll listen.").line.id)
    }

    @Test
    fun helpAboutTheJourneyDoesNotOutliveItsCause() = runTest {
        coast()
        val help = say("What can I do?")
        assertEquals("open.RETURN", help.line.id)
        assertTrue(radio.remember(assertNotNull(help.turnId), "Help with the route"))
        assertTrue(radio.undo())
        assertTrue(save.memories.isEmpty())
    }

    @Test
    fun driverCanAskWithoutBookingTheSeat() = runTest {
        call()
        say("No.")
        call()
        assertEquals("open.SEAT", call())
        assertEquals("driver.question", play(radio.tune(Station.TRANSIT)).line.id)
        assertFalse("SEAT" in save.story.resolved)
        play(radio.tune(Station.DESK))
        assertTrue(say("Would you like tea?").improvise)
        assertTrue(say("A mustard sandwich?").improvise)
        assertFalse(say("Yes.").agreed)
    }

    @Test
    fun replayCanFinishAnInterruptedBulletinExactlyOnce() = runTest {
        call()
        say("The sea.")
        say("Yes.")
        val interrupted = radio.tune(Station.TRANSIT)
        assertEquals("bellwick_dry", save.panorama)
        play(assertNotNull(radio.replay()))
        assertEquals("bellwick_coast", save.panorama)
        assertFalse(radio.complete(interrupted))
        val heard = save
        play(assertNotNull(radio.replay()))
        assertEquals(heard, save)
        assertEquals(1, save.heard.size)
        assertEquals(1, save.events.size)
    }

    @Test
    fun seatMayStandOpenAfterLastStory() = runTest {
        assertEquals("bench.open", call())
        say("No changes.")
        assertEquals("rota", say("The second name?").line.id)
        assertEquals("open.NOTEBOOK", call())
        assertEquals("open.SEAT", call())
        assertTrue("driver" in save.art)
        assertEquals("open.ordinary", call())
        repeat(8) {
            assertFalse(call() == "open.after")
            assertTrue(save.story.active.size <= 2)
        }
        repeat(6) { assertEquals("open.after", call()) }
        assertTrue(save.events.isEmpty())
        assertTrue("SEAT" !in save.story.active)
        assertTrue(say("Do you like music?").line.id.startsWith("music."))
        assertTrue(say("Tea?").line.id.startsWith("tea."))
        assertEquals("open.SEAT", say("That second passenger?").line.id)
        assertEquals("offer.SAVE_SEAT", say("Save the seat for me.").line.id)
        assertTrue(say("Yes, please.").agreed)
        assertEquals("open.after", call())
        assertTrue(say("Tell me about your shift.").line.id.startsWith("shift."))
        assertEquals("callback.SAVE_SEAT", say("What happened to the seat?").line.id)
        assertEquals(1, save.events.size)
    }

    @Test
    fun promiseTakesPriorityAndFearDoesNotCancelTrust() = runTest {
        coast()
        assertEquals(Act.PROMISE, say("I'll get you home.").act)
        assertEquals(setOf("HOME", "VERA_COAT"), save.story.promises)
        assertEquals("promise.resume", call())
        assertEquals("promise.resume", call())
        assertEquals("open.ordinary", call())
        assertEquals("promise.resume", call())
        assertEquals(1, save.events.size)
        say("Raise the road.")
        assertTrue(say("Yes.").agreed)
        assertTrue(save.story.promises.isEmpty())
        val trust = save.story.trust
        assertTrue(trust >= 2)
        assertEquals("home.friend", say("Did you get home all right?").line.id)
        say("Erase your street.")
        assertEquals(trust, save.story.trust)
        assertEquals("bargain", say("Who hired you?").line.id)
        assertEquals("apology", say("Sorry I threatened your street.").line.id)
        assertEquals("admit", say("Who hired you?").line.id)
    }

    @Test
    fun veraCanWithholdAndReopenThePage() = runTest {
        call()
        say("No.")
        assertEquals("open.NOTEBOOK", call())
        say("Erase your street.")
        assertTrue("vera_guarded" in save.art)
        val answers = List(3) { say("Show me the next page.") }
        assertEquals(listOf("withhold", "withhold", "challenge"), answers.map { it.line.id })
        assertTrue(answers.first().pencil)
        assertNull(radio.state.value.offer)
        say("Sorry.")
        assertTrue(save.story.fear > 0)
        say("Sorry for asking you to erase your street.")
        assertEquals("offer.TEAR_PAGE", say("Show me the next page.").line.id)
        assertTrue(say("Yes.").agreed)
        assertFalse("night_desk" in save.art)
        play(radio.tune(Station.NOTICES))
        assertTrue("night_desk" in save.art)
    }

    @Test
    fun undoCoastForgetsOnlyDependentHistory() = runTest {
        coast()
        val promise = say("I promise to get you home.")
        assertTrue(radio.remember(assertNotNull(promise.turnId), "My promise"))
        say("I never agreed to the sea.")
        val tea = say("Strong tea.")
        assertTrue(radio.remember(assertNotNull(tea.turnId), "Tea with lemon"))
        say("Erase your street.")
        assertTrue(radio.undo())
        assertTrue(save.story.promises.isEmpty())
        assertTrue(save.story.fear > 0)
        assertTrue("vera_guarded" in save.art)
        assertTrue(save.story.known.none { it in setOf("ADDRESS", "DENIED", "introduced.RETURN") })
        assertEquals("Tea with lemon", save.memories.single().text)
        assertEquals("open.NOTEBOOK", call())
    }

    @Test
    fun undoStreetPreservesTicketAndItsLaterMemory() = runTest {
        coast()
        say("Raise the road.")
        say("Yes.")
        val ticket = say("Who has the ticket?")
        val street = say("What happened to the road?")
        assertTrue(radio.remember(assertNotNull(ticket.turnId), "Two punches"))
        assertTrue(radio.remember(assertNotNull(street.turnId), "New road"))
        assertTrue(radio.undo())
        assertEquals("Two punches", save.memories.single().text)
    }

    @Test
    fun talkingAboutTheRadioDoesNotStartANotebookOrApproveTheCoast() = runTest {
        call()
        say("The sea.")
        assertTrue(say("I listen to the radio.").line.id.startsWith("radio."))
        assertTrue("NOTEBOOK" !in save.story.active)
        val resumed = say("Yes.")
        assertFalse(resumed.agreed)
        assertTrue(resumed.proposal)
        assertTrue(save.events.isEmpty())
        assertTrue(say("Yes.").agreed)
    }

    @Test
    fun negatedAndQuestionedPromisesDoNotBindOrFrighten() = runTest {
        coast()
        say("I won't erase your street.")
        say("Did I promise to get you home?")
        say("I promise I won't get you home.")
        play(radio.switchLanguage(Lang.RU))
        say("Я не хочу стереть твою улицу.")
        say("Я не обещаю помочь тебе добраться домой.")
        assertTrue(save.story.promises.isEmpty())
        assertEquals(0, save.story.fear)
        assertEquals(1, save.events.size)
    }

    @Test
    fun explicitAffirmativesCannotBeTransferredToAnotherPlace() {
        for ((words, lang, id) in listOf(
            Triple("Yes, plant an orchard.", Lang.EN, "PLANT_ORCHARD"),
            Triple("Да, посади грушевый сад.", Lang.RU, "PLANT_ORCHARD"),
            Triple("Yes, give the driver a boat.", Lang.EN, "GIVE_BOAT"),
            Triple("Да, дай ему лодку.", Lang.RU, "GIVE_BOAT"),
        )) {
            assertEquals(Act.ACCEPT, Utterance(words, lang).answer(id))
            assertEquals(Act.COUNTEROFFER, Utterance(words, lang).answer("ADD_COAST"))
            assertTrue(Utterance("«$words»", lang).answer(id) != Act.ACCEPT)
        }
    }

    @Test
    fun engineRechecksAllReadbackFields() {
        val engine = BellwickEngine()
        val initial = engine.opening(Story()).story
        val proposal = assertNotNull(engine.respond(initial, Turn("c", "one", Lang.EN, 0, "Sea", null), null).proposal)
        val valid = Offer("id", "c", "one", Lang.EN, 0, proposal, complete = true)
        val answer = Turn("c", "two", Lang.EN, 0, "Yes", "id")
        for (invalid in listOf(
            valid.copy(id = "other"), valid.copy(callId = "other"), valid.copy(turnId = "two"),
            valid.copy(lang = Lang.RU), valid.copy(revision = 1), valid.copy(complete = false),
            valid.copy(proposal = proposal.copy(target = "ELSEWHERE")),
            valid.copy(proposal = proposal.copy(readback = proposal.readback.copy(en = "Something else?"))),
        )) {
            assertNull(engine.respond(initial, answer, invalid).agreement)
        }
        assertNotNull(engine.respond(initial, answer, valid).agreement)
    }
}
