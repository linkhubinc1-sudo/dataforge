const RingBuffer = require('./ring-buffer');

/**
 * Batch writer — flushes ring buffer to DB on dual triggers:
 * - Time-based: every flushIntervalMs (default 500ms)
 * - Count-based: every flushThreshold events (default 100)
 */
class BatchWriter {
    constructor(db, buffer, broadcaster, options = {}) {
        this.db = db;
        this.buffer = buffer;
        this.broadcaster = broadcaster;
        this.flushInterval = options.flushIntervalMs || 500;
        this.flushThreshold = options.flushThreshold || 100;

        this.batchesWritten = 0;
        this.eventsWritten = 0;
        this.lastFlushTime = Date.now();

        this.timer = null;
        this.running = false;
    }

    start() {
        this.running = true;
        this.timer = setInterval(() => this.tick(), 50); // check every 50ms
    }

    stop() {
        this.running = false;
        if (this.timer) {
            clearInterval(this.timer);
            this.timer = null;
        }
        // Final flush
        if (!this.buffer.isEmpty()) {
            this.flush();
        }
    }

    tick() {
        if (!this.running) return;

        const elapsed = Date.now() - this.lastFlushTime;
        const shouldFlush = this.buffer.size() >= this.flushThreshold
            || (elapsed >= this.flushInterval && !this.buffer.isEmpty());

        if (shouldFlush) {
            this.flush();
        }
    }

    flush() {
        const items = this.buffer.flush(this.flushThreshold * 2);
        if (items.length === 0) return;

        try {
            this.db.insertBatch(items);
            this.batchesWritten++;
            this.eventsWritten += items.length;
            this.lastFlushTime = Date.now();

            if (this.broadcaster) {
                this.broadcaster.broadcast({
                    type: 'flush',
                    count: items.length,
                    batch: this.batchesWritten,
                });
            }
        } catch (err) {
            console.error('Batch write failed:', err.message);
        }
    }

    stats() {
        return {
            batches_written: this.batchesWritten,
            events_written: this.eventsWritten,
            avg_batch_size: this.batchesWritten > 0
                ? Math.round(this.eventsWritten / this.batchesWritten)
                : 0,
        };
    }
}

module.exports = BatchWriter;
