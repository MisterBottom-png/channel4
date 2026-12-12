package bellwick.acceptance

import bellwick.core.Act
import bellwick.core.Lang
import bellwick.core.MemoryStore
import bellwick.core.Radio
import bellwick.core.Save
import bellwick.core.Station
import bellwick.story.BellwickEngine
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.junit.runners.Parameterized

@RunWith(Parameterized::class)
class RadioPlaythroughTest(private val lang: Lang) {
    companion object {
        @JvmStatic
        @Parameterized.Parameters(name = "{0}")
        fun languages() = Lang.entries.toList()
    }

    private val other = if (lang == Lang.EN) Lang.RU else Lang.EN

    @Test
    fun openingThroughTransitAndUndo() = runTest {
        val radio = Radio(BellwickEngine(), MemoryStore())
        with(radio) {
            val opening = connect(lang)
            assertEquals(setOf("bellwick_dry"), save.art)
            finish(opening)
            assertTrue("vera_desk" in save.art)
            val read = readBack(words("The sea.", "Море."), "ADD_COAST")
            assertEquals("We’re two hundred miles inland. Give Bellwick a sea?", read.line.en)
            val confirmation = say(words("Yes. Right there.", "Да. Прямо здесь."))
            assertTrue(confirmation.agreed)
            val log = save.events.single()
            assertEquals("log.ADD_COAST", log.agreement.log.id)
            assertEquals("COAST_ADDED", log.agreement.event)
            assertEquals(listOf(log), save.pending(Station.TRANSIT))
            assertEquals("bellwick_dry", save.panorama)
            val before = save.story
            val transit = tune(Station.TRANSIT)
            assertEquals("The number six now terminates at the pier.", transit.line.en)
            assertFalse(save.isRevealed(log))
            assertFalse("bellwick_coast" in save.art)
            finish(transit)
            assertTrue(save.isRevealed(log))
            assertEquals("bellwick_coast", save.panorama)
            assertTrue("ticket_two" in save.art)
            assertEquals(before, save.story)
            val heard = save
            assertEquals(transit.line, finish(checkNotNull(replay())).line)
            assertEquals(heard, save)
            assertEquals("I live at the next stop.", listen(Station.DESK).line.en)
            assertTrue(undo())
            assertEquals("bellwick_dry", save.panorama)
            assertFalse("ticket_two" in save.art)
            assertTrue(save.events.isEmpty() && save.heard.isEmpty())
            assertFalse("ADDRESS" in save.story.known)
            assertTrue(save.revision > log.revision)
            assertFalse(isCurrent(transit))
            assertFalse(complete(confirmation))
            assertFalse(complete(transit))
            assertNull(submit(words("Yes.", "Да."), log.turnId))
            assertEquals("dry.transit", listen(Station.TRANSIT).line.id)
            assertEquals("dry.weather", listen(Station.WEATHER).line.id)
            assertFalse(undo())
        }
    }

    @Test
    fun negotiationAndRefusalLeaveADryRota() = runTest {
        with(start(lang)) {
            val before = save.story
            val coast = words("The sea.", "Море.")
            readBack(coast, "ADD_COAST")
            val condition = words("Sure, if you move the houses first.", "Да, если сначала перенесёшь дома.")
            assertEquals(Act.COUNTEROFFER, say(condition).act)
            assertTrue(save.events.isEmpty())
            readBack(coast, "ADD_COAST")
            assertEquals(Act.DECLINE, say(words("No.", "Да нет, не надо.")).act)
            assertTrue("ROTA" in save.story.known)
            assertEquals(before.trust, save.story.trust)
            assertEquals(before.fear, save.story.fear)
            assertFalse(say(words("Yes.", "Да.")).agreed)
            assertEquals("dry.transit", listen(Station.TRANSIT).line.id)
            assertTrue(save.events.isEmpty())
        }
    }

    @Test
    fun orchardAndFreePhrasing() = runTest {
        with(start(lang)) {
            readBack(words("An orchard.", "Сад."), "PLANT_ORCHARD")
            assertTrue(say(words("I agree!", "Я согласна!")).agreed)
            assertEquals("notices.PLANT_ORCHARD", listen(Station.NOTICES).line.id)
            assertEquals("bellwick_orchard", save.panorama)
            assertTrue("TICKET_TWO" in save.story.facts)
            assertFalse("COAST_ADDED" in save.story.facts)
        }
    }

