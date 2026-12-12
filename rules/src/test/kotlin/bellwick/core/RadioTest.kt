package bellwick.core

import bellwick.story.BellwickEngine
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFailsWith
import kotlin.test.assertFalse
import kotlin.test.assertNotNull
import kotlin.test.assertNull
import kotlin.test.assertTrue
import kotlinx.coroutines.async
import kotlinx.coroutines.awaitAll
import kotlinx.coroutines.test.runTest

class RadioTest {
    private suspend fun desk(store: SaveStore = MemoryStore()): Radio =
        Radio(BellwickEngine(), store).apply { assertTrue(complete(connect(Lang.EN))) }

    private suspend fun Radio.readBack(words: String = "The sea.") {
        val proposal = assertNotNull(submit(words))
        assertTrue(proposal.proposal)
        assertTrue(complete(proposal))
    }

    private suspend fun Radio.agree(id: String) {
        val result = assertNotNull(submit("Yes.", id))
        assertTrue(result.agreed)
        assertTrue(complete(result))
    }

    @Test
    fun onlyACompleteReadbackAllowsTheNextInput() = runTest {
        val radio = desk()
        val offer = assertNotNull(radio.submit("The sea.", "offer"))
        val tooEarly = assertNotNull(radio.capture())
        assertTrue(radio.complete(offer))
        assertFalse(radio.complete(offer))
        assertNull(radio.submit("Yes.", "late", tooEarly))
        assertNull(radio.submit("Yes.", "offer"))
        radio.interrupt() // pressing the talk control after the readback has finished
        radio.agree("accept")
        assertEquals(1L, radio.state.value.save.revision)
    }

    @Test
    fun correctionRevokesEvenACompletedReadback() = runTest {
        with(desk()) {
            readBack()
            val token = capture()
            interrupt(dropOffer = true)
            assertNull(state.value.offer)
            assertNull(replay())
            assertNull(submit("Yes.", "late", token))
            assertFalse(assertNotNull(submit("Yes.")).agreed)
            assertTrue(state.value.save.events.isEmpty())
        }
    }

    @Test
    fun correctingSpokenTurnDropsItsArtAndNoteButKeepsItsReceipt() = runTest {
        with(desk()) {
            val before = state.value.save
            val turn = assertNotNull(submit("I'll erase your street.", "wrong", spoken = true))
            assertTrue(complete(turn))
            assertTrue(state.value.save.story.fear > before.story.fear)
            assertTrue(remember("wrong", "Misheard"))
            assertTrue(correct("wrong"))
            assertEquals(before.story, state.value.save.story)
            assertEquals(before.art, state.value.save.art)
            assertTrue(state.value.save.memories.isEmpty())
            assertFalse(correct("wrong"))
            assertNull(submit("I'll erase your street.", "wrong"))
        }
    }

    @Test
    fun replayNeverArmsInterruptedOffersAndAcknowledgesOnlyCompleteReports() = runTest {
        with(desk()) {
            val offer = assertNotNull(submit("The sea."))
            interrupt()
            assertFalse(complete(offer))
            val repeat = assertNotNull(replay())
            assertTrue(repeat.replay && !repeat.proposal)
            assertTrue(complete(repeat))
            assertNull(state.value.offer)
            assertFalse(assertNotNull(submit("Yes.")).agreed)
            readBack()
            agree("event")
            val report = tune(Station.TRANSIT)
            interrupt()
            assertFalse(complete(report))
            val incomplete = assertNotNull(replay())
            interrupt()
            assertFalse(complete(incomplete))
            assertEquals("bellwick_dry", state.value.save.panorama)
            assertTrue(complete(assertNotNull(replay())))
            assertEquals("bellwick_coast", state.value.save.panorama)
            val delivered = state.value.save
            assertTrue(complete(assertNotNull(replay())))
            assertEquals(delivered, state.value.save)
        }
    }

    @Test
    fun onlyOneConcurrentResponseWinsAndReceiptSurvivesUndoAndRelaunch() = runTest {
        val store = MemoryStore()
        val first = desk(store)
        first.readBack()
        val input = first.capture()
        val results = List(25) { async { first.submit("Yes.", "event", input) } }.awaitAll()
        assertTrue(results.filterNotNull().single().agreed)
        assertEquals(1, store.load().events.size)
        val next = desk(store)
        assertTrue(next.undo())
        assertEquals(2L, store.load().revision)
        next.readBack()
        assertNull(next.submit("Yes.", "event"))
        next.agree("replacement")
        assertEquals(3L, store.load().events.single().revision)
    }

    @Test
    fun staleReceiverCannotOverwriteNewerSaveEvenInTheSameWorldRevision() = runTest {
        val store = MemoryStore()
        val abandoned = desk(store)
        abandoned.readBack()
        val winner = desk(store)
        val initial = store.load()
        assertNull(abandoned.submit("Yes.", "obsolete"))
        assertNull(abandoned.state.value.offer)
        assertEquals(initial, store.load())
        assertNull(store.receipt("obsolete"))
        winner.readBack()
        winner.agree("winner")
        assertEquals("winner", store.load().events.single().turnId)
    }

