package bellwick.story

import bellwick.core.Story

internal fun String.mentions(vararg parts: String) = parts.any { contains(it) }
internal fun String.token(vararg words: String) = split(" ").any { it in words }

/** Names remain useful when a subject has been set aside, even many calls later. */
internal fun subject(words: String): String? = with(words) {
    when {
        mentions("ticket machine", "surf", "автомат", "прибо") -> "MACHINE"
        mentions("orchard street", "road", "boat", "pier", "садов", "дорог", "лодк", "причал") -> "RETURN"
        mentions("bench", "orchard", "coast", "скаме", "груш", "побереж") || token("sea", "моря", "море", "сад") -> "BENCH"
        mentions("notebook", "page", "notes", "блокнот", "записк", "тетрад", "страниц") -> "NOTEBOOK"
        mentions("seat", "second passenger", "место", "второ") -> "SEAT"
        mentions("glove", "перчат") -> "GLOVES"
        mentions("frost", "greenhouse", "seedling", "замороз", "теплиц", "рассад") -> "FROST"
        mentions("washer", "sock", "laundry", "стирал", "носок", "носк", "прачеч") -> "LAUNDRY"
        mentions("book", "library", "книг", "библиотек") -> "LIBRARY"
        mentions("bell ", "baker", "пекар", "звонок", "колокол") || endsWith("bell") -> "BELL"
        mentions("echo", "tunnel", "эхо", "тоннел", "туннел") -> "TUNNEL"
        mentions("rain", "violin", "courtyard", "дожд", "скрип", "двор") -> "RAIN"
        mentions("moth", "tower lamp", "моль", "мотыл", "маяк") -> "MOTHS"
        else -> null
    }
}

/** Only a suggestion. The player still has to answer a separate exact readback. */
internal fun Story.suggestion(words: String): String? = with(words) {
    when {
        mentions("silence", "turn off", "quiet", "stop the surf", "выключ", "отключи прибой",
            "тишин", "убери шум", "без звука") && "SURF" in facts &&
            (thread == "MACHINE" || mentions("surf", "machine", "автомат", "прибо")) -> "QUIET_MACHINE"
        mentions("ticket machine", "ticket dispenser", "surf", "автомат", "прибо") -> "PLAY_SURF"
        mentions("raise", "lift", "higher", "causeway", "подни", "подня", "повыше", "насып") &&
            mentions("road", "street", "causeway", "дорог", "улиц", "садов", "насып") -> "RAISE_STREET"
        mentions("boat", "ferry", "лодк", "катер", "паром") -> "GIVE_BOAT"
        words in setOf("i'll listen", "i will listen", "i'm listening", "let me listen", "i can listen",
            "listen", "я послушаю", "я слушаю", "я тебя слушаю", "готов послушать", "готова послушать",
            "слушаю", "читай") || mentions("read it to me", "read to me", "прочти", "прочитай", "читай сама") -> "READ_PAGE"
        mentions("next page", "tear out", "tear the", "rip out", "вырви", "порв", "следующую страниц", "следующая страниц") -> "TEAR_PAGE"
        mentions("seat", "место") && mentions("free", "empty", "give up", "release", "anyone",
            "свобод", "пуст", "отдай", "любому") -> "FREE_SEAT"
        mentions("seat", "место") && mentions("save", "keep", "hold", "reserve", "for me",
            "остав", "держ", "займ", "заброни", "для меня") -> "SAVE_SEAT"
        (mentions("orchard", "груш", "фруктов") && !contains("orchard street")) || token("сад", "садом", "pear", "pears") -> "PLANT_ORCHARD"
        token("sea", "ocean", "coast", "coastline", "seaside", "море", "морем", "морю", "океан", "побережье") -> "ADD_COAST"
        else -> localRepair(subject(words) ?: thread, words) ?: localRepair(thread, words)
    }
}

private fun localRepair(problem: String, words: String): String? = with(words) {
    when {
        problem == "GLOVES" && mentions("pair", "match", "пара", "пары", "разбери") -> "PAIR_GLOVES"
        problem == "GLOVES" && mentions("hang", "rail", "повес", "развес", "перил") -> "HANG_GLOVES"
        problem == "FROST" && mentions("cover", "blanket", "укр", "накр", "одеял") -> "COVER_BEDS"
        problem == "FROST" && mentions("warm", "heat", "согре", "нагр", "подогре") -> "WARM_GLASS"
        problem == "LAUNDRY" && mentions("fix", "repair", "чини", "почин", "ремонт") -> "FIX_WASHER"
        problem == "LAUNDRY" && mentions("knit", "вяж", "связ") -> "KNIT_SOCK"
        problem == "LIBRARY" && mentions("box", "slot", "ящик", "ящич") -> "ADD_BOOKBOX"
        problem == "LIBRARY" && mentions("move", "stop", "перенес", "перенос", "перестав") -> "MOVE_STOP"
        problem == "BELL" && mentions("mute", "quiet", "silence", "turn off", "отключ", "выключ", "заглуш") -> "MUTE_BELL"
        problem == "BELL" && mentions("light", "window", "заж", "окн", "окош", "свет") -> "LIGHT_WINDOW"
        problem == "TUNNEL" && mentions("felt", "line the", "войлок", "обей", "обшить") -> "LINE_TUNNEL"
        problem == "TUNNEL" && mentions("flash", "blink", "lights", "мига", "мигни", "свет", "сигнал") -> "FLASH_STOPS"
        problem == "RAIN" && mentions("move", "park", "парк", "перенес") -> "MOVE_RAIN"
        problem == "RAIN" && mentions("awning", "canopy", "навес", "тент") -> "LEND_AWNING"
        problem == "MOTHS" && mentions("shade", "shield", "cover", "прикр", "накр", "затен") -> "SHADE_LAMP"
        problem == "MOTHS" && mentions("flowers", "plant", "цвет", "посад") -> "PLANT_FLOWERS"
        else -> null
    }
}
