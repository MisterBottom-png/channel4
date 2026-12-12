package bellwick.ui

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawWithCache
import androidx.compose.ui.geometry.*
import androidx.compose.ui.graphics.*
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.scale
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.*
import androidx.compose.ui.text.PlatformTextStyle
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.*
import bellwick.R
import bellwick.artResource

internal val Paper = Color(0xFFF6F0DF)
internal val Glass = Color(0xFFAAE6D0)
internal val Fog = Color(0xFFBDD0C5)
internal val Ink = Color(0xFF102625)
internal val Black = Color(0xFF061617)
internal val Orange = Color(0xFFFF9564)
internal val Condensed = FontFamily(android.graphics.Typeface.create("sans-serif-condensed", android.graphics.Typeface.BOLD))

@Composable
internal fun Print(
    text: String,
    modifier: Modifier = Modifier,
    color: Color = Paper,
    size: Int = 16,
    weight: FontWeight = FontWeight.Normal,
    spacing: Float = 0f,
    family: FontFamily = FontFamily.SansSerif,
    align: TextAlign = TextAlign.Start,
) {
    Text(
        text, modifier, color, style = TextStyle(
            fontFamily = family, fontSize = size.sp, fontWeight = weight,
            lineHeight = (size * if (size > 16) 1.28f else 1.32f).sp,
            letterSpacing = spacing.sp, textAlign = align,
            platformStyle = PlatformTextStyle(includeFontPadding = false),
        ),
    )
}

@Composable
internal fun Enamel() {
    Image(
        painterResource(R.drawable.radio_enamel), null, Modifier.fillMaxSize(),
        contentScale = ContentScale.Crop,
    )
    Box(
        Modifier.fillMaxSize().background(
            Brush.verticalGradient(listOf(Color(0x26489F91), Color.Transparent, Color(0x55021317))),
        ).background(
            Brush.horizontalGradient(
                0f to Color(0x6600080C), 0.03f to Color.Transparent,
                0.97f to Color.Transparent, 1f to Color(0x6600080C),
            ),
        ),
    )
}

@Composable
internal fun BoxScope.Texture(id: String, alpha: Float) {
    artResource(id)?.let {
        Image(painterResource(it), null, Modifier.matchParentSize(), contentScale = ContentScale.Crop, alpha = alpha)
    }
}

internal fun Modifier.recess(radius: Int = 8): Modifier {
    val lip = RoundedCornerShape(radius.dp)
    return clip(lip).background(Brush.verticalGradient(listOf(Color(0xFF061719), Color(0xFF65807A))))
        .padding(1.dp).clip(lip).background(Black).padding(4.dp).clip(RoundedCornerShape((radius - 3).dp))
}

internal enum class Plate(val colors: List<Color>, val ink: Color, val edge: Color) {
    Bone(listOf(Color(0xFFF9EFD5), Color(0xFFD8CCAD)), Ink, Color(0xFF847755)),
    Sea(listOf(Color(0xFFBFEED8), Color(0xFF83C5AE)), Ink, Color(0xFF547C71)),
    Onyx(listOf(Color(0xFF375451), Color(0xFF1F3736)), Paper, Color(0xFF0E201F)),
    Copper(listOf(Color(0xFFFFA06E), Color(0xFFF67A46)), Color(0xFF2D1A13), Color(0xFF9C4328)),
}

@Composable
internal fun Key(
    tag: String, onClick: () -> Unit, modifier: Modifier = Modifier, plate: Plate = Plate.Onyx,
    chosen: Boolean? = null, enabled: Boolean = true, content: @Composable BoxScope.(Color) -> Unit,
) {
    val source = remember { MutableInteractionSource() }
    val pressed by source.collectIsPressedAsState()
    Keycap(
        modifier.testTag(tag).semantics { if (chosen != null) selected = chosen }.clickable(
            interactionSource = source, indication = null, role = Role.Button, enabled = enabled, onClick = onClick,
        ),
        plate, pressed || chosen == true, enabled, content,
    )
}

@Composable
internal fun Keycap(
    modifier: Modifier, plate: Plate, down: Boolean, enabled: Boolean = true,
    content: @Composable BoxScope.(Color) -> Unit,
) {
    val rim = RoundedCornerShape(8.dp)
    val face = RoundedCornerShape(6.dp)
    val travel = if (down) 3.dp else 0.dp
    Box(
        modifier.heightIn(min = 50.dp).background(Color(0xFF54736B), rim).padding(bottom = 1.dp)
            .background(Black, rim).padding(2.dp).padding(top = travel)
            .background(plate.edge, face).padding(bottom = 4.dp - travel)
            .background(Brush.verticalGradient(plate.colors), face).border(1.dp, Color(0x35FFFFFF), face)
            .clip(face), contentAlignment = Alignment.Center,
    ) {
        if (plate == Plate.Onyx) Texture("radio_rubber", .23f)
        if (!enabled) Box(Modifier.matchParentSize().background(Color(0x6621302E)))
        content(if (enabled) plate.ink else Fog)
    }
}

@Composable
internal fun ButtonKey(
    text: String, tag: String, onClick: () -> Unit, modifier: Modifier = Modifier, plate: Plate = Plate.Onyx,
    chosen: Boolean? = null, enabled: Boolean = true, glyph: Glyph? = null,
) {
    Key(tag, onClick, modifier, plate, chosen, enabled) { ink ->
        Row(
            Modifier.padding(vertical = 8.dp, horizontal = 10.dp), horizontalArrangement = Arrangement.Center,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            if (chosen == true || glyph != null) {
                Symbol(glyph ?: Glyph.Check, ink, 19)
                Spacer(Modifier.width(6.dp))
            }
            Print(text, color = ink, size = 16, weight = FontWeight.Bold, family = Condensed, align = TextAlign.Center)
        }
    }
}

