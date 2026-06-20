/**
 * Telemetry Manager
 * Handles telemetry states, simulations, Web Serial API communication,
 * and error diagnostics code calculations.
 */
class TelemetryManager {
    constructor() {
        this.logs = [];
        this.maxLogSize = 1000; // Limit in-memory logs to prevent memory leaks
        this.isPlaying = false;
        this.mode = 'simulation'; // 'simulation' or 'hardware'
        
        // Serial Port objects
        this.port = null;
        this.reader = null;
        this.keepReading = false;
        
        // Stats
        this.packetCount = 0;
        this.startTime = null;
        this.missionElapsedTime = 0; // seconds
        
        // Command Execution Statuses
        // 0: Pending, 1: Success, 2: Failed
        this.separationStatus = 0; 
        this.parachuteStatus = 0;
        this.redundantStatus = 0;

        // Current telemetry values
        this.current = this.getInitialTelemetry();
        
        // Timer for simulation
        this.simInterval = null;
        
        // Callback when new telemetry is received
        this.onDataReceived = null;
        // Callback for logs
        this.onLogAdded = null;
    }

    getInitialTelemetry() {
        return {
            packetCount: 0,
            missionTime: 0,
            altitude: 1000.0,
            pressure: 900.0,
            temperature: 15.0,
            battery: 12.6,
            latitude: 13.0827,
            longitude: 80.2707,
            roll: 0.0,
            pitch: 0.0,
            yaw: 0.0,
            descentRate: 0.0,
            rssi: -60,
            gpsStatus: 0 // 0 = Available, 1 = Unavailable
        };
    }

    start() {
        if (this.isPlaying) return;
        this.isPlaying = true;
        this.startTime = Date.now() - (this.missionElapsedTime * 1000);
        
        if (this.mode === 'simulation') {
            this.startSimulation();
        } else if (this.mode === 'hardware') {
            this.startHardware();
        }
        
        this.logMessage("Telemetry system STARTED (Mode: " + this.mode + ")", "cmd-success");
    }

    stop() {
        if (!this.isPlaying) return;
        this.isPlaying = false;
        
        if (this.simInterval) {
            clearInterval(this.simInterval);
            this.simInterval = null;
        }
        
        if (this.mode === 'hardware') {
            this.stopHardware();
        }
        
        this.logMessage("Telemetry system STOPPED", "cmd-fail");
    }

    setMode(newMode) {
        if (this.isPlaying) {
            this.stop();
            this.mode = newMode;
            this.start();
        } else {
            this.mode = newMode;
        }
    }

    syncTime() {
        this.startTime = Date.now();
        this.missionElapsedTime = 0;
        if (this.current) {
            this.current.missionTime = 0;
        }
        this.logMessage("Mission Elapsed Time synchronized with PC clock.", "cmd-success");
        if (this.onDataReceived) this.onDataReceived(this.current);
    }

    resetPackets() {
        this.packetCount = 0;
        this.missionElapsedTime = 0;
        this.startTime = this.isPlaying ? Date.now() : null;
        this.logs = [];
        this.current = this.getInitialTelemetry();
        
        // Reset command statuses
        this.separationStatus = 0;
        this.parachuteStatus = 0;
        this.redundantStatus = 0;
        
        this.logMessage("Telemetry logs and packet count RESET.", "cmd-sent");
        if (this.onDataReceived) this.onDataReceived(this.current);
    }

    /* Simulation Mode Logic */
    startSimulation() {
        this.simInterval = setInterval(() => {
            this.generateSimulatedPacket();
        }, 1000);
    }

