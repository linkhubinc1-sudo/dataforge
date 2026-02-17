const Database = require('better-sqlite3');
const path = require('path');

class EventDatabase {
    constructor(dbPath) {
        this.db = new Database(dbPath || path.join(__dirname, '../../data/events.db'));
        this.init();
    }

    init() {
        this.db.pragma('journal_mode = WAL');
        this.db.pragma('journal_size_limit = 67108864'); // 64MB
        this.db.pragma('synchronous = NORMAL');

        this.db.exec(`
            CREATE TABLE IF NOT EXISTS events (
                id TEXT PRIMARY KEY,
                type TEXT NOT NULL,
                data TEXT NOT NULL,
                metadata TEXT,
                timestamp TEXT NOT NULL,
                ingested_at TEXT NOT NULL DEFAULT (datetime('now'))
            )
        `);

        this.db.exec(`
            CREATE INDEX IF NOT EXISTS idx_events_type ON events(type);
            CREATE INDEX IF NOT EXISTS idx_events_timestamp ON events(timestamp);
            CREATE INDEX IF NOT EXISTS idx_events_type_timestamp ON events(type, timestamp);
        `);

        this.insertStmt = this.db.prepare(`
            INSERT OR IGNORE INTO events (id, type, data, metadata, timestamp, ingested_at)
            VALUES (?, ?, ?, ?, ?, datetime('now'))
        `);

        this.insertMany = this.db.transaction((events) => {
            for (const evt of events) {
                this.insertStmt.run(
                    evt.id,
                    evt.type,
                    JSON.stringify(evt.data),
                    evt.metadata ? JSON.stringify(evt.metadata) : null,
                    evt.timestamp
                );
            }
        });
    }

    insertBatch(events) {
        this.insertMany(events);
    }

    query({ type, since, until, limit = 100, offset = 0 }) {
        let sql = 'SELECT * FROM events WHERE 1=1';
        const params = [];

        if (type) {
            sql += ' AND type = ?';
            params.push(type);
        }
        if (since) {
            sql += ' AND timestamp >= ?';
            params.push(since);
        }
        if (until) {
            sql += ' AND timestamp <= ?';
            params.push(until);
        }

        sql += ' ORDER BY timestamp DESC LIMIT ? OFFSET ?';
        params.push(limit, offset);

        return this.db.prepare(sql).all(...params).map(row => ({
            ...row,
            data: JSON.parse(row.data),
            metadata: row.metadata ? JSON.parse(row.metadata) : null,
        }));
    }

    countByType() {
        return this.db.prepare(
            'SELECT type, COUNT(*) as count FROM events GROUP BY type ORDER BY count DESC'
        ).all().reduce((acc, row) => {
            acc[row.type] = row.count;
            return acc;
        }, {});
    }

    totalCount() {
        return this.db.prepare('SELECT COUNT(*) as count FROM events').get().count;
    }

    dbSizeMB() {
        const pageCount = this.db.pragma('page_count', { simple: true });
        const pageSize = this.db.pragma('page_size', { simple: true });
        return Math.round((pageCount * pageSize) / 1024 / 1024 * 10) / 10;
    }

    close() {
        this.db.close();
    }
}

module.exports = EventDatabase;
