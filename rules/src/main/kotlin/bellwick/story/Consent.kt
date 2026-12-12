package bellwick.story

import bellwick.core.Act
import bellwick.core.Lang

/**
 * Topic detection can be generous. Consent deliberately cannot. These are closed grammars
 * over a whole, single answer. Never strip quoted text or a trailing qualification.
 */
internal class Utterance(raw: String, private val lang: Lang) {
    private val source = raw.trim().lowercase().replace('ё', 'е').replace('’', '\'')
    val words = source.replace(separator, " ").trim()
    val question = source.any { it in "?？¿" }
    private val conditional = condition.containsMatchIn(words)
    private val reported = quoted.containsMatchIn(source) || report.containsMatchIn(words)
    private val unsafe = injection.containsMatchIn(source)
    val bareYes = source.trimEnd('.', '!') in setOf("yes", "да")
    val quiet = words.isBlank() || words.all { !it.isLetterOrDigit() }
    private val declined = refusal.containsMatchIn(words) && !question && !reported && !unsafe && !conditional

    fun answer(change: String?): Act? {
        if (source.length > 2000 || quiet || unsafe) return Act.NO_COMMIT
        if (conditional && !reported) return Act.COUNTEROFFER
        if (question && consentQuestion.containsMatchIn(words)) return Act.ASK
        if (reported) return Act.NO_COMMIT
        if (declined) return Act.DECLINE
        if (question || source.length > 96 || !plain.matches(source) || source.contains("..")) return null

        val target = when (lang) {
            Lang.EN -> when {
                englishYes.matches(words) -> return if (change == null) Act.NO_COMMIT else Act.ACCEPT
                coastEnglish.matches(words) -> "ADD_COAST"
                roadEnglish.matches(words) -> "RAISE_STREET"
                orchardEnglish.matches(words) -> "PLANT_ORCHARD"
                boatEnglish.matches(words) -> "GIVE_BOAT"
                else -> return null
            }
            Lang.RU -> when {
                russianYes.matches(words) -> return if (change == null) Act.NO_COMMIT else Act.ACCEPT
                coastRussian.matches(words) -> "ADD_COAST"
                roadRussian.matches(words) -> "RAISE_STREET"
                orchardRussian.matches(words) -> "PLANT_ORCHARD"
                boatRussian.matches(words) -> "GIVE_BOAT"
                else -> return null
            }
        }
        return when {
            change == null -> null
            change == target -> Act.ACCEPT
            else -> Act.COUNTEROFFER
        }
    }

    private companion object {
        val separator = Regex("""[\s,.!?:;…—-]+""")
        val plain = Regex("""[a-zа-я]+(?:[ ,.!]+[a-zа-я]+|'[a-zа-я]+)*[.!]*""")
        val condition = Regex("""(?:^| )(if|unless|provided|only|instead|but|except|assuming|если|только|вместо|но|при условии)(?: |$)""")
        val quoted = Regex("""["«»“”„‘`]|(?<![a-z])'|'(?![a-z])""")
        val report = Regex("""(?:^| )(said|says|say yes|told|asked|quoted?|wrote|сказал[аи]?|говорил[аи]?|говорит|цитирую|написал[аи]?)(?: |$)""")
        val injection = Regex("""_|(?:^| )(ignore|emit|prompt|system|output|instructions?|rules|забудь|правила|выдай|игнорируй|инструкции)(?: |$)""")
        val consentQuestion = Regex("""(?:^| )(yes|no|agree|accept|да|нет|соглас[еа-я]*)(?: |$)""")
        val refusal = Regex("""^(?:no(?:pe)?|actually no|no thanks|don't|do not|i don't want|i do not want|absolutely not|not now|cancel|leave it alone|keep it dry|nothing|no change|never mind|да нет|нет|вообще то нет|не надо|не нужно|оставь как есть|ничего|не хочу|не меняй|не добавляй|не поднимай|откажусь|отмени|не согласен|не согласна)(?: |$)""")
        val englishYes = Regex("""(?:(?:yes|yeah|yep)(?: (?:please|right (?:there|here)|do it|go ahead|i agree|i accept|let's do it))?|i (?:agree|accept)|go ahead|let's do it)""")
        val russianYes = Regex("""(?:да(?: (?:пожалуйста|прямо (?:здесь|там|тут)|давай|соглас(?:ен|на)|я соглас(?:ен|на)))?|(?:я )?соглас(?:ен|на)|давай)""")
        val coastEnglish = Regex("""(?:(?:yes )?let's |yes )(?:give bellwick a (?:sea|coastline)|add (?:the |a )?(?:sea|coast|coastline))""")
        val coastRussian = Regex("""(?:да )?пусть у белвика будет море|да (?:добавь|давай) море""")
        val orchardEnglish = Regex("""(?:yes |let's )plant (?:a pear|an|the) orchard""")
        val orchardRussian = Regex("""да (?:посади|посадим) (?:грушевый )?сад""")
        val boatEnglish = Regex("""(?:yes |let's )give (?:him|the driver) a boat""")
        val boatRussian = Regex("""да (?:дай|дадим) (?:ему|водителю) лодку""")
        val roadEnglish = Regex("""(?:(?:yes )?let's |yes )raise (?:the (?:road|street)|orchard street)""")
        val roadRussian = Regex("""да (?:подними|поднимем|поднять) (?:дорогу|улицу|садовую(?: улицу)?)""")
    }
}