    generateSimulatedPacket() {
        this.packetCount++;
        
        if (this.startTime) {
            this.missionElapsedTime = Math.floor((Date.now() - this.startTime) / 1000);
        } else {
            this.missionElapsedTime++;
        }

        // Simulate a falling CanSat payload
        // Starts at 1000m. Falls.
        let altitude = this.current.altitude;
        let descentRate = 0;
        
        if (altitude > 0) {
            // Normal descent rate is 8 - 10 m/s. 
            // If parachute is deployed, descent rate drops to 4-5 m/s.
            if (this.parachuteStatus === 1) {
                descentRate = 4.0 + Math.random() * 0.8;
            } else {
                descentRate = 8.5 + (Math.random() - 0.5) * 1.5;
            }
            altitude -= descentRate;
            if (altitude < 0) altitude = 0;
        } else {
            altitude = 0;
            descentRate = 0;
        }

        // Pressure formula: standard atmospheric pressure decreases with altitude
        // P = P0 * (1 - L*h/T0)^(g*M/R*L) ~ 1013.25 * (1 - 0.0065*h/288.15)^5.255
        // Quick approximation: P increases by ~0.12 hPa per meter descent
        let pressure = 1013.25 - (altitude * 0.11);
        if (pressure > 1013.25) pressure = 1013.25;
        if (pressure < 200) pressure = 200;

        // Temperature: decreases ~6.5C per 1000m altitude. So it gets warmer near the ground.
        // Assume ground temp is 25C. At 1000m it is 18.5C.
        let temperature = 25.0 - (altitude * 0.0065) + (Math.random() - 0.5) * 0.2;

        // Battery: drops slowly from 12.6V
        let battery = Math.max(9.0, this.current.battery - 0.001 - (Math.random() * 0.0005));

        // GPS: simulation of coordinates drifting slightly due to wind
        let gpsStatus = 0; // Available
        let latitude = this.current.latitude;
        let longitude = this.current.longitude;
        if (altitude > 0) {
            latitude += 0.00002 * (Math.random() - 0.3); // Drift North/East mostly
            longitude += 0.00002 * (Math.random() - 0.2);
        }

        // Roll, Pitch, Yaw orientation
        let roll = this.current.roll;
        let pitch = this.current.pitch;
        let yaw = this.current.yaw;
        
        if (altitude > 0) {
            // CanSat spins/wobbles
            roll = (roll + (Math.random() - 0.5) * 15) % 360;
            pitch = (pitch + (Math.random() - 0.5) * 15) % 360;
            yaw = (yaw + (Math.random() - 0.5) * 10) % 360;
        } else {
            // At ground it stabilizes
            roll = roll * 0.8;
            pitch = pitch * 0.8;
            yaw = yaw * 0.95;
        }

        // RSSI: signal strength oscillates slightly
        let rssi = Math.min(-50, Math.max(-110, this.current.rssi + Math.round((Math.random() - 0.5) * 4)));

        // Create packet object
        const packet = {
            packetCount: this.packetCount,
            missionTime: this.missionElapsedTime,
            altitude: parseFloat(altitude.toFixed(2)),
            pressure: parseFloat(pressure.toFixed(2)),
            temperature: parseFloat(temperature.toFixed(2)),
            battery: parseFloat(battery.toFixed(2)),
            latitude: parseFloat(latitude.toFixed(6)),
            longitude: parseFloat(longitude.toFixed(6)),
            roll: parseFloat(roll.toFixed(1)),
            pitch: parseFloat(pitch.toFixed(1)),
            yaw: parseFloat(yaw.toFixed(1)),
            descentRate: parseFloat(descentRate.toFixed(2)),
            rssi: rssi,
            gpsStatus: gpsStatus
        };

        this.addLog(packet);
    }

    /* Hardware Mode Logic using Web Serial */
    async startHardware() {
        if (!navigator.serial) {
            this.logMessage("ERROR: Web Serial API not supported in this browser. Use Chrome/Edge/Opera.", "cmd-fail");
            this.setMode('simulation');
            return;
        }

        try {
            this.port = await navigator.serial.requestPort();
            await this.port.open({ baudRate: 9600 });
            this.keepReading = true;
            this.logMessage("Serial connection established.", "cmd-success");
            
            this.readSerialStream();
        } catch (err) {
            this.logMessage("Hardware connection FAILED: " + err.message, "cmd-fail");
            this.stop();
        }
    }

