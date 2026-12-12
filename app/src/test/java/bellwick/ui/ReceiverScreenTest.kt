package bellwick.ui

import android.graphics.Bitmap
import android.graphics.Canvas
import androidx.activity.ComponentActivity
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.test.*
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.dp
import androidx.lifecycle.lifecycleScope
import bellwick.*
import bellwick.content.line
import bellwick.content.ui
import bellwick.core.*
import bellwick.story.BellwickEngine
import java.io.File
import kotlin.test.assertEquals
import kotlin.test.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/** Native Android Views and Compose drawn by Robolectric. No model or microphone required. */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w360dp-h780dp-port-xhdpi")
class ReceiverScreenTest {
    @get:Rule val compose = createAndroidComposeRule<ComponentActivity>()
    private fun node(tag: String) = compose.onNodeWithTag(tag)
    private fun tap(tag: String) = node(tag).apply {
        if (tag != "start") performScrollTo()
    }.assertIsDisplayed().performClick()

    private fun capture(file: String) {
        compose.waitForIdle()
        compose.runOnIdle {
            val root = compose.activity.window.decorView
            val pixels = Bitmap.createBitmap(root.width, root.height, Bitmap.Config.ARGB_8888)
            root.draw(Canvas(pixels))
            val folder = File("build/reports/receiver").apply { mkdirs() }
            File(folder, "$file.png").outputStream().use { pixels.compress(Bitmap.CompressFormat.PNG, 100, it) }
            pixels.recycle()
        }
    }

    private fun desk(): Desk = compose.runOnIdle {
        val activity = compose.activity
        activity.enableEdgeToEdge()
        val prefs = activity.getSharedPreferences("screen-test", 0)
        prefs.edit().clear().apply()
        Desk(activity.lifecycleScope, Radio(BellwickEngine(), MemoryStore()), prefs, { false }, {}).apply {
            foreground()
        }
    }

    @Test
    fun typeThroughTheRealDeskAndInspectLog() {
        val desk = desk()
        compose.setContent {
            val state by desk.state.collectAsState()
            ReceiverScreen(state, desk)
        }
        capture("setup")
        tap("english")
        tap("sound")
        node("sound").assertIsOff()
        tap("start")
        node("caption").assertTextEquals(line("bench.open").en)
        node("type").assertIsDisplayed()
        capture("desk")
        fun type(text: String) {
            tap("type")
            node("draft").performTextInput(text)
            node("send").performClick()
        }
        type("The sea.")
        compose.onNodeWithText(ui(Lang.EN, "pending").uppercase()).assertExists()
        capture("offer")
        type("Yes. Right there.")
        tap("station_02")
        node("caption").assertTextEquals(line("transit.ADD_COAST").en)
        node("hold").assertDoesNotExist()
        node("type").assertDoesNotExist()
        capture("transit")
        tap("log")
        node("art_bellwick_coast").assertIsDisplayed()
        capture("log")
        node("art_bellwick_coast").performClick()
        node("zoom_in").performClick()
        node("close").performClick()
        node("undo").performClick()
        node("art_bellwick_coast").assertDoesNotExist()
        node("art_bellwick_dry").assertIsDisplayed()
        node("close").performClick()
        tap("settings")
        capture("settings")
        node("online_voice").assertIsNotEnabled()
        node("jev").assertIsNotEnabled()
        compose.runOnIdle { desk.close() }
    }

    @Test
    fun russianStartRemainsOnScreenWithTallSystemInsets() {
        val desk = desk()
        compose.runOnIdle { desk.language(Lang.RU) }
        compose.setContent {
            val state by desk.state.collectAsState()
            Box(Modifier.height(550.dp)) { ReceiverScreen(state, desk) }
        }
        capture("ru-start")
        val button = node("start").assertIsDisplayed().fetchSemanticsNode()
        assertTrue(button.boundsInWindow.height >= button.size.height - 1f)
        tap("start")
        node("caption").assertTextEquals(line("bench.open").ru)
        compose.runOnIdle { desk.close() }
    }

