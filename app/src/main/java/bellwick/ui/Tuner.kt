package bellwick.ui

import android.graphics.Paint
import android.graphics.Typeface
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.*
import androidx.compose.ui.graphics.*
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import bellwick.*
import bellwick.content.ui
import bellwick.core.*

@Composable
internal fun Masthead(lang: Lang, actions: Controls? = null) {
    val large = LocalDensity.current.fontScale > 1.35f
    Row(Modifier.fillMaxWidth().heightIn(min = 60.dp), verticalAlignment = Alignment.CenterVertically) {
        if (LocalDensity.current.fontScale <= 1.75f) {
            Symbol(Glyph.Tower, Orange, 35)
            Spacer(Modifier.width(10.dp))
        }
        Column(Modifier.weight(1f)) {
            Print(ui(lang, "channel_4").uppercase(), size = 23, family = Condensed,
                weight = FontWeight.Bold, spacing = if (large) .4f else 1.5f)
            val town = ui(lang, "bellwick").uppercase()
            Print(if (large) "$town 03:17" else "$town  ·  03:17", size = 12,
                color = Glass, family = FontFamily.Monospace, spacing = if (large) 0f else 1.1f)
        }
        if (actions != null) {
            Tool(ui(lang, "settings"), "settings", Glyph.Settings, { actions.page(Page.SETTINGS) }, Fog)
            Tool(ui(lang, "end_call"), "end_call", Glyph.Power, actions::endCall, Orange)
        } else {
            Box(Modifier.width(64.dp).height(28.dp).slots())
        }
    }
}

/** The window always fits the full plate. Only the repository's confirmed panorama can appear here. */
@Composable
internal fun Tuner(state: Receiver, showPlate: Boolean = true, showScale: Boolean = true) {
    Column(Modifier.fillMaxWidth().recess(10)) {
        if (showPlate) {
            val id = state.save.panorama
            artResource(id)?.let {
                Image(
                    painterResource(it), artDescription(id, state.lang),
                    Modifier.fillMaxWidth().aspectRatio(2.2f),
                    contentScale = ContentScale.Fit,
                )
            }
            if (showScale) Spacer(Modifier.height(3.dp))
        }
        if (showScale) Box(
            Modifier.fillMaxWidth().height(55.dp)
                .background(Brush.verticalGradient(listOf(Color(0xFFC9AE7A), Color(0xFFFFE7B3), Color(0xFFE0C794)))),
        ) {
            Texture("ticket_paper", .25f)
            FrequencyScale(state.station)
        }
    }
}

@Composable
private fun FrequencyScale(station: Station) {
    val needle by animateFloatAsState(
        (station.ordinal + .5f) / 4f, animationSpec = tween(220), label = "needle",
    )
    val printed = remember {
        Paint(Paint.ANTI_ALIAS_FLAG).apply {
            typeface = Typeface.create("monospace", Typeface.BOLD)
            textAlign = Paint.Align.CENTER
        }
    }
    Canvas(Modifier.fillMaxSize()) {
        val w = size.width
        val h = size.height
        val left = w * .07f
        val step = (w - left * 2f) / 50f
        val y = h * .53f
        val ink = Color(0xFF3B3B30)
        printed.textSize = 13.dp.toPx().coerceAtMost(3f * step)
        printed.color = ink.toArgb()
        for (tick in -3..53) {
            val x = left + tick * step
            val major = tick % 10 == 0
            val mark = when {
                major -> 17.dp.toPx()
                tick % 5 == 0 -> 12.dp.toPx()
                else -> 7.dp.toPx()
            }
            drawLine(ink, Offset(x, y), Offset(x, y - mark), (if (major) 1.7f else .9f).dp.toPx())
            if (major) drawContext.canvas.nativeCanvas.drawText((88 + tick * 2 / 5).toString(), x, y + 16.dp.toPx(), printed)
        }
        drawLine(ink, Offset(0f, y), Offset(w, y), 1.dp.toPx())

        val pin = w * needle
        drawRect(Brush.horizontalGradient(
            listOf(Color.Transparent, Color(0x6FFF762B), Color.Transparent), pin - h * .42f, pin + h * .42f,
        ))
        val pointer = Color(0xFFBE3920)
        drawLine(Color(0x44332111), Offset(pin + 2.dp.toPx(), 0f), Offset(pin + 2.dp.toPx(), h), 3.dp.toPx())
        drawLine(pointer, Offset(pin, 0f), Offset(pin, h), 2.dp.toPx())
        drawPath(Path().apply {
            moveTo(pin - 6.dp.toPx(), 0f); lineTo(pin + 6.dp.toPx(), 0f)
            lineTo(pin, 11.dp.toPx()); close()
        }, pointer)
        drawRect(Brush.verticalGradient(
            0f to Color(0x88311C06), .16f to Color.Transparent, .85f to Color.Transparent, 1f to Color(0x66311C06),
        ))
        drawRect(Brush.horizontalGradient(
            0f to Color(0x55311C06), .08f to Color.Transparent, .92f to Color.Transparent, 1f to Color(0x55311C06),
        ))
    }
}
