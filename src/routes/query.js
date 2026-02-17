const express = require('express');

function createQueryRouter(db, buffer, writer) {
    const router = express.Router();

    router.get('/events', (req, res) => {
        const { type, since, until, limit = 100, offset = 0 } = req.query;

        const events = db.query({
            type,
            since,
            until,
            limit: Math.min(parseInt(limit) || 100, 1000),
            offset: parseInt(offset) || 0,
        });

        res.json({ count: events.length, events });
    });

    router.get('/stats', (req, res) => {
        const bufStats = buffer.stats();
        const writerStats = writer.stats();
        const types = db.countByType();
        const total = db.totalCount();

        res.json({
            total_events: total,
            events_per_second: Math.round(bufStats.total_pushed / (process.uptime() || 1)),
            buffer_utilization: Math.round(bufStats.utilization * 100) / 100,
            types,
            ...writerStats,
        });
    });

    return router;
}

module.exports = createQueryRouter;
