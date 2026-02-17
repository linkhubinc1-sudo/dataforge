const { v4: uuidv4 } = require('uuid');
const express = require('express');

function createIngestRouter(buffer) {
    const router = express.Router();

    router.post('/', (req, res) => {
        const { type, data, metadata } = req.body;

        if (!type || typeof type !== 'string') {
            return res.status(400).json({ error: 'Missing or invalid "type" field' });
        }
        if (!data || typeof data !== 'object') {
            return res.status(400).json({ error: 'Missing or invalid "data" field' });
        }

        if (buffer.isFull()) {
            return res.status(429).json({
                error: 'Buffer full',
                retry_after: 1,
            });
        }

        const event = {
            id: 'evt_' + uuidv4().slice(0, 8),
            type,
            data,
            metadata: metadata || null,
            timestamp: new Date().toISOString(),
        };

        buffer.push(event);

        res.status(202).json({
            id: event.id,
            status: 'accepted',
            buffer_utilization: Math.round(buffer.utilization() * 100) / 100,
        });
    });

    return router;
}

module.exports = createIngestRouter;
