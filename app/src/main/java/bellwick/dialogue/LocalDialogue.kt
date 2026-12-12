package bellwick.dialogue

import android.content.Context
import android.util.Log
import bellwick.Conversation
import bellwick.Dialogue
import bellwick.ModelStatus
import bellwick.core.Lang
import bellwick.core.Line
import com.google.mlkit.genai.common.ExperimentalGenAiApi
import com.google.mlkit.genai.common.FeatureStatus
import com.google.mlkit.genai.common.GenAiException
import com.google.mlkit.genai.prompt.Candidate
import com.google.mlkit.genai.prompt.Generation
import com.google.mlkit.genai.prompt.Feature
import com.google.mlkit.genai.prompt.GenerativeModel
import com.google.mlkit.genai.prompt.ModelPreference
import com.google.mlkit.genai.prompt.ModelReleaseStage
import com.google.mlkit.genai.prompt.SystemInstruction
import com.google.mlkit.genai.prompt.TextPart
import com.google.mlkit.genai.prompt.generateContentRequest
import com.google.mlkit.genai.prompt.generationConfig
import com.google.mlkit.genai.prompt.modelConfig
import java.util.concurrent.atomic.AtomicReference
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.currentCoroutineContext
import kotlinx.coroutines.ensureActive
import kotlinx.coroutines.job
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withContext
import kotlinx.coroutines.withTimeoutOrNull

internal fun isFast(name: String) = Regex("nano-v4-fast(-[0-9.]+)?").matches(name)

internal class Quota {
    private var resumeAt = 0L
    private var delay = 1_000L
    fun blocked(now: Long) = now < resumeAt

    fun failed(code: Int, retry: Long, now: Long) {
        val wait = when (code) {
            GenAiException.ErrorCode.BUSY -> retry.takeIf { it > 0 } ?: delay
            GenAiException.ErrorCode.PER_APP_BATTERY_USE_QUOTA_EXCEEDED ->
                retry.takeIf { it > 0 } ?: 3_600_000L
            else -> return
        }
        resumeAt = now + wait
        delay = (delay * 2).coerceAtMost(60_000L)
    }

    fun success() { delay = 1_000L }
}

private data class Ready(
    val lang: Lang,
    val name: String,
    val limit: Int,
    val system: Boolean,
    val model: GenerativeModel,
) {
    fun request(p: Prompt) = if (system) {
        generateContentRequest(SystemInstruction(p.role), TextPart(p.data)) {
            maxOutputTokens = OUTPUT_LIMIT
            temperature = 0.6f
        }
    } else {
        generateContentRequest(TextPart(p.role + "\n" + p.data)) {
            maxOutputTokens = OUTPUT_LIMIT
            temperature = 0.6f
        }
    }
}

private fun Lang.label(en: String, ru: String) = if (this == Lang.RU) ru else en

/** Foreground owner cancels the setup coroutine separately from a live reply. */
class LocalDialogue(@Suppress("UNUSED_PARAMETER") context: Context, origin: String) : Dialogue {
    private val services = OptionalServices(configuredEndpoint(origin))
    override suspend fun available(jev: Boolean) = !closed && services.available(jev)
    private val lock = Mutex()
    private val running = AtomicReference<Job?>()
    private val client = AtomicReference<GenerativeModel?>()
    private var ready: Ready? = null
    private var call: String? = null
    private var tactics = emptyList<Tactic>()
    private val quota = Quota()
    @Volatile private var closed = false
    private fun now() = android.os.SystemClock.elapsedRealtime()

    private suspend fun <T> guarded(deadline: Long, block: suspend () -> T?): T? =
        withContext(Dispatchers.IO) {
            withTimeoutOrNull(deadline) {
                lock.withLock {
                    if (closed || quota.blocked(now())) return@withLock null
                    try {
                        block().also { currentCoroutineContext().ensureActive() }
                    } catch (e: CancellationException) {
                        throw e
                    } catch (e: GenAiException) {
                        quota.failed(e.errorCode, e.retryDelay?.toMillis() ?: 0L, now())
                        null
                    } catch (_: Exception) {
                        null
                    }
                }
            }
        }

