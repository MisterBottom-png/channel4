package bellwick.audio

import android.content.Context
import android.media.AudioAttributes
import android.media.SoundPool
import bellwick.Cue
import bellwick.R

internal fun bedLevel(enabled: Boolean, ambience: Float, transmitting: Boolean, speaking: Boolean): Float =
    when {
        !enabled || transmitting -> 0f
        speaking -> ambience.coerceIn(0f, 1f) * .24f
        else -> ambience.coerceIn(0f, 1f)
    }

/** All streams and load notifications are confined to the receiver's main looper. */
internal class Effects(context: Context) {
    private val pool = SoundPool.Builder().setMaxStreams(5).setAudioAttributes(
        AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_GAME)
            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build()
    ).build()
    private val ready = mutableSetOf<Int>()
    private var waiting: Int? = null
    private var bed = 0
    private var level = 0f
    private val playing = ArrayDeque<Int>()

    init {
        pool.setOnLoadCompleteListener { _, id, status ->
            if (status == 0) {
                ready += id
                if (id == radiator) volume(level)
                if (id == waiting) play(id)
            }
        }
    }

    private val radiator = pool.load(context, R.raw.radiator, 1)
    private val cues = mapOf(
        Cue.RELAY to R.raw.relay, Cue.CLICKS to R.raw.clicks,
        Cue.CHIME to R.raw.chime, Cue.PENCIL to R.raw.pencil,
        Cue.WEATHER to R.raw.weather, Cue.TRANSIT to R.raw.transit,
        Cue.NOTICES to R.raw.notices, Cue.DESK to R.raw.desk,
    ).mapValues { pool.load(context, it.value, 1) }

    fun cue(cue: Cue) = play(cues.getValue(cue))

    private fun play(id: Int) {
        waiting = id.takeUnless { it in ready }
        if (waiting == null) {
            if (playing.size >= 4) pool.stop(playing.removeFirst())
            playing += pool.play(id, .74f, .74f, 1, 0, 1f)
        }
    }

    fun volume(value: Float) {
        level = value
        if (level > 0 && bed == 0 && radiator in ready) {
            bed = pool.play(radiator, level, level, 2, -1, 1f)
        } else if (bed != 0) {
            if (level == 0f) {
                pool.stop(bed)
                bed = 0
            } else pool.setVolume(bed, level, level)
        }
    }

    fun stop() {
        waiting = null
        playing.forEach(pool::stop)
        playing.clear()
    }

    fun close() {
        pool.setOnLoadCompleteListener(null)
        pool.release()
    }
}
