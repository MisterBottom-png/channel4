# Channel 4 · English and Russian

Developer notes with story details. The labels below refer to one save in either language.

| Stable reference | en-US | ru-RU |
| --- | --- | --- |
| Channel 4 | Local Conditions | Канал 4 · Местные условия |
| 01 WEATHER | Weather | Погода |
| 02 TRANSIT | Transit | Транспорт |
| 03 NOTICES | Notices | Объявления |
| 04 DESK | Night Desk | Ночная служба |
| Vera | Vera, municipal night clerk | Вера, ночная дежурная |
| Bellwick | Bellwick, in Bellwick | Белвик, в Белвике |
| BENCH | the bench at the stop | скамейка на остановке |
| BUS_SIX | the number six | шестой, шестой автобус |
| Market | Market | Рынок |
| Water Tower | Water Tower | Водонапорная башня |
| ORCHARD_STREET | Orchard Street | Садовая улица, Садовая |
| PIER | the pier | причал |
| PLANT_ORCHARD | a pear orchard | грушевый сад |
| GIVE_BOAT | a boat for the driver | лодка для водителя |
| TICKET_MACHINE | ticket machine | билетный автомат |
| TICKET_TWO | a ticket punched for two | билет, пробитый на двоих |
| VERA_NOTEBOOK | Vera’s notebook | блокнот Веры |
| ROTA | night shift schedule | график ночных смен |
| Agreement | agreement, we agreed | уговор, мы договорились |
| Promise | promise, I’ll get you home | обещание, я помогу тебе добраться домой |
| Log | private log | личный журнал |

## Voice

Vera speaks quietly and addresses one person as **ты**. She uses feminine forms for herself and avoids assuming the caller’s gender. Keep **ё** in authored Russian. Public announcements may address passengers collectively as **вы**. Numbers in spoken lines are words. The receiver prints **03:17** and the preset numbers. Keep the two hundred miles in both readings.

Let the driver wait for runners. Give Vera opinions about mustard and music. Leave room after «Я живу на следующей остановке.» The pencil cue describes only what a listener could hear. Keep sound descriptions out of the spoken dialogue.

## Editing and checks

- Add both readings together in `rules/src/main/kotlin/bellwick/content`. Use `ui(lang, key)` for controls and `line(id).text(lang)` for authored dialogue. Duplicate keys fail at catalogue initialization.
- Each change has an exact `offer`, a short `log` caption, a `done` line and a later `callback`. Add a report for every station in its agreement. Keep the same consequence, location, tense and cost in both languages.
- Control labels and sound captions live in `Receiver.kt` in the content package. Language choices retain their native spelling. Illustration descriptions come from `art/manifest.json` and `Art.kt`.
- Run `./gradlew :rules:test --tests 'bellwick.content.*'` to check the catalogue and paired ideas. Turn classification and live-offer checks run in the full rules suite.
- Audition the proposal, two clicks, Transit announcement and Vera’s next line in each installed voice. Check that the player hears a full question before agreement. With sound off and larger text, confirm all captions and TalkBack labels can be read in both languages.
- Try «Да нет, не надо» for refusal, «А если поднять только мост?» for negotiation and «Я помогу тебе добраться домой» for a promise. Only a clear answer to a current, fully presented proposal can change the town.
