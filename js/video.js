/**
 * Video Manager
 * Uses HTML5 MediaDevices API to access available cameras.
 * Handles starting/stopping real video feeds.
 * Renders an animated futuristic radar scanner overlay when camera is offline or unsupported.
 */
class VideoManager {
    constructor() {
        this.stream = null;
        this.videoEl = null;
        this.canvasEl = null;
        this.selectEl = null;
        this.statusEl = null;
        
        this.isPlaying = false;
        
        // Canvas fallback animation
        this.ctx = null;
        this.animFrameId = null;
        this.scanY = 0;
        this.radarAngle = 0;
    }

    init() {
        this.videoEl = document.getElementById('camera-video');
        this.canvasEl = document.getElementById('camera-placeholder-canvas');
        this.selectEl = document.getElementById('camera-select');
        this.statusEl = document.getElementById('camera-status-hud');

        if (this.canvasEl) {
            this.ctx = this.canvasEl.getContext('2d');
            this.resizeCanvas();
            this.startFallbackAnimation();
        }

        // Listen for window resize to adjust fallback dimensions
        window.addEventListener('resize', () => this.resizeCanvas());

        // Enumerate video capture hardware devices
        this.enumerateCameras();

        // Register camera source change event
        if (this.selectEl) {
            this.selectEl.addEventListener('change', () => {
                if (this.isPlaying) {
                    this.stop();
                    this.start();
                }
            });
        }
    }

    resizeCanvas() {
        if (!this.canvasEl) return;
        const parent = this.canvasEl.parentElement;
        this.canvasEl.width = parent.clientWidth;
        this.canvasEl.height = parent.clientHeight;
    }

    async enumerateCameras() {
        if (!navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) {
            this.addLogMessage("MediaDevices API not supported. Video dropdown disabled.");
            return;
        }

        try {
            // Request initial temporary access to trigger user permission dialog
            // otherwise enumerateDevices returns empty labels for security.
            const tempStream = await navigator.mediaDevices.getUserMedia({ video: true }).catch(() => null);
            
            const devices = await navigator.mediaDevices.enumerateDevices();
            const videoDevices = devices.filter(device => device.kind === 'videoinput');
            
            if (this.selectEl) {
                this.selectEl.innerHTML = '';
                if (videoDevices.length === 0) {
                    const opt = document.createElement('option');
                    opt.value = "";
                    opt.text = "No cameras detected";
                    this.selectEl.appendChild(opt);
                } else {
                    videoDevices.forEach((device, index) => {
                        const opt = document.createElement('option');
                        opt.value = device.deviceId;
                        opt.text = device.label || `Camera ${index + 1}`;
                        this.selectEl.appendChild(opt);
                    });
                }
            }

            // Clean up temporary initial stream if opened
            if (tempStream) {
                tempStream.getTracks().forEach(track => track.stop());
            }
        } catch (err) {
            this.addLogMessage("Camera enumeration error: " + err.message);
        }
    }

    async start() {
        if (this.isPlaying) return;
        
        const deviceId = this.selectEl ? this.selectEl.value : "";
        const constraints = {
            video: deviceId ? { deviceId: { exact: deviceId } } : true
        };

        try {
            this.stream = await navigator.mediaDevices.getUserMedia(constraints);
            
            if (this.videoEl) {
                this.videoEl.srcObject = this.stream;
                this.videoEl.style.display = 'block';
                this.videoEl.play();
            }

            // Hide the fallback canvas animation
            if (this.canvasEl) {
                this.canvasEl.style.display = 'none';
                this.stopFallbackAnimation();
            }

            this.isPlaying = true;
            this.updateHUD(true);
            this.addLogMessage("Live camera feed STARTED.", "cmd-success");
        } catch (err) {
            this.addLogMessage("Camera access DENIED or failed: " + err.message, "cmd-fail");
            this.stop(); // Revert to fallback state
        }
    }

    stop() {
        // Stop camera streams
        if (this.stream) {
            this.stream.getTracks().forEach(track => track.stop());
            this.stream = null;
        }

        if (this.videoEl) {
            this.videoEl.pause();
            this.videoEl.srcObject = null;
            this.videoEl.style.display = 'none';
        }

        // Show and run the canvas telemetry fallback animation
        if (this.canvasEl) {
            this.canvasEl.style.display = 'block';
            this.startFallbackAnimation();
        }

        this.isPlaying = false;
        this.updateHUD(false);
        this.addLogMessage("Camera feed STOPPED.", "cmd-sent");
    }

