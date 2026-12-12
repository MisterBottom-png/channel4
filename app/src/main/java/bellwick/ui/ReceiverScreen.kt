package bellwick.ui

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.toggleable
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Slider
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.*
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import bellwick.*
import bellwick.core.Lang

@Composable
fun ReceiverScreen(state: Receiver, actions: Controls) {
    MaterialTheme(colorScheme = darkColorScheme(primary = Glass, onPrimary = Ink, background = Black, onBackground = Paper)) {
        Box(Modifier.fillMaxSize().background(Black)) {
            Enamel()
            Box(
                Modifier.safeDrawingPadding().imePadding().widthIn(max = 540.dp).fillMaxSize()
                    .padding(horizontal = 16.dp, vertical = 8.dp).align(Alignment.TopCenter),
            ) {
                when (state.page) {
                    Page.SETUP, Page.PAUSE -> Welcome(state, actions)
                    Page.RADIO -> {
                        BackHandler { if (state.typing) actions.closeType() else actions.endCall() }
                        Radio(state, actions)
                    }
                    Page.LOG, Page.SETTINGS -> {
                        val close = { actions.page(Page.RADIO) }
                        BackHandler(onBack = close)
                        if (state.page == Page.LOG) PrivateLog(state, actions, close)
                        else Settings(state, actions, close)
                    }
                }
            }
        }
    }
}

@Composable
internal fun Panel(tag: String = "radio", content: @Composable ColumnScope.(Dp) -> Unit) {
    BoxWithConstraints(Modifier.fillMaxSize().testTag(tag)) {
        val available = maxHeight
        Column(
            Modifier.fillMaxWidth().verticalScroll(rememberScrollState()).heightIn(min = available),
        ) { content(available) }
    }
}

@Composable
internal fun ColumnScope.Spring() {
    Spacer(Modifier.height(8.dp))
    Spacer(Modifier.weight(1f))
}

@Composable
internal fun Divider() = Spacer(Modifier.fillMaxWidth().height(1.dp).background(Color(0x555D8E81)))

@Composable
private fun Welcome(state: Receiver, actions: Controls) {
    val first = state.page == Page.SETUP
    val tag = if (first) "start" else "resume"
    // Keep the call control in thumb reach even with a tall system cutout or enlarged text.
    Column(Modifier.fillMaxSize()) {
        Box(Modifier.weight(1f)) {
            Panel(if (first) "setup" else "pause") { height ->
                Masthead(state.lang)
                Spring()
                Tuner(state, showScale = height >= 590.dp)
                Spring()
                Print(state.label("local_conditions"), Modifier.semantics { heading() }, size = 27,
                    family = Condensed, weight = FontWeight.Bold)
                Spacer(Modifier.height(6.dp))
                Print(state.label(if (first) "setup_detail" else "play_hint"), color = Paper, size = 17)
                Spring()
                LanguageKeys(state, actions)
                Spring()
                Sound(state, actions)
                if (state.reduced && state.model.isNotBlank()) {
                    Print(state.label("reduced"), color = Fog, size = 14)
                }
                if (state.message.isNotBlank()) Print(state.message, color = Orange)
                Spacer(Modifier.weight(1f))
            }
        }
        Spacer(Modifier.height(8.dp))
        ButtonKey(
            state.label(tag).uppercase(), tag, if (first) actions::start else actions::resume,
            Modifier.fillMaxWidth().heightIn(min = 62.dp), Plate.Copper, glyph = Glyph.Power,
        )
    }
}

@Composable
internal fun PageTitle(title: String, closeLabel: String, close: () -> Unit) {
    Row(verticalAlignment = Alignment.CenterVertically) {
        Print(title, Modifier.weight(1f).semantics { heading() }, size = 26, family = Condensed, weight = FontWeight.Bold)
        Tool(closeLabel, "close", Glyph.Close, close)
    }
    Divider()
}

@Composable
internal fun Section(text: String) {
    Print(text.uppercase(), Modifier.padding(top = 8.dp).semantics { heading() }, color = Glass,
        size = 15, weight = FontWeight.Bold, spacing = 1.1f, family = Condensed)
}

