package bellwick

import android.content.Context
import androidx.test.core.app.ApplicationProvider
import bellwick.content.line
import bellwick.core.*
import bellwick.story.BellwickEngine
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit
import kotlinx.coroutines.*
import kotlinx.coroutines.test.TestScope
import kotlinx.coroutines.test.advanceTimeBy
import kotlinx.coroutines.test.runCurrent
import kotlinx.coroutines.test.runTest
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import kotlin.test.*

/** Only the device ports are controlled. These tests run the same controller and engine as the APK. */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [35])
@OptIn(ExperimentalCoroutinesApi::class)
class DeskTest {
    private class Sound : Voice {
        val cues = mutableListOf<Cue>()
        var speaking: CompletableDeferred<Boolean>? = null
        var mic = false
        var transcript: String? = "The sea."
        override suspend fun check(lang: Lang, install: Boolean) = VoiceStatus("basic", "local")
        override fun mix(enabled: Boolean, ambience: Float) {}
        override fun cue(cue: Cue) { cues += cue }
        override fun stop() { mic = false }
        override fun pause() = stop()
        override suspend fun begin(lang: Lang): Boolean { mic = true; return true }
        override suspend fun finish(): String? { mic = false; return transcript }
        override suspend fun speak(text: String, lang: Lang, onlineAudio: ByteArray?) = speaking?.await() ?: false
        override fun close() = stop()
    }

    private val sound = Sound()
    private var allowed = false
    private var requests = 0
    private val radio = Radio(BellwickEngine(), MemoryStore())
    private lateinit var desk: Desk
    private val screen get() = desk.state.value

    private fun TestScope.open(dialogue: Dialogue? = null) {
        val prefs = ApplicationProvider.getApplicationContext<Context>().getSharedPreferences("controls", 0)
        prefs.edit().clear().putString("language", "en-US").apply()
        desk = Desk(backgroundScope, radio, prefs, { requests++; allowed }, {}, sound, dialogue)
        desk.foreground()
        desk.start()
        show()
        assertTrue("vera_desk" in screen.save.art)
        assertEquals(0, requests)
    }

    private fun TestScope.show() {
        runCurrent()
        desk.presented(screen.turn)
        advanceTimeBy(600)
        runCurrent()
    }

    private fun TestScope.send(words: String) {
        desk.type()
        runCurrent()
        desk.edit(words)
        desk.send()
        show()
    }

    @Test
    fun automaticBreakAndUndoneTimers() = runTest {
        open()
        send("The sea.")
        assertTrue(screen.pending)
        send("Yes.")
        assertEquals(1, screen.save.events.size)
        assertEquals("bellwick_dry", screen.save.panorama)
        assertEquals(listOf(Cue.DESK, Cue.RELAY, Cue.CLICKS, Cue.RELAY, Cue.CHIME), sound.cues)
        advanceTimeBy(2_000)
        show()
        assertEquals(Station.TRANSIT, screen.station)
        assertEquals("bellwick_coast", screen.save.panorama)
        advanceTimeBy(4_000)
        show()
        assertEquals(line("next.stop").en, screen.caption)
        advanceTimeBy(90_000)
        assertEquals(line("next.stop").en, screen.caption)
        desk.page(Page.LOG)
        runCurrent()
        desk.undo()
        runCurrent()
        assertEquals("bellwick_dry", screen.save.panorama)
        desk.page(Page.RADIO)
        show()
        send("The sea.")
        send("Yes.")
        desk.page(Page.LOG)
        runCurrent()
        desk.undo()
        runCurrent()
        advanceTimeBy(15_000)
        assertEquals(Page.LOG, screen.page)
        assertTrue(screen.save.events.isEmpty())
        assertTrue(screen.save.heard.isEmpty())
        desk.close()
    }

