// Dashboard client — WebSocket with auto-reconnect

const $ = (id) => document.getElementById(id);
let ws = null;
let throughputData = [];
let typesChart = null;
let tpChart = null;
let lastTotal = 0;
let lastTime = Date.now();

function connect() {
    const proto = location.protocol === 'https:' ? 'wss' : 'ws';
    ws = new WebSocket(`${proto}://${location.host}/ws`);

    ws.onopen = () => {
        $('statusDot').classList.add('connected');
        $('statusText').textContent = 'Connected';
    };

    ws.onclose = () => {
        $('statusDot').classList.remove('connected');
        $('statusText').textContent = 'Reconnecting...';
        setTimeout(connect, 2000);
    };

    ws.onerror = () => ws.close();

    ws.onmessage = (e) => {
        const msg = JSON.parse(e.data);
        if (msg.type === 'stats') update(msg.data);
    };
}

function update(data) {
    const total = data.total_events || 0;
    const now = Date.now();
    const dt = (now - lastTime) / 1000;
    const eps = dt > 0 ? Math.round((total - lastTotal) / dt) : 0;
    lastTotal = total;
    lastTime = now;

    $('totalEvents').textContent = total.toLocaleString();
    $('eventsPerSec').textContent = eps.toLocaleString();
    $('bufferUtil').textContent = Math.round((data.buffer?.utilization || 0) * 100) + '%';
    $('uptime').textContent = formatUptime(data.uptime || 0);

    // Throughput chart
    throughputData.push(eps);
    if (throughputData.length > 60) throughputData.shift();
    updateThroughputChart();

    // Types chart
    if (data.types && Object.keys(data.types).length > 0) {
        updateTypesChart(data.types);
    }
}

function formatUptime(s) {
    if (s < 60) return s + 's';
    if (s < 3600) return Math.floor(s / 60) + 'm';
    return Math.floor(s / 3600) + 'h ' + Math.floor((s % 3600) / 60) + 'm';
}

function updateThroughputChart() {
    if (!tpChart) {
        const ctx = $('throughputChart').getContext('2d');
        tpChart = new Chart(ctx, {
            type: 'line',
            data: {
                labels: throughputData.map((_, i) => ''),
                datasets: [{
                    data: throughputData,
                    borderColor: '#89b4fa',
                    backgroundColor: 'rgba(137, 180, 250, 0.1)',
                    fill: true,
                    tension: 0.3,
                    pointRadius: 0,
                    borderWidth: 2,
                }]
            },
            options: {
                responsive: true,
                plugins: { legend: { display: false } },
                scales: {
                    x: { display: false },
                    y: {
                        beginAtZero: true,
                        grid: { color: 'rgba(69, 71, 90, 0.3)' },
                        ticks: { color: '#6c7086' },
                    }
                }
            }
        });
    } else {
        tpChart.data.labels = throughputData.map((_, i) => '');
        tpChart.data.datasets[0].data = throughputData;
        tpChart.update('none');
    }
}

function updateTypesChart(types) {
    const labels = Object.keys(types);
    const values = Object.values(types);
    const colors = ['#cba6f7', '#89b4fa', '#a6e3a1', '#fab387', '#f5c2e7', '#94e2d5'];

    if (!typesChart) {
        const ctx = $('typesChart').getContext('2d');
        typesChart = new Chart(ctx, {
            type: 'doughnut',
            data: {
                labels,
                datasets: [{
                    data: values,
                    backgroundColor: colors.slice(0, labels.length),
                    borderWidth: 0,
                }]
            },
            options: {
                responsive: true,
                plugins: {
                    legend: {
                        position: 'bottom',
                        labels: { color: '#6c7086', padding: 12 },
                    }
                }
            }
        });
    } else {
        typesChart.data.labels = labels;
        typesChart.data.datasets[0].data = values;
        typesChart.data.datasets[0].backgroundColor = colors.slice(0, labels.length);
        typesChart.update('none');
    }
}

connect();
