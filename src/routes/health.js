const express = require('express');

function createHealthRouter(db, buffer) {
    const router = express.Router();
    const startTime = Date.now();

    router.get('/', (req, res) => {
        res.json({
            status: 'ok',
            uptime_seconds: Math.round((Date.now() - startTime) / 1000),
            buffer_utilization: Math.round(buffer.utilization() * 100) / 100,
            total_events: db.totalCount(),
            db_size_mb: db.dbSizeMB(),
        });
    });

    return router;
}

module.exports = createHealthRouter;