    @Test
    fun captionAndInterruptedSpeechDoNotAuthorizeTheNextTurn() = runTest {
        open()
        val blocked = CompletableDeferred<Boolean>()
        sound.speaking = blocked
        send("The sea.")
        assertFalse(screen.pending)
        desk.type()
        runCurrent()
        blocked.complete(true)
        sound.speaking = null
        desk.edit("Yes")
        desk.send()
        show()
        assertTrue(screen.save.events.isEmpty())
        desk.type()
        runCurrent()
        desk.edit("A very private draft")
        desk.tune(Station.WEATHER)
        show()
        assertFalse(screen.typing)
        desk.send()
        desk.tune(Station.DESK)
        show()
        assertEquals("A very private draft", screen.draft)
        assertFalse(screen.save.encode().contains("very private"))
        assertFalse(screen.pending)
        assertFalse(sound.mic)
        desk.close()
    }

    @Test
    fun cancelledPartialAndCorrectedRecognitionNeverBecomeConsent() = runTest {
        open()
        desk.press()
        runCurrent()
        assertFalse(sound.mic)
        assertEquals(1, requests)
        allowed = true
        desk.permissionResult(true)
        assertFalse(sound.mic)
        desk.press()
        runCurrent()
        assertTrue(sound.mic)
        desk.release(cancel = true)
        runCurrent()
        assertFalse(sound.mic)
        assertNull(screen.lastTurnId)
        sound.transcript = null
        desk.press()
        runCurrent()
        desk.release(cancel = false)
        show()
        assertNull(screen.lastTurnId)
        sound.transcript = "The sea."
        desk.press()
        runCurrent()
        desk.release(cancel = false)
        show()
        assertTrue(screen.pending)
        assertTrue(screen.lastSpoken)
        desk.correct()
        runCurrent()
        assertEquals("The sea.", screen.draft)
        assertFalse(screen.pending)
        desk.edit("Yes")
        desk.send()
        show()
        assertTrue(screen.save.events.isEmpty())
        desk.press()
        runCurrent()
        assertTrue(sound.mic)
        desk.background()
        runCurrent()
        assertFalse(sound.mic)
        desk.foreground()
        runCurrent()
        assertEquals(Page.PAUSE, screen.page)
        desk.resume()
        show()
        assertFalse(sound.mic)
        assertFalse(screen.pending)
        desk.close()
    }

    @Test
    fun resumingInAnotherLanguageKeepsTheCallWithoutRevivingConsent() = runTest {
        open()
        val before = radio.state.value
        send("The sea.")
        assertTrue(screen.pending)
        desk.background()
        runCurrent()
        desk.foreground()
        desk.language(Lang.RU)
        desk.resume()
        show()
        assertEquals(before.callId, radio.state.value.callId)
        assertEquals(before.save.story.calls, screen.save.story.calls)
        assertEquals(Lang.RU, radio.state.value.lang)
        assertFalse(screen.pending)
        send("Да.")
        assertTrue(screen.save.events.isEmpty())
        desk.close()
    }

    @Test
    fun spokenReadbackMayFinishWhileCaptionIsOutsideTheViewport() = runTest {
        open()
        sound.speaking = CompletableDeferred(true)
        desk.type()
        runCurrent()
        desk.edit("The sea.")
        desk.send()
        advanceTimeBy(600)
        assertTrue(screen.readback)
        assertTrue(screen.pending)
        desk.close()
    }

    @Test
    fun coldOpenCanReturnFromLogBeforeTheStoreIsReady() = runTest {
        val gate = CompletableDeferred<Unit>()
        val store = MemoryStore()
        val slow = object : SaveStore by store {
            override suspend fun load(): Save {
                gate.await()
                return store.load()
            }
        }
        val prefs = ApplicationProvider.getApplicationContext<Context>().getSharedPreferences("slow", 0)
        val receiver = Radio(BellwickEngine(), slow)
        desk = Desk(backgroundScope, receiver, prefs, { false }, {}, sound)
        desk.foreground()
        desk.start()
        runCurrent()
        desk.page(Page.LOG)
        runCurrent()
        desk.page(Page.RADIO)
        gate.complete(Unit)
        show()
        assertTrue(receiver.state.value.active)
        assertEquals(1, screen.save.story.calls)
        send("The sea.")
        assertTrue(screen.pending)
        desk.close()
    }

