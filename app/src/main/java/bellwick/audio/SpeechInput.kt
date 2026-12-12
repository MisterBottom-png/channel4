package bellwick.audio

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.media.AudioFormat
import android.media.AudioRecord
import android.media.MediaRecorder
import android.os.ParcelFileDescriptor
import android.system.ErrnoException
import android.system.Os
import android.system.OsConstants
import bellwick.core.Lang
import com.google.mlkit.genai.common.FeatureStatus
import com.google.mlkit.genai.common.audio.AudioSource
import com.google.mlkit.genai.speechrecognition.SpeechRecognition
import com.google.mlkit.genai.speechrecognition.SpeechRecognizerOptions.Mode
import com.google.mlkit.genai.speechrecognition.SpeechRecognizerResponse
import com.google.mlkit.genai.speechrecognition.speechRecognizerOptions
import com.google.mlkit.genai.speechrecognition.speechRecognizerRequest
import java.util.Locale
import java.util.concurrent.ConcurrentHashMap
import kotlinx.coroutines.*

internal suspend fun <T> attempt(ms: Long, work: suspend () -> T): T? = try {
    withTimeoutOrNull(ms) { work() }
} catch (_: Exception) {
    currentCoroutineContext().ensureActive()
    null
}

internal fun Lang.pick(en: String, ru: String) = if (this == Lang.RU) ru else en

internal fun Lang.describe(status: Int?) = when (status) {
    FeatureStatus.AVAILABLE -> pick("ready", "готово")
    FeatureStatus.DOWNLOADABLE -> pick("download needed", "нужно скачать")
    FeatureStatus.DOWNLOADING -> pick("downloading", "загрузка")
    else -> pick("unavailable", "недоступно")
}

/** A final result is one segment. Wait for EOF and reject an unresolved trailing clause. */
internal class Transcript {
    private val segments = mutableListOf<String>()
    private var partial = false
    private var failed = false
    private var complete = false

    fun accept(event: SpeechRecognizerResponse) {
        if (complete) failed = true
        when (event) {
            is SpeechRecognizerResponse.PartialTextResponse -> partial = true
            is SpeechRecognizerResponse.FinalTextResponse -> {
                segments += event.text.trim()
                partial = false
            }
            is SpeechRecognizerResponse.ErrorResponse -> failed = true
            SpeechRecognizerResponse.CompletedResponse -> complete = true
            else -> Unit
        }
    }

    fun result(): String? = if (complete && !failed && !partial && segments.none { it.isBlank() }) {
        segments.joinToString(" ").ifBlank { null }
    } else null
}

internal class SpeechInput {
    private val modes = listOf(Mode.MODE_ADVANCED, Mode.MODE_BASIC)
    private val ready = ConcurrentHashMap<Lang, List<Int>>()

    private fun client(lang: Lang, mode: Int) = SpeechRecognition.getClient(speechRecognizerOptions {
        locale = Locale.forLanguageTag(lang.tag)
        preferredMode = mode
    })

    suspend fun check(lang: Lang, install: Boolean): String = withContext(Dispatchers.IO) {
        val checks = modes.map { mode ->
            async {
                attempt(if (install) 110_000 else 3_000) {
                    client(lang, mode).use { recognizer ->
                        val status = recognizer.checkStatus()
                        if (install && status == FeatureStatus.DOWNLOADABLE) {
                            recognizer.download().collect {}
                            recognizer.checkStatus()
                        } else status
                    }
                }
            }
        }.awaitAll()
        ready[lang] = modes.filterIndexed { i, _ -> checks[i] == FeatureStatus.AVAILABLE }
        "Advanced · ${lang.describe(checks[0])} / Basic · ${lang.describe(checks[1])}"
    }

    suspend fun mode(lang: Lang): Int? {
        if (lang !in ready.keys) check(lang, install = false)
        return ready[lang]?.firstOrNull()
    }

    suspend fun transcribe(capture: Capture): String? = withContext(Dispatchers.IO) {
        val count = capture.bytes.await()
        if (count <= 0) return@withContext null
        attempt(5_800) {
            client(capture.lang, capture.mode).use { recognizer ->
                val (read, write) = ParcelFileDescriptor.createPipe()
                write.use {
                    read.use {
                        AudioSource.fromPfd(read, AudioSource.Mode.ONE_SHOT).use { source ->
                            coroutineScope {
                                val writer = launch { writePcm(write, capture.pcm, count) }
                                val request = speechRecognizerRequest { audioSource = source }
                                val transcript = Transcript()
                                recognizer.startRecognition(request).collect { event ->
                                    if (event is SpeechRecognizerResponse.ErrorResponse) {
                                        // Stop the writer too, even if the recognizer never read the pipe.
                                        error("recognition failed")
                                    }
                                    transcript.accept(event)
                                }
                                writer.join()
                                transcript.result()
                            }
                        }
                    }
                }
            }
        }
    }

    // A nonblocking pipe keeps a stalled service from trapping an IO thread on cancellation.
    private suspend fun writePcm(pipe: ParcelFileDescriptor, data: ByteArray, count: Int) {
        val fd = pipe.fileDescriptor
        Os.fcntlInt(fd, OsConstants.F_SETFL, OsConstants.O_NONBLOCK)
        var offset = 0
        while (offset < count) {
            currentCoroutineContext().ensureActive()
            try {
                offset += Os.write(fd, data, offset, minOf(count - offset, 4096))
            } catch (error: ErrnoException) {
                if (error.errno != OsConstants.EAGAIN) throw error
                delay(3)
            }
        }
        pipe.close() // EOF releases the last final segment and CompletedResponse.
    }
}

/** No file and no partial turn on timeout, hardware failure, capacity limit or cancellation. */
internal class Capture(
    val lang: Lang,
    val mode: Int,
    private val recorder: AudioRecord,
    scope: CoroutineScope,
    failed: () -> Unit,
) {
    val pcm = ByteArray(60 * 16_000 * 2)
    @Volatile private var stopped = false
    val bytes = scope.async(Dispatchers.IO) {
        var count = 0
        try {
            while (!stopped && count < pcm.size) {
                val n = recorder.read(pcm, count, minOf(pcm.size - count, 640))
                if (n <= 0) break
                count += n
            }
            if (!stopped || count == pcm.size) -1 else count
        } catch (_: Exception) {
            -1
        }
    }

    init {
        // Also runs when the receiver is closed before the first read is dispatched.
        bytes.invokeOnCompletion { recorder.release() }
        scope.launch {
            if (bytes.await() < 0 && !stopped) failed()
        }
    }

    fun stop() {
        if (!stopped) {
            stopped = true
            runCatching { recorder.stop() }
        }
    }

    fun discard() {
        stop()
        bytes.invokeOnCompletion { pcm.fill(0) }
    }

    companion object {
        fun open(context: Context): AudioRecord? {
            if (context.checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
                return null
            }
            return AudioRecord.Builder()
                .setAudioSource(MediaRecorder.AudioSource.VOICE_RECOGNITION)
                .setAudioFormat(
                    AudioFormat.Builder().setSampleRate(16_000)
                        .setChannelMask(AudioFormat.CHANNEL_IN_MONO)
                        .setEncoding(AudioFormat.ENCODING_PCM_16BIT).build()
                )
                .setBufferSizeInBytes(maxOf(16_000, AudioRecord.getMinBufferSize(
                    16_000, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT
                )))
                .build()
        }
    }
}