    override suspend fun check(lang: Lang, preview: Boolean, install: Boolean): ModelStatus {
        val status = guarded(if (install) 115_000 else 7_500) {
            ready = null
            client.getAndSet(null)?.close()
            val model = Generation.getClient(generationConfig {
                modelConfig = modelConfig {
                    releaseStage = if (preview) ModelReleaseStage.PREVIEW else ModelReleaseStage.STABLE
                    preference = ModelPreference.FAST
                }
            })
            client.set(model)
            if (closed) {
                client.getAndSet(null)?.close()
                return@guarded null
            }
            var state = model.checkStatus()
            if (install && state == FeatureStatus.DOWNLOADABLE) {
                model.download().collect {}
                state = model.checkStatus()
            }
            when (state) {
                FeatureStatus.DOWNLOADABLE -> return@guarded ModelStatus(false,
                    lang.label("Download Nano Fast for improvised replies", "Скачай Nano Fast, чтобы Вера могла импровизировать"))
                FeatureStatus.DOWNLOADING -> return@guarded ModelStatus(false,
                    lang.label("Downloading Nano Fast", "Загружается Nano Fast"))
                FeatureStatus.AVAILABLE -> Unit
                else -> return@guarded null
            }
            val name = model.getBaseModelName()
            if (!isFast(name)) return@guarded null
            Log.i("Channel4", "AICore: $name")
            val limit = model.getTokenLimit()
            if (limit <= OUTPUT_LIMIT) return@guarded null
            val selected = Ready(lang, name, limit, Feature.SYSTEM_PROMPT in model.getAvailableFeatures(), model)
            // Direct model access has no locale query. Exercise the exact reply contract with
            // synthetic text only, before advertising the selected language as usable.
            val probe = Conversation("", lang, lang.label("Do you like tea?", "Ты любишь чай?"),
                "smalltalk.0", emptySet(), null, null, emptyList(), 0, 0, emptyList())
            if (selected.generate(probe, Tactic.ADMIT) == null) {
                return@guarded ModelStatus(false, "$name · " + lang.label("English check failed", "Проверка русского не пройдена"))
            }
            currentCoroutineContext().ensureActive()
            ready = selected
            ModelStatus(true, "$name · ${lang.tag} · $limit")
        }
        return status ?: ModelStatus(false, if (quota.blocked(now()))
            lang.label("AICore busy or over quota", "AICore занят или исчерпан лимит")
        else lang.label("Nano Fast unavailable", "Nano Fast недоступна"))
    }

    @OptIn(ExperimentalGenAiApi::class) // Inspect and reject tool parts even though no tools are registered.
    private suspend fun Ready.generate(c: Conversation, tactic: Tactic): String? {
        val prompt = c.fitPrompt(tactic, limit) { model.countTokens(request(it)).totalTokens } ?: return null
        val candidate = model.generateContent(request(prompt)).candidates.singleOrNull() ?: return null
        if (candidate.functionCalls.isNotEmpty()) return null
        if (candidate.finishReason != null && candidate.finishReason != Candidate.FinishReason.STOP) return null
        quota.success()
        return validated(candidate.text, c.lang, c.topic)
    }

    override suspend fun reply(conversation: Conversation, jev: Boolean): String? = guarded(5_300) {
        val job = currentCoroutineContext().job
        running.set(job)
        try {
            val selected = ready?.takeIf { it.lang == conversation.lang } ?: return@guarded null
            if (selected.model.checkStatus() != FeatureStatus.AVAILABLE ||
                selected.model.getBaseModelName() != selected.name) return@guarded null
            if (call != conversation.callId) {
                call = conversation.callId
                tactics = emptyList()
            }
            val choices = conversation.choices(tactics)
            val tactic = services.choose(jev, conversation.callId, choices)
            val line = selected.generate(conversation, tactic) ?: return@guarded null
            currentCoroutineContext().ensureActive()
            tactics = (tactics + tactic).takeLast(2)
            line
        } finally {
            running.compareAndSet(job, null)
        }
    }

    override suspend fun audio(callId: String, line: Line, lang: Lang): ByteArray? =
        if (closed) null else services.audio(callId, line, lang)

    override fun cancel() { running.getAndSet(null)?.cancel() }

    override fun close() {
        closed = true
        cancel()
        client.getAndSet(null)?.close()
    }
}