    @Test
    fun stalledVoiceCannotAuthorizeEvenWhenTheCaptionWasDisplayed() = runTest {
        open()
        sound.speaking = CompletableDeferred()
        send("The sea.")
        advanceTimeBy(24_600)
        runCurrent()
        assertFalse(screen.pending)
        assertTrue(screen.message.isNotBlank())
        sound.speaking = null
        send("Yes.")
        assertTrue(screen.save.events.isEmpty())
        assertTrue(screen.pending) // fresh readback
        desk.close()
    }

    @Test
    fun correctingASpokenPromiseRemovesItFromLaterCallsButKeepsTheCoast() = runTest {
        open()
        send("The sea.")
        send("Yes.")
        advanceTimeBy(2_000)
        show()
        advanceTimeBy(4_000)
        show()
        val prior = screen.save
        allowed = true
        sound.transcript = "I promise I'll get you home."
        desk.press()
        runCurrent()
        desk.release(cancel = false)
        show()
        assertTrue(screen.save.story.promises.isNotEmpty())
        desk.correct()
        runCurrent()
        assertEquals(prior.story, screen.save.story)
        desk.edit("My cat is at home.")
        desk.send()
        show()
        desk.endCall()
        runCurrent()
        desk.resume()
        show()
        assertTrue(screen.save.story.promises.isEmpty())
        assertNotEquals(line("promise.resume").en, screen.caption)
        assertEquals(prior.events, screen.save.events)
        assertEquals(prior.heard, screen.save.heard)
        assertTrue(screen.save.canUndo)
        desk.close()
    }

    @Test
    fun lateInferenceCannotTalkOverAStationOrResurrectAnUndoneChange() = runTest {
        val started = CountDownLatch(1)
        val finished = CountDownLatch(1)
        val late = CompletableDeferred<String>()
        val model = object : Dialogue {
            override suspend fun check(lang: Lang, preview: Boolean, install: Boolean) = ModelStatus(true, "local")
            override suspend fun reply(conversation: Conversation, jev: Boolean): String =
                withContext(NonCancellable) {
                    started.countDown()
                    late.await().also { finished.countDown() }
                }
            override suspend fun audio(callId: String, line: Line, lang: Lang): ByteArray? = null
            override fun cancel() = Unit // Simulate an uncooperative platform task.
            override fun close() = Unit
        }
        open(model)
        send("The sea.")
        send("Yes.")
        send("Do you like tea?")
        assertTrue(started.await(5, TimeUnit.SECONDS))
        assertEquals(Signal.THINKING, screen.signal)
        desk.tune(Station.TRANSIT)
        show()
        assertEquals(line("transit.ADD_COAST").en, screen.caption)
        desk.page(Page.LOG)
        runCurrent()
        desk.undo()
        runCurrent()
        desk.page(Page.RADIO)
        show()
        late.complete("I like tea.")
        assertTrue(finished.await(5, TimeUnit.SECONDS))
        show()
        assertTrue(screen.save.events.isEmpty())
        assertEquals(line("dry.transit").en, screen.caption)
        desk.replay()
        show()
        assertEquals(line("dry.transit").en, screen.caption)
        desk.close()
    }

    @Test
    fun chooseOnlyOneRelevantApprovedNote() {
        val notes = listOf(Memory("1", "rye bread"), Memory("2", "black coffee"))
        assertEquals("rye bread", notes.relevant("Which bread?"))
        assertNull(notes.relevant("What's the weather?"))
        assertEquals("black coffee", notes.relevant("Помнишь?"))
    }
}
