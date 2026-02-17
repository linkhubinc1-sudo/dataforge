/**
 * Load test — fires events at the ingest endpoint and measures throughput.
 *
 * Usage: node bench/load-test.js [url] [total] [concurrency]
 */

const http = require('http');

const BASE_URL = process.argv[2] || 'http://localhost:3000';
const TOTAL = parseInt(process.argv[3]) || 10000;
const CONCURRENCY = parseInt(process.argv[4]) || 50;

const types = ['pageview', 'click', 'purchase', 'error', 'signup'];
let sent = 0;
let success = 0;
let errors = 0;
let rejected = 0;
const startTime = Date.now();

function sendEvent() {
    return new Promise((resolve) => {
        const data = JSON.stringify({
            type: types[Math.floor(Math.random() * types.length)],
            data: { url: '/test', value: Math.random() * 100, ts: Date.now() },
        });

        const url = new URL('/ingest', BASE_URL);
        const req = http.request({
            hostname: url.hostname,
            port: url.port,
            path: '/ingest',
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Content-Length': data.length },
        }, (res) => {
            if (res.statusCode === 202) success++;
            else if (res.statusCode === 429) rejected++;
            else errors++;
            res.resume();
            resolve();
        });

        req.on('error', () => { errors++; resolve(); });
        req.write(data);
        req.end();
    });
}

async function worker() {
    while (sent < TOTAL) {
        sent++;
        await sendEvent();
    }
}

async function run() {
    console.log(`Load test: ${TOTAL} events, ${CONCURRENCY} concurrent\n`);

    const workers = [];
    for (let i = 0; i < CONCURRENCY; i++) {
        workers.push(worker());
    }
    await Promise.all(workers);

    const elapsed = (Date.now() - startTime) / 1000;
    const eps = Math.round(success / elapsed);

    console.log(`Done in ${elapsed.toFixed(1)}s`);
    console.log(`  Accepted:  ${success}`);
    console.log(`  Rejected:  ${rejected} (429)`);
    console.log(`  Errors:    ${errors}`);
    console.log(`  Throughput: ${eps} events/sec`);
}

run();
