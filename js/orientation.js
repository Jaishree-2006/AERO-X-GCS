/**
 * Orientation Manager
 * Initializes a Three.js scene, camera, and renderer.
 * Builds a custom 3D model of a CubeSat (chassis, solar wings, antennae).
 * Updates rotation (Roll, Pitch, Yaw) in real time based on telemetry.
 */
class OrientationManager {
    constructor() {
        this.scene = null;
        this.camera = null;
        this.renderer = null;
        this.controls = null;
        this.cubeSat = null; // Group containing the CubeSat mesh elements
        
        // Element IDs for readout updates
        this.rollValEl = null;
        this.pitchValEl = null;
        this.yawValEl = null;
    }

    init() {
        const container = document.getElementById('canvas-3d');
        if (!container) return;

        // Get container dimensions
        const width = container.clientWidth;
        const height = container.clientHeight;

        // 1. Scene
        this.scene = new THREE.Scene();
        // Space grid background color
        this.scene.background = new THREE.Color(0x06090e);
        this.scene.fog = new THREE.FogExp2(0x06090e, 0.05);

        // 2. Camera
        this.camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
        this.camera.position.set(4, 3, 5);

        // 3. Renderer
        this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
        this.renderer.setSize(width, height);
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        this.renderer.shadowMap.enabled = true;
        container.appendChild(this.renderer.domElement);

        // 4. Lights
        const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
        this.scene.add(ambientLight);

        const dirLight1 = new THREE.DirectionalLight(0x00f0ff, 0.8);
        dirLight1.position.set(5, 5, 5);
        this.scene.add(dirLight1);

        const dirLight2 = new THREE.DirectionalLight(0xffaa00, 0.5);
        dirLight2.position.set(-5, -3, -5);
        this.scene.add(dirLight2);

        // 5. Grid Helper and Orbit Controls
        const gridHelper = new THREE.GridHelper(12, 12, 0x00f0ff, 0x1e293b);
        gridHelper.position.y = -2;
        this.scene.add(gridHelper);

        // 6. Build the CubeSat Model
        this.cubeSat = new THREE.Group();
        this.buildCubeSat();
        this.scene.add(this.cubeSat);

        // Axes helper inside the CubeSat (X: Red, Y: Green, Z: Blue)
        const axesHelper = new THREE.AxesHelper(1.8);
        this.cubeSat.add(axesHelper);

        // 7. Initialize Orbit Controls
        // Checking if OrbitControls is loaded from CDN.
        if (THREE.OrbitControls) {
            this.controls = new THREE.OrbitControls(this.camera, this.renderer.domElement);
            this.controls.enableDamping = true;
            this.controls.dampingFactor = 0.05;
            this.controls.maxDistance = 15;
            this.controls.minDistance = 2;
        }

        // Cache elements for numeric display updates
        this.rollValEl = document.getElementById('orient-roll-val');
        this.pitchValEl = document.getElementById('orient-pitch-val');
        this.yawValEl = document.getElementById('orient-yaw-val');

        // Bind resize event
        window.addEventListener('resize', () => this.onWindowResize());

        // Start animation loop
        this.animate();
    }