internal enum class Glyph {
    Tower, Settings, Type, Replay, Book, Power, Close, Mic, Check, Wave, Plus, Minus, Zoom, Stop, Send,
}

/** A single engraved stroke weight on the keyboard, tuning panel and log. */
@Composable
internal fun Symbol(glyph: Glyph, color: Color = Paper, diameter: Int = 24) {
    Canvas(Modifier.size(diameter.dp)) {
        scale(size.width / 24f, pivot = Offset.Zero) {
            val stroke = Stroke(width = 1.8f, cap = StrokeCap.Round, join = StrokeJoin.Round)
            fun line(x: Int, y: Int, x2: Int, y2: Int) = drawLine(
                color, Offset(x.toFloat(), y.toFloat()), Offset(x2.toFloat(), y2.toFloat()), 1.8f, StrokeCap.Round,
            )
            fun arc(start: Float, sweep: Float, x: Int, y: Int, d: Int) = drawArc(
                color, start, sweep, false, Offset(x.toFloat(), y.toFloat()), Size(d.toFloat(), d.toFloat()), style = stroke,
            )
            when (glyph) {
                Glyph.Tower -> {
                    drawCircle(color, 2.2f, Offset(12f, 9f))
                    for (r in listOf(6, 10)) {
                        arc(-40f, 80f, 12 - r, 9 - r, r * 2)
                        arc(140f, 80f, 12 - r, 9 - r, r * 2)
                    }
                    line(8, 22, 12, 10); line(16, 22, 12, 10); line(10, 18, 14, 18)
                }
                Glyph.Settings -> {
                    for ((x, y) in listOf(15 to 5, 8 to 12, 15 to 19)) {
                        line(3, y, x - 3, y); line(x + 3, y, 21, y)
                        drawCircle(color, 2.4f, Offset(x.toFloat(), y.toFloat()), style = stroke)
                    }
                }
                Glyph.Type -> {
                    drawRoundRect(color, Offset(1f, 5f), Size(22f, 14f), CornerRadius(2f), style = stroke)
                    for (x in 4..20 step 4) for (y in 9..12 step 3)
                        drawCircle(color, .9f, Offset(x.toFloat(), y.toFloat()))
                    line(8, 15, 16, 15)
                }
                Glyph.Replay -> {
                    arc(215f, 293f, 4, 4, 16); line(4, 3, 4, 8); line(4, 8, 9, 8)
                    drawPath(Path().apply { moveTo(10f, 8f); lineTo(16f, 12f); lineTo(10f, 16f); close() }, color)
                }
                Glyph.Book -> {
                    drawRoundRect(color, Offset(5f, 2f), Size(15f, 20f), CornerRadius(2f), style = stroke)
                    for (y in 6..18 step 4) line(3, y, 7, y)
                    line(11, 7, 16, 7); line(11, 11, 15, 11)
                }
                Glyph.Power -> { arc(-55f, 290f, 4, 4, 16); line(12, 2, 12, 11) }
                Glyph.Close -> { line(5, 5, 19, 19); line(5, 19, 19, 5) }
                Glyph.Mic -> {
                    drawRoundRect(color, Offset(9f, 2f), Size(6f, 12f), CornerRadius(3f), style = stroke)
                    arc(0f, 180f, 5, 4, 14); line(12, 18, 12, 22); line(8, 22, 16, 22)
                }
                Glyph.Check -> { line(4, 12, 10, 18); line(10, 18, 21, 6) }
                Glyph.Wave -> listOf(3, 6, 10, 5, 2).forEachIndexed { index, h ->
                    line(4 + index * 4, 12 - h, 4 + index * 4, 12 + h)
                }
                Glyph.Minus -> line(4, 12, 20, 12)
                Glyph.Plus -> { line(4, 12, 20, 12); line(12, 4, 12, 20) }
                Glyph.Zoom -> {
                    drawCircle(color, 7f, Offset(10f, 10f), style = stroke)
                    line(15, 15, 21, 21); line(7, 10, 13, 10); line(10, 7, 10, 13)
                }
                Glyph.Stop -> drawRoundRect(color, Offset(5f, 5f), Size(14f, 14f), CornerRadius(2f))
                Glyph.Send -> { line(4, 12, 20, 12); line(13, 5, 20, 12); line(13, 19, 20, 12) }
            }
        }
    }
}

@Composable
internal fun Tool(label: String, tag: String, glyph: Glyph, action: () -> Unit, color: Color = Paper) {
    Box(
        Modifier.testTag(tag).size(48.dp).clip(RoundedCornerShape(8.dp))
            .semantics { contentDescription = label }.clickable(role = Role.Button, onClick = action),
        contentAlignment = Alignment.Center,
    ) { Symbol(glyph, color, 24) }
}

internal fun Modifier.slots(): Modifier = drawWithCache {
    val w = 3.dp.toPx()
    val pitch = 6.dp.toPx()
    val count = (size.width / pitch).toInt()
    onDrawBehind {
        repeat(count) {
            val x = center.x - pitch * ((count - 1) / 2f - it)
            drawLine(Color(0x795E857C), Offset(x, w), Offset(x, size.height - w / 2), w, StrokeCap.Round)
            drawLine(Black, Offset(x, w / 2), Offset(x, size.height - w), w, StrokeCap.Round)
        }
    }
}