    @Test
    fun failurePublishingAnAgreementLeavesThePriorSnapshotAndNoReceipt() = runTest {
        val store = MemoryStore()
        val unreliable = object : SaveStore by store {
            override suspend fun write(expected: Long, save: Save, receipt: Receipt?, reset: Boolean): Boolean {
                if (receipt?.turnId == "fail") error("Disk write refused")
                return store.write(expected, save, receipt, reset)
            }
        }
        val radio = desk(unreliable)
        radio.readBack()
        val before = radio.state.value
        assertFailsWith<IllegalStateException> { radio.submit("Yes.", "fail") }
        assertEquals(before, radio.state.value)
        assertEquals(before.save, store.load())
        assertNull(store.receipt("fail"))
    }

    @Test
    fun aMissingReadbackBlocksEvenAnIncorrectEngineDecision() = runTest {
        val engine = object : GameEngine by BellwickEngine() {
            override fun respond(story: Story, turn: Turn, offer: Offer?): Decision {
                val line = Line("test", "Test", "Тест")
                val agreement = Agreement("BAD", line, mapOf(Station.TRANSIT to line))
                return Decision(story.copy(facts = setOf("BAD")), Act.ACCEPT, line, agreement = agreement)
            }
        }
        with(Radio(engine, MemoryStore())) {
            complete(connect(Lang.EN))
            assertNull(submit("Yes."))
            assertTrue(state.value.save.events.isEmpty())
            assertFalse("BAD" in state.value.save.story.facts)
        }
    }

    @Test
    fun oneBilingualBulletinCanDeliverTwoOutstandingReports() = runTest {
        with(desk()) {
            readBack()
            agree("sea")
            readBack("Raise the road.")
            agree("road")
            val before = state.value.save
            val station = tune(Station.TRANSIT)
            val reports = before.pending(Station.TRANSIT).map { it.agreement.reports.getValue(Station.TRANSIT) }
            assertEquals(2, reports.size)
            for (lang in Lang.entries) {
                assertEquals(reports.joinToString(" ") { it.text(lang) }, station.line.text(lang))
            }
            assertTrue(complete(station))
            assertEquals("bellwick_raised", state.value.save.panorama)
            assertEquals(before.story, state.value.save.story)
            assertTrue(undo())
            val after = state.value.save
            assertEquals(listOf(Heard("sea", Station.TRANSIT)), after.heard)
            assertEquals("bellwick_coast", after.panorama)
            assertTrue(after.pending(Station.TRANSIT).isEmpty())
            assertEquals("sea", after.pending(Station.WEATHER).single().turnId)
            assertFalse(undo())
        }
    }

    @Test
    fun privateNotesHaveSourcesAndUndoRemovesOnlyDependentNotes() = runTest {
        val store = MemoryStore()
        with(desk(store)) {
            submit("Unapproved phrase #489", "a")
            assertFalse(remember("unknown", "bad"))
            assertFalse(remember("a", " "))
            assertFalse(remember("a", "a".repeat(161)))
            assertTrue(remember("a", "original"))
            assertTrue(remember("a", "corrected"))
            readBack()
            agree("b")
            assertTrue(remember("b", "dependent"))
            submit("Another private line #127", "c")
            assertTrue(remember("c", "later"))
            val encoded = store.load().encode()
            assertFalse(listOf("#489", "#127", "original").any { it in encoded })
            assertEquals(store.load(), Save.decode(encoded))
        }
        with(desk(store)) {
            assertTrue(undo())
            assertEquals(listOf("corrected", "later"), store.load().memories.map { it.text })
            assertFalse(remember("b", "resurrect"))
            assertTrue(forget("a"))
            assertEquals("later", store.load().latestMemory?.text)
            assertFalse("corrected" in store.load().encode())
            reset()
            assertNull(store.receipt("a"))
            assertNull(store.receipt("b"))
            assertNull(store.receipt("c"))
            assertTrue(store.load().memories.isEmpty())
            assertFalse(state.value.active)
        }
    }

    @Test
    fun relaunchAndPauseDiscardUnfinishedWork() = runTest {
        val store = MemoryStore()
        val first = desk(store)
        val readback = assertNotNull(first.submit("The sea."))
        val capture = first.capture()
        first.pause()
        assertFalse(first.complete(readback))
        assertNull(first.capture())
        first.resume()
        assertNull(first.submit("Yes.", "old", capture))
        first.readBack()
        with(Radio(BellwickEngine(), store)) {
            val opening = connect(Lang.RU)
            assertNull(state.value.offer)
            assertTrue(complete(opening))
            assertFalse(assertNotNull(submit("Да.")).agreed)
            assertTrue(state.value.save.events.isEmpty())
        }
    }

    @Test
    fun saveCodecToleratesAddedFieldsAndRejectsUnreadablePayloads() {
        assertEquals(Save(), Save.decode("""{"future":true}"""))
        assertFailsWith<IllegalArgumentException> { Save.decode("{") }
        assertFailsWith<IllegalArgumentException> {
            Agreement("invalid", Line("line", "a", "а"), emptyMap())
        }
    }
}