    async readSerialStream() {
        const textDecoder = new TextDecoderStream();
        const readableStreamClosed = this.port.readable.pipeTo(textDecoder.writable);
        const reader = textDecoder.readable.getReader();
        this.reader = reader;

        let buffer = "";

        try {
            while (this.keepReading) {
                const { value, done } = await reader.read();
                if (done) {
                    break;
                }
                buffer += value;
                
                // Split buffer by newline to extract packets
                let lines = buffer.split("\n");
                // Save last incomplete chunk back to buffer
                buffer = lines.pop();

                for (let line of lines) {
                    line = line.trim();
                    if (line.length > 0) {
                        this.parsePacket(line);
                    }
                }
            }
        } catch (err) {
            this.logMessage("Serial stream read error: " + err.message, "cmd-fail");
        } finally {
            reader.releaseLock();
            this.logMessage("Serial stream reader closed.", "cmd-sent");
        }
    }

    async stopHardware() {
        this.keepReading = false;
        
        if (this.reader) {
            try {
                await this.reader.cancel();
            } catch (e) {}
            this.reader = null;
        }

        if (this.port) {
            try {
                await this.port.close();
            } catch (e) {}
            this.port = null;
            this.logMessage("Serial Port disconnected.", "cmd-sent");
        }
    }

    /**
     * Parse Comma-Separated Values (CSV) Packet
     * Format: Altitude, Temperature, Pressure, Battery, Latitude, Longitude, Roll, Pitch, Yaw, DescentRate
     * Example: 500,25,1013,95,13.0827,80.2707,10,5,15,9
     */
    parsePacket(line) {
        // Skip comment lines or header lines
        if (line.startsWith('#') || isNaN(parseFloat(line))) {
            this.logMessage("Serial debug msg: " + line, "cmd-sent");
            return;
        }

        const parts = line.split(',');
        if (parts.length < 10) {
            this.logMessage("Warning: Malformed telemetry line ignored: " + line, "cmd-fail");
            return;
        }

        this.packetCount++;
        if (this.startTime) {
            this.missionElapsedTime = Math.floor((Date.now() - this.startTime) / 1000);
        } else {
            this.missionElapsedTime++;
        }

        // Extract parts
        const alt = parseFloat(parts[0]);
        const temp = parseFloat(parts[1]);
        const press = parseFloat(parts[2]);
        
        // Handle Battery - e.g. if the raw reading is '95' (percentage or scale), divide by 10 for voltage
        let rawBatt = parseFloat(parts[3]);
        let battVal = rawBatt;
        if (battVal > 50) {
            // Assume scaled e.g. 95 represents 9.5V
            battVal = battVal / 10;
        }

        const lat = parseFloat(parts[4]);
        const lng = parseFloat(parts[5]);
        const roll = parseFloat(parts[6]);
        const pitch = parseFloat(parts[7]);
        const yaw = parseFloat(parts[8]);
        const descentRate = parseFloat(parts[9]);

        // Validate GPS Status
        const gpsStatus = (isNaN(lat) || isNaN(lng) || lat === 0 || lng === 0) ? 1 : 0;

        const packet = {
            packetCount: this.packetCount,
            missionTime: this.missionElapsedTime,
            altitude: parseFloat(alt.toFixed(2)),
            pressure: parseFloat(press.toFixed(2)),
            temperature: parseFloat(temp.toFixed(2)),
            battery: parseFloat(battVal.toFixed(2)),
            latitude: gpsStatus === 0 ? parseFloat(lat.toFixed(6)) : 0,
            longitude: gpsStatus === 0 ? parseFloat(lng.toFixed(6)) : 0,
            roll: parseFloat(roll.toFixed(1)),
            pitch: parseFloat(pitch.toFixed(1)),
            yaw: parseFloat(yaw.toFixed(1)),
            descentRate: parseFloat(descentRate.toFixed(2)),
            rssi: -55, // Fixed strength for hardware (simulated metric)
            gpsStatus: gpsStatus
        };

        this.addLog(packet);
    }

    addLog(packet) {
        this.current = packet;
        this.logs.push(packet);
        
        // Cap maximum log size to avoid running out of RAM in long simulations
        if (this.logs.length > this.maxLogSize) {
            this.logs.shift();
        }

        if (this.onDataReceived) {
            this.onDataReceived(packet);
        }
    }