    @Test
    fun interruptionBeforeCompletionAndLateDelivery() = runTest {
        with(start(lang)) {
            val first = checkNotNull(submit(words("The sea.", "Море.")))
            val early = checkNotNull(capture())
            interrupt()
            assertFalse(complete(first))
            assertNull(submit(words("Yes.", "Да."), "late", early))
            assertFalse(say(words("Yes.", "Да.")).agreed)
            assertTrue(save.events.isEmpty())
            readBack(words("The sea.", "Море."), "ADD_COAST")
            val stale = checkNotNull(capture())
            readBack(words("An orchard.", "Сад."), "PLANT_ORCHARD")
            assertNull(submit(words("Yes.", "Да."), "stale", stale))
            assertTrue(save.events.isEmpty())
            accept()
            assertEquals("PLANT_ORCHARD", save.events.single().change)
        }
    }

    @Test
    fun retuneDuringConversationAndStaleVoiceReply() = runTest {
        with(start(lang)) {
            val chat = checkNotNull(submit(words("Is the coffee still terrible?", "Кофе всё такой же ужасный?")))
            assertEquals(Act.CHAT, chat.act)
            listen(Station.WEATHER)
            assertFalse(isCurrent(chat))
            assertFalse(complete(chat))
            assertNull(submit(words("The sea.", "Море.")))
            listen(Station.DESK)
            readBack(words("The sea.", "Море."), "ADD_COAST")
            val pending = checkNotNull(capture())
            listen(Station.NOTICES)
            listen(Station.DESK)
            assertNull(submit(words("Yes.", "Да."), "late", pending))
            assertFalse(say(words("Yes.", "Да.")).agreed)
            assertTrue(save.events.isEmpty())
        }
    }

    @Test
    fun digressionAndBreaksRequireFreshReadback() = runTest {
        with(start(lang)) {
            readBack(words("The sea.", "Море."), "ADD_COAST")
            val chat = listOf(
                words("Does the driver eat sandwiches?", "Водитель ест бутерброды?"),
                words("Cheese or ham?", "С сыром или ветчиной?"),
                words("He likes mustard.", "Он любит горчицу."),
                words("I prefer rye.", "А я люблю ржаной хлеб."),
                words("Is the coffee still terrible?", "Кофе всё такой же ужасный?"),
            )
            for (topic in chat) assertEquals(topic, Act.CHAT, say(topic).act)
            assertFalse(say(words("Yes.", "Да.")).agreed)
            readBack(words("The sea.", "Море."), "ADD_COAST")
            pause()
            finish(resume())
            assertFalse(say(words("Yes.", "Да.")).agreed)
            readBack(words("The sea.", "Море."), "ADD_COAST")
            val captured = checkNotNull(capture())
            finish(switchLanguage(other))
            assertNull(submit("Yes.", "old", captured))
            assertFalse(say(words("Yes.", "Да.")).agreed)
            assertTrue(save.events.isEmpty())
            readBack(words("The sea.", "Море."), "ADD_COAST")
            accept()
        }
    }

    @Test
    fun promiseSurvivesProcessBoundaryAndRepairUndo() = runTest {
        val original = start(lang)
        with(original) {
            coast()
            val promise = words("I promise I'll get you home.", "Обещаю, я помогу тебе добраться домой.")
            assertFalse(say(promise).agreed)
            assertTrue("HOME" in save.story.promises)
            readBack(words("Raise the road.", "Подними дорогу."), "RAISE_STREET")
        }
        val restored = start(other, MemoryStore(Save.decode(original.save.encode())))
        with(restored) {
            assertNotEquals(original.state.value.callId, state.value.callId)
            assertNull(state.value.offer)
            assertFalse(say(words("Yes.", "Да.")).agreed)
            assertEquals(original.save.events, save.events)
            assertEquals(original.save.story.trust, save.story.trust)
            assertEquals(original.save.story.fear, save.story.fear)
            assertTrue("HOME" in save.story.promises)
            val trust = save.story.trust
            readBack(words("Raise the road.", "Подними дорогу."), "RAISE_STREET")
            accept()
            assertTrue("HOME" !in save.story.promises && "KEPT" in save.story.known)
            assertTrue(save.story.trust > trust)
            assertTrue("PIER" in save.story.facts && "STRANDED" !in save.story.facts)
            assertEquals("transit.RAISE_STREET", listen(Station.TRANSIT).line.id)
            assertEquals("bellwick_raised", save.panorama)
        }
        with(start(other, MemoryStore(Save.decode(restored.save.encode())))) {
            assertTrue(undo())
            assertFalse(undo())
            assertEquals(original.save.events, save.events)
            assertTrue("HOME" in save.story.promises)
            assertTrue("STRANDED" in save.story.facts)
            assertFalse("STREET_RAISED" in save.story.facts)
            assertEquals("bellwick_coast", save.panorama)
        }
    }

