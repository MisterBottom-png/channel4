package bellwick.store

import android.content.Context
import androidx.room.Dao
import androidx.room.Database
import androidx.room.Entity
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.PrimaryKey
import androidx.room.Query
import androidx.room.Room
import androidx.room.RoomDatabase
import androidx.room.migration.Migration
import androidx.room.withTransaction
import androidx.sqlite.db.SupportSQLiteDatabase
import bellwick.core.Receipt
import bellwick.core.Save
import bellwick.core.SaveStore
import java.io.Closeable
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

@Entity(tableName = "world")
internal data class WorldRow(@PrimaryKey val slot: Int = 1, val sequence: Long, val payload: String)

@Entity(tableName = "receipts")
internal data class ReceiptRow(@PrimaryKey val turnId: String, val dependency: String?)

@Dao
internal interface SaveDao {
    @Query("SELECT * FROM world WHERE slot = 1")
    suspend fun load(): WorldRow?

    @Query("SELECT sequence FROM world WHERE slot = 1")
    suspend fun sequence(): Long?

    @Query("SELECT * FROM receipts WHERE turnId = :turnId")
    suspend fun receipt(turnId: String): ReceiptRow?

    @Insert(onConflict = OnConflictStrategy.IGNORE)
    suspend fun insert(receipt: ReceiptRow): Long

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun replace(world: WorldRow)

    @Query("DELETE FROM receipts")
    suspend fun forgetReceipts()
}

@Database(entities = [WorldRow::class, ReceiptRow::class], version = 2, exportSchema = true)
internal abstract class BellwickDatabase : RoomDatabase() {
    abstract fun saves(): SaveDao
}

/** Retain v1 deduplication keys. Recover links so undo also removes corrected legacy notes. */
private val upgradeTo2 = object : Migration(1, 2) {
    override fun migrate(db: SupportSQLiteDatabase) {
        db.execSQL("ALTER TABLE receipts ADD COLUMN dependency TEXT")
        val save = db.query("SELECT payload FROM world WHERE slot = 1").use {
            if (!it.moveToFirst()) return
            Save.decode(it.getString(0))
        }
        val sources = save.events.associate { it.turnId to it.turnId } +
            save.memories.mapNotNull { note -> note.dependency?.let { note.turnId to it } }
        sources.forEach { (id, dependency) ->
            db.execSQL("UPDATE receipts SET dependency = ? WHERE turnId = ?", arrayOf(dependency, id))
        }
    }
}

class RoomStore private constructor(internal val database: BellwickDatabase) : SaveStore, Closeable {
    private val dao = database.saves()

    override suspend fun load(): Save = withContext(Dispatchers.IO) {
        val row = dao.load() ?: return@withContext Save()
        Save.decode(row.payload).also { check(it.sequence == row.sequence) }
    }

    override suspend fun receipt(turnId: String): Receipt? =
        dao.receipt(turnId)?.let { Receipt(it.turnId, it.dependency) }

    override suspend fun write(expected: Long, save: Save, receipt: Receipt?, reset: Boolean): Boolean {
        require(save.sequence == expected + 1)
        require(!reset || receipt == null)
        val world = withContext(Dispatchers.IO) { WorldRow(sequence = save.sequence, payload = save.encode()) }
        return database.withTransaction {
            if ((dao.sequence() ?: 0L) != expected) return@withTransaction false
            if (reset) dao.forgetReceipts()
            if (receipt != null) {
                val inserted = dao.insert(ReceiptRow(receipt.turnId, receipt.dependency))
                if (inserted == -1L) return@withTransaction false
            }
            dao.replace(world)
            true
        }
    }

    override fun close() = database.close()

    companion object {
        fun open(context: Context, name: String = "bellwick.db"): RoomStore {
            val database = Room.databaseBuilder(context.applicationContext, BellwickDatabase::class.java, name)
                .addMigrations(upgradeTo2)
                .build()
            return RoomStore(database)
        }
    }
}
