package bellwick.audio

import bellwick.Cue
import bellwick.core.Lang
import com.google.mlkit.genai.speechrecognition.SpeechRecognizerResponse.*
import java.io.File
import java.nio.ByteBuffer
import java.nio.ByteOrder
import java.util.Locale
import kotlin.math.abs
import kotlin.test.*
import kotlinx.coroutines.*
import kotlinx.coroutines.test.runTest

class AudioTest {
    @Test fun keepAllFinalSegmentsIncludingNegation() {
        val t = Transcript()
        t.accept(PartialTextResponse("да"))
        t.accept(FinalTextResponse("Да", emptyList()))
        t.accept(FinalTextResponse("нет, не надо.", emptyList()))
        assertNull(t.result())
        t.accept(CompletedResponse)
        assertEquals("Да нет, не надо.", t.result())
    }

    @Test fun neverApproveAPrefixBeforeTheCondition() {
        val t = Transcript()
        t.accept(FinalTextResponse("Yes", emptyList()))
        t.accept(PartialTextResponse("if you move"))
        t.accept(CompletedResponse)
        assertNull(t.result())
    }

    @Test fun silenceUnfinishedAndLateSpeechAreInvalid() {
        val t = Transcript()
        t.accept(CompletedResponse)
        assertNull(t.result())
        t.accept(FinalTextResponse("yes", emptyList()))
        assertNull(t.result())
        val cutOff = Transcript()
        cutOff.accept(FinalTextResponse("yes", emptyList()))
        assertNull(cutOff.result())
    }

    @Test fun onlyFinishedPlaybackCanAcknowledgeAReadback() {
        val state = Utterance()
        assertEquals(Playback.UNAVAILABLE, state.outcome())
        state.start()
        assertEquals(Playback.INTERRUPTED, state.outcome())
        state.complete()
        assertEquals(Playback.DONE, state.outcome())
        val cutOff = Utterance()
        cutOff.start()
        cutOff.stop()
        cutOff.complete() // Delayed callback must not restore interrupted readback.
        assertEquals(Playback.INTERRUPTED, cutOff.outcome())
    }

    @Test fun enforceInstalledOfflineLanguage() {
        for (lang in Lang.entries) {
            val locale = Locale.forLanguageTag(lang.tag)
            assertTrue(isLocal(lang, locale, false, emptySet()))
            assertFalse(isLocal(lang, locale, true, emptySet()))
            assertFalse(isLocal(lang, locale, false, setOf("networkTts")))
            assertFalse(isLocal(lang, locale, false, setOf("notInstalled")))
            assertFalse(isLocal(lang, Locale.FRANCE, false, emptySet()))
        }
    }

    @Test fun ambientLevelDucksAndRemainsIndependent() {
        assertEquals(0f, bedLevel(false, .7f, false, false))
        assertEquals(.7f, bedLevel(true, .7f, false, false))
        assertEquals(0f, bedLevel(true, .7f, true, false))
        assertEquals(.168f, bedLevel(true, .7f, false, true), .001f)
        assertEquals(.12f, bedLevel(true, .5f, false, true))
        assertEquals(0f, bedLevel(true, 0f, false, true))
    }

    @Test fun timeoutAndServiceFailureAllowFallbackButRetuneDoesNot() = runTest {
        assertNull(attempt(10) { delay(11); "late" })
        assertNull(attempt<String>(10) { error("service unavailable") })
        val job = async(start = CoroutineStart.UNDISPATCHED) {
            attempt(1_000) { delay(500); "late" }
        }
        job.cancel()
        assertFailsWith<CancellationException> { job.await() }
    }

    @Test fun allBundledCuesAndAmbientLoopAreDistinctMonoPcmWithHeadroom() {
        val dir = listOf(File("src/main/res/raw"), File("app/src/main/res/raw")).first { it.isDirectory }
        val names = Cue.entries.map { it.name.lowercase() } + "radiator"
        val hashes = names.map { name ->
            val bytes = dir.resolve("$name.wav").readBytes()
            val wav = ByteBuffer.wrap(bytes).order(ByteOrder.LITTLE_ENDIAN)
            assertEquals(1, wav.getShort(20).toInt())
            assertEquals(1, wav.getShort(22).toInt())
            assertEquals(24000, wav.getInt(24))
            assertEquals(16, wav.getShort(34).toInt())
            assertEquals(bytes.size - 44, wav.getInt(40))
            assertTrue(bytes.size < 1_000_000, "SoundPool sample too large")
            val peak = (44 until bytes.size step 2).maxOf { abs(wav.getShort(it).toInt()) }
            assertTrue(peak in 1000..26000, "$name headroom")
            assertEquals(0, wav.getShort(bytes.size - 2).toInt())
            bytes.contentHashCode()
        }
        assertEquals(names.size, hashes.distinct().size)
    }
}