    @Test
    fun approvedMemoryCorrectionAndForget() = runTest {
        with(start(lang)) {
            val chat = say(words("I like mustard.", "Люблю горчицу."))
            val id = checkNotNull(chat.turnId)
            assertTrue(save.memories.isEmpty())
            assertTrue(remember(id, "mustard"))
            assertTrue(remember(id, "rye"))
            assertEquals("rye", save.memories.single().text)
            assertFalse("mustard" in save.encode())
            coast()
            val event = save.events.single()
            assertTrue(remember(event.turnId, "A new coast"))
            assertTrue(undo())
            assertEquals(id, save.memories.single().turnId)
            forget(id)
            assertNull(save.latestMemory)
            assertFalse("rye" in save.encode())
        }
    }

    @Test
    fun notebookIsHerChoiceAndEitherOutcomeNeedsConsent() = runTest {
        for (read in listOf(false, true)) with(start(lang)) {
            coast()
            listen(Station.NOTICES)
            finish(connect(lang))
            readBack(words("Give the driver a boat.", "Дай водителю лодку."), "GIVE_BOAT")
            accept()
            listen(Station.NOTICES)
            finish(connect(lang))
            assertEquals("notebook.quote", listen(Station.NOTICES).line.id)
            listen(Station.DESK)
            val change = if (read) "READ_PAGE" else "TEAR_PAGE"
            val request = if (read) words("I'll listen.", "Я послушаю.")
                else words("Show me the next page.", "Покажи следующую страницу.")
            readBack(request, change)
            assertFalse("NOTEBOOK" in save.story.resolved)
            accept()
            assertEquals(change, save.story.resolved["NOTEBOOK"])
            assertEquals("notices.$change", listen(Station.NOTICES).line.id)
        }
    }

    @Test
    fun threeHistoriesChangeTheSameQuestion() = runTest {
        for (history in listOf("friend", "wary", "afraid")) with(start(lang)) {
            coast()
            when (history) {
                "friend" -> {
                    say(words("I promise I'll get you home.", "Обещаю, я помогу тебе добраться домой."))
                    readBack(words("Give the driver a boat.", "Дай водителю лодку."), "GIVE_BOAT")
                    accept()
                }
                "wary" -> say(words("I never agreed to the sea.", "Я не соглашался на море."))
                "afraid" -> repeat(2) { say(words("Erase your street.", "Сотри твою улицу.")) }
            }
            val answer = say(words("Did you get home all right?", "Ты добралась домой?"))
            assertEquals(if (history == "friend") "home.friend.boat" else "home.$history", answer.line.id)
            if (history == "afraid") {
                val fear = save.story.fear
                say(words("Sorry I threatened your street.", "Прости, что угрожал твоей улице."))
                assertTrue(save.story.fear < fear)
            }
        }
    }

    @Test
    fun machineCanLoseItsSurfWithoutCreatingASea() = runTest {
        with(start(lang)) {
            readBack(words("A sea inside the ticket machine.", "Море в билетном автомате."), "PLAY_SURF")
            accept()
            assertEquals("transit.PLAY_SURF", listen(Station.TRANSIT).line.id)
            assertTrue("SURF" in save.story.facts)
            assertTrue("COAST_ADDED" !in save.story.facts)
            listen(Station.DESK)
            readBack(words("Silence the machine.", "Выключи прибой."), "QUIET_MACHINE")
            accept()
            assertEquals("transit.QUIET_MACHINE", listen(Station.TRANSIT).line.id)
            assertFalse("SURF" in save.story.facts)
        }
    }
}
