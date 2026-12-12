package bellwick.dialogue

import bellwick.content.line
import bellwick.core.Lang
import bellwick.core.Line
import java.io.ByteArrayOutputStream
import java.net.URL
import javax.net.ssl.HttpsURLConnection
import kotlin.coroutines.resume
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlinx.coroutines.withTimeoutOrNull
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.add
import kotlinx.serialization.json.put
import kotlinx.serialization.json.putJsonArray

internal const val MAX_AUDIO = 512 * 1024

internal fun interface Endpoint {
    suspend fun request(path: String, payload: String?): ByteArray?
}

internal class HttpsEndpoint(private val origin: String) : Endpoint {
    override suspend fun request(path: String, payload: String?): ByteArray? =
        suspendCancellableCoroutine { result ->
            // Never wait on DNS, TLS or socket I/O on the receiver thread. A cancelled
            // continuation cannot deliver bytes, including late replies from a stalled peer.
            Dispatchers.IO.dispatch(result.context) {
                val response = runCatching {
                    if (!result.isActive) return@dispatch
                    val c = URL(origin + path).openConnection() as HttpsURLConnection
                    c.connectTimeout = 1_000
                    c.readTimeout = 1_600
                    c.instanceFollowRedirects = false
                    c.useCaches = false
                    result.invokeOnCancellation {
                        Dispatchers.IO.dispatch(result.context) { c.disconnect() }
                    }
                    try {
                        if (!result.isActive) return@dispatch
                        if (payload != null) {
                            val bytes = payload.toByteArray()
                            c.requestMethod = "POST"
                            c.doOutput = true
                            c.setFixedLengthStreamingMode(bytes.size)
                            c.setRequestProperty("Content-Type", "application/json")
                            c.outputStream.use { it.write(bytes) }
                        }
                        if (c.responseCode != 200) return@runCatching null
                        val audio = path == "/speech"
                        if (c.contentType?.substringBefore(';') != if (audio) "audio/mpeg" else "text/plain")
                            return@runCatching null
                        val max = if (audio) MAX_AUDIO else 32
                        if (c.contentLengthLong > max) return@runCatching null
                        val buffer = ByteArray(4096)
                        val out = ByteArrayOutputStream()
                        c.inputStream.use { stream ->
                            while (result.isActive) {
                                val size = stream.read(buffer)
                                if (size == -1) break
                                if (out.size() + size > max) return@runCatching null
                                out.write(buffer, 0, size)
                            }
                        }
                        out.toByteArray()
                    } finally {
                        c.disconnect()
                    }
                }.getOrNull()
                result.resume(response)
            }
        }
}

internal fun configuredEndpoint(origin: String): Endpoint? =
    if (origin.matches(Regex("https://[a-zA-Z0-9.-]+(:[0-9]+)?"))) HttpsEndpoint(origin) else null

/** Call IDs stay on-device and only protect the two separate attempt budgets. */
private class Budget(private val cap: Int) {
    private var call: String? = null
    private var remaining = 0

    @Synchronized fun take(id: String): Boolean {
        if (call != id) {
            call = id
            remaining = cap
        }
        if (remaining <= 0) return false
        remaining--
        return true
    }
}

private val approved = setOf("bench.open", "desk.back", "open.ordinary", "open.after", "pause")

internal class OptionalServices(private val endpoint: Endpoint?) {
    private val jev = Budget(2)
    private val speech = Budget(4)

    private suspend fun send(path: String, payload: String? = null, ms: Long = 2_300): ByteArray? {
        if (endpoint == null) return null
        return try {
            withTimeoutOrNull(ms) { endpoint.request(path, payload) }
        } catch (e: CancellationException) {
            throw e
        } catch (_: Exception) {
            null
        }
    }

    /** Called only on an explicit opt-in or resuming an already enabled option. */
    suspend fun available(jev: Boolean): Boolean {
        val path = if (jev) "/jev/status" else "/speech/status"
        return send(path)?.decodeToString() == "ready"
    }

    suspend fun choose(enabled: Boolean, call: String, choices: Choices): Tactic {
        if (!enabled || endpoint == null || choices.goal == Goal.TALK || choices.allowed.size < 2 ||
            !jev.take(call)) return choices.local
        val payload = buildJsonObject {
            put("goal", choices.goal.name)
            putJsonArray("allowed") { choices.allowed.forEach { add(it.name) } }
        }
        val name = send("/jev", payload.toString(), 850)?.decodeToString()
        return choices.allowed.find { it.name == name } ?: choices.local
    }

    /** The receiver calls this method only for enabled, authored first deliveries. */
    suspend fun audio(call: String, authored: Line, lang: Lang): ByteArray? {
        if (endpoint == null || authored.id !in approved || authored != line(authored.id) || !speech.take(call))
            return null
        val payload = buildJsonObject {
            put("line", authored.id)
            put("locale", lang.tag)
        }
        return send("/speech", payload.toString())?.takeIf {
            it.size in 4..MAX_AUDIO && (it.copyOfRange(0, 3).decodeToString() == "ID3" ||
                (it[0].toInt() == -1 && it[1].toInt() and 0xe0 == 0xe0))
        }
    }
}
