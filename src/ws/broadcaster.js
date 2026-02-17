const WebSocket = require('ws');

class Broadcaster {
    constructor() {
        this.wss = null;
        this.clients = new Set();
        this.statsProvider = null;
        this.interval = null;
    }

    attach(server) {
        this.wss = new WebSocket.Server({ server, path: '/ws' });

        this.wss.on('connection', (ws) => {
            this.clients.add(ws);
            ws.on('close', () => this.clients.delete(ws));
            ws.on('error', () => this.clients.delete(ws));

            // Send initial stats
            if (this.statsProvider) {
                ws.send(JSON.stringify({ type: 'stats', data: this.statsProvider() }));
            }
        });
    }

    setStatsProvider(fn) {
        this.statsProvider = fn;
    }

    startBroadcasting(intervalMs = 1000) {
        this.interval = setInterval(() => {
            if (this.clients.size === 0 || !this.statsProvider) return;
            const msg = JSON.stringify({ type: 'stats', data: this.statsProvider() });
            for (const client of this.clients) {
                if (client.readyState === WebSocket.OPEN) {
                    client.send(msg);
                }
            }
        }, intervalMs);
    }

    broadcast(data) {
        const msg = JSON.stringify(data);
        for (const client of this.clients) {
            if (client.readyState === WebSocket.OPEN) {
                client.send(msg);
            }
        }
    }

    stop() {
        if (this.interval) clearInterval(this.interval);
        if (this.wss) this.wss.close();
    }

    connectionCount() {
        return this.clients.size;
    }
}

module.exports = Broadcaster;
