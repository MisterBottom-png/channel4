package bellwick

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Bundle
import android.provider.Settings
import android.speech.tts.TextToSpeech
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.runtime.getValue
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.lifecycleScope
import bellwick.core.Radio
import bellwick.audio.RadioVoice
import bellwick.dialogue.LocalDialogue
import bellwick.store.RoomStore
import bellwick.story.BellwickEngine
import bellwick.ui.ReceiverScreen

class MainActivity : ComponentActivity() {
    private lateinit var desk: Desk
    private lateinit var store: RoomStore
    private var requesting = false
    private val mic = registerForActivityResult(ActivityResultContracts.RequestPermission()) { allowed ->
        requesting = false
        desk.permissionResult(allowed)
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val bars = SystemBarStyle.dark(android.graphics.Color.TRANSPARENT)
        enableEdgeToEdge(statusBarStyle = bars, navigationBarStyle = bars)
        store = RoomStore.open(this)
        desk = Desk(
            scope = lifecycleScope,
            radio = Radio(BellwickEngine(), store),
            voice = RadioVoice(this) { if (::desk.isInitialized) desk.lostAudio() },
            dialogue = LocalDialogue(applicationContext, BuildConfig.SERVICE_ORIGIN),
            prefs = getSharedPreferences("receiver", MODE_PRIVATE),
            microphone = {
                if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) {
                    true
                } else {
                    if (!requesting) {
                        requesting = true
                        mic.launch(Manifest.permission.RECORD_AUDIO)
                    }
                    false
                }
            },
            install = {
                val installer = Intent(TextToSpeech.Engine.ACTION_INSTALL_TTS_DATA)
                startActivity(if (installer.resolveActivity(packageManager) != null) installer else Intent(Settings.ACTION_SETTINGS))
            },
        )
        setContent {
            val state by desk.state.collectAsStateWithLifecycle()
            ReceiverScreen(state, desk)
        }
    }

    override fun onResume() {
        super.onResume()
        desk.foreground()
    }

    override fun onPause() {
        if (!requesting) desk.background()
        super.onPause()
    }

    override fun onStop() {
        desk.background()
        super.onStop()
    }

    override fun onDestroy() {
        desk.close()
        store.close()
        super.onDestroy()
    }
}
