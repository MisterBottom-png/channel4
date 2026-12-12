package bellwick.story

import bellwick.core.Act
import bellwick.core.Broadcast
import bellwick.core.Lang
import bellwick.core.MemoryStore
import bellwick.core.Radio
import bellwick.core.Save
import bellwick.core.Station
import kotlinx.coroutines.test.runTest
import org.junit.Test
import org.junit.runner.RunWith
import org.junit.runners.Parameterized
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertNotNull
import kotlin.test.assertTrue

/** No state injection. Reach every problem from the bench by starting calls and answering Vera. */
@RunWith(Parameterized::class)
class StoryMatrixTest(private val lang: Lang, private val problem: String, private val repair: Repair) {
    data class Repair(val id: String, val en: String, val ru: String, val evidence: Station) {
        override fun toString() = id
    }

    companion object {
        private fun transit(id: String, en: String, ru: String) = Repair(id, en, ru, Station.TRANSIT)
        private fun weather(id: String, en: String, ru: String) = Repair(id, en, ru, Station.WEATHER)
        private fun notice(id: String, en: String, ru: String) = Repair(id, en, ru, Station.NOTICES)

        private val matrix = linkedMapOf(
            "BENCH" to listOf(
                transit("ADD_COAST", "Could we put the sea here?", "Давай у нас будет море?"),
                notice("PLANT_ORCHARD", "A pear orchard.", "Грушевый сад."),
            ),
            "RETURN" to listOf(
                transit("RAISE_STREET", "Raise Orchard Street and keep the pier.", "Поднимем Садовую, сохраним причал."),
                transit("GIVE_BOAT", "Give him a boat.", "Дай ему лодку."),
            ),
            "NOTEBOOK" to listOf(
                notice("TEAR_PAGE", "The next page?", "Покажи следующую страницу."),
                notice("READ_PAGE", "I'll listen.", "Я послушаю."),
            ),
            "SEAT" to listOf(
                transit("SAVE_SEAT", "Save me that seat.", "Оставь место для меня."),
                transit("FREE_SEAT", "Leave the seat empty.", "Пусть место останется пустым."),
            ),
            "GLOVES" to listOf(
                transit("PAIR_GLOVES", "Pair up the gloves.", "Разложи перчатки по парам."),
                transit("HANG_GLOVES", "Hang them up.", "Развесь перчатки."),
            ),
            "FROST" to listOf(
                weather("COVER_BEDS", "Cover the beds.", "Укрой грядки."),
                weather("WARM_GLASS", "Warm the glass.", "Согрей стекло."),
            ),
            "LAUNDRY" to listOf(
                notice("FIX_WASHER", "Fix that washer.", "Почини машинку."),
                notice("KNIT_SOCK", "Knit it a new sock.", "Свяжи носок."),
            ),
            "LIBRARY" to listOf(
                transit("ADD_BOOKBOX", "A book return box.", "Ящик для книг."),
                transit("MOVE_STOP", "Move the stop.", "Перенеси остановку."),
            ),
            "BELL" to listOf(
                notice("MUTE_BELL", "Mute the bell.", "Отключи звонок."),
                notice("LIGHT_WINDOW", "Light the window.", "Зажги свет в окне."),
            ),
            "TUNNEL" to listOf(
                transit("LINE_TUNNEL", "Line it with felt.", "Войлок."),
                transit("FLASH_STOPS", "Flash the lights.", "Пусть мигают лампочки."),
            ),
            "RAIN" to listOf(
                weather("MOVE_RAIN", "Move the rain to the park.", "Перенеси дождь в парк."),
                weather("LEND_AWNING", "Lend her an awning.", "Дай навес."),
            ),
            "MOTHS" to listOf(
                weather("SHADE_LAMP", "Shade the lamp.", "Прикрой фонарь."),
                weather("PLANT_FLOWERS", "Plant some flowers.", "Посади цветы."),
            ),
        )

        @JvmStatic
        @Parameterized.Parameters(name = "{0} {1} {2}")
        fun cases() = Lang.entries.flatMap { lang ->
            matrix.flatMap { (problem, options) -> options.map { arrayOf(lang, problem, it) } }
        }
    }

    private fun words(en: String, ru: String) = if (lang == Lang.EN) en else ru

    private suspend fun Radio.present(broadcast: Broadcast): String {
        assertTrue(broadcast.line.text(lang).isNotBlank())
        assertTrue(complete(broadcast))
        assertTrue(state.value.save.story.active.size <= 2)
        return broadcast.line.id
    }

    private suspend fun Radio.request(option: Repair) {
        val proposal = assertNotNull(submit(words(option.en, option.ru)))
        assertEquals("offer.${option.id}", present(proposal))
        assertTrue(proposal.proposal)
        assertTrue(state.value.offer?.complete == true)
    }

    private suspend fun Radio.accept(option: Repair) {
        val agreement = assertNotNull(submit(words("Yes.", "Да.")))
        assertTrue(agreement.agreed)
        assertEquals("done.${option.id}", present(agreement))
        val event = state.value.save.events.last()
        assertTrue(event.agreement.event in state.value.save.story.facts)
        assertEquals("log.${option.id}", event.agreement.log.id)
        assertEquals(option.id, event.change)
        assertFalse(state.value.save.isRevealed(event))
        val evidence = present(tune(option.evidence))
        assertTrue("${option.evidence.name.lowercase()}.${option.id}" in evidence.split('+'))
        assertTrue(state.value.save.isRevealed(event))
        present(tune(Station.DESK))
    }

    @Test
    fun reachableRefusableCorroboratedAndReversible() = runTest {
        with(Radio(BellwickEngine(), MemoryStore())) {
            for ((id, options) in matrix) {
                val opening = present(connect(lang))
                val key = if (opening == "open.ordinary") present(connect(lang)) else opening
                assertEquals(if (id == "BENCH") "bench.open" else "open.$id", key)
                if (id == problem) break
                request(options.first())
                accept(options.first())
            }
            val before = state.value.save
            request(repair)
            val refusal = assertNotNull(submit(words("No.", "Нет.")))
            assertEquals(Act.DECLINE, refusal.act)
            present(refusal)
            assertEquals(before.story.facts, state.value.save.story.facts)
            assertEquals(before.events, state.value.save.events)
            assertEquals(before.story.trust, state.value.save.story.trust)
            assertEquals(before.story.fear, state.value.save.story.fear)
            request(repair)
            accept(repair)
            val committed = Save.decode(state.value.save.encode())
            assertEquals(repair.id, committed.story.resolved[problem])
            assertTrue(problem !in committed.story.active)

            // Continue in the other language after process death. Recall, never reopen, a repair.
            val other = if (lang == Lang.EN) Lang.RU else Lang.EN
            with(Radio(BellwickEngine(), MemoryStore(committed))) {
                present(connect(other))
                val followUp = if (other == Lang.EN) "What happened?" else "Что случилось?"
                assertEquals("callback.${repair.id}", present(assertNotNull(submit(followUp))))
                assertEquals(committed.events, state.value.save.events)
                assertTrue(undo())
                assertEquals(before.events, state.value.save.events)
                assertEquals(before.story.facts, state.value.save.story.facts)
                assertEquals(before.story.resolved, state.value.save.story.resolved)
                assertFalse("recalled.${repair.id}" in state.value.save.story.known)
            }
        }
    }
}
