/**
 * Map Manager
 * Handles Leaflet.js map visualization, plotting telemetry GPS paths,
 * updating current coordinates, and automatic centering control.
 */
class MapManager {
    constructor() {
        this.map = null;
        this.marker = null;
        this.path = [];
        this.polyline = null;
        this.autoCenter = true;
        this.defaultCoords = [13.0827, 80.2707]; // Default Chennai / general location
        this.zoomLevel = 15;
    }

    init() {
        // Initialize map centered at default coordinates
        this.map = L.map('gps-map', {
            zoomControl: true,
            attributionControl: true
        }).setView(this.defaultCoords, this.zoomLevel);

        // Load modern CartoDB Dark Matter tile layer for cohesive dark UI styling
        L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
            attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>',
            subdomains: 'abcd',
            maxZoom: 20
        }).addTo(this.map);

        // Define a custom glowing icon for the CanSat marker
        const satIcon = L.divIcon({
            className: 'custom-div-icon',
            html: `
                <div style="
                    width: 14px;
                    height: 14px;
                    background-color: #00f0ff;
                    border: 2px solid #ffffff;
                    border-radius: 50%;
                    box-shadow: 0 0 10px #00f0ff;
                "></div>
            `,
            iconSize: [14, 14],
            iconAnchor: [7, 7]
        });

        // Initialize moving marker and path polyline
        this.marker = L.marker(this.defaultCoords, { icon: satIcon }).addTo(this.map);
        this.polyline = L.polyline([], {
            color: '#00f0ff',
            weight: 3,
            opacity: 0.8,
            shadowColor: 'rgba(0, 240, 255, 0.4)',
            shadowBlur: 5
        }).addTo(this.map);
        
        this.path = [];
    }

    update(lat, lng, isGpsAvailable) {
        if (!isGpsAvailable || isNaN(lat) || isNaN(lng) || lat === 0 || lng === 0) {
            return; // Skip update if coordinates are invalid
        }

        const newPos = [lat, lng];
        this.path.push(newPos);
        
        // Update marker and trajectory line
        this.marker.setLatLng(newPos);
        this.polyline.setLatLngs(this.path);

        // Auto-center view if requested
        if (this.autoCenter) {
            this.map.setView(newPos, this.map.getZoom());
        }
    }

    reset() {
        this.path = [];
        this.polyline.setLatLngs([]);
        this.marker.setLatLng(this.defaultCoords);
        this.map.setView(this.defaultCoords, this.zoomLevel);
    }

    toggleAutoCenter() {
        this.autoCenter = !this.autoCenter;
        return this.autoCenter;
    }
}

// Export map manager to global window object
window.GCSMap = new MapManager();