    buildCubeSat() {
        // Materials
        const metalMaterial = new THREE.MeshStandardMaterial({
            color: 0x1e293b,
            metalness: 0.9,
            roughness: 0.2,
            flatShading: true
        });

        const solarPanelMaterial = new THREE.MeshStandardMaterial({
            color: 0x001133,
            emissive: 0x002266,
            metalness: 0.5,
            roughness: 0.1,
            side: THREE.DoubleSide
        });

        const frameMaterial = new THREE.MeshStandardMaterial({
            color: 0x00f0ff,
            emissive: 0x002244,
            metalness: 0.9,
            roughness: 0.1
        });

        const antennaMaterial = new THREE.MeshStandardMaterial({
            color: 0xe2e8f0,
            metalness: 1.0,
            roughness: 0.1
        });

        // 1. Chassis Body (Main 1U/2U CubeSat box)
        const bodyGeo = new THREE.BoxGeometry(1.0, 1.6, 1.0);
        const bodyMesh = new THREE.Mesh(bodyGeo, metalMaterial);
        this.cubeSat.add(bodyMesh);

        // Add glowing neon borders around the main body (wireframe frame look)
        const frameGeo = new THREE.BoxGeometry(1.04, 1.64, 1.04);
        const edges = new THREE.EdgesGeometry(frameGeo);
        const lineMat = new THREE.LineBasicMaterial({ color: 0x00f0ff, linewidth: 2 });
        const wireframe = new THREE.LineSegments(edges, lineMat);
        this.cubeSat.add(wireframe);

        // 2. Solar Wings (Deployable solar array)
        // Wing Left
        const wingGeo = new THREE.BoxGeometry(0.04, 1.4, 0.8);
        const wingL = new THREE.Mesh(wingGeo, solarPanelMaterial);
        wingL.position.set(-0.52 - 0.4, 0, 0);
        this.cubeSat.add(wingL);

        // Wing Left support arm
        const armGeo = new THREE.BoxGeometry(0.4, 0.1, 0.1);
        const armL = new THREE.Mesh(armGeo, frameMaterial);
        armL.position.set(-0.52 - 0.2, 0, 0);
        this.cubeSat.add(armL);

        // Wing Right
        const wingR = new THREE.Mesh(wingGeo, solarPanelMaterial);
        wingR.position.set(0.52 + 0.4, 0, 0);
        this.cubeSat.add(wingR);

        // Wing Right support arm
        const armR = new THREE.Mesh(armGeo, frameMaterial);
        armR.position.set(0.52 + 0.2, 0, 0);
        this.cubeSat.add(armR);

        // 3. Antenna Rods (Communication links)
        const rodGeo = new THREE.CylinderGeometry(0.02, 0.02, 0.8, 8);
        const rod = new THREE.Mesh(rodGeo, antennaMaterial);
        rod.position.set(0.2, 0.8 + 0.4, 0.2); // offset at top face
        this.cubeSat.add(rod);

        // Helper cylinder on top
        const capGeo = new THREE.CylinderGeometry(0.05, 0.05, 0.05, 8);
        const cap = new THREE.Mesh(capGeo, frameMaterial);
        cap.position.set(0.2, 0.8 + 0.8, 0.2);
        this.cubeSat.add(cap);

        // Secondary deployment antenna
        const rodGeo2 = new THREE.CylinderGeometry(0.015, 0.015, 0.5, 8);
        const rod2 = new THREE.Mesh(rodGeo2, antennaMaterial);
        rod2.position.set(-0.2, 0.8 + 0.25, -0.2);
        this.cubeSat.add(rod2);
    }

    update(roll, pitch, yaw) {
        if (!this.cubeSat) return;

        // Convert telemetry degree values to radians
        const rRad = (roll * Math.PI) / 180;
        const pRad = (pitch * Math.PI) / 180;
        const yRad = (yaw * Math.PI) / 180;

        // Apply rotation. Three.js default order is XYZ, we use standard mapping:
        // Pitch -> rotation around X axis
        // Yaw   -> rotation around Y axis
        // Roll  -> rotation around Z axis
        this.cubeSat.rotation.set(pRad, yRad, rRad);

        // Update HTML interface numbers
        if (this.rollValEl) this.rollValEl.innerText = roll.toFixed(1) + '°';
        if (this.pitchValEl) this.pitchValEl.innerText = pitch.toFixed(1) + '°';
        if (this.yawValEl) this.yawValEl.innerText = yaw.toFixed(1) + '°';
    }

    onWindowResize() {
        const container = document.getElementById('canvas-3d');
        if (!container || !this.camera || !this.renderer) return;

        const width = container.clientWidth;
        const height = container.clientHeight;

        this.camera.aspect = width / height;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(width, height);
    }

    animate() {
        requestAnimationFrame(() => this.animate());

        // Update orbit controls damping
        if (this.controls) {
            this.controls.update();
        }

        // Render scene
        if (this.renderer && this.scene && this.camera) {
            this.renderer.render(this.scene, this.camera);
        }
    }
}

// Export orientation manager globally
window.GCSOrientation = new OrientationManager();
