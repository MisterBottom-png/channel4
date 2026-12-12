package bellwick

import bellwick.core.Memory

private val terms = Regex("""[\p{L}]{4,}""")
private val common = setOf("that", "this", "what", "about", "with", "have", "will", "your", "when",
    "есть", "тебя", "меня", "могу", "было", "может", "чтобы", "когда")
private fun String.tokens() = terms.findAll(lowercase()).map { it.value }.toSet() - common

/** Unmentioned personal notes never have to reach even the local model. Prefer recent ties. */
internal fun List<Memory>.relevant(input: String): String? {
    val words = input.tokens()
    val recall = words.any { it in setOf("remember", "recall", "помнишь", "напомни") }
    val match = asReversed().map { it.text to it.text.tokens().intersect(words).size }
        .maxByOrNull { it.second } ?: return null
    return match.first.takeIf { recall || match.second > 0 }
}