    /**
     * Decodes and returns the 4-digit system error code based on requirements:
     * 
     * Digit 1: Descent Rate
     *  - 0 = Descent Rate Normal (8–10 m/s)
     *  - 1 = Descent Rate Fault (outside 8-10 m/s range)
     * 
     * Digit 2: GPS Status
     *  - 0 = GPS Available
     *  - 1 = GPS Unavailable
     * 
     * Digit 3: Payload Separation
     *  - 0 = Payload Separation Successful (Success)
     *  - 1 = Payload Separation Failure (Failed or Pending)
     * 
     * Digit 4: Parachute status
     *  - 0 = Emergency Parachute Inactive (Not activated)
     *  - 1 = Emergency Parachute Activated
     */
    getErrorCode() {
        let d1 = 0;
        // Descent rate fault: if falling and descent rate is not between 8 and 10 m/s.
        // We only trigger descent rate faults when telemetry altitude > 0 (active descent).
        if (this.current.altitude > 0) {
            if (this.current.descentRate < 8.0 || this.current.descentRate > 10.0) {
                // If parachute is deployed, descent rate is naturally lower (~4-5 m/s)
                // which triggers a "fault" (or rather, confirms parachute action is modifying flight characteristics).
                d1 = 1;
            }
        }
        
        let d2 = this.current.gpsStatus; // 0 = Avail, 1 = Unavail
        let d3 = (this.separationStatus === 1) ? 0 : 1; // 0 = Separation success, 1 = failure or pending
        let d4 = (this.parachuteStatus === 1) ? 1 : 0; // 0 = Inactive, 1 = Activated

        return `${d1}${d2}${d3}${d4}`;
    }

    logMessage(text, type = "normal") {
        if (this.onLogAdded) {
            this.onLogAdded({
                timestamp: new Date().toLocaleTimeString(),
                text: text,
                type: type
            });
        }
    }

    /**
     * Executes mission controls
     */
    triggerManualSeparation() {
        this.separationStatus = 2; // Pending separation
        this.logMessage("COMMAND RECEIVED: Trigger Manual Separation. Initiating payload eject sequence...", "cmd-sent");
        
        // Simulate a response delay
        setTimeout(() => {
            if (Math.random() < 0.95) { // 95% success rate simulation
                this.separationStatus = 1; // Successful
                this.logMessage("TELEMETRY STATUS: Separation Ejection SUCCESSFUL.", "cmd-success");
            } else {
                this.separationStatus = 0; // Reverts / Fails
                this.logMessage("TELEMETRY STATUS: Separation Ejection FAILED. Pyrotechnic circuit check needed.", "cmd-fail");
            }
            if (this.onDataReceived) this.onDataReceived(this.current);
        }, 1500);
    }

    triggerEmergencyParachute() {
        this.parachuteStatus = 1; // Activated
        this.logMessage("COMMAND RECEIVED: Emergency Parachute Deployment. Activating deployment servo...", "cmd-sent");
        
        setTimeout(() => {
            this.logMessage("TELEMETRY STATUS: Parachute deployed. Air resistance increasing.", "cmd-success");
            if (this.onDataReceived) this.onDataReceived(this.current);
        }, 800);
    }

    triggerRedundantActivation() {
        this.redundantStatus = 2; // Pending activation
        this.logMessage("COMMAND RECEIVED: Trigger Redundant Activation. Switching telemetry systems...", "cmd-sent");
        
        setTimeout(() => {
            if (Math.random() < 0.98) {
                this.redundantStatus = 1; // Successful
                this.logMessage("TELEMETRY STATUS: Redundant transponder active. Primary systems backup established.", "cmd-success");
            } else {
                this.redundantStatus = 0;
                this.logMessage("TELEMETRY STATUS: Redundant transponder offline. Hardware failure on secondary board.", "cmd-fail");
            }
            if (this.onDataReceived) this.onDataReceived(this.current);
        }, 1200);
    }
}

// Export the manager to global scope for inclusion in the browser
window.Telemetry = new TelemetryManager();
