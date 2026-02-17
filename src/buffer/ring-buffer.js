/**
 * Fixed-size circular buffer for event ingestion.
 * No allocations after init — predictable memory footprint.
 */
class RingBuffer {
    constructor(capacity = 10000) {
        this.capacity = capacity;
        this.buffer = new Array(capacity);
        this.head = 0;   // next write position
        this.tail = 0;   // next read position
        this.count = 0;
        this.totalPushed = 0;
        this.totalDropped = 0;
    }

    push(item) {
        if (this.count >= this.capacity) {
            this.totalDropped++;
            return false;
        }
        this.buffer[this.head] = item;
        this.head = (this.head + 1) % this.capacity;
        this.count++;
        this.totalPushed++;
        return true;
    }

    flush(maxItems) {
        const n = Math.min(this.count, maxItems || this.count);
        const items = [];

        for (let i = 0; i < n; i++) {
            items.push(this.buffer[this.tail]);
            this.buffer[this.tail] = null; // help GC
            this.tail = (this.tail + 1) % this.capacity;
            this.count--;
        }

        return items;
    }

    size() { return this.count; }
    isFull() { return this.count >= this.capacity; }
    isEmpty() { return this.count === 0; }
    utilization() { return this.count / this.capacity; }

    stats() {
        return {
            size: this.count,
            capacity: this.capacity,
            utilization: this.utilization(),
            total_pushed: this.totalPushed,
            total_dropped: this.totalDropped,
        };
    }
}

module.exports = RingBuffer;
