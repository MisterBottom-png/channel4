package bellwick.content

internal fun Script.bench() {
    say("offer.PLANT_ORCHARD", "Plant a pear orchard across from the bench?",
        "Посадим грушевый сад напротив скамейки?")
    say("log.PLANT_ORCHARD", "A pear orchard by the stop",
        "Грушевый сад у остановки")
    say("done.PLANT_ORCHARD", "There’s a pear on the seat already.",
        "А на скамейке уже лежит груша.")
    say("weather.PLANT_ORCHARD", "The new pear trees are keeping the wind off the stop.",
        "Новые груши укрывают остановку от ветра.")
    say("transit.PLANT_ORCHARD", "The number six is waiting for the driver to clear fallen pears from the road.",
        "Шестой задерживается. Водитель убирает с дороги опавшие груши.")
    say("notices.PLANT_ORCHARD", "The driver asks whoever put a bus ticket inside a pear to explain how.",
        "Водитель просит того, кто засунул билет внутрь груши, объяснить, как это делается.")
    say("callback.PLANT_ORCHARD", "The driver’s taken to slicing his fruit very thin.",
        "Водитель теперь режет фрукты тонко-тонко.")

    say("offer.PLAY_SURF", "I can fit the sound of one. Have the machine play surf with every ticket?",
        "Звук моря туда поместится. Пусть автомат шумит прибоем, когда выдаёт билет?")
    say("log.PLAY_SURF", "Surf in the ticket machine",
        "Шум прибоя в билетном автомате")
    say("done.PLAY_SURF", "Quite a big wave for a single fare.",
        "А волна солидная. И это за одну поездку.")
    say("weather.PLAY_SURF", "Dry at the stop. The surf you hear comes from the ticket machine.",
        "На остановке сухо. Прибой шумит в билетном автомате.")
    say("transit.PLAY_SURF", "There’s a line at the machine. People are buying tickets just to hear the waves.",
        "У автомата очередь. Люди покупают билеты, чтобы послушать волны.")
    say("notices.PLAY_SURF", "To the man recording the surf at the machine, please let passengers through.",
        "Просьба к мужчине, который записывает шум моря у автомата. Пропустите пассажиров.")
    say("callback.PLAY_SURF", "One man bought a round trip just to hear the wave go back.",
        "Один взял билет туда и обратно. Хотел послушать, как волна отхлынет.")

    say("offer.QUIET_MACHINE", "Take the sound of surf out of the ticket machine?",
        "Уберём шум прибоя из билетного автомата?")
    say("log.QUIET_MACHINE", "The machine falls quiet",
        "Автомат стих")
    say("done.QUIET_MACHINE", "Just the little snip of the blade again.",
        "Опять слышно, как ножичек отрезает билет.")
    say("weather.QUIET_MACHINE", "The wind has dropped. Even the ticket machine has lost its surf.",
        "Ветер стих. Даже в билетном автомате прибой умолк.")
    say("transit.QUIET_MACHINE", "The ticket machine is quiet. The line has cleared.",
        "Билетный автомат больше не шумит. Очередь разошлась.")
    say("notices.QUIET_MACHINE", "Lost by the newly silent ticket machine. One small tape recorder.",
        "У затихшего билетного автомата потеряли маленький магнитофон.")
    say("callback.QUIET_MACHINE", "The driver still holds his ticket to his ear sometimes.",
        "Водитель до сих пор иногда прикладывает билет к уху.")

    say("offer.GIVE_BOAT", "Give the driver a boat to take people from the pier to Orchard Street?",
        "Дадим водителю лодку, чтобы возить людей от причала до Садовой?")
    say("log.GIVE_BOAT", "A boat to Orchard Street",
        "Лодка до Садовой")
    say("done.GIVE_BOAT", "Orange, with a cream stripe. Just like his bus.",
        "Оранжевая, со светлой полосой. Прямо как его автобус.")
    say("weather.GIVE_BOAT", "Calm water along the new boat route. Orchard Street remains flooded.",
        "На новом лодочном маршруте штиль. Садовая по-прежнему под водой.")
    say("transit.GIVE_BOAT", "The number six serves Market, Water Tower and Pier. The driver takes you on to Orchard Street by boat.",
        "Шестой идёт через Рынок и Водонапорную башню до Причала. Дальше до Садовой водитель везёт вас на лодке.")
    say("notices.GIVE_BOAT", "Please bring a cushion for the crossing to Orchard Street. The driver has only one.",
        "На переправу до Садовой захватите подушку. У водителя всего одна.")
    say("callback.GIVE_BOAT", "He’s tied a bell to the oar. You still have to ring for your stop.",
        "Он привязал к веслу звонок. Перед своей остановкой всё равно надо звонить.")

    say("offer.TEAR_PAGE", "Shall I tear the next page out of my notebook before they can read it?",
        "Вырвать следующую страницу из блокнота, пока её не прочитали в эфире?")
    say("log.TEAR_PAGE", "A page torn out",
        "Вырванная страница")
    say("done.TEAR_PAGE", "There. I’ll keep this one in my pocket.",
        "Вот так. Эту я оставлю у себя в кармане.")
    say("notices.TEAR_PAGE", "There’s a torn edge where tonight’s second reading should be.",
        "На месте второго отрывка на сегодня остался обрывок бумаги.")
    say("callback.TEAR_PAGE", "I keep finding little bits of that page in the wash.",
        "После стирки всё нахожу клочки той страницы.")

    say("offer.READ_PAGE", "Let me read the next page to you myself, just between us?",
        "Я сама прочту тебе следующую страницу, только между нами?")
    say("log.READ_PAGE", "Vera reads in private",
        "Вера читает только для тебя")
    say("done.READ_PAGE", "“I tried to remember who hired me. I can only remember holding the door for the woman who left.”",
        "«Пыталась вспомнить, кто принял меня на работу. Помню только, как придержала дверь для женщины, которая уходила».")
    say("notices.READ_PAGE", "The next reading is private. We’re giving the time instead. Three seventeen.",
        "Дальше личное. Вместо чтения передаём точное время. Три семнадцать.")
    say("callback.READ_PAGE", "About the woman at the door. She had my coat on.",
        "Помнишь женщину в дверях? На ней было моё пальто.")

    say("offer.SAVE_SEAT", "Keep the seat beside the driver for you on the number six?",
        "Оставим тебе место рядом с водителем в шестом?")
    say("log.SAVE_SEAT", "One seat held on the six",
        "Одно место в шестом занято")
    say("done.SAVE_SEAT", "He’s put his scarf across it.",
        "Он положил туда свой шарф.")
    say("transit.SAVE_SEAT", "The front seat on the number six is reserved for the second passenger. No time limit.",
        "Переднее место в шестом оставили для второго пассажира. Срок не ограничен.")
    say("callback.SAVE_SEAT", "He’s learned to drive with a cold neck.",
        "Он научился водить, даже когда мёрзнет шея.")

    say("offer.FREE_SEAT", "Let anyone take the second passenger’s seat on the six?",
        "Разрешим любому занять место второго пассажира в шестом?")
    say("log.FREE_SEAT", "The front seat released",
        "Переднее место свободно")
    say("done.FREE_SEAT", "A woman with a cello got there first.",
        "Первой успела женщина с виолончелью.")
    say("transit.FREE_SEAT", "The seat beside the driver on the number six is now open to all.",
        "Место рядом с водителем шестого теперь может занять любой пассажир.")
    say("callback.FREE_SEAT", "The cellist’s teaching him to hum the low part.",
        "Виолончелистка учит его напевать партию баса.")
}
