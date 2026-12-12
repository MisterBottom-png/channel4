package bellwick.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.LayoutCoordinates
import androidx.compose.ui.layout.boundsInWindow
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.layout.positionInWindow
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.*
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import bellwick.*
import bellwick.content.ui
import bellwick.core.*
import java.util.BitSet
import kotlin.math.roundToInt

internal fun Receiver.label(key: String) = ui(lang, key)
internal fun Station.nameKey() = when (this) {
    Station.WEATHER -> "weather"
    Station.TRANSIT -> "transit"
    Station.NOTICES -> "notices"
    Station.DESK -> "night_desk"
}

@Composable
internal fun Radio(state: Receiver, actions: Controls) {
    if (state.typing && state.station == Station.DESK) {
        Column(Modifier.fillMaxSize(), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            BoxWithConstraints(Modifier.weight(1f)) {
                val room = maxHeight
                Column(Modifier.verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    if (room >= 420.dp) {
                        Masthead(state.lang, actions)
                        Tuner(state, showPlate = room >= 550.dp && LocalDensity.current.fontScale < 1.25f)
                    }
                    Caption(state, actions)
                }
            }
            Presets(state, actions, compact = true)
            Composer(state, actions)
        }
        return
    }

    Panel { height ->
        val spacious = height >= 640.dp && LocalDensity.current.fontScale < 1.25f
        Masthead(state.lang, actions)
        Spring()
        Tuner(state, showPlate = spacious)
        Spring()
        Caption(state, actions)
        Spring()
        Presets(state, actions)
        Spring()
        if (state.station == Station.DESK) {
            PushToTalk(state, actions)
        } else {
            ButtonKey(
                state.label("replay"), "replay", actions::replay, Modifier.fillMaxWidth().heightIn(min = 70.dp),
                plate = Plate.Copper, glyph = Glyph.Replay,
            )
        }
        Spring()
        if (LocalDensity.current.fontScale > 1.75f) {
            if (state.station == Station.DESK) {
                ButtonKey(state.label("type"), "type", actions::type, Modifier.fillMaxWidth(), glyph = Glyph.Type)
                Spacer(Modifier.height(6.dp))
                ButtonKey(state.label("replay"), "replay", actions::replay, Modifier.fillMaxWidth(), glyph = Glyph.Replay)
                Spacer(Modifier.height(6.dp))
            }
            ButtonKey(state.label("log"), "log", { actions.page(Page.LOG) }, Modifier.fillMaxWidth(), glyph = Glyph.Book)
        } else Row(Modifier.fillMaxWidth().height(IntrinsicSize.Min), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            @Composable
            fun RowScope.aux(tag: String, icon: Glyph, click: () -> Unit) {
                Key(tag, click, Modifier.weight(1f).fillMaxHeight()) { color ->
                    Column(Modifier.padding(6.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                        Symbol(icon, color, 19)
                        Print(state.label(tag), size = 14, color = color, weight = FontWeight.Medium,
                            align = TextAlign.Center)
                    }
                }
            }
            if (state.station == Station.DESK) {
                aux("type", Glyph.Type, actions::type)
                aux("replay", Glyph.Replay, actions::replay)
            }
            aux("log", Glyph.Book) { actions.page(Page.LOG) }
        }
    }
}

@Composable
private fun Caption(state: Receiver, actions: Controls) {
    val desk = state.station == Station.DESK
    val hot = state.signal == Signal.CAPTURING
    val status = when (state.signal) {
        Signal.CAPTURING -> "transmitting"
        Signal.SPEAKING -> "incoming"
        Signal.THINKING -> "thinking"
        Signal.TUNING -> "tuning"
        Signal.TRANSCRIBING -> "transcribing"
        Signal.IDLE -> when {
            state.pending -> "pending"
            state.agreed -> "agreed"
            else -> "idle"
        }
    }
    val signal = if (hot || state.pending) Orange else Glass
    Column(
        Modifier.fillMaxWidth().recess().background(Brush.verticalGradient(listOf(Black, Color(0xFF112B2B))))
            .heightIn(min = 120.dp).padding(horizontal = 13.dp, vertical = 10.dp)
            .semantics { liveRegion = LiveRegionMode.Polite },
        verticalArrangement = Arrangement.spacedBy(5.dp),
    ) {
        Row(
            Modifier.fillMaxWidth().testTag("status"),
            verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(7.dp),
        ) {
            val name = if (desk) "vera" else state.station.nameKey()
            Symbol(if (hot) Glyph.Mic else Glyph.Wave, signal, 18)
            Print(state.label(name).uppercase(), Modifier.weight(1f), color = signal, size = 14,
                weight = FontWeight.Bold, family = Condensed, spacing = 1.2f)
            Print(state.label(status).uppercase(), Modifier.weight(1.7f), color = signal, size = 12,
                align = TextAlign.End, spacing = .6f, family = Condensed)
        }
        if (state.cue.isNotBlank()) Print(state.cue, color = Fog, size = 14)
        if (state.caption.isNotBlank()) {
            // The same sentence can occur in two different turns. Only acknowledge the turn laid out.
            key(state.turn, state.caption) {
                val coverage = remember { ReadbackCoverage() }
                var laidOut by remember { mutableStateOf(false) }
                Print(state.caption, Modifier.fillMaxWidth().testTag("caption").onGloballyPositioned {
                    if (it.size.height > 0 && coverage.seenAll(it)) laidOut = true
                }, size = 19)
                if (laidOut) LaunchedEffect(Unit) {
                    withFrameNanos { }
                    actions.presented(state.turn)
                }
            }
        }
        if (desk && state.lastSpoken && state.lastInput.isNotBlank()) {
            Divider()
            Print(state.label("you") + " · " + state.lastInput, color = Fog)
            ButtonKey(state.label("correction"), "correct", actions::correct)
        }
        if (state.message.isNotBlank()) Print(state.message, color = Orange, size = 15)
    }
}

/** A scroll can jump over the middle of a readback. Only count the rows that actually entered the
 * clipped viewport, and start over on reflow. The set belongs to this one turn's composition. */
private class ReadbackCoverage {
    private val seen = BitSet()
    private var measured = androidx.compose.ui.unit.IntSize.Zero

    fun seenAll(layout: LayoutCoordinates): Boolean {
        if (measured != layout.size) {
            measured = layout.size
            seen.clear()
        }
        val clipped = layout.boundsInWindow()
        if (clipped.isEmpty || clipped.width.roundToInt() < measured.width) return false
        val top = layout.positionInWindow().y
        val first = (clipped.top - top).roundToInt().coerceIn(0, measured.height)
        val end = (clipped.bottom - top).roundToInt().coerceIn(first, measured.height)
        seen.set(first, end)
        return seen.nextClearBit(0) >= measured.height
    }
}

@Composable
private fun Presets(state: Receiver, actions: Controls, compact: Boolean = false) {
    val scale = LocalDensity.current.fontScale
    val perRow = when {
        compact -> 4
        scale > 1.75f -> 1
        scale > 1.18f -> 2
        else -> 4
    }
    Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
        Station.entries.chunked(perRow).forEach { stations ->
            Row(Modifier.fillMaxWidth().height(IntrinsicSize.Min), horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                for (station in stations) {
                    val selected = station == state.station
                    val number = "0" + (station.ordinal + 1)
                    val name = state.label(station.nameKey())
                    Key(
                        "station_" + number, { actions.tune(station) }, Modifier.weight(1f).fillMaxHeight(),
                        if (selected) Plate.Sea else Plate.Bone, selected,
                    ) { ink ->
                        if (perRow == 1) {
                            Row(Modifier.padding(6.dp), verticalAlignment = Alignment.CenterVertically) {
                                if (selected) Symbol(Glyph.Check, ink, 18)
                                Print("$number  $name", color = ink, family = Condensed, weight = FontWeight.Bold)
                            }
                        } else Column(
                            Modifier.padding(horizontal = 2.dp, vertical = 5.dp).let {
                                if (compact) it.semantics { contentDescription = name } else it
                            },
                            horizontalAlignment = Alignment.CenterHorizontally,
                        ) {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                if (selected) Symbol(Glyph.Check, ink, 15)
                                Print(number, color = ink, size = 21, weight = FontWeight.Bold, family = FontFamily.Monospace)
                            }
                            if (!compact) Print(name, color = ink, size = 14, weight = FontWeight.Bold,
                                family = Condensed, align = TextAlign.Center)
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun PushToTalk(state: Receiver, actions: Controls) {
    val recording = state.signal == Signal.CAPTURING
    val speak = state.label("hold_to_talk")
    val cancel = state.label("cancel_speech")
    val send = state.label("send_speech")
    val hint = state.label("play_hint")
    var held by remember { mutableStateOf(false) }
    val controls by rememberUpdatedState(actions)
    val hit = Modifier.fillMaxWidth().heightIn(min = 74.dp).testTag("hold")
        .semantics(mergeDescendants = true) {
            role = Role.Button
            // TalkBack users can start and stop with separate activations.
            onClick(if (recording) send else hint) {
                if (recording) controls.release(false) else controls.press()
                true
            }
            if (recording) customActions = listOf(CustomAccessibilityAction(cancel) {
                controls.release(true)
                true
            })
        }
        .pointerInput(Unit) {
            awaitEachGesture {
                val down = awaitFirstDown()
                down.consume()
                held = true
                var cancelTurn = true
                try {
                    controls.press()
                    while (true) {
                        val change = awaitPointerEvent().changes.singleOrNull() ?: break
                        val (x, y) = change.position
                        if (change.id != down.id || change.isConsumed || x < 0f || y < 0f ||
                            x >= size.width || y >= size.height) break
                        change.consume()
                        if (!change.pressed) {
                            cancelTurn = false
                            break
                        }
                    }
                } finally {
                    held = false
                    controls.release(cancelTurn)
                }
            }
        }
    Keycap(hit, Plate.Copper, held || recording) { ink ->
        Row(
            Modifier.fillMaxWidth().padding(11.dp), horizontalArrangement = Arrangement.spacedBy(10.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Box(Modifier.size(24.dp, 29.dp).slots())
            Column(Modifier.weight(1f), horizontalAlignment = Alignment.CenterHorizontally) {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(7.dp)) {
                    Symbol(if (recording) Glyph.Stop else Glyph.Mic, ink, 22)
                    Print((if (recording) state.label("transmitting") else speak).uppercase(), color = ink, size = 19,
                        weight = FontWeight.Bold, spacing = .8f, family = Condensed, align = TextAlign.Center)
                }
                if (recording) Print(state.label("slide_cancel"), color = ink, size = 14, align = TextAlign.Center)
            }
            Box(Modifier.size(24.dp, 29.dp).slots())
        }
    }
}

@Composable
private fun Composer(state: Receiver, actions: Controls) {
    val ready = state.draft.isNotBlank()
    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(5.dp)) {
        Tool(state.label("close"), "close_type", Glyph.Close, actions::closeType)
        Entry(state.draft, actions::edit, "draft", state.label("draft"), Modifier.weight(1f)) {
            if (ready) actions.send()
        }
        Key("send", actions::send, Modifier.size(56.dp).semantics { contentDescription = state.label("send") },
            Plate.Copper, enabled = ready) { Symbol(Glyph.Send, it) }
    }
}

@Composable
internal fun Entry(
    value: String, onChange: (String) -> Unit, tag: String, label: String, modifier: Modifier,
    onSend: () -> Unit,
) {
    val request = remember { FocusRequester() }
    BasicTextField(
        value, onChange, modifier.testTag(tag).focusRequester(request).semantics { contentDescription = label }
            .background(Paper, RoundedCornerShape(6.dp)).heightIn(min = 54.dp).padding(10.dp),
        maxLines = 4, textStyle = TextStyle(color = Ink, fontSize = 18.sp, lineHeight = 24.sp),
        cursorBrush = SolidColor(Ink),
        keyboardOptions = KeyboardOptions(autoCorrectEnabled = false, imeAction = ImeAction.Send),
        keyboardActions = KeyboardActions(onSend = { onSend() }),
        decorationBox = { field ->
            Box(contentAlignment = Alignment.CenterStart) {
                if (value.isEmpty()) Print(label, color = Color(0xFF465952))
                field()
            }
        },
    )
    LaunchedEffect(Unit) { request.requestFocus() }
}