    updateHUD(live) {
        if (!this.statusEl) return;
        if (live) {
            this.statusEl.className = "hud-indicator live";
            this.statusEl.innerText = "Cam: Live";
        } else {
            this.statusEl.className = "hud-indicator inactive";
            this.statusEl.innerText = "Cam: Standby";
        }
    }

    /* Falling Space Telemetry / Radar scan animation loop */
    startFallbackAnimation() {
        if (this.animFrameId) return;
        
        const render = () => {
            this.drawFallback();
            this.animFrameId = requestAnimationFrame(render);
        };
        render();
    }

    stopFallbackAnimation() {
        if (this.animFrameId) {
            cancelAnimationFrame(this.animFrameId);
            this.animFrameId = null;
        }
    }

    drawFallback() {
        if (!this.ctx || !this.canvasEl) return;
        const ctx = this.ctx;
        const w = this.canvasEl.width;
        const h = this.canvasEl.height;

        // Clear canvas with dark gray fade
        ctx.fillStyle = 'rgba(6, 9, 14, 0.2)';
        ctx.fillRect(0, 0, w, h);

        // Draw HUD grid
        ctx.strokeStyle = 'rgba(0, 240, 255, 0.05)';
        ctx.lineWidth = 1;
        const gridSize = 30;
        for (let x = 0; x < w; x += gridSize) {
            ctx.beginPath();
            ctx.moveTo(x, 0);
            ctx.lineTo(x, h);
            ctx.stroke();
        }
        for (let y = 0; y < h; y += gridSize) {
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(w, y);
            ctx.stroke();
        }

        // Draw crosshair at center
        const cx = w / 2;
        const cy = h / 2;
        ctx.strokeStyle = 'rgba(0, 240, 255, 0.25)';
        ctx.beginPath();
        ctx.arc(cx, cy, 40, 0, Math.PI * 2);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(cx - 60, cy);
        ctx.lineTo(cx + 60, cy);
        ctx.moveTo(cx, cy - 60);
        ctx.lineTo(cx, cy + 60);
        ctx.stroke();

        // Draw rotating radar line
        this.radarAngle += 0.02;
        ctx.strokeStyle = 'rgba(0, 240, 255, 0.4)';
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(
            cx + Math.cos(this.radarAngle) * 90,
            cy + Math.sin(this.radarAngle) * 90
        );
        ctx.stroke();

        // Draw moving scan line
        this.scanY += 1.5;
        if (this.scanY > h) this.scanY = 0;
        ctx.strokeStyle = 'rgba(0, 240, 255, 0.15)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, this.scanY);
        ctx.lineTo(w, this.scanY);
        ctx.stroke();

        // Draw stylized camera indicators
        ctx.fillStyle = '#94a3b8';
        ctx.font = '9px Orbitron, monospace';
        ctx.fillText("REC STANDBY", 15, 20);
        ctx.fillText("SYS: SECURE", 15, 32);

        // Fetch current telemetry stats for a real GCS overlay
        const telemetry = window.Telemetry && window.Telemetry.current;
        if (telemetry) {
            ctx.fillStyle = '#00f0ff';
            ctx.fillText(`ALT: ${telemetry.altitude.toFixed(1)} m`, w - 100, 20);
            ctx.fillText(`BAT: ${telemetry.battery.toFixed(2)} V`, w - 100, 32);
            ctx.fillText(`DES: ${telemetry.descentRate.toFixed(1)} m/s`, w - 100, 44);
            ctx.fillText(`GPS: ${telemetry.latitude.toFixed(4)}, ${telemetry.longitude.toFixed(4)}`, w - 150, h - 15);
        } else {
            ctx.fillStyle = '#94a3b8';
            ctx.fillText("ALT: ---", w - 80, 20);
            ctx.fillText("GPS: OFFLINE", w - 80, 32);
        }

        // Simulating artificial static noise
        ctx.fillStyle = 'rgba(0, 240, 255, 0.06)';
        for (let i = 0; i < 5; i++) {
            const rx = Math.random() * w;
            const ry = Math.random() * h;
            ctx.fillRect(rx, ry, 3, 3);
        }
    }

    addLogMessage(text, type = "normal") {
        if (window.Telemetry && window.Telemetry.logMessage) {
            window.Telemetry.logMessage(text, type);
        }
    }
}

// Export global camera manager
window.GCSVideo = new VideoManager();
