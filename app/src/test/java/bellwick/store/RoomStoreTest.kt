package bellwick.store

import android.app.Application
import android.content.Context
import android.database.sqlite.SQLiteDatabase
import android.database.sqlite.SQLiteException
import androidx.test.core.app.ApplicationProvider
import bellwick.core.Lang
import bellwick.core.MemoryStore
import bellwick.core.Radio
import bellwick.core.Receipt
import bellwick.core.Save
import bellwick.core.SaveStore
import bellwick.core.Station
import bellwick.story.BellwickEngine
import java.io.File
import java.util.UUID
import kotlin.test.assertEquals
import kotlin.test.assertFailsWith
import kotlin.test.assertFalse
import kotlin.test.assertNotNull
import kotlin.test.assertNull
import kotlin.test.assertTrue
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.withContext
import org.json.JSONObject
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [35], application = Application::class)
class RoomStoreTest {
    private val context: Context get() = ApplicationProvider.getApplicationContext()
    private val name = "story-${UUID.randomUUID()}.db"

    private suspend fun coast(store: SaveStore): Radio = Radio(BellwickEngine(), store).apply {
        assertTrue(complete(connect(Lang.EN)))
        assertTrue(complete(assertNotNull(submit("The sea.", "proposal"))))
        assertTrue(assertNotNull(submit("Yes. Right there.", "agreement")).agreed)
        // Simulate process death before the chime finishes and before tuning Transit.
    }

    @Test
    fun reopenAcrossLanguagesAndUndoOnSecondRelaunch() = runBlocking {
        RoomStore.open(context, name).use { store ->
            val radio = coast(store)
            assertTrue(radio.remember("agreement", "our new coast"))
        }
        RoomStore.open(context, name).use { store ->
            val radio = Radio(BellwickEngine(), store)
            assertTrue(radio.complete(radio.connect(Lang.RU)))
            assertEquals("bellwick_dry", store.load().panorama)
            assertNull(radio.submit("Да.", "agreement"))
            val report = radio.tune(Station.TRANSIT)
            assertEquals(Lang.RU, report.lang)
            assertTrue(report.line.ru.isNotBlank())
            assertTrue(radio.complete(report))
            assertEquals("bellwick_coast", store.load().panorama)
        }
        RoomStore.open(context, name).use { store ->
            val radio = Radio(BellwickEngine(), store)
            assertTrue(radio.complete(radio.connect(Lang.EN)))
            assertTrue(radio.undo())
            assertFalse(radio.undo())
            assertTrue(store.load().memories.isEmpty())
            assertTrue(store.load().events.isEmpty())
            assertTrue(store.load().heard.isEmpty())
            assertEquals(2L, store.load().revision)
            assertEquals("bellwick_dry", store.load().panorama)
        }
        RoomStore.open(context, name).use { store ->
            assertNotNull(store.receipt("agreement"))
            assertTrue(store.load().events.isEmpty())
            Radio(BellwickEngine(), store).reset()
            assertNull(store.receipt("proposal"))
            assertNull(store.receipt("agreement"))
        }
    }

    @Test
    fun interruptedReadbackCannotBeAcceptedAfterDatabaseReopen() = runBlocking {
        RoomStore.open(context, name).use { store ->
            val radio = Radio(BellwickEngine(), store)
            radio.complete(radio.connect(Lang.EN))
            assertTrue(assertNotNull(radio.submit("The sea.", "unfinished")).proposal)
        }
        RoomStore.open(context, name).use { store ->
            val radio = Radio(BellwickEngine(), store)
            radio.complete(radio.connect(Lang.EN))
            assertNull(radio.state.value.offer)
            assertFalse(assertNotNull(radio.submit("Yes.", "stray")).agreed)
            assertTrue(store.load().events.isEmpty())
        }
    }

    @Test
    fun duplicateReceiptsAndStaleWritersCannotChangeTheSnapshot() = runBlocking {
        RoomStore.open(context, name).use { store ->
            coast(store)
            val snapshot = store.load()
            val next = snapshot.copy(sequence = snapshot.sequence + 1, revision = 50)
            assertFalse(store.write(snapshot.sequence, next, Receipt("agreement")))
            assertFalse(store.write(0L, Save(sequence = 1), Receipt("old")))
            assertNull(store.receipt("old"))
            assertEquals(snapshot, store.load())
        }
    }

    @Test
    fun abortAfterReceiptInsertionRollsBackBothTables() = runBlocking {
        RoomStore.open(context, name).use { store ->
            val radio = Radio(BellwickEngine(), store)
            radio.complete(radio.connect(Lang.EN))
            radio.complete(assertNotNull(radio.submit("The sea.", "proposal")))
            val before = store.load()
            withContext(Dispatchers.IO) {
                store.database.openHelper.writableDatabase.execSQL(
                    "CREATE TRIGGER stop_write BEFORE INSERT ON world " +
                        "BEGIN SELECT RAISE(ABORT, 'simulated failed write'); END",
                )
            }
            assertFailsWith<SQLiteException> { radio.submit("Yes.", "interrupted") }
            assertNull(store.receipt("interrupted"))
            assertEquals(before, store.load())
            assertEquals(before, radio.state.value.save)
        }
    }

    @Test
    fun migrationRetainsWorldReceiptHistoryAndUndoDependency() = runBlocking {
        val old = MemoryStore()
        coast(old).remember("agreement", "pier")
        val save = old.load()
        installVersionOne(save)
        RoomStore.open(context, name).use { store ->
            assertEquals(save, store.load())
            assertEquals(Receipt("agreement", "agreement"), store.receipt("agreement"))
            assertEquals(Receipt("proposal"), store.receipt("proposal"))
            val radio = Radio(BellwickEngine(), store)
            radio.complete(radio.connect(Lang.RU))
            assertNull(radio.submit("Да.", "agreement"))
            assertTrue(radio.remember("agreement", "причал"))
            assertTrue(radio.undo())
            assertTrue(store.load().memories.isEmpty())
            assertEquals("bellwick_dry", store.load().panorama)
        }
    }

    /** Create the legacy database from the actual Room export, including its identity hash. */
    private fun installVersionOne(save: Save) {
        val path = context.getDatabasePath(name)
        path.parentFile?.mkdirs()
        val schema = File("schemas/bellwick.store.BellwickDatabase/1.json")
        val json = JSONObject(schema.readText()).getJSONObject("database")
        SQLiteDatabase.openOrCreateDatabase(path, null).use { db ->
            val entities = json.getJSONArray("entities")
            for (index in 0 until entities.length()) {
                val entity = entities.getJSONObject(index)
                val sql = entity.getString("createSql").replace("\${TABLE_NAME}", entity.getString("tableName"))
                db.execSQL(sql)
            }
            val setup = json.getJSONArray("setupQueries")
            for (index in 0 until setup.length()) db.execSQL(setup.getString(index))
            db.execSQL("INSERT INTO world VALUES (1, ?, ?)", arrayOf<Any>(save.sequence, save.encode()))
            db.execSQL("INSERT INTO receipts VALUES ('proposal'), ('agreement')")
            db.version = 1
        }
    }
}
