/**
 * Charts Manager
 * Initializes Chart.js line charts with dark theme visual designs,
 * handles scrolling time windows, and updates data points.
 */
class ChartsManager {
    constructor() {
        this.charts = {};
        this.maxDisplayPoints = 40; // Rolling window of points shown on graphs
    }

    init() {
        // Shared chart design options
        const getChartOptions = (yLabel, yMin = null, yMax = null) => {
            return {
                responsive: true,
                maintainAspectRatio: false,
                animation: {
                    duration: 250 // Low duration for smooth live feel
                },
                plugins: {
                    legend: {
                        display: false
                    },
                    tooltip: {
                        mode: 'index',
                        intersect: false,
                        backgroundColor: '#0a0f1a',
                        titleColor: '#00f0ff',
                        bodyColor: '#e2e8f0',
                        borderColor: 'rgba(0, 240, 255, 0.2)',
                        borderWidth: 1
                    }
                },
                scales: {
                    x: {
                        type: 'linear',
                        title: {
                            display: true,
                            text: 'MET (s)',
                            color: '#94a3b8',
                            font: { size: 10, family: 'Inter' }
                        },
                        grid: {
                            color: 'rgba(255, 255, 255, 0.03)',
                            borderColor: 'rgba(0, 240, 255, 0.1)'
                        },
                        ticks: {
                            color: '#94a3b8',
                            font: { size: 9, family: 'Orbitron' },
                            stepSize: 5
                        }
                    },
                    y: {
                        title: {
                            display: true,
                            text: yLabel,
                            color: '#94a3b8',
                            font: { size: 10, family: 'Inter' }
                        },
                        grid: {
                            color: 'rgba(255, 255, 255, 0.03)',
                            borderColor: 'rgba(0, 240, 255, 0.1)'
                        },
                        ticks: {
                            color: '#94a3b8',
                            font: { size: 9, family: 'Orbitron' }
                        },
                        min: yMin,
                        max: yMax
                    }
                }
            };
        };

        // Helper to generate gradient fills
        const getGradient = (ctx, colorStart, colorEnd) => {
            const gradient = ctx.createLinearGradient(0, 0, 0, 150);
            gradient.addColorStop(0, colorStart);
            gradient.addColorStop(1, colorEnd);
            return gradient;
        };

        // 1. Altitude Chart
        const altCtx = document.getElementById('chart-altitude').getContext('2d');
        this.charts.altitude = new Chart(altCtx, {
            type: 'line',
            data: {
                datasets: [{
                    label: 'Altitude',
                    data: [],
                    borderColor: '#00f0ff',
                    borderWidth: 2,
                    pointRadius: 0,
                    pointHoverRadius: 4,
                    pointBackgroundColor: '#00f0ff',
                    fill: true,
                    backgroundColor: getGradient(altCtx, 'rgba(0, 240, 255, 0.15)', 'rgba(0, 240, 255, 0)'),
                    tension: 0.2
                }]
            },
            options: getChartOptions('Altitude (m)', 0)
        });

        // 2. Temperature Chart
        const tempCtx = document.getElementById('chart-temp').getContext('2d');
        this.charts.temperature = new Chart(tempCtx, {
            type: 'line',
            data: {
                datasets: [{
                    label: 'Temperature',
                    data: [],
                    borderColor: '#ff9f00',
                    borderWidth: 2,
                    pointRadius: 0,
                    pointHoverRadius: 4,
                    pointBackgroundColor: '#ff9f00',
                    fill: true,
                    backgroundColor: getGradient(tempCtx, 'rgba(255, 159, 0, 0.15)', 'rgba(255, 159, 0, 0)'),
                    tension: 0.2
                }]
            },
            options: getChartOptions('Temp (°C)', 0, 50)
        });

        // 3. Pressure Chart
        const pressCtx = document.getElementById('chart-pressure').getContext('2d');
        this.charts.pressure = new Chart(pressCtx, {
            type: 'line',
            data: {
                datasets: [{
                    label: 'Pressure',
                    data: [],
                    borderColor: '#39ff14',
                    borderWidth: 2,
                    pointRadius: 0,
                    pointHoverRadius: 4,
                    pointBackgroundColor: '#39ff14',
                    fill: true,
                    backgroundColor: getGradient(pressCtx, 'rgba(57, 255, 20, 0.15)', 'rgba(57, 255, 20, 0)'),
                    tension: 0.2
                }]
            },
            options: getChartOptions('Pressure (hPa)', 500, 1100)
        });

        // 4. Battery Voltage Chart
        const battCtx = document.getElementById('chart-battery').getContext('2d');
        this.charts.battery = new Chart(battCtx, {
            type: 'line',
            data: {
                datasets: [{
                    label: 'Battery',
                    data: [],
                    borderColor: '#0088ff',
                    borderWidth: 2,
                    pointRadius: 0,
                    pointHoverRadius: 4,
                    pointBackgroundColor: '#0088ff',
                    fill: true,
                    backgroundColor: getGradient(battCtx, 'rgba(0, 136, 255, 0.15)', 'rgba(0, 136, 255, 0)'),
                    tension: 0.2
                }]
            },
            options: getChartOptions('Battery (V)', 6, 14)
        });

        // 5. Descent Rate Chart
        const descentCtx = document.getElementById('chart-descent').getContext('2d');
        this.charts.descent = new Chart(descentCtx, {
            type: 'line',
            data: {
                datasets: [{
                    label: 'Descent Rate',
                    data: [],
                    borderColor: '#ff003c',
                    borderWidth: 2,
                    pointRadius: 0,
                    pointHoverRadius: 4,
                    pointBackgroundColor: '#ff003c',
                    fill: true,
                    backgroundColor: getGradient(descentCtx, 'rgba(255, 0, 60, 0.15)', 'rgba(255, 0, 60, 0)'),
                    tension: 0.2
                }]
            },
            options: getChartOptions('Descent Rate (m/s)', 0, 20)
        });
    }

    update(packet) {
        const time = packet.missionTime;

        // Push new data points {x: time, y: val}
        this.charts.altitude.data.datasets[0].data.push({ x: time, y: packet.altitude });
        this.charts.temperature.data.datasets[0].data.push({ x: time, y: packet.temperature });
        this.charts.pressure.data.datasets[0].data.push({ x: time, y: packet.pressure });
        this.charts.battery.data.datasets[0].data.push({ x: time, y: packet.battery });
        this.charts.descent.data.datasets[0].data.push({ x: time, y: packet.descentRate });

        // Apply rolling window limits for screen updates
        Object.keys(this.charts).forEach(key => {
            const chart = this.charts[key];
            const dataset = chart.data.datasets[0].data;
            
            // Adjust X axis minimum/maximum to slide nicely
            if (dataset.length > this.maxDisplayPoints) {
                chart.options.scales.x.min = dataset[dataset.length - this.maxDisplayPoints].x;
            } else {
                chart.options.scales.x.min = dataset[0].x;
            }
            chart.options.scales.x.max = time;

            // Trigger updates
            chart.update('none'); // Update without full animation rendering for performance
        });
    }

    reset() {
        Object.keys(this.charts).forEach(key => {
            const chart = this.charts[key];
            chart.data.datasets[0].data = [];
            chart.options.scales.x.min = 0;
            chart.options.scales.x.max = 10;
            chart.update();
        });
    }
}

// Export global variable
window.GCSCharts = new ChartsManager();
