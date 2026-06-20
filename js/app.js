/**
 * GCS Main Orchestrator
 * Interlinks telemetry event channels to dashboard widgets,
 * updates clocks, diagnostics panels, telemetry card styles, and maps buttons.
 */
document.addEventListener('DOMContentLoaded', () => {
    // 1. Initialize Components
    window.GCSCharts.init();
    window.GCSMap.init();
    window.GCSOrientation.init();
    window.GCSVideo.init();

    // 2. Cache UI Elements
    const elements = {
        // Clocks
        pcTime: document.getElementById('pc-time'),
        metTime: document.getElementById('met-time'),

        // Top Control Buttons
        btnToggleTelemetry: document.getElementById('btn-toggle-telemetry'),
        selectMode: document.getElementById('select-telemetry-mode'),
        btnSyncTime: document.getElementById('btn-sync-time'),
        btnResetPackets: document.getElementById('btn-reset-packets'),
        btnExportCSV: document.getElementById('btn-export-csv'),
        btnExportGraph: document.getElementById('btn-export-graph'),
        btnDownloadSample: document.getElementById('btn-download-sample'),

        // Telemetry Cards
        cardPacket: document.getElementById('tel-packet-count'),
        cardMet: document.getElementById('tel-met'),
        cardAlt: document.getElementById('tel-altitude'),
        cardPress: document.getElementById('tel-pressure'),
        cardTemp: document.getElementById('tel-temp'),
        cardBatt: document.getElementById('tel-battery'),
        cardLat: document.getElementById('tel-latitude'),
        cardLng: document.getElementById('tel-longitude'),
        cardRoll: document.getElementById('tel-roll'),
        cardPitch: document.getElementById('tel-pitch'),
        cardYaw: document.getElementById('tel-yaw'),
        cardDescent: document.getElementById('tel-descent-rate'),
        cardRssi: document.getElementById('tel-rssi'),

        // Diagnostic / LED Indicators
        errCodeString: document.getElementById('error-code-val'),
        ledDescent: document.getElementById('led-descent'),
        ledGps: document.getElementById('led-gps'),
        ledSeparation: document.getElementById('led-separation'),
        ledParachute: document.getElementById('led-parachute'),

        // Mission Control Commands
        btnSeparation: document.getElementById('btn-separation'),
        btnParachute: document.getElementById('btn-parachute'),
        btnRedundant: document.getElementById('btn-redundant'),
        badgeSeparation: document.getElementById('badge-separation'),
        badgeParachute: document.getElementById('badge-parachute'),
        badgeRedundant: document.getElementById('badge-redundant'),
        cmdTerminal: document.getElementById('cmd-terminal-logs'),

        // Camera feed actions
        btnStartCam: document.getElementById('btn-start-camera'),
        btnStopCam: document.getElementById('btn-stop-camera'),
        selectCam: document.getElementById('camera-select')
    };

    // 3. Register Telemetry Event Callbacks
    
    // Triggered when a new packet is added to Telemetry logs
    window.Telemetry.onDataReceived = (packet) => {
        updateTelemetryCards(packet);
        window.GCSCharts.update(packet);
        window.GCSMap.update(packet.latitude, packet.longitude, packet.gpsStatus === 0);
        window.GCSOrientation.update(packet.roll, packet.pitch, packet.yaw);
        updateDiagnostics();
        updateCommandBadges();
    };

    // Triggered when a log statement is issued
    window.Telemetry.onLogAdded = (log) => {
        if (elements.cmdTerminal) {
            const line = document.createElement('div');
            line.className = `log-line ${log.type}`;
            line.innerHTML = `<span class="log-time">[${log.timestamp}]</span> ${log.text}`;
            elements.cmdTerminal.appendChild(line);
            
            // Scroll to the bottom of the terminal log window
            elements.cmdTerminal.scrollTop = elements.cmdTerminal.scrollHeight;
        }
    };

    // 4. Clocks Loop (PC clock updates and MET calculations)
    setInterval(() => {
        // PC Clock (Local Time)
        if (elements.pcTime) {
            const now = new Date();
            elements.pcTime.innerText = now.toLocaleTimeString();
        }

        // MET (Mission Elapsed Time)
        if (elements.metTime) {
            if (window.Telemetry.isPlaying && window.Telemetry.startTime) {
                const metMs = Date.now() - window.Telemetry.startTime;
                elements.metTime.innerText = formatTime(metMs);
            } else if (window.Telemetry.missionElapsedTime > 0) {
                elements.metTime.innerText = formatTime(window.Telemetry.missionElapsedTime * 1000);
            } else {
                elements.metTime.innerText = "00:00:00";
            }
        }
    }, 1000);

    // Format millisecond duration to HH:MM:SS
    function formatTime(ms) {
        const totalSecs = Math.floor(ms / 1000);
        const hours = String(Math.floor(totalSecs / 3600)).padStart(2, '0');
        const minutes = String(Math.floor((totalSecs % 3600) / 60)).padStart(2, '0');
        const seconds = String(totalSecs % 60).padStart(2, '0');
        return `${hours}:${minutes}:${seconds}`;
    }

    // 5. Update Telemetry Cards UI
    function updateTelemetryCards(p) {
        if (!p) return;

        // Numeric values
        if (elements.cardPacket) elements.cardPacket.innerText = p.packetCount;
        if (elements.cardMet) elements.cardMet.innerText = formatTime(p.missionTime * 1000);
        if (elements.cardAlt) elements.cardAlt.innerText = p.altitude.toFixed(1);
        if (elements.cardPress) elements.cardPress.innerText = p.pressure.toFixed(1);
        if (elements.cardTemp) elements.cardTemp.innerText = p.temperature.toFixed(1);
        if (elements.cardBatt) elements.cardBatt.innerText = p.battery.toFixed(2);
        
        // GPS Coord Card updates
        if (p.gpsStatus === 0) {
            if (elements.cardLat) elements.cardLat.innerText = p.latitude.toFixed(5);
            if (elements.cardLng) elements.cardLng.innerText = p.longitude.toFixed(5);
            elements.cardLat.parentElement.parentElement.classList.remove('danger');
            elements.cardLng.parentElement.parentElement.classList.remove('danger');
        } else {
            if (elements.cardLat) elements.cardLat.innerText = "N/A";
            if (elements.cardLng) elements.cardLng.innerText = "N/A";
            elements.cardLat.parentElement.parentElement.classList.add('danger');
            elements.cardLng.parentElement.parentElement.classList.add('danger');
        }

        // Orientation
        if (elements.cardRoll) elements.cardRoll.innerText = p.roll.toFixed(1);
        if (elements.cardPitch) elements.cardPitch.innerText = p.pitch.toFixed(1);
        if (elements.cardYaw) elements.cardYaw.innerText = p.yaw.toFixed(1);

        // Descent Rate and dynamic styling checks
        if (elements.cardDescent) {
            elements.cardDescent.innerText = p.descentRate.toFixed(1);
            
            // Descent warnings (descent fault = outside 8 to 10 m/s when falling)
            const parent = elements.cardDescent.parentElement.parentElement;
            if (p.altitude > 0) {
                if (p.descentRate < 8.0 || p.descentRate > 10.0) {
                    parent.className = "telemetry-card warning";
                } else {
                    parent.className = "telemetry-card normal";
                }
            } else {
                parent.className = "telemetry-card";
            }
        }

        // Battery Warnings
        if (elements.cardBatt) {
            const parent = elements.cardBatt.parentElement.parentElement;
            if (p.battery < 10.0) {
                parent.className = "telemetry-card danger";
            } else if (p.battery < 11.0) {
                parent.className = "telemetry-card warning";
            } else {
                parent.className = "telemetry-card normal";
            }
        }

        // Temperature alerts
        if (elements.cardTemp) {
            const parent = elements.cardTemp.parentElement.parentElement;
            if (p.temperature > 40.0 || p.temperature < 0.0) {
                parent.className = "telemetry-card danger";
            } else {
                parent.className = "telemetry-card normal";
            }
        }

        // RSSI
        if (elements.cardRssi) {
            elements.cardRssi.innerText = p.rssi + " dBm";
            const parent = elements.cardRssi.parentElement.parentElement;
            if (p.rssi < -95) {
                parent.className = "telemetry-card danger";
            } else if (p.rssi < -80) {
                parent.className = "telemetry-card warning";
            } else {
                parent.className = "telemetry-card normal";
            }
        }
    }

    // 6. Diagnostics & LED lights updater
    function updateDiagnostics() {
        const code = window.Telemetry.getErrorCode();
        if (elements.errCodeString) {
            elements.errCodeString.innerText = code;
            if (code !== "0000") {
                elements.errCodeString.classList.add('has-error');
            } else {
                elements.errCodeString.classList.remove('has-error');
            }
        }

        const d1 = code[0]; // Descent rate
        const d2 = code[1]; // GPS
        const d3 = code[2]; // Separation
        const d4 = code[3]; // Parachute

        // LED 1: Descent Rate
        if (elements.ledDescent) {
            if (d1 === "0") {
                elements.ledDescent.className = "led-light active-green";
            } else {
                elements.ledDescent.className = "led-light active-red";
            }
        }

        // LED 2: GPS Status
        if (elements.ledGps) {
            if (d2 === "0") {
                elements.ledGps.className = "led-light active-green";
            } else {
                elements.ledGps.className = "led-light active-red";
            }
        }

        // LED 3: Separation Status
        if (elements.ledSeparation) {
            if (d3 === "0") {
                elements.ledSeparation.className = "led-light active-green";
            } else {
                // If it failed or pending
                elements.ledSeparation.className = "led-light active-red";
            }
        }

        // LED 4: Emergency Parachute
        if (elements.ledParachute) {
            if (d4 === "1") {
                // Activated (shows green since deployment commands succeeded) or red indicator if fault.
                // Reqs say: "Digit 4: 0 = Emergency Parachute Inactive, 1 = Emergency Parachute Activated".
                // Let's illuminate as Green when inactive (safe) and Red blink when activated (deployed).
                elements.ledParachute.className = "led-light active-red";
            } else {
                elements.ledParachute.className = "led-light active-green";
            }
        }
    }

    // 7. Mission Commands Badge updates
    function updateCommandBadges() {
        // Separation badge states: 0: Pending, 1: Success, 2: Failed
        const sStat = window.Telemetry.separationStatus;
        if (elements.badgeSeparation) {
            if (sStat === 1) {
                elements.badgeSeparation.className = "command-status-badge success";
                elements.badgeSeparation.innerText = "Success";
            } else if (sStat === 2) {
                elements.badgeSeparation.className = "command-status-badge pending";
                elements.badgeSeparation.innerText = "Pending";
            } else {
                elements.badgeSeparation.className = "command-status-badge failed";
                elements.badgeSeparation.innerText = "Failed";
            }
        }

        // Parachute Badge states
        const pStat = window.Telemetry.parachuteStatus;
        if (elements.badgeParachute) {
            if (pStat === 1) {
                elements.badgeParachute.className = "command-status-badge success";
                elements.badgeParachute.innerText = "Success";
            } else {
                elements.badgeParachute.className = "command-status-badge failed";
                elements.badgeParachute.innerText = "Failed";
            }
        }

        // Redundant Activation Badge states
        const rStat = window.Telemetry.redundantStatus;
        if (elements.badgeRedundant) {
            if (rStat === 1) {
                elements.badgeRedundant.className = "command-status-badge success";
                elements.badgeRedundant.innerText = "Success";
            } else if (rStat === 2) {
                elements.badgeRedundant.className = "command-status-badge pending";
                elements.badgeRedundant.innerText = "Pending";
            } else {
                elements.badgeRedundant.className = "command-status-badge failed";
                elements.badgeRedundant.innerText = "Failed";
            }
        }
    }

    // 8. Event Listener Declarations

    // Top Bar - Telemetry Start/Stop Toggle
    if (elements.btnToggleTelemetry) {
        elements.btnToggleTelemetry.addEventListener('click', () => {
            if (window.Telemetry.isPlaying) {
                window.Telemetry.stop();
                elements.btnToggleTelemetry.classList.remove('btn-danger');
                elements.btnToggleTelemetry.classList.add('btn-success');
                elements.btnToggleTelemetry.innerText = "Start Telemetry";
                elements.selectMode.disabled = false;
            } else {
                window.Telemetry.start();
                elements.btnToggleTelemetry.classList.remove('btn-success');
                elements.btnToggleTelemetry.classList.add('btn-danger');
                elements.btnToggleTelemetry.innerText = "Stop Telemetry";
                elements.selectMode.disabled = true;
            }
        });
    }

    // Mode Selector change
    if (elements.selectMode) {
        elements.selectMode.addEventListener('change', (e) => {
            window.Telemetry.setMode(e.target.value);
        });
    }

    // Top controls callbacks
    if (elements.btnSyncTime) {
        elements.btnSyncTime.addEventListener('click', () => {
            window.Telemetry.syncTime();
        });
    }
    if (elements.btnResetPackets) {
        elements.btnResetPackets.addEventListener('click', () => {
            window.Telemetry.resetPackets();
        });
    }
    if (elements.btnExportCSV) {
        elements.btnExportCSV.addEventListener('click', () => {
            window.GCSExport.exportCSV();
        });
    }
    if (elements.btnExportGraph) {
        elements.btnExportGraph.addEventListener('click', () => {
            window.GCSExport.exportGraphs();
        });
    }
    if (elements.btnDownloadSample) {
        elements.btnDownloadSample.addEventListener('click', () => {
            window.GCSExport.downloadSampleTelemetryData();
        });
    }

    // Mission Control command buttons
    if (elements.btnSeparation) {
        elements.btnSeparation.addEventListener('click', () => {
            window.Telemetry.triggerManualSeparation();
        });
    }
    if (elements.btnParachute) {
        elements.btnParachute.addEventListener('click', () => {
            window.Telemetry.triggerEmergencyParachute();
        });
    }
    if (elements.btnRedundant) {
        elements.btnRedundant.addEventListener('click', () => {
            window.Telemetry.triggerRedundantActivation();
        });
    }

    // Camera actions
    if (elements.btnStartCam) {
        elements.btnStartCam.addEventListener('click', () => {
            window.GCSVideo.start();
            elements.btnStartCam.disabled = true;
            elements.btnStopCam.disabled = false;
        });
    }
    if (elements.btnStopCam) {
        elements.btnStopCam.addEventListener('click', () => {
            window.GCSVideo.stop();
            elements.btnStartCam.disabled = false;
            elements.btnStopCam.disabled = true;
        });
    }

    // Trigger initial diagnostic renders
    updateDiagnostics();
    updateCommandBadges();
    window.Telemetry.logMessage("Antigravity GCS Mission Console loaded successfully. Standby for command.", "cmd-success");
});
