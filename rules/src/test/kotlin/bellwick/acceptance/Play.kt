package bellwick.acceptance

import bellwick.core.Act
import bellwick.core.Broadcast
import bellwick.core.Lang
import bellwick.core.MemoryStore
import bellwick.core.Radio
import bellwick.core.Station
import bellwick.story.BellwickEngine
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue

internal val Radio.save get() = state.value.save

internal suspend fun start(lang: Lang, store: MemoryStore = MemoryStore()): Radio =
    Radio(BellwickEngine(), store).apply { finish(connect(lang)) }

internal suspend fun Radio.finish(line: Broadcast): Broadcast {
    assertTrue("Obsolete broadcast ${line.line.id}", complete(line))
    return line
}

internal suspend fun Radio.say(words: String): Broadcast = finish(checkNotNull(submit(words)))

internal suspend fun Radio.listen(station: Station): Broadcast = finish(tune(station))

internal fun Radio.words(en: String, ru: String) = if (state.value.lang == Lang.EN) en else ru

internal suspend fun Radio.readBack(words: String, change: String): Broadcast {
    val previous = save
    val readback = checkNotNull(submit(words))
    val offer = checkNotNull(state.value.offer) { "Expected $change after $words, got ${readback.line.id}" }
    assertTrue(readback.proposal)
    assertFalse(offer.complete)
    assertEquals(change, offer.proposal.change)
    assertEquals(offer.proposal.readback, readback.line)
    assertEquals(state.value.callId, offer.callId)
    assertEquals(previous.revision, offer.revision)
    assertEquals(previous.events, save.events)
    finish(readback)
    assertTrue(checkNotNull(state.value.offer).complete)
    return readback
}

internal suspend fun Radio.accept() {
    val expectedChange = checkNotNull(state.value.offer).proposal.change
    val previous = save.events.size
    val confirmation = say(words("Yes.", "Да."))
    assertEquals(Act.ACCEPT, confirmation.act)
    assertTrue(confirmation.agreed)
    assertEquals(previous + 1, save.events.size)
    assertEquals(expectedChange, save.events.last().change)
}

internal suspend fun Radio.coast() {
    readBack(words("The sea.", "Море."), "ADD_COAST")
    accept()
    assertTrue("COAST_ADDED" in save.story.facts)
    listen(Station.TRANSIT)
    listen(Station.DESK)
}
