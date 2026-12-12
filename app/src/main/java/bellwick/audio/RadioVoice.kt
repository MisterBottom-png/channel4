package bellwick.audio

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.media.*
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.os.Trace
import bellwick.Cue
import bellwick.Voice
import bellwick.VoiceStatus
import bellwick.core.Lang
import java.util.concurrent.atomic.AtomicLong
import kotlinx.coroutines.*

/** Main-thread transport. Recognition and synthesis run on workers with bounded lifetimes. */
class RadioVoice(context: Context, private val onLoss: () -> Unit) : Voice {
    private val app = context.applicationContext
    private val manager = app.getSystemService(AudioManager::class.java)
    private val main = Handler(Looper.getMainLooper())
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)
    private val input = SpeechInput()
    private val output = SpeechOutput(app)
    private val effects = Effects(app)
    private val releasedAt = AtomicLong()
    private var active: Job? = null
    private var capture: Capture? = null
    private var speaking = false
    private var enabled = false
    private var ambience = 0f
    private var focused = false
    private var closed = false

    private val focus = AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN)
        .setAudioAttributes(AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_GAME)
            .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build())
        .setWillPauseWhenDucked(true)
        .setOnAudioFocusChangeListener({ change ->
            if (change < 0 && focused) lost()
        }, main).build()

    private val devices = object : AudioDeviceCallback() {
        override fun onAudioDevicesRemoved(removed: Array<out AudioDeviceInfo>) {
            if (removed.any { it.type in headsets }) lost()
        }
    }

    private val interrupt = object : BroadcastReceiver() {
        override fun onReceive(context: Context, intent: Intent) {
            if (intent.action == Intent.ACTION_SCREEN_OFF ||
                intent.action == AudioManager.ACTION_AUDIO_BECOMING_NOISY) lost()
        }
    }

    init {
        manager.registerAudioDeviceCallback(devices, main)
        val filter = IntentFilter(AudioManager.ACTION_AUDIO_BECOMING_NOISY).apply {
            addAction(Intent.ACTION_SCREEN_OFF)
        }
        if (Build.VERSION.SDK_INT >= 33) {
            app.registerReceiver(interrupt, filter, Context.RECEIVER_NOT_EXPORTED)
        } else app.registerReceiver(interrupt, filter)
    }

    private fun lost() {
        if (closed || (!enabled && !focused && active == null && capture == null)) return
        pause()
        onLoss()
    }

    private fun acquire(): Boolean {
        if (!focused && !closed) {
            focused = manager.requestAudioFocus(focus) == AudioManager.AUDIOFOCUS_REQUEST_GRANTED
        }
        return focused
    }

    private fun abandon() {
        if (focused) {
            focused = false
            manager.abandonAudioFocusRequest(focus)
        }
    }

    override suspend fun check(lang: Lang, install: Boolean): VoiceStatus = coroutineScope {
        val recognition = async { input.check(lang, install) }
        val synthesis = async { output.check(lang, install) }
        VoiceStatus(recognition.await(), synthesis.await())
    }

    private fun levels() {
        effects.volume(bedLevel(enabled && focused, ambience, capture != null, speaking))
    }

    override fun mix(enabled: Boolean, ambience: Float) {
        if (closed) return
        this.enabled = enabled
        this.ambience = ambience
        if (enabled) {
            acquire()
            levels()
        } else pause()
    }

    override fun cue(cue: Cue) {
        if (cue == Cue.RELAY && capture != null) {
            releasedAt.set(SystemClock.elapsedRealtimeNanos())
            capture?.stop()
        }
        if (enabled && acquire()) effects.cue(cue)
    }

    private suspend fun <T> transport(block: suspend () -> T): T = coroutineScope {
        val job = currentCoroutineContext().job
        active = job
        try {
            block()
        } finally {
            if (active === job) {
                active = null
                speaking = false
                levels()
                if (!enabled && capture == null) abandon()
            }
        }
    }

    override suspend fun begin(lang: Lang): Boolean {
        stop()
        if (!acquire()) return false
        return transport {
            val mode = input.mode(lang) ?: return@transport false
            var recorder: AudioRecord? = null
            try {
                val ready = attempt(2_000) {
                    withContext(Dispatchers.IO) { recorder = Capture.open(app) }
                    val source = recorder ?: return@attempt false
                    source.startRecording()
                    source.recordingState == AudioRecord.RECORDSTATE_RECORDING
                }
                currentCoroutineContext().ensureActive()
                if (ready != true) return@transport false
                capture = Capture(lang, mode, requireNotNull(recorder), scope, ::lost)
                recorder = null
                true
            } finally {
                recorder?.release()
            }
        }
    }

    override suspend fun finish(): String? {
        val held = capture ?: return null
        held.stop()
        capture = null
        levels()
        return transport {
            try {
                input.transcribe(held)
            } finally {
                held.discard()
            }
        }
    }

    override suspend fun speak(text: String, lang: Lang, onlineAudio: ByteArray?): Boolean {
        if (!enabled || !acquire() || text.isBlank()) return false
        return transport {
            speaking = true
            levels()
            val release = releasedAt.getAndSet(0L)
            val word = AtomicLong(release)
            val result = output.speak(text, lang, onlineAudio) {
                // A word boundary from the engine is a diagnostic only. External audio is
                // required to measure speaker/Bluetooth buffering and actual audible onset.
                if (word.getAndSet(0L) != 0L && Trace.isEnabled()) {
                    val ms = (SystemClock.elapsedRealtimeNanos() - release) / 1_000_000
                    Trace.setCounter("Channel4 release to word range ms", ms)
                }
            }
            if (result == Playback.INTERRUPTED) lost()
            result == Playback.DONE
        }
    }

    override fun stop() {
        if (closed) return
        active?.cancel()
        active = null
        capture?.discard()
        capture = null
        speaking = false
        releasedAt.set(0L)
        effects.stop()
        levels()
        if (!enabled) abandon()
    }

    override fun pause() {
        enabled = false
        stop()
    }

    override fun close() {
        if (closed) return
        pause()
        closed = true
        scope.cancel()
        manager.unregisterAudioDeviceCallback(devices)
        app.unregisterReceiver(interrupt)
        effects.close()
    }

    private companion object {
        val headsets = setOf(
            AudioDeviceInfo.TYPE_WIRED_HEADSET, AudioDeviceInfo.TYPE_WIRED_HEADPHONES,
            AudioDeviceInfo.TYPE_USB_HEADSET, AudioDeviceInfo.TYPE_BLUETOOTH_A2DP,
            AudioDeviceInfo.TYPE_BLUETOOTH_SCO, AudioDeviceInfo.TYPE_BLE_HEADSET,
            AudioDeviceInfo.TYPE_HEARING_AID,
        )
    }
}