    @Test
    fun microphoneRefusalLeavesTypingAndOptInMemoryAvailable() {
        val desk = desk()
        compose.setContent {
            val state by desk.state.collectAsState()
            ReceiverScreen(state, desk)
        }
        tap("start")
        tap("hold")
        compose.runOnIdle { desk.permissionResult(false) }
        compose.onNodeWithText(ui(Lang.EN, "mic_denied")).assertExists()
        tap("type")
        node("draft").performTextInput("A very long sandwich order. ".repeat(7))
        node("send").performClick()
        tap("log")
        node("journal").performScrollToNode(hasTestTag("remember"))
        node("remember").assertIsNotEnabled()
        node("edit").performClick()
        node("note").performTextReplacement("No mustard.")
        node("save").performClick()
        compose.runOnIdle { assertEquals("No mustard.", desk.state.value.save.latestMemory?.text) }
        node("forget").performClick()
        compose.runOnIdle {
            assertEquals(emptyList(), desk.state.value.save.memories)
            desk.close()
        }
    }

    @Test
    @Config(qualifiers = "w320dp-h690dp-port-xhdpi")
    fun readingOnlyPartOfAnOversizedProposalDoesNotArmIt() {
        val desk = desk()
        val seen = mutableListOf<Long>()
        val controls = object : Controls by desk {
            override fun presented(turn: Long) { seen += turn }
        }
        val state = Receiver(
            page = Page.RADIO, lang = Lang.RU, turn = 42, sound = false, readback = true,
            caption = (line("offer.ADD_COAST").ru + " ").repeat(3),
        )
        compose.setContent {
            CompositionLocalProvider(LocalDensity provides Density(LocalDensity.current.density, 2f)) {
                Box(Modifier.height(350.dp)) { ReceiverScreen(state, controls) }
            }
        }
        val caption = node("caption").fetchSemanticsNode()
        assertTrue(caption.boundsInWindow.height in 1f..(caption.size.height - 1f))
        fun scroll() {
            compose.onNode(hasScrollAction()).performSemanticsAction(SemanticsActions.ScrollBy) { it(0f, 200f) }
            compose.waitForIdle()
        }
        scroll()
        assertTrue(seen.isEmpty())
        repeat(12) { if (seen.isEmpty()) scroll() }
        assertEquals(listOf(42L), seen)
        compose.runOnIdle { desk.close() }
    }

    @Test
    @Config(qualifiers = "w320dp-h690dp-port-xhdpi")
    fun russianWithDoubleTypeAndReservedKeyboardArea() {
        val desk = desk()
        compose.setContent {
            val state by desk.state.collectAsState()
            CompositionLocalProvider(LocalDensity provides Density(LocalDensity.current.density, 2f)) {
                // Reserve the space occupied by system bars and an IME. No real keyboard runs here.
                val insets = WindowInsets(top = 24.dp, bottom = if (state.typing) 272.dp else 36.dp)
                Box(Modifier.fillMaxSize().windowInsetsPadding(insets)) {
                    ReceiverScreen(state, desk)
                }
            }
        }
        tap("russian")
        tap("start")
        capture("ru-compact")
        tap("type")
        node("draft").performTextInput("Море.")
        node("send").assertIsDisplayed()
        capture("ru-typing")
        node("send").performClick()
        node("caption").assertTextEquals(line("offer.ADD_COAST").ru)
        tap("type")
        node("draft").performTextInput("Да нет, не надо.")
        node("send").performClick()
        tap("log")
        node("art_bellwick_dry").assertIsDisplayed()
        node("undo").assertDoesNotExist()
        compose.runOnIdle { desk.close() }
    }

    @Test
    fun russianControlsAndCancelledGestures() {
        val desk = desk()
        val releases = mutableListOf<Boolean>()
        val actions = object : Controls by desk {
            override fun press() {}
            override fun release(cancel: Boolean) { releases.add(cancel) }
        }
        compose.setContent {
            val state by desk.state.collectAsState()
            CompositionLocalProvider(LocalDensity provides Density(LocalDensity.current.density, 1.6f)) {
                ReceiverScreen(state, actions)
            }
        }
        tap("russian")
        tap("start")
        node("caption").assertTextEquals(line("bench.open").ru)
        capture("ru-large")
        node("hold").performScrollTo().performTouchInput {
            down(center)
            moveTo(Offset(center.x, -5f))
            moveTo(center)
            up()
        }
        node("hold").performTouchInput { down(center); up() }
        assertEquals(listOf(true, false), releases)
        tap("type")
        node("draft").performTextInput("Подожди")
        node("station_01").performClick()
        node("draft").assertDoesNotExist()
        tap("station_04")
        tap("type")
        node("draft").assertTextContains("Подожди")
        compose.runOnIdle { desk.close() }
    }
}
