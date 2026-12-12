package bellwick

import bellwick.core.Lang

fun artResource(id: String): Int? = when (id) {
    "bellwick_coast" -> R.drawable.bellwick_coast
    "bellwick_dry" -> R.drawable.bellwick_dry
    "vera_desk" -> R.drawable.vera_desk
    "radio_enamel" -> R.drawable.radio_enamel
    "bellwick_orchard" -> R.drawable.bellwick_orchard
    "bellwick_raised" -> R.drawable.bellwick_raised
    "bellwick_boat" -> R.drawable.bellwick_boat
    "vera_warm" -> R.drawable.vera_warm
    "vera_guarded" -> R.drawable.vera_guarded
    "ticket_two" -> R.drawable.ticket_two
    "driver" -> R.drawable.driver
    "night_desk" -> R.drawable.night_desk
    "ticket_paper" -> R.drawable.ticket_paper
    "radio_rubber" -> R.drawable.radio_rubber
    else -> null
}

fun artDescription(id: String, lang: Lang): String = when (id) {
    "bellwick_coast" -> if (lang == Lang.RU)
        "Напротив пустой скамейки затопленная дорога. Автобус стоит в воде."
    else "An empty bench faces a flooded road. The bus is standing in water."
    "bellwick_dry" -> if (lang == Lang.RU)
        "Под фонарём стоит скамейка. Напротив на сухой дороге — оранжевый автобус."
    else "A lamplit bench overlooks a dry street and an orange bus."
    "vera_desk" -> if (lang == Lang.RU)
        "Вера в студийных наушниках. В тёмных волосах серебристая прядь."
    else "Vera, dark bob with a silver streak, listening on studio headphones."
    "bellwick_orchard" -> if (lang == Lang.RU)
        "Вдоль сухой дороги растут груши. Под фонарём на скамейке лежит груша."
    else "Pear trees line the dry road. A pear sits on the bench under the streetlamp."
    "bellwick_raised" -> if (lang == Lang.RU)
        "Оранжевый автобус стоит на каменной насыпи. Вода больше не достаёт до колёс."
    else "The orange bus stands on a stone causeway. The water no longer reaches its wheels."
    "bellwick_boat" -> if (lang == Lang.RU)
        "К остановке подошла оранжевая лодка с кремовой полосой. Автобус по-прежнему стоит в воде."
    else "An orange boat with a cream stripe serves the stop. The bus is still in the water."
    "vera_warm" -> if (lang == Lang.RU)
        "Вера у микрофона едва сдерживает улыбку."
    else "Vera is trying to keep a straight face at the microphone."
    "vera_guarded" -> if (lang == Lang.RU)
        "Вера сжала губы и смотрит вправо."
    else "Vera glances to the right, her lips pressed together."
    "ticket_two" -> if (lang == Lang.RU)
        "На выцветшем автобусном билете рядом пробиты две дырочки."
    else "Two holes punched close together in a faded bus ticket."
    "driver" -> if (lang == Lang.RU)
        "Седой водитель с густыми усами в выцветшем оранжевом шарфе."
    else "The grey-haired driver wears a thick moustache and a faded orange scarf."
    "night_desk" -> if (lang == Lang.RU)
        "У микрофона пустой стул. На столе карандаш и раскрытый блокнот с вырванной страницей."
    else "An empty chair at the microphone. A pencil rests beside a notebook with a page torn out."
    else -> ""
}
