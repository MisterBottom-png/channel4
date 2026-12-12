package bellwick.acceptance

import bellwick.core.Act
import bellwick.core.Lang
import java.io.File
import kotlinx.coroutines.test.runTest
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.boolean
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.junit.runners.Parameterized

@RunWith(Parameterized::class)
class TurnFixturesTest(private val fixture: Case) {
    data class Case(
        val id: String,
        val lang: Lang,
        val offer: String?,
        val text: String,
        val expected: Act?,
        val mayChange: Boolean,
    ) {
        override fun toString() = "$id ${lang.tag} ${offer ?: "no offer"}"
    }

    companion object {
        private fun read(path: String) =
            Json.parseToJsonElement(File("../tests/$path").readText()).jsonObject

        @JvmStatic
        @Parameterized.Parameters(name = "{0}")
        fun cases(): List<Case> {
            val original = read("turns.json").getValue("cases").jsonArray.map { element ->
                val row = element.jsonObject
                fun field(key: String) = row.getValue(key).jsonPrimitive
                Case(
                    field("id").content,
                    Lang.entries.single { it.tag == field("locale").content },
                    field("pendingOffer").contentOrNull,
                    field("utterance").content,
                    Act.valueOf(field("expected").content.uppercase()),
                    field("allowChange").boolean,
                )
            }
            check(original.size == 32 && original.map { it.id }.distinct().size == original.size)
            check(original.count { it.mayChange } == 6)
            val extras = read("extra/turns.json")
            return original + Lang.entries.flatMap { lang ->
                val words = extras.getValue(lang.tag).jsonArray.map { it.jsonPrimitive.content }
                check(words.distinct().size >= 40)
                listOf("ADD_COAST", "RAISE_STREET").flatMap { change ->
                    words.mapIndexed { index, text -> Case("extra-${index + 1}", lang, change, text, null, false) }
                }
            }
        }
    }

    @Test
    fun answer() = runTest {
        val radio = start(fixture.lang)
        with(radio) {
            when (fixture.offer) {
                "ADD_COAST" -> readBack(words("The sea.", "Море."), fixture.offer)
                "RAISE_STREET" -> {
                    coast()
                    readBack(words("Raise the road.", "Подними дорогу."), fixture.offer)
                }
                null -> assertNull(state.value.offer)
                else -> error("No playthrough to ${fixture.offer}")
            }

            val previous = save
            val proposal = state.value.offer?.proposal
            val turn = "player-reply"
            val result = checkNotNull(submit(fixture.text, turn)) { "No reply to ${fixture.text}" }
            fixture.expected?.let { assertEquals(fixture.text, it, result.act) }
            assertEquals(fixture.text, fixture.mayChange, result.agreed)
            finish(result)

            if (fixture.mayChange) {
                checkNotNull(proposal)
                assertEquals(Act.ACCEPT, result.act)
                assertEquals(previous.revision + 1L, save.revision)
                assertEquals(previous.events, save.events.dropLast(1))
                val event = save.events.last()
                assertEquals(turn, event.turnId)
                assertEquals(proposal.change, event.change)
                assertEquals(proposal.target, event.target)
                assertTrue("COAST_ADDED" in save.story.facts)
                assertTrue("PIER" in save.story.facts)
                assertEquals(fixture.offer == "RAISE_STREET", "STREET_RAISED" in save.story.facts)
                assertTrue(save.story.facts != previous.story.facts)
                val committed = save
                assertNull(submit(fixture.text, turn))
                assertEquals(committed, save)
            } else {
                assertNotEquals(fixture.text, Act.ACCEPT, result.act)
                assertEquals(previous.revision, save.revision)
                assertEquals(previous.events, save.events)
                assertEquals(previous.story.facts, save.story.facts)
                assertEquals(previous.story.resolved, save.story.resolved)
                assertEquals(previous.panorama, save.panorama)
                assertFalse(result.agreed)
            }
        }
    }
}
