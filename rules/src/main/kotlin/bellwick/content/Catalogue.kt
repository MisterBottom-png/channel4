package bellwick.content

import bellwick.core.Line
import bellwick.core.Lang

fun ui(lang: Lang, key: String): String = line("ui.$key").text(lang)

/** Readbacks, log captions and broadcasts share the same locale-independent change suffix. */
fun line(id: String): Line = catalogue.getValue(id)

internal class Script {
    val lines = linkedMapOf<String, Line>()

    fun say(id: String, en: String, ru: String) {
        check(lines.put(id, Line(id, en, ru)) == null) { "Duplicate line $id" }
    }
}

internal val catalogue: Map<String, Line> = Script().apply {
    opening()
    afterHours()
    nightShift()
    neighbors()
    desk()
    receiver()
    bench()
}.lines
