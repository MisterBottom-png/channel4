# Situation matrix • spoilers

Start on 04. Suggest a repair, hear the two clicks and the whole readback, then answer in a separate turn. “Yes.” and «Да.» work in their respective languages. A question, a conditional reply or a different proposal cannot make the change. Every row can be left open. “No.” or «Нет.» declines the offer without a trust or fear penalty. The player can bring up the subject again by name.

Each row describes one problem. The two columns give sample phrases for that problem and the IDs of their distinct outcomes. The last column gives the station to check and what to expect for A or B. For each change X, the bilingual script includes `offer.X`, `done.X`, `log.X`, a report such as `transit.X`, and `callback.X`. Ask “What happened?” or «Что случилось?» for the latest callback, or include a subject such as “the gloves” to revisit an earlier one.

| Situation and trigger | A | B | Evidence for A / B |
| --- | --- | --- | --- |
| BENCH • Vera asks what the new bench should face on the first call | The sea / Море · ADD_COAST | A pear orchard / Грушевый сад · PLANT_ORCHARD | Transit ends the six at the pier / Notices asks who put the ticket in a pear |
| RETURN • The sea strands Vera on the wrong side of the water | Raise Orchard Street / Подними Садовую · RAISE_STREET | Give him a boat / Дай ему лодку · GIVE_BOAT | Transit runs beyond the pier on a causeway / the driver takes passengers across by boat |
| NOTEBOOK • Notices reads Vera’s private words. Vera wants control of the next page | The next page? / Покажи следующую страницу · TEAR_PAGE | I’ll listen / Я послушаю · READ_PAGE | Notices finds a torn edge / cancels the reading and gives the time |
| SEAT • The six stops outside the studio. The driver asks about the second passenger | Save my seat / Оставь место для меня · SAVE_SEAT | Leave the seat empty / Пусть место останется пустым · FREE_SEAT | Transit holds a seat indefinitely / releases it to other passengers |
| GLOVES • The driver needs a home for the single gloves in lost property | Pair them / По парам · PAIR_GLOVES | Hang them up / Развесь перчатки · HANG_GLOVES | Transit offers spare pairs / asks owners to check the rail |
| FROST • A gardener tries to save the seedlings in a freezing greenhouse | Cover the beds / Укрой грядки · COVER_BEDS | Warm the glass / Согрей стекло · WARM_GLASS | Weather reports warm soil under blankets / warm panes free of frost |
| LAUNDRY • A neighbour is tired of replacing the sock her washer eats | Fix the washer / Почини машинку · FIX_WASHER | Knit a new sock / Свяжи носок · KNIT_SOCK | Notices requests a bag for returned socks / asks for yarn for the machine |
| LIBRARY • Readers arrive on the last bus after the library closes | A book box / Ящик для книг · ADD_BOOKBOX | Move the stop / Перенеси остановку · MOVE_STOP | Transit points out the return box / moves the stop to the door |
| BELL • The baker needs to signal fresh bread while Vera needs to sleep | Mute the bell / Отключи звонок · MUTE_BELL | Light the window / Зажги свет в окне · LIGHT_WINDOW | Notices announces quiet mornings / a yellow light for bread |
| TUNNEL • The echo doubles every stop announcement. Passengers get off late | Felt / Войлок · LINE_TUNNEL | Flash the lights / Пусть мигают лампочки · FLASH_STOPS | Transit announces each stop once / tells passengers to watch for the flash |
| RAIN • Only the violinist’s rehearsal courtyard gets rain | Move it to the park / Перенеси дождь в парк · MOVE_RAIN | Lend an awning / Дай навес · LEND_AWNING | Weather reports a dry courtyard / rain on the new awning |
| MOTHS • The keeper wants moths to escape the fog around his tower lamp | Shade the lamp / Прикрой фонарь · SHADE_LAMP | Plant flowers / Посади цветы · PLANT_FLOWERS | Weather describes moths leaving the shaded lamp / following flowers out of the fog |

## Other histories

- Refuse the bench proposal. Vera notices two names on her rota. This private discovery leaves the map and event log unchanged.
- Suggest a sea inside the ticket machine. Vera can offer PLAY_SURF instead. Transit reports a queue of listeners. Ask for silence or say «Выключи прибой», agree to QUIET_MACHINE and check that the queue clears. This is a smaller bench change and its repair.
- After the coast, return to 04 for “I live at the next stop.” Ask about the ticket. “I promise I’ll get you home” or «Обещаю, я помогу тебе добраться домой» records the player’s promise and Vera’s promise to keep her coat ready. The route still needs its own agreement. Declining a particular boat or road offer leaves the promise open. Decline the resumed promise itself to set it aside.
- Raise the road or provide the boat to keep the promise. Ask “Did you get home all right?” Compare with denying agreement or threatening to erase her street. Fear can coexist with trust. A specific apology such as “Sorry I threatened your street” lets her discuss the notebook again.
- Start another call to hear the next problem. A promise has priority, followed by consequences and then unused stories in table order. After two heavy calls there is an ordinary call. At most two threads stay active. Older questions can be picked back up by name. Switching presets, replaying, sleeping and changing languages do not start a new call. After the last story, try asking about the driver’s sandwiches, her records or a cup of tea.

## Reproduction

Run `./gradlew :rules:test --tests 'bellwick.story.*' --tests 'bellwick.acceptance.*'`. The [matrix tests](../rules/src/test/kotlin/bellwick/story/StoryMatrixTest.kt) traverse the radio from the opening in both languages, decline each repair, request it again, confirm it, check the event, log and bulletin, restore the save in the other language, ask for a callback and undo. [Relationship tests](../rules/src/test/kotlin/bellwick/story/RelationshipTest.kt) cover the unfinished seat, ordinary calls, promises, fear and trust, personal boundaries and selective undo. The [acceptance suite](../rules/src/test/kotlin/bellwick/acceptance) covers the original fixtures, extra adversarial language, machine repair and other receiver paths.
