# Tune in

Channel 4 runs on Android 12 or later. It is designed for a portrait phone. Typing, local saves, captions, illustrations and the full story work without an account. English and Russian share one town.

## Install

Open the debug APK on your phone and follow the Android installation prompts. For USB installation, enable USB debugging, approve your computer and run the following command from the project directory after building.

```sh
adb install -r app/build/outputs/apk/debug/app-debug.apk
```

Updates need the same signing key. Keep your existing installation if Android reports a signature mismatch. Uninstalling deletes the local save. This build excludes it from cloud backup and phone transfer.

## First call

1. Open **Channel 4**, choose **English** or **Русский**, choose sound on or off, then press **Start**.
2. On **04 Night Desk**, tap **Type**, enter your own answer and tap the arrow. You can ask Vera about her night or change the subject. If she makes a proposal, wait for the full reading and **Awaiting reply**. Only a separate, clear agreement changes the town. You can decline or leave a question open.
3. Listen to **01 Weather**, **02 Transit** or **03 Notices**. **Replay** repeats a transmission. **Log** opens your private record. Tap an illustration to enlarge it. Undo applies to the most recent agreement until you make another.
4. The sliders icon opens **Settings**. Change language between turns, control background sound and check on-device speech and dialogue there. The power icon ends the call. Press **Resume** when you want another. Vera still answers after the stories run out.

## Speech and privacy

The first press of **Hold to talk** requests microphone access. Hold again, wait for **Recording**, then speak. Release to submit. Slide your finger off the key to discard the recording. Use **Correct transcript** for a misheard line. Tuning away cuts capture. Unsent drafts remain in memory. Only short notes you explicitly save in the log can be recalled in a later conversation. Edit or forget them there. **Reset** deletes the town and notes.

Speech and spontaneous replies depend on installed language packs, AICore and the model served on your phone. During setup, **Settings → Retry** can request missing local packs. Install an offline voice in your speech settings if necessary. Check both languages before going offline. A preview model requires compatible hardware and Google preview access. In **Limited dialogue**, Vera uses authored lines. Typing remains available. Optional services are unavailable in the standard offline APK.

## Первый разговор

Выбери **Русский** и нажми **Начать**. На канале **04** нажми **Текст**, напиши Вере и отправь сообщение стрелкой. После двух щелчков дождись, пока Вера договорит. Город изменится, только если ты отдельно и ясно согласишься. Можно отказаться, сменить тему или оставить вопрос открытым.

Для разговора разреши доступ к микрофону при первом нажатии. Снова нажми **Держи и говори** и дождись надписи **Идёт запись**. Отпусти кнопку для отправки или сдвинь палец с неё для отмены. Если распознавание недоступно, пиши. На первых трёх каналах можно слушать сводки. В **Журнале** можно отменить последний уговор, открыть картинку, сохранить, исправить или удалить заметку. Кнопка питания завершает разговор. Чтобы позвонить снова, нажми **Продолжить**.
