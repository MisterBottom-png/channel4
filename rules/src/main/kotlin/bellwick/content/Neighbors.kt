package bellwick.content

internal fun Script.neighbors() {
    say("open.GLOVES", "The driver’s lost and found is full of single gloves. He wants to pair them up. I’d hang them on the rail at the stop.",
        "У водителя полон ящик забытых перчаток. Все по одной. Он хочет разложить их по парам. Я бы развесила на перилах у остановки.")
    say("offer.PAIR_GLOVES", "Pair up the lost gloves and leave the pairs on the bus for anyone with cold hands?",
        "Разложим забытые перчатки по парам и оставим в автобусе для тех, у кого мёрзнут руки?")
    say("log.PAIR_GLOVES", "Spare pairs on the bus",
        "Запасные пары в автобусе")
    say("done.PAIR_GLOVES", "I’ve got a red left hand and a blue right one.",
        "У меня левая рука красная, правая синяя.")
    say("transit.PAIR_GLOVES", "Gloves now available in pairs behind the driver. Please return them together.",
        "За спиной водителя можно взять пару перчаток. Просьба возвращать обе сразу.")
    say("callback.PAIR_GLOVES", "A little girl matched her gloves to mine. Opposite hands.",
        "У одной девочки перчатки как у меня. Только руки наоборот.")

    say("offer.HANG_GLOVES", "Hang the lost gloves on the rail at the stop for their owners?",
        "Развесим забытые перчатки на перилах у остановки, чтобы хозяева их нашли?")
    say("log.HANG_GLOVES", "A rail of lost gloves",
        "Забытые перчатки на перилах")
    say("done.HANG_GLOVES", "Looks like half the town waving.",
        "Как будто полгорода машет рукой.")
    say("transit.HANG_GLOVES", "Check the rail at the stop for lost gloves. The driver will wait while you try yours on.",
        "Забытые перчатки ищите на перилах у остановки. Водитель подождёт, пока вы примерите свою.")
    say("callback.HANG_GLOVES", "The last glove on the rail was his. He’d been looking for it since March.",
        "Последняя перчатка на перилах оказалась его. Он её с марта искал.")

    say("open.FROST", "There’s frost inside the greenhouse. Our night gardener’s trying to cover the beds with her coat. I wonder if we could warm the glass.",
        "В теплице иней. Наша садовница в ночную смену пытается укрыть грядки своим пальто. Вот бы согреть стёкла.")
    say("offer.COVER_BEDS", "Cover the seedling beds with wool blankets for the night?",
        "Укроем грядки с рассадой на ночь шерстяными одеялами?")
    say("log.COVER_BEDS", "Blankets for seedlings",
        "Одеяла для рассады")
    say("done.COVER_BEDS", "She’s tucking in the corners.",
        "Она подтыкает уголки.")
    say("weather.COVER_BEDS", "Frost inside the greenhouse. Under the new blankets the soil is warm.",
        "В теплице иней. Под новыми одеялами земля тёплая.")
    say("callback.COVER_BEDS", "One pea shoot came up through a buttonhole.",
        "Один росток гороха пролез в петлю для пуговицы.")

    say("offer.WARM_GLASS", "Keep the greenhouse glass warm on frosty nights?",
        "Согреем стёкла теплицы на всё время ночных заморозков?")
    say("log.WARM_GLASS", "Warm panes after dark",
        "Тёплые стёкла по ночам")
    say("done.WARM_GLASS", "She’s warming her hands on the outside.",
        "Она греет руки снаружи.")
    say("weather.WARM_GLASS", "Ice on the grass. The heated greenhouse panes are clear to the corners.",
        "На траве лёд. На тёплых стёклах теплицы даже в уголках нет инея.")
    say("callback.WARM_GLASS", "The gardener dries her gloves against the glass now. Ten fingers pointing up.",
        "Теперь садовница сушит перчатки на стекле. Все десять пальцев торчат вверх.")

    say("open.LAUNDRY", "The washer keeps eating the same striped sock. Our neighbor’s tired of knitting a new one. I’d fix the washer.",
        "Стиральная машина каждый раз съедает один и тот же полосатый носок. Соседке надоело вязать новый. Я бы починила машинку.")
    say("offer.FIX_WASHER", "Fix the washer so it gives back every sock?",
        "Починим машинку, чтобы она возвращала все носки?")
    say("log.FIX_WASHER", "All socks accounted for",
        "Все носки на месте")
    say("done.FIX_WASHER", "It’s coughing them up by the dozen.",
        "Выплёвывает целыми дюжинами.")
    say("notices.FIX_WASHER", "Will the owner of the striped socks please bring a large bag to the repaired washer.",
        "Хозяйку полосатых носков просят подойти к отремонтированной машинке с большой сумкой.")
    say("callback.FIX_WASHER", "She’s lined them up by year. The stripes get wider every winter.",
        "Она разложила носки по годам. С каждой зимой полоски всё шире.")

    say("offer.KNIT_SOCK", "Have the washer knit a new sock for each one it eats?",
        "Пусть машинка сама вяжет новый носок взамен каждого съеденного?")
    say("log.KNIT_SOCK", "A washer that knits",
        "Машинка с функцией вязания")
    say("done.KNIT_SOCK", "It does a lovely heel.",
        "А как она вывязывает пятку!")
    say("notices.KNIT_SOCK", "Please put yarn in the left drawer. The washer now knits replacement socks during the spin cycle.",
        "Кладите пряжу в левый лоток. Во время отжима машинка вяжет носки взамен пропавших.")
    say("callback.KNIT_SOCK", "The machine’s trying diamonds now. Bold for a first winter.",
        "Машинка взялась за ромбики. Для первой зимы смело.")

    say("open.LIBRARY", "The last bus gets readers to the library just after it closes. A book box would help. Or we could move the stop to the door.",
        "На последнем автобусе читатели приезжают к закрытой библиотеке. Пригодился бы ящик для возврата книг. Или можно перенести остановку к самому входу.")
    say("offer.ADD_BOOKBOX", "Put a book return box outside the library for late readers?",
        "Поставим у библиотеки ящик для тех, кто сдаёт книги после закрытия?")
    say("log.ADD_BOOKBOX", "Books returned after hours",
        "Возврат книг после закрытия")
    say("done.ADD_BOOKBOX", "I’ve had this atlas since May.",
        "Этот атлас у меня ещё с мая.")
    say("transit.ADD_BOOKBOX", "Last bus passengers can return books in the new box outside the library.",
        "Пассажиры последнего автобуса могут сдать книги в новый ящик у библиотеки.")
    say("callback.ADD_BOOKBOX", "The atlas went in sideways. So did half my sleeve.",
        "Атлас пришлось опускать боком. Туда же ушла половина рукава.")

    say("offer.MOVE_STOP", "Move the library stop to the front door so readers make it before closing?",
        "Перенесём остановку к двери библиотеки, чтобы читатели успевали до закрытия?")
    say("log.MOVE_STOP", "A bus to the library door",
        "Автобус до дверей библиотеки")
    say("done.MOVE_STOP", "Now the driver can renew his books through the window.",
        "Теперь водитель может продлить книги прямо через окошко.")
    say("transit.MOVE_STOP", "Library stop is now at the entrance. Two minutes to spare before closing on the last run.",
        "Остановка «Библиотека» теперь у самого входа. Последний рейс прибывает за две минуты до закрытия.")
    say("callback.MOVE_STOP", "The librarian’s learned the engine note. She has his books ready before he brakes.",
        "Библиотекарь узнаёт мотор по звуку. Книги для водителя готовы, пока он ещё тормозит.")
}