@Composable
private fun LanguageKeys(state: Receiver, actions: Controls) {
    Row(Modifier.fillMaxWidth().height(IntrinsicSize.Min), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
        Lang.entries.forEach { lang ->
            val selected = state.lang == lang
            ButtonKey(
                state.label(if (lang == Lang.EN) "language_en" else "language_ru"),
                if (lang == Lang.EN) "english" else "russian", { actions.language(lang) },
                Modifier.weight(1f).fillMaxHeight(), if (selected) Plate.Sea else Plate.Onyx, selected,
            )
        }
    }
}

@Composable
private fun Sound(state: Receiver, actions: Controls) {
    Toggle(state, "sound", if (state.sound) "on" else "off", state.sound, actions::sound)
}

@Composable
private fun Toggle(
    state: Receiver, tag: String, detailKey: String, checked: Boolean,
    changed: (Boolean) -> Unit, enabled: Boolean = true,
) {
    Row(
        Modifier.fillMaxWidth().heightIn(min = 50.dp).testTag(tag)
            .toggleable(checked, enabled, Role.Switch, onValueChange = changed).padding(vertical = 5.dp),
        horizontalArrangement = Arrangement.spacedBy(12.dp), verticalAlignment = Alignment.CenterVertically,
    ) {
        Print(state.label(tag), Modifier.weight(1f), color = if (enabled) Paper else Fog)
        Print(state.label(if (enabled) detailKey else "unavailable"), color = if (checked) Glass else Fog, size = 14)
        Box(
            Modifier.width(48.dp).height(26.dp).recess(12).background(if (checked) Glass else Ink),
            contentAlignment = if (checked) Alignment.CenterEnd else Alignment.CenterStart,
        ) { Box(Modifier.padding(1.dp).size(14.dp).background(if (checked) Ink else Paper, RoundedCornerShape(8.dp))) }
    }
}

@Composable
private fun Settings(state: Receiver, actions: Controls, close: () -> Unit) {
    var confirming by remember { mutableStateOf(false) }
    Column {
        PageTitle(state.label("settings"), state.label("close"), close)
        Column(
            Modifier.fillMaxWidth().verticalScroll(rememberScrollState()),
            verticalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            Section(state.label("language"))
            LanguageKeys(state, actions)
            Sound(state, actions)
            Print(state.label("ambience"), color = Fog)
            Slider(
                value = state.ambience, onValueChange = actions::ambience, enabled = state.sound,
                modifier = Modifier.testTag("ambience").semantics { contentDescription = state.label("ambience") },
            )
            if (state.speech.isNotEmpty()) Print(state.label("mic") + " · " + state.speech, color = Fog)
            if (state.voice.isNotEmpty()) Print(state.label("voice") + " · " + state.voice, color = Fog)
            ButtonKey(state.label("voice_install"), "install_voice", actions::installVoice, Modifier.fillMaxWidth())
            Print(state.label("play_hint"), color = Fog)
            Divider()
            Section(state.label("model"))
            if (state.reduced) {
                Print(state.label("reduced"), color = Orange, weight = FontWeight.Bold)
                Print(state.label("reduced_detail"))
            }
            if (state.model.isNotBlank()) Print(state.model, color = Fog)
            Toggle(state, "preview", if (state.preview) "on" else "off", state.preview, actions::preview)
            Print(state.label("download_detail"), color = Fog)
            ButtonKey(state.label("retry"), "retry", actions::retry, Modifier.fillMaxWidth(), glyph = Glyph.Replay)
            if (state.message.isNotBlank()) Print(state.message, color = Orange)
            Divider()
            Section(state.label("privacy"))
            Print(state.label("jev_detail"), color = Fog)
            Toggle(state, "jev", if (state.jev) "on" else "off", state.jev, actions::jev, state.jevAvailable)
            Print(state.label("online_detail"), color = Fog)
            Toggle(state, "online_voice", if (state.online) "on" else "off", state.online, actions::online, state.onlineAvailable)
            Divider()
            if (confirming) {
                BackHandler { confirming = false }
                Print(state.label("reset_detail"))
                ButtonKey(state.label("cancel"), "cancel", { confirming = false }, Modifier.fillMaxWidth())
                ButtonKey(state.label("confirm_reset"), "confirm_reset", actions::reset, Modifier.fillMaxWidth(), Plate.Copper)
            } else {
                ButtonKey(state.label("reset"), "reset", { confirming = true }, Modifier.fillMaxWidth())
            }
            Spacer(Modifier.height(10.dp))
        }
    }
}
