const RingBuffer = require('../src/buffer/ring-buffer');

let passed = 0;
let failed = 0;

function assert(condition, msg) {
    if (condition) { passed++; console.log(`  PASS: ${msg}`); }
    else { failed++; console.error(`  FAIL: ${msg}`); }
}

console.log('Ring Buffer Tests\n');

// Basic push/flush
const buf = new RingBuffer(5);
assert(buf.size() === 0, 'starts empty');
assert(buf.isEmpty(), 'isEmpty() true');
assert(!buf.isFull(), 'isFull() false');

buf.push({ id: 1 });
buf.push({ id: 2 });
buf.push({ id: 3 });
assert(buf.size() === 3, 'size after 3 pushes');
assert(buf.utilization() === 0.6, 'utilization 60%');

const flushed = buf.flush(2);
assert(flushed.length === 2, 'flush(2) returns 2');
assert(flushed[0].id === 1, 'FIFO order — first');
assert(flushed[1].id === 2, 'FIFO order — second');
assert(buf.size() === 1, 'size after flush');

// Overflow
const buf2 = new RingBuffer(3);
buf2.push({ id: 'a' });
buf2.push({ id: 'b' });
buf2.push({ id: 'c' });
assert(buf2.isFull(), 'full at capacity');
assert(!buf2.push({ id: 'd' }), 'push returns false when full');
assert(buf2.stats().total_dropped === 1, 'tracks dropped');
assert(buf2.size() === 3, 'size unchanged after rejected push');

// Wrap-around
const buf3 = new RingBuffer(3);
buf3.push(1); buf3.push(2); buf3.push(3);
buf3.flush(2); // removes 1, 2
buf3.push(4); buf3.push(5); // should wrap
const all = buf3.flush();
assert(all.length === 3, 'wrap-around: flushed 3');
assert(all[0] === 3 && all[1] === 4 && all[2] === 5, 'wrap-around order correct');

// Stats
const buf4 = new RingBuffer(100);
for (let i = 0; i < 50; i++) buf4.push(i);
const stats = buf4.stats();
assert(stats.total_pushed === 50, 'stats total_pushed');
assert(stats.capacity === 100, 'stats capacity');

console.log(`\nResults: ${passed} passed, ${failed} failed`);
process.exit(failed > 0 ? 1 : 0);
