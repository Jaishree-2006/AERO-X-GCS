/**
 * Export Manager
 * Exposes tools to save telemetry logs as CSV files,
 * capture Chart.js canvasses as PNG files,
 * download dummy flight records for testing, and reset variables.
 */
class ExportManager {
    constructor() {}

    /**
     * Exports active in-memory log list into standard CSV format.
     */
    exportCSV() {
        const logs = window.Telemetry ? window.Telemetry.logs : [];
        if (logs.length === 0) {
            alert("Export error: No telemetry logs stored yet.");
            return;
        }

        const headers = [
            "Packet Count", 
            "Mission Time (s)", 
            "Altitude (m)", 
            "Temperature (C)", 
            "Pressure (hPa)", 
            "Battery (V)", 
            "GPS Latitude", 
            "GPS Longitude", 
            "Roll (deg)", 
            "Pitch (deg)", 
            "Yaw (deg)", 
            "Descent Rate (m/s)", 
            "RSSI (dBm)",
            "GPS Status"
        ];

        let csvRows = [headers.join(",")];

        for (const log of logs) {
            const values = [
                log.packetCount,
                log.missionTime,
                log.altitude,
                log.temperature,
                log.pressure,
                log.battery,
                log.latitude,
                log.longitude,
                log.roll,
                log.pitch,
                log.yaw,
                log.descentRate,
                log.rssi,
                log.gpsStatus === 0 ? "AVAILABLE" : "UNAVAILABLE"
            ];
            csvRows.push(values.join(","));
        }

        const csvContent = csvRows.join("\n");
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        
        const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
        const filename = `GCS_Telemetry_Export_${timestamp}.csv`;
        
        this.triggerDownload(url, filename);
        if (window.Telemetry && window.Telemetry.logMessage) {
            window.Telemetry.logMessage(`Exported CSV file containing ${logs.length} packet rows.`, "cmd-success");
        }
    }

    /**
     * Downloads live Chart.js canvasses as PNG images.
     */
    exportGraphs() {
        const chartsManager = window.GCSCharts;
        if (!chartsManager || !chartsManager.charts) {
            alert("Export error: Charts manager not initialized.");
            return;
        }

        const chartKeys = Object.keys(chartsManager.charts);
        let exportCount = 0;

        chartKeys.forEach((key, index) => {
            const chartInstance = chartsManager.charts[key];
            if (chartInstance && chartInstance.canvas) {
                // To keep download clean, draw a solid background before export
                const canvas = chartInstance.canvas;
                
                // Create a temporary canvas to draw background color + chart
                const tempCanvas = document.createElement('canvas');
                tempCanvas.width = canvas.width;
                tempCanvas.height = canvas.height;
                const tempCtx = tempCanvas.getContext('2d');
                
                // Draw space slate solid background
                tempCtx.fillStyle = '#06090e';
                tempCtx.fillRect(0, 0, tempCanvas.width, tempCanvas.height);
                
                // Draw original canvas on top
                tempCtx.drawImage(canvas, 0, 0);

                const dataURL = tempCanvas.toDataURL("image/png");
                
                // Sequential download with brief timeouts to bypass browser multiple-download blockers
                setTimeout(() => {
                    this.triggerDownload(dataURL, `GCS_Chart_${key}_Export.png`);
                }, index * 250);
                
                exportCount++;
            }
        });

        if (window.Telemetry && window.Telemetry.logMessage) {
            window.Telemetry.logMessage(`Exported ${exportCount} charts as PNG graphics.`, "cmd-success");
        }
    }

    /**
     * Downloads a sample CSV log matching the hardware stream formatting.
     * Arduino example CSV packet:
     * Altitude, Temperature, Pressure, Battery, Latitude, Longitude, Roll, Pitch, Yaw, DescentRate
     */
    downloadSampleTelemetryData() {
        const sampleHeader = "# Altitude,Temperature,Pressure,Battery,Latitude,Longitude,Roll,Pitch,Yaw,DescentRate\n";
        
        let sampleRows = [sampleHeader];
        let lat = 13.0827;
        let lng = 80.2707;
        let alt = 1000.0;
        let temp = 18.0;
        let press = 900.0;
        let batt = 126; // representing 12.6V on 10x hardware multiplier
        
        // Generate a 15-second simulation descent log
        for (let sec = 1; sec <= 15; sec++) {
            alt -= 9.0 + (Math.random() - 0.5);
            temp += 0.2;
            press += 1.2;
            batt -= 1;
            lat += 0.00001;
            lng += 0.00001;
            const roll = Math.round((Math.random() - 0.5) * 20);
            const pitch = Math.round((Math.random() - 0.5) * 15);
            const yaw = Math.round((Math.random() - 0.5) * 10);
            const descent = Math.round(9.0 + (Math.random() - 0.5));

            const row = `${alt.toFixed(1)},${temp.toFixed(1)},${press.toFixed(1)},${batt},${lat.toFixed(6)},${lng.toFixed(6)},${roll},${pitch},${yaw},${descent}`;
            sampleRows.push(row);
        }

        const csvContent = sampleRows.join("\n");
        const blob = new Blob([csvContent], { type: 'text/plain;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        
        this.triggerDownload(url, "sample_cansat_hardware_stream.txt");
        if (window.Telemetry && window.Telemetry.logMessage) {
            window.Telemetry.logMessage("Downloaded hardware simulator sample file.", "cmd-success");
        }
    }

    /**
     * Triggers file download window on the browser.
     */
    triggerDownload(url, filename) {
        const link = document.createElement("a");
        link.href = url;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    }

    /**
     * Resets GCS data arrays and chart figures.
     */
    resetGCSLogs() {
        if (confirm("Are you sure you want to RESET all GCS metrics, graphs, maps, and command logs?")) {
            if (window.Telemetry) window.Telemetry.resetPackets();
            if (window.GCSCharts) window.GCSCharts.reset();
            if (window.GCSMap) window.GCSMap.reset();
            
            // Clear command logs on terminal
            const terminal = document.getElementById('cmd-terminal-logs');
            if (terminal) terminal.innerHTML = '';
            
            if (window.Telemetry && window.Telemetry.logMessage) {
                window.Telemetry.logMessage("GCS Dashboard and telemetry logs completely flushed.", "cmd-sent");
            }
        }
    }
}

// Export global variable
window.GCSExport = new ExportManager();
