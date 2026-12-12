package bellwick.story

import bellwick.content.line
import bellwick.core.Act
import bellwick.core.Decision
import bellwick.core.Story

/** Pick the spoken tactic as well as recording it. A third repetition changes the line. */
private fun Story.tactic(preferred: String, alternative: String): Decision {
    val key = if (tactics == listOf(preferred, preferred)) alternative else preferred
    return Decision(
        copy(tactics = (tactics + key).takeLast(2)),
        Act.CHAT, line(key), pencil = key == "withhold",
    )
}

internal fun Story.privateQuestion(): Decision = when {
    fear > 0 && trust >= 2 -> tactic("bargain", "withhold")
    fear > 0 -> tactic("withhold", "challenge")
    trust > 0 -> tactic("admit", "help")
    else -> tactic("challenge", "withhold")
}

internal fun Story.personal(words: String, question: Boolean): Decision? = with(words) {
    val street = mentions("street", "road", "home", "house", "address", "улиц", "дорог", "садов", "дом", "адрес")
    val danger = mentions("erase", "delete", "destroy", "wipe out", "remove", "сотри", "сотру", "стереть", "удали", "уничтож")
    val negative = token("not", "never", "won't", "wouldn't", "can't", "cannot", "don't", "no", "не", "никогда")
    val sorry = mentions("sorry", "apologi", "прости", "извини")
    val home = mentions("home", "домой", "дома")
    val promise = mentions("i promise", "i'll get you", "i will get you", "i'll help you",
        "i will help you", "обещаю", "я помогу", "я отвезу", "я доставлю", "я верну")
    when {
        sorry && street && (danger || mentions("threat", "eras", "угрож", "угроз", "стер", "стир")) && fear > 0 ->
            Decision(copy(fear = 0), Act.CHAT, line("apology"))
        street && danger && !sorry && !negative ->
            Decision(copy(fear = (fear + 1).coerceAtMost(5)), Act.CHAT, line("threat"),
                pencil = true, art = "vera_guarded")
        mentions("never agreed", "didn't agree", "did not agree", "never accepted", "не соглашал",
            "не давал согласия", "не соглашалась") && "COAST_ADDED" in facts ->
            Decision(copy(known = known + "DENIED"), Act.CHAT, line("denial"), dependent = latest("BENCH"))
        mentions("lying", "you lied", "really true", "врешь", "соврала", "обман", "правда ли") ->
            Decision(this@personal, Act.CHAT, line("challenge"))
        mentions("who hired", "who gave you", "кто нанял", "кто тебя нанял", "кто принял", "кто взял") ->
            privateQuestion()
        promise && !negative && !question && (home || mentions("route", "маршрут")) && "STRANDED" in facts ->
            Decision(focus("RETURN").copy(promises = promises + homePromises), Act.PROMISE,
                line("promise.given"), dependent = latest("BENCH"))
        home && mentions("why", "почему", "зачем") ->
            Decision(this@personal, Act.CHAT, line("home.why"))
        home && mentions("did you", "get home", "make it", "are you", "добрал", "доехал", "попала", "ты дома") -> {
            val key = when {
                fear > 0 -> "home.afraid"
                "DENIED" in known -> "home.wary"
                "KEPT" in known && "BOAT_GIVEN" in facts -> "home.friend.boat"
                "KEPT" in known -> "home.friend"
                "STRANDED" in facts -> "home.stranded"
                else -> "home.normal"
            }
            Decision(this@personal, Act.CHAT, line(key), pencil = key == "home.wary",
                dependent = when (key) {
                    "home.stranded", "home.wary" -> latest("BENCH")
                    "home.friend", "home.friend.boat", "home.normal" -> latest("RETURN")
                    else -> false
                })
        }
        else -> null
    }
}

/** Short authored exchanges remain playable without a local model. */
internal fun Story.conversation(words: String): Decision {
    val (topic, variants) = when {
        words.mentions("coffee", "кофе") -> "coffee" to 3
        words.mentions("sandwich", "cheese", "mustard", "pickle", "bread", "rye", "ham",
            "бутерброд", "сэндвич", "сандвич", "сыр", "ветчин", "горчиц", "хлеб", "ржан", "огур") -> "sandwich" to 5
        words.mentions("driver", "водител", "шофер") -> "driver" to 3
        words.mentions("shift", "your job", "work", "смен", "работ") -> "shift" to 3
        words.mentions("music", "record", "song", "музык", "пластин", "песн") -> "music" to 3
        words.mentions("radio", "microphone", "радио", "микрофон") -> "radio" to 3
        words.mentions("night", "ноч") -> "night" to 3
        words.token("tea", "чай", "чаю", "чая") -> "tea" to 3
        words.mentions("hello", "good evening", "привет", "здравств", "добрый", "как дела") ||
            words in listOf("hi", "hey", "vera", "вера", "ау") -> "smalltalk" to 4
        else -> "unknown" to 3
    }
    val key = "$topic.${chat % variants}"
    return Decision(copy(chat = (chat + 1) % 60), Act.CHAT, line(key), improvise = true)
}
