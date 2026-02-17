const express = require('express');
const http = require('http');
const path = require('path');
const fs = require('fs');

const RingBuffer = require('./buffer/ring-buffer');
const BatchWriter = require('./buffer/batch-writer');
const EventDatabase = require('./db/database');
const Broadcaster = require('./ws/broadcaster');
const createIngestRouter = require('./routes/ingest');
const createQueryRouter = require('./routes/query');
const createHealthRouter = require('./routes/health');

const PORT = process.env.PORT || 3000;
const DB_PATH = process.env.DB_PATH || path.join(__dirname, '../data/events.db');

// Ensure data directory exists
const dataDir = path.dirname(DB_PATH);
if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });

// Core components
const buffer = new RingBuffer(10000);
const db = new EventDatabase(DB_PATH);
const broadcaster = new Broadcaster();
const writer = new BatchWriter(db, buffer, broadcaster, {
    flushIntervalMs: 500,
    flushThreshold: 100,
});

// Express app
const app = express();
app.use(express.json({ limit: '1mb' }));

// Routes
app.use('/ingest', createIngestRouter(buffer));
app.use('/', createQueryRouter(db, buffer, writer));
app.use('/health', createHealthRouter(db, buffer));

// Dashboard static files
app.use('/dashboard', express.static(path.join(__dirname, '../dashboard')));

// HTTP server + WebSocket
const server = http.createServer(app);
broadcaster.attach(server);

// Stats provider for WebSocket broadcasts
broadcaster.setStatsProvider(() => ({
    buffer: buffer.stats(),
    writer: writer.stats(),
    total_events: db.totalCount(),
    types: db.countByType(),
    uptime: Math.round(process.uptime()),
    ws_clients: broadcaster.connectionCount(),
}));

// Start
writer.start();
broadcaster.startBroadcasting(1000);

server.listen(PORT, () => {
    console.log(`DataForge running on :${PORT}`);
    console.log(`Dashboard: http://localhost:${PORT}/dashboard`);
    console.log(`Health:    http://localhost:${PORT}/health`);
});

// Graceful shutdown
process.on('SIGINT', () => {
    console.log('\nShutting down...');
    writer.stop();
    broadcaster.stop();
    db.close();
    server.close(() => process.exit(0));
});
