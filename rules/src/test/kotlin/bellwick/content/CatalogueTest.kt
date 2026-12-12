package bellwick.content

import bellwick.core.Lang
import bellwick.core.Station
import bellwick.core.Story
import bellwick.core.Turn
import bellwick.story.BellwickEngine
import bellwick.story.changes
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue
import kotlin.test.assertFailsWith

class CatalogueTest {
    @Test fun everyLineHasTwoCompleteReadings() {
        for ((key, pair) in catalogue) {
            assertEquals(key, pair.id)
            assertEquals(pair.en, pair.text(Lang.EN))
            assertEquals(pair.ru, pair.text(Lang.RU))
            val fixed = key in setOf("ui.language_en", "ui.language_ru", "ui.jev")
            assertEquals(fixed, pair.en == pair.ru, key)
            if (!fixed) {
                assertTrue(pair.en.any { it in 'a'..'z' }, key)
                assertTrue(pair.ru.any { it in 'а'..'я' }, key)
                assertTrue(pair.en.none { it in 'А'..'я' }, key)
            }
            for (text in listOf(pair.en, pair.ru)) {
                assertTrue(text.isNotBlank() && text.trim() == text && "  " !in text, key)
                assertTrue(text.none { it == '�' || it == '_' }, key)
                if (key.startsWith("offer.")) assertTrue(text.endsWith('?') && text.count { it == '?' } == 1, key)
            }
        }
        assertFailsWith<NoSuchElementException> { ui(Lang.RU, "missing") }
    }

    @Test fun everyAgreementHasReadbackLogCorroborationAndCallback() {
        val problems = changes.values.groupBy { it.problem } - "MACHINE"
        assertEquals(12, problems.size)
        problems.forEach { (problem, options) ->
            line("open.$problem")
            assertTrue(options.size >= 2, problem)
        }
        assertEquals(changes.keys, catalogue.keys.filter { it.startsWith("offer.") }.map { it.substringAfter('.') }.toSet())
        for ((id, change) in changes) {
            assertEquals(line("offer.$id"), change.proposal().readback)
            val agreement = change.agreement()
            assertEquals(line("log.$id"), agreement.log)
            val callback = line("callback.$id")
            val initial = line("done.$id")
            Lang.entries.forEach { assertTrue(initial.text(it) != callback.text(it), id) }
            agreement.reports.forEach { (station, report) ->
                assertTrue(station != Station.DESK)
                assertEquals(line("${station.name.lowercase()}.$id"), report)
            }
        }
    }

    @Test fun sameIdeasLeadToSameChangeAcrossLanguages() {
        val examples = mapOf(
            "ADD_COAST" to ("The sea" to "Море"),
            "PLANT_ORCHARD" to ("An orchard" to "Грушевый сад"),
            "PLAY_SURF" to ("A sea in the ticket machine" to "Море в билетном автомате"),
            "QUIET_MACHINE" to ("Quiet machine" to "Выключи шум"),
            "RAISE_STREET" to ("Raise Orchard Street" to "Подними Садовую"),
            "GIVE_BOAT" to ("A boat" to "Дай водителю лодку"),
            "TEAR_PAGE" to ("Next page" to "Следующую страницу"),
            "READ_PAGE" to ("I’ll listen" to "Я послушаю"),
            "SAVE_SEAT" to ("Save me a seat" to "Оставь мне место"),
            "FREE_SEAT" to ("Free the seat" to "Освободи место"),
            "PAIR_GLOVES" to ("Pair them up" to "Разложи по парам"),
            "HANG_GLOVES" to ("Hang them" to "Развесь"),
            "COVER_BEDS" to ("Cover the beds" to "Укрой грядки"),
            "WARM_GLASS" to ("Warm the glass" to "Согрей стёкла"),
            "FIX_WASHER" to ("Fix it" to "Почини"),
            "KNIT_SOCK" to ("Knit one" to "Свяжи новый"),
            "ADD_BOOKBOX" to ("A book box" to "Ящик"),
            "MOVE_STOP" to ("Move the stop" to "Перенеси остановку"),
            "MUTE_BELL" to ("Mute it" to "Отключи звонок"),
            "LIGHT_WINDOW" to ("Light the window" to "Зажги свет"),
            "LINE_TUNNEL" to ("Felt" to "Войлок"),
            "FLASH_STOPS" to ("Flash the lights" to "Пусть мигают"),
            "MOVE_RAIN" to ("To the park" to "В парк"),
            "LEND_AWNING" to ("An awning" to "Навес"),
            "SHADE_LAMP" to ("Shade the lamp" to "Прикрой фонарь"),
            "PLANT_FLOWERS" to ("Plant flowers" to "Посадим цветы"),
        )
        assertEquals(changes.keys, examples.keys)
        for ((id, example) in examples) {
            val topic = changes.getValue(id).problem
            val world = when (topic) {
                "MACHINE" -> setOf("SURF")
                "RETURN" -> setOf("STRANDED", "COAST_ADDED")
                else -> emptySet()
            }
            val story = Story(thread = topic, active = listOf(topic), facts = world)
            val engine = BellwickEngine()
            for ((lang, words) in listOf(Lang.EN to example.first, Lang.RU to example.second)) {
                val turn = Turn("call", "turn", lang, 0, words, null)
                val response = engine.respond(story, turn, null)
                assertEquals(id, response.proposal?.change, words)
                assertEquals(line("offer.$id").text(lang), response.line.text(lang))
                assertEquals(null, response.agreement, words)
            }
        }
    }
}
