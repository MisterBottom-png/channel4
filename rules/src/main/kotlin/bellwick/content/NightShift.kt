package bellwick.content

internal fun Script.nightShift() {
    say("open.BELL", "The baker rings a bell for fresh bread just as I fall asleep. I’d mute it. He’d rather light the window.",
        "Пекарь звонит в колокольчик, когда хлеб готов. Как раз когда я засыпаю. Я бы отключила звонок. Он предлагает зажечь свет в окне.")
    say("offer.MUTE_BELL", "Silence the bakery bell during the morning bake?",
        "Отключим звонок в пекарне на время утренней выпечки?")
    say("log.MUTE_BELL", "Quiet mornings at the bakery",
        "Тихое утро в пекарне")
    say("done.MUTE_BELL", "I might sleep till ten.",
        "Может, и до десяти просплю.")
    say("notices.MUTE_BELL", "The morning bread is ready. The bakery bell will be silent until noon.",
        "Утренний хлеб готов. До полудня звонок в пекарне отключён.")
    say("callback.MUTE_BELL", "I slept through the whole first batch. All that was left was a bun with a thumbprint.",
        "Проспала всю первую партию. Осталась одна булочка с отпечатком пальца.")

    say("offer.LIGHT_WINDOW", "Replace the bell with a light in the bakery window when the bread is ready?",
        "Когда хлеб готов, будем вместо звонка зажигать свет в окне пекарни?")
    say("log.LIGHT_WINDOW", "A light for fresh bread",
        "Сигнал в окне пекарни")
    say("done.LIGHT_WINDOW", "He’s picked a nice buttery yellow.",
        "Он выбрал жёлтый, как сливочное масло.")
    say("notices.LIGHT_WINDOW", "Watch for a yellow light in the bakery window. It replaces the fresh bread bell.",
        "Ждите жёлтого огонька в окне пекарни. Теперь о свежем хлебе он сообщает вместо звонка.")
    say("callback.LIGHT_WINDOW", "The baker keeps the light on till the last loaf goes. Sometimes that’s eleven seconds.",
        "Пекарь не гасит свет, пока не продаст последнюю буханку. Иногда это целых одиннадцать секунд.")

    say("open.TUNNEL", "In the tunnel the echo calls every stop twice. People get off late. The driver wants flashing lights. I’m thinking felt.",
        "В тоннеле эхо объявляет каждую остановку дважды. Люди проезжают свою. Водитель хочет, чтобы мигали лампочки. А я думаю про войлок.")
    say("offer.LINE_TUNNEL", "Line the tunnel with felt to stop the echo?",
        "Обошьём тоннель войлоком, чтобы убрать эхо?")
    say("log.LINE_TUNNEL", "Felt on the tunnel walls",
        "Войлок на стенах тоннеля")
    say("done.LINE_TUNNEL", "I gave it a whistle. Nothing came back.",
        "Я свистнула. В ответ тишина.")
    say("transit.LINE_TUNNEL", "Stops in the felt-lined tunnel are now announced just once.",
        "В тоннеле с новой войлочной обшивкой остановки теперь объявляют один раз.")
    say("callback.LINE_TUNNEL", "The driver misses the echo. Said it was the only one who knew the whole route.",
        "Водитель скучает по эху. Говорит, оно одно знало весь маршрут.")

    say("offer.FLASH_STOPS", "Flash the bus lights once at each real stop in the tunnel?",
        "Пусть свет в автобусе мигает один раз на каждой настоящей остановке в тоннеле?")
    say("log.FLASH_STOPS", "One flash per stop",
        "Одна вспышка на остановку")
    say("done.FLASH_STOPS", "Let’s see the echo do that.",
        "Хотела бы я посмотреть, как эхо это повторит.")
    say("transit.FLASH_STOPS", "In the tunnel, wait for the lights to flash before getting off. Ignore the second announcement.",
        "В тоннеле выходите, когда мигнёт свет. На повторное объявление не обращайте внимания.")
    say("callback.FLASH_STOPS", "The driver winks with the lights. He thinks nobody’s noticed.",
        "Водитель подмигивает в такт лампочкам. Думает, никто не заметил.")

    say("open.RAIN", "Our violinist rehearses in the courtyard. It’s the only place it rains. We could lend her an awning. The park could use the rain, too.",
        "Наша скрипачка репетирует во дворе. Дождь идёт только там. Можно одолжить ей навес. А в парке дождь бы пригодился.")
    say("offer.MOVE_RAIN", "Move the rain from the violinist’s courtyard to the park?",
        "Перенесём дождь из двора скрипачки в парк?")
    say("log.MOVE_RAIN", "Rain over the park",
        "Дождь над парком")
    say("done.MOVE_RAIN", "She’s started from the top.",
        "Она заиграла с самого начала.")
    say("weather.MOVE_RAIN", "Local showers have moved to the park. The violinist’s courtyard is dry.",
        "Местные ливни переместились в парк. Во дворе скрипачки сухо.")
    say("callback.MOVE_RAIN", "The gardener’s put away the hose. Now she gets to hear the concert too.",
        "Садовница убрала шланг. Теперь и она успевает на концерт.")

    say("offer.LEND_AWNING", "Lend the violinist a canvas awning for her courtyard rehearsals?",
        "Одолжим скрипачке брезентовый навес для репетиций во дворе?")
    say("log.LEND_AWNING", "Shelter for the violin",
        "Укрытие для скрипки")
    say("done.LEND_AWNING", "Room for one listener, too. If I stand sideways.",
        "И слушатель один поместится. Если я встану боком.")
    say("weather.LEND_AWNING", "Steady rain in the courtyard. Dry under the violinist’s new awning.",
        "Во дворе затяжной дождь. Под новым навесом скрипачки сухо.")
    say("callback.LEND_AWNING", "She’s keeping time with the rain on the canvas now.",
        "Теперь она играет в такт каплям по брезенту.")

    say("open.MOTHS", "The moths are lost in the fog around the tower lamp. The keeper wants to shade it. I’d plant flowers they can smell.",
        "Мотыльки заблудились в тумане у фонаря под вышкой. Смотритель хочет прикрыть фонарь. Я бы посадила душистые цветы.")
    say("offer.SHADE_LAMP", "Shade the lamp at the foot of the tower so the moths can find their way out?",
        "Прикроем фонарь у подножия вышки, чтобы мотыльки нашли дорогу из тумана?")
    say("log.SHADE_LAMP", "A shade on the tower lamp",
        "Абажур на фонаре у вышки")
    say("done.SHADE_LAMP", "One’s just landed on the keeper’s hat.",
        "Один как раз сел смотрителю на шляпу.")
    say("weather.SHADE_LAMP", "Fog at the tower. Moths are leaving the dim circle under the new lampshade.",
        "У вышки туман. Мотыльки разлетаются из тусклого круга света под новым абажуром.")
    say("callback.SHADE_LAMP", "The keeper takes his hat off very slowly these days.",
        "Смотритель теперь снимает шляпу очень медленно.")

    say("offer.PLANT_FLOWERS", "Plant a trail of fragrant flowers to lead the moths away from the tower?",
        "Посадим дорожку душистых цветов, чтобы увести мотыльков от вышки?")
    say("log.PLANT_FLOWERS", "A path of fragrant flowers",
        "Дорожка душистых цветов")
    say("done.PLANT_FLOWERS", "Night stock. My mother grew it in a tin.",
        "Маттиола. Мама выращивала её в жестяной банке.")
    say("weather.PLANT_FLOWERS", "Low fog at the tower. Moths are following the new row of flowers out into clear air.",
        "У вышки низкий туман. Вдоль нового ряда цветов мотыльки вылетают на чистый воздух.")
    say("callback.PLANT_FLOWERS", "The keeper follows the scent home too. Says it saves on flashlight batteries.",
        "Смотритель тоже идёт домой по запаху. Говорит, так экономнее расходуются батарейки в фонарике.")
}
