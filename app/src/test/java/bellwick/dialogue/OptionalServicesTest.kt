package bellwick.dialogue

import bellwick.content.line
import bellwick.core.Lang
import bellwick.core.Line
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.runBlocking
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNull
import kotlin.test.assertTrue
import kotlin.test.assertFailsWith

class OptionalServicesTest {
    private val privateCall = "DO_NOT_TRANSMIT"
    private val guard = Choices(Goal.GUARD, listOf(Tactic.WITHHOLD, Tactic.DEFLECT))
    private val requests = mutableListOf<Pair<String, String?>>()
    private var answer = "ready"
    private val api = OptionalServices { path, payload ->
        requests.add(path to payload)
        answer.toByteArray()
    }

    @Test fun noBackendOrOptionsMeansNoTraffic() = runBlocking {
        for (origin in listOf("", "http://insecure", "https://user@example.com", "https://example.com/?key")) {
            val off = OptionalServices(configuredEndpoint(origin))
            assertTrue(!off.available(true) && !off.available(false))
            assertEquals(guard.local, off.choose(true, privateCall, guard))
            assertNull(off.audio(privateCall, line("bench.open"), Lang.EN))
        }
        assertEquals(guard.local, api.choose(false, privateCall, guard))
        assertEquals(guard.local, api.choose(true, privateCall, guard.copy(goal = Goal.TALK)))
        assertTrue(requests.isEmpty())
    }

    @Test fun jevGetsOnlyTagsAndChoices() = runBlocking {
        assertTrue(api.available(true))
        answer = "DEFLECT"
        assertEquals(Tactic.DEFLECT, api.choose(true, privateCall, guard))
        answer = "ADMIT"
        assertEquals(guard.local, api.choose(true, privateCall, guard))
        answer = "DEFLECT"
        assertEquals(guard.local, api.choose(true, privateCall, guard))
        val post = "/jev" to """{"goal":"GUARD","allowed":["WITHHOLD","DEFLECT"]}"""
        assertEquals(listOf("/jev/status" to null, post, post), requests)
        assertEquals(Tactic.DEFLECT, api.choose(true, "new", guard))
    }

    @Test fun speechSeesOnlyAuthoredIdsAndLocale() = runBlocking {
        assertTrue(api.available(false))
        answer = "ID3fake"
        for (unsafe in listOf(Line("bench.open", "personal", "personal"), line("notebook.quote"),
            line("offer.ADD_COAST"), Line("generated", "text", "text"), line("transit.ADD_COAST")))
            assertNull(api.audio(privateCall, unsafe, Lang.EN))
        repeat(4) { assertTrue(api.audio(privateCall, line("bench.open"), Lang.RU) != null) }
        assertNull(api.audio(privateCall, line("bench.open"), Lang.RU))
        val post = "/speech" to """{"line":"bench.open","locale":"ru-RU"}"""
        assertEquals(listOf("/speech/status" to null) + List(4) { post }, requests)
    }

    @Test fun bothBudgetsAreIndependentAndFailuresAreLocal() = runBlocking {
        answer = "plain prose"
        repeat(4) { assertNull(api.audio(privateCall, line("pause"), Lang.EN)) }
        assertEquals(guard.local, api.choose(true, privateCall, guard))
        answer = "DEFLECT"
        assertEquals(Tactic.DEFLECT, api.choose(true, privateCall, guard))
        val failed = OptionalServices { _, _ -> throw java.io.IOException() }
        assertNull(failed.audio(privateCall, line("pause"), Lang.EN))
        assertEquals(guard.local, failed.choose(true, privateCall, guard))
        val cancelled = OptionalServices { _, _ -> throw CancellationException() }
        assertFailsWith<CancellationException> { cancelled.choose(true, privateCall, guard) }
        Unit
    }
}
