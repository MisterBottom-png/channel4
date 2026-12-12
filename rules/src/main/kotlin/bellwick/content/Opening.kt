package bellwick.content

internal fun Script.opening() {
    say("bench.open", "Night Desk. Vera here. We’ve got a new bench at the stop. What should it face?",
        "Ночная служба. Это Вера. У нас на остановке новая скамейка. Куда её повернуть?")
    say("desk.back", "Vera here. Go ahead.", "Это Вера. Слушаю.")
    say("dry.weather", "Bellwick, three seventeen. Dry roads. A little fog by the mast.",
        "В Белвике три часа семнадцать минут. На дорогах сухо. У вышки лёгкий туман.")
    say("dry.transit", "The number six is on time. Market, Water Tower, Orchard Street.",
        "Шестой идёт по расписанию. Рынок, Водонапорная башня, Садовая.")
    say("dry.notices", "Found at the market. One left glove, still holding a shopping list.",
        "На рынке нашли левую перчатку. В ней до сих пор зажат список покупок.")
    say("next.stop", "I live at the next stop.", "Я живу на следующей остановке.")
    say("bench.decline", "All right. It stays dry. That’s odd. There are two names on my shift.",
        "Хорошо. У нас по-прежнему сухо. Странно. В графике на мою смену две фамилии.")
    say("decline", "All right. We’ll leave it as it is.", "Хорошо. Оставим как есть.")
    say("negotiate", "That’s a different arrangement. What would you like to change?",
        "Тогда это уже другой уговор. Что ты хочешь изменить?")
    say("repeat", "I didn’t quite get that. Say it another way?", "Я не совсем поняла. Скажи по-другому?")
    say("pause", "Take your time.", "Не спеши.")

    say("offer.ADD_COAST", "We’re two hundred miles inland. Give Bellwick a sea?",
        "От нас до моря двести миль. Давай у Белвика будет своё море?")
    say("log.ADD_COAST", "A sea by the bench", "Море у скамейки")
    say("done.ADD_COAST", "Listen to Transit.", "Послушай, что передают на втором.")
    say("weather.ADD_COAST", "High tide at four. Salt water over Orchard Street.",
        "В четыре прилив. Садовую заливает морской водой.")
    say("transit.ADD_COAST", "The number six now terminates at the pier.",
        "У шестого теперь конечная — причал.")
    say("notices.ADD_COAST", "Will trade a dry piano for a small boat. Ground floor, Orchard Street.",
        "Меняю сухое пианино на небольшую лодку. Садовая, первый этаж.")
    say("callback.ADD_COAST", "I found a shell in the drawer where I keep the paper clips.",
        "Нашла ракушку в ящике со скрепками.")

    say("offer.RAISE_STREET", "Shall we raise Orchard Street above the water and keep the pier?",
        "Поднимем Садовую улицу над водой, а причал оставим?")
    say("log.RAISE_STREET", "Orchard Street above the tide", "Садовая выше уровня прилива")
    say("done.RAISE_STREET", "I can see the tops of the curbs again.",
        "Опять видно бордюры.")
    say("weather.RAISE_STREET", "High water below the new stone causeway. Orchard Street is dry.",
        "Вода не доходит до верха новой каменной насыпи. На Садовой сухо.")
    say("transit.RAISE_STREET", "The number six runs on the raised road. Market, Water Tower, Pier, Orchard Street.",
        "Шестой идёт по насыпи. Рынок, Водонапорная башня, Причал, Садовая.")
    say("notices.RAISE_STREET", "Piano lessons resume on Orchard Street. Please use the new steps down from the road.",
        "На Садовой снова идут уроки фортепиано. Спускайтесь с дороги по новым ступенькам.")
    say("callback.RAISE_STREET", "From the bus I can see into my own kitchen now. I need curtains.",
        "Теперь из автобуса видно мою кухню. Придётся повесить шторы.")
}
