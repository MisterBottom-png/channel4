package bellwick.acceptance

import android.Manifest
import android.content.pm.PackageManager
import android.net.TrafficStats
import android.os.Process
import androidx.compose.ui.test.*
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import bellwick.MainActivity
import bellwick.content.line
import bellwick.content.ui as label
import bellwick.core.Lang
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith

/** Fresh test install only. scripts/device-check.sh also exercises process death between phases. */
@RunWith(AndroidJUnit4::class)
class ReceiverTest {
    @get:Rule val ui = createAndroidComposeRule<MainActivity>()

    private fun awaitNode(matcher: SemanticsMatcher): SemanticsNodeInteraction {
        ui.waitUntil(timeoutMillis = 90_000) {
            ui.onAllNodes(matcher).fetchSemanticsNodes().isNotEmpty()
        }
        return ui.onNode(matcher)
    }

    private fun tag(id: String) = awaitNode(hasTestTag(id))

    private fun tap(id: String) {
        val key = tag(id).assertIsEnabled()
        if (id !in setOf("start", "send", "close")) key.performScrollTo()
        key.assertIsDisplayed().performClick()
    }

    private fun send(words: String) {
        tap("type")
        tag("draft").performTextReplacement(words)
        tap("send")
    }

    private fun caption(id: String, lang: Lang = Lang.EN) {
        awaitNode(hasText(line(id).text(lang), substring = true)).assertIsDisplayed()
        if (id.startsWith("offer.")) awaitNode(hasText(label(lang, "pending").uppercase())).assertExists()
    }

    private fun start(lang: Lang) {
        tap(if (lang == Lang.EN) "english" else "russian")
        val sound = tag("sound").performScrollTo()
        if (isOn().matches(sound.fetchSemanticsNode())) sound.performClick()
        sound.assertIsOff()
        tap("start")
        tag("station_04")
        // The panel appears before the first Room transaction completes on a cold relaunch.
        tag("caption")
        checkMic()
    }

    private fun checkMic() {
        assertEquals(PackageManager.PERMISSION_DENIED, ui.activity.checkSelfPermission(Manifest.permission.RECORD_AUDIO))
    }

    private fun checkTraffic(play: () -> Unit) {
        val uid = Process.myUid()
        val tx = TrafficStats.getUidTxBytes(uid)
        val rx = TrafficStats.getUidRxBytes(uid)
        assertTrue("No per-UID byte counters on this device", tx >= 0 && rx >= 0)
        play()
        ui.waitForIdle()
        checkMic()
        assertEquals("Unexpected outgoing traffic", tx, TrafficStats.getUidTxBytes(uid))
        assertEquals("Unexpected incoming traffic", rx, TrafficStats.getUidRxBytes(uid))
    }

    private fun agreeInEnglish() {
        start(Lang.EN)
        caption("bench.open")
        checkTraffic {
            tap("station_01")
            caption("dry.weather")
            tap("station_03")
            caption("dry.notices")
            tap("station_04")
            caption("desk.back")
            send("The sea.")
            caption("offer.ADD_COAST")
            send("Yes, if you move the houses first.")
            caption("negotiate")
            tap("station_02")
            caption("dry.transit")
            tap("station_04")
            caption("desk.back")
            send("The sea.")
            caption("offer.ADD_COAST")
            send("Yes. Right there.")
            caption("done.ADD_COAST")
            tap("station_02")
            caption("transit.ADD_COAST")
            tap("replay")
            caption("transit.ADD_COAST")
            tap("log")
            tag("art_bellwick_coast").assertIsDisplayed()
            awaitNode(hasText(line("log.ADD_COAST").en, substring = true)).assertExists()
        }
    }

    private fun undoInRussian() {
        start(Lang.RU)
        checkTraffic {
            tap("log")
            tag("art_bellwick_coast").assertIsDisplayed()
            awaitNode(hasText(line("log.ADD_COAST").ru, substring = true)).assertExists()
            tap("undo")
            tag("art_bellwick_dry").assertIsDisplayed()
            ui.onNodeWithTag("art_bellwick_coast").assertDoesNotExist()
            tap("close")
            tap("station_02")
            caption("dry.transit", Lang.RU)
        }
    }

    @Test
    fun bilingualRadio() {
        when (val phase = InstrumentationRegistry.getArguments().getString("phase")) {
            "before" -> agreeInEnglish()
            "after" -> undoInRussian()
            null -> {
                agreeInEnglish()
                tap("close")
                tap("settings")
                tap("russian")
                tap("close")
                tap("log")
                awaitNode(hasText(line("log.ADD_COAST").ru, substring = true)).assertExists()
                tap("undo")
                tag("art_bellwick_dry").assertIsDisplayed()
            }
            else -> error("Unknown instrumentation phase $phase")
        }
    }
}
