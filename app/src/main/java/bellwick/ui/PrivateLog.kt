package bellwick.ui

import android.graphics.Paint
import android.graphics.Typeface
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.nativeCanvas
import androidx.compose.ui.graphics.painter.Painter
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import bellwick.*

@Composable
internal fun PrivateLog(state: Receiver, actions: Controls, close: () -> Unit) {
    var enlarged by remember { mutableStateOf<String?>(null) }
    val save = state.save
    val current = enlarged?.takeIf { it in save.art }
    if (current != null) {
        Viewer(state, current) { enlarged = null }
        return
    }

    Column {
        PageTitle(state.label("private_log"), state.label("close"), close)
        LazyColumn(
            Modifier.fillMaxWidth().testTag("journal"), verticalArrangement = Arrangement.spacedBy(12.dp),
            contentPadding = PaddingValues(vertical = 14.dp),
        ) {
            item {
                Illustration(state, save.panorama) { enlarged = save.panorama }
            }
            items(save.events.asReversed(), key = { "event_" + it.turnId }) { event ->
                val latest = event == save.events.last()
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Box(Modifier.fillMaxWidth().background(Paper)) {
                        Texture("ticket_paper", .4f)
                        Column(Modifier.fillMaxWidth().padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            Print(event.agreement.log.text(state.lang), color = Ink, size = 19,
                                family = Condensed, weight = FontWeight.Bold)
                            event.agreement.reports.forEach { (station, report) ->
                                if (save.heard.any { it.turnId == event.turnId && it.station == station }) {
                                    Print(state.label(station.nameKey()) + " · " + report.text(state.lang), color = Ink)
                                }
                            }
                        }
                    }
                    if (latest && save.canUndo) {
                        ButtonKey(state.label("undo"), "undo", actions::undo, Modifier.fillMaxWidth(), Plate.Copper)
                    }
                }
            }
            item {
                Section(state.label("memories"))
                Print(state.label("your_notes"), Modifier.padding(vertical = 6.dp), Fog)
            }
            val source = state.lastTurnId
            if (source != null && state.lastInput.isNotBlank() && save.memories.none { it.turnId == source }) {
                item(key = "last_" + source) { Note(state, actions, source, state.lastInput, saved = false) }
            }
            items(save.memories.asReversed(), key = { "note_" + it.turnId }) {
                Note(state, actions, it.turnId, it.text, saved = true)
            }
            items((save.art - save.panorama).toList().asReversed(), key = { "plate_" + it }) { id ->
                Illustration(state, id) { enlarged = id }
            }
        }
    }
}

@Composable
private fun Note(state: Receiver, actions: Controls, id: String, text: String, saved: Boolean) {
    var editing by remember(text) { mutableStateOf(false) }
    var draft by remember(text) { mutableStateOf(text) }
    val length = draft.trim().length
    val valid = length in 1..160
    val submit = {
        if (valid) {
            actions.remember(id, draft.trim())
            editing = false
        }
    }
    Column(verticalArrangement = Arrangement.spacedBy(7.dp)) {
        if (editing) {
            Entry(draft, { draft = it }, "note", state.label("edit"), Modifier.fillMaxWidth(), submit)
        } else {
            Print(text)
        }
        if (editing || !valid) Print("$length / 160", color = if (valid) Fog else Orange, size = 14)
        Row(Modifier.fillMaxWidth().height(IntrinsicSize.Min), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            val left = if (editing) "cancel" else "edit"
            val right = if (editing) "save" else if (saved) "forget" else "remember"
            ButtonKey(state.label(left), left, { draft = text; editing = !editing }, Modifier.weight(1f).fillMaxHeight())
            ButtonKey(state.label(right), right, {
                if (editing || !saved) submit() else actions.forget(id)
            }, Modifier.weight(1f).fillMaxHeight(), enabled = (saved && !editing) || valid)
        }
        Divider()
    }
}

@Composable
private fun Illustration(state: Receiver, id: String, open: () -> Unit) {
    val desc = artDescription(id, state.lang)
    val drawable = artResource(id)
    if (drawable == null) {
        Print(desc)
        return
    }
    val portrait = id.startsWith("vera_") || id == "driver"
    Column(
        Modifier.fillMaxWidth().testTag("art_" + id).clickable(
            role = Role.Button, onClickLabel = state.label("enlarge"), onClick = open,
        ), verticalArrangement = Arrangement.spacedBy(6.dp),
    ) {
        Box(Modifier.align(Alignment.CenterHorizontally).widthIn(max = if (portrait) 158.dp else 520.dp).recess()) {
            PlateImage(state, id, painterResource(drawable), null,
                Modifier.fillMaxWidth().aspectRatio(if (portrait) 1f else 2.2f))
        }
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            Symbol(Glyph.Zoom, Glass, 20)
            Print(desc, color = Fog, size = 15)
        }
    }
}

/** Printed into the picture's coordinate system so the stamp stays inside the ticket as it zooms. */
@Composable
private fun PlateImage(state: Receiver, id: String, painter: Painter, desc: String?, modifier: Modifier) {
    Box(modifier) {
        Image(painter, desc, Modifier.matchParentSize(), contentScale = ContentScale.Fit)
        if (id == "ticket_two") {
            val town = state.label("bellwick").uppercase()
            val ink = Ink.copy(alpha = .8f)
            val type = remember {
                Paint(Paint.ANTI_ALIAS_FLAG).apply {
                    textAlign = Paint.Align.CENTER
                    typeface = Typeface.create("monospace", Typeface.BOLD)
                    color = ink.toArgb()
                }
            }
            Canvas(Modifier.matchParentSize()) {
                val w = size.width
                val h = size.height
                val paper = drawContext.canvas.nativeCanvas
                type.textSize = h * .55f
                paper.drawText("6", w * .23f, h * .7f, type)
                drawLine(ink, Offset(w * .35f, h * .27f), Offset(w * .35f, h * .73f), h * .01f)
                type.textSize = h * .14f
                paper.drawText(town, w * .57f, h * .45f, type)
                type.textSize = h * .13f
                paper.drawText("03:17", w * .57f, h * .67f, type)
            }
        }
    }
}

@Composable
private fun Viewer(state: Receiver, id: String, close: () -> Unit) {
    BackHandler(onBack = close)
    var scale by remember(id) { mutableIntStateOf(2) }
    val desc = artDescription(id, state.lang)
    val drawable = artResource(id) ?: return
    Column(Modifier.fillMaxSize()) {
        PageTitle(state.label("private_log"), state.label("close"), close)
        BoxWithConstraints(Modifier.fillMaxWidth().weight(1f).background(Black)) {
            val width = maxWidth
            val x = rememberScrollState()
            val y = rememberScrollState()
            val painter = painterResource(drawable)
            val vertical = painter.intrinsicSize.height / painter.intrinsicSize.width
            Box(Modifier.fillMaxSize().verticalScroll(y).horizontalScroll(x), contentAlignment = Alignment.Center) {
                PlateImage(state, id, painter, desc, Modifier.width(width * scale).height(width * scale * vertical))
            }
        }
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceEvenly) {
            Tool(state.label("zoom_out"), "zoom_out", Glyph.Minus, { scale = (scale - 1).coerceAtLeast(1) })
            Tool(state.label("zoom_in"), "zoom_in", Glyph.Plus, { scale = (scale + 1).coerceAtMost(4) })
        }
    }
}
