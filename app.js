// Particle Universe - Interactive Physics Sandbox
class ParticleUniverse {
    constructor() {
        this.canvas = null;
        this.ctx = null;
        this.particles = [];
        this.maxParticles = 3000;
        this.mouse = { x: 0, y: 0, isDown: false, lastX: 0, lastY: 0 };
        this.tools = {
            current: 'brush',
            brushSize: 20,
            gravity: 0.2
        };
        this.particleTypes = {
            liquid: { color: '#00BFFF', behavior: 'fluid', gravity: 0.3, viscosity: 0.8 },
            fire: { color: '#FF4500', behavior: 'rising', gravity: -0.1, heat: 100, spreads: true },
            electric: { color: '#FFFF00', behavior: 'conductive', gravity: 0.1, arcs: true, energy: 150 },
            gravity: { color: '#9932CC', behavior: 'attractive', gravity: 0, attraction: 2.0, radius: 80 },
            explosive: { color: '#FF6347', behavior: 'unstable', gravity: 0.2, explosive: true, timer: 3000 },
            rainbow: { color: '#FF1493', behavior: 'colorShift', gravity: 0.15, hueShift: true },
            ice: { color: '#00CED1', behavior: 'freezing', gravity: 0.4, temperature: -50, freezes: true },
            plasma: { color: '#FF00FF', behavior: 'energetic', gravity: 0, energy: 200, repulsion: true }
        };
        this.currentParticleType = 'liquid';
        this.isPaused = false;
        this.animationId = null;
        this.lastTime = 0;
        this.fps = 60;
        this.fpsCounter = 0;
        this.lastFpsUpdate = 0;
        this.spatialGrid = {};
        this.gridSize = 50;
        this.effects = [];
        this.cursor = null;
        this.isStarted = false;
    }

    init() {
        this.setupCanvas();
        this.setupEventListeners();
        this.createCursor();
        this.showWelcome();
    }

    setupCanvas() {
        this.canvas = document.getElementById('particleCanvas');
        this.ctx = this.canvas.getContext('2d');
        this.resizeCanvas();
        
        // Set canvas properties for better rendering
        this.ctx.lineCap = 'round';
        this.ctx.lineJoin = 'round';
        
        window.addEventListener('resize', () => this.resizeCanvas());
    }

    resizeCanvas() {
        this.canvas.width = window.innerWidth;
        this.canvas.height = window.innerHeight;
    }

    createCursor() {
        this.cursor = document.createElement('div');
        this.cursor.className = 'cursor brush';
        document.body.appendChild(this.cursor);
    }

    setupEventListeners() {
        // Wait for DOM to be fully loaded
        document.addEventListener('DOMContentLoaded', () => {
            this.bindUIEvents();
        });
        
        // If already loaded, bind immediately
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', () => this.bindUIEvents());
        } else {
            this.bindUIEvents();
        }
    }

    bindUIEvents() {
        // Start button - Critical fix
        const startBtn = document.getElementById('startBtn');
        if (startBtn) {
            startBtn.addEventListener('click', (e) => {
                e.preventDefault();
                console.log('Start button clicked!');
                this.start();
            });
        }

        // Mouse/Touch events
        this.canvas.addEventListener('mousedown', (e) => this.onMouseDown(e));
        this.canvas.addEventListener('mousemove', (e) => this.onMouseMove(e));
        this.canvas.addEventListener('mouseup', (e) => this.onMouseUp(e));
        this.canvas.addEventListener('touchstart', (e) => this.onTouchStart(e), { passive: false });
        this.canvas.addEventListener('touchmove', (e) => this.onTouchMove(e), { passive: false });
        this.canvas.addEventListener('touchend', (e) => this.onTouchEnd(e), { passive: false });

        // Prevent context menu
        this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());

        // UI Controls
        document.querySelectorAll('.type-btn').forEach(btn => {
            btn.addEventListener('click', () => this.selectParticleType(btn.dataset.type));
        });

        document.querySelectorAll('.tool-btn').forEach(btn => {
            btn.addEventListener('click', () => this.selectTool(btn.dataset.tool));
        });

        // Sliders
        const brushSizeSlider = document.getElementById('brushSize');
        const gravitySlider = document.getElementById('gravity');
        
        if (brushSizeSlider) {
            brushSizeSlider.addEventListener('input', (e) => {
                this.tools.brushSize = parseInt(e.target.value);
                const valueSpan = document.getElementById('brushSizeValue');
                if (valueSpan) valueSpan.textContent = e.target.value;
            });
        }

        if (gravitySlider) {
            gravitySlider.addEventListener('input', (e) => {
                this.tools.gravity = parseFloat(e.target.value) / 10;
                const valueSpan = document.getElementById('gravityValue');
                if (valueSpan) valueSpan.textContent = (parseFloat(e.target.value) / 10).toFixed(1);
            });
        }

        // Control buttons
        const pauseBtn = document.getElementById('pauseBtn');
        const clearBtn = document.getElementById('clearBtn');
        
        if (pauseBtn) {
            pauseBtn.addEventListener('click', () => this.togglePause());
        }
        
        if (clearBtn) {
            clearBtn.addEventListener('click', () => this.clearAll());
        }

        // Keyboard shortcuts
        document.addEventListener('keydown', (e) => this.onKeyDown(e));

        // Mouse tracking for cursor
        document.addEventListener('mousemove', (e) => this.updateCursor(e));
    }

    showWelcome() {
        const welcomeEl = document.getElementById('welcome');
        if (welcomeEl) {
            welcomeEl.classList.remove('hidden');
            welcomeEl.style.display = 'flex'; // Ensure it's visible
        }
    }

    start() {
        console.log('Starting Particle Universe...');
        
        const welcomeEl = document.getElementById('welcome');
        if (welcomeEl) {
            welcomeEl.classList.add('hidden');
            welcomeEl.style.display = 'none';
        }
        
        this.isStarted = true;
        this.gameLoop();
        
        // Start performance monitoring
        this.lastFpsUpdate = Date.now();
    }

    onMouseDown(e) {
        if (!this.isStarted) return;
        this.mouse.isDown = true;
        this.updateMousePosition(e);
        this.onInteract();
    }

    onMouseMove(e) {
        if (!this.isStarted) return;
        this.updateMousePosition(e);
        if (this.mouse.isDown) {
            this.onInteract();
        }
    }

    onMouseUp(e) {
        if (!this.isStarted) return;
        this.mouse.isDown = false;
    }

    onTouchStart(e) {
        if (!this.isStarted) return;
        e.preventDefault();
        const touch = e.touches[0];
        this.mouse.isDown = true;
        this.updateMousePosition(touch);
        this.onInteract();
    }

    onTouchMove(e) {
        if (!this.isStarted) return;
        e.preventDefault();
        const touch = e.touches[0];
        this.updateMousePosition(touch);
        this.onInteract();
    }

    onTouchEnd(e) {
        if (!this.isStarted) return;
        e.preventDefault();
        this.mouse.isDown = false;
    }

    updateMousePosition(e) {
        const rect = this.canvas.getBoundingClientRect();
        this.mouse.lastX = this.mouse.x;
        this.mouse.lastY = this.mouse.y;
        this.mouse.x = e.clientX - rect.left;
        this.mouse.y = e.clientY - rect.top;
    }

    updateCursor(e) {
        if (!this.cursor) return;
        this.cursor.style.left = (e.clientX - 10) + 'px';
        this.cursor.style.top = (e.clientY - 10) + 'px';
        
        // Update cursor size based on brush size
        const size = this.tools.current === 'brush' ? this.tools.brushSize / 2 : 20;
        this.cursor.style.width = size + 'px';
        this.cursor.style.height = size + 'px';
    }

    onInteract() {
        if (this.isPaused) return;

        switch (this.tools.current) {
            case 'brush':
                this.createParticles();
                break;
            case 'gravity':
                this.createGravityWell();
                break;
            case 'spark':
                this.createElectricArc();
                break;
            case 'tornado':
                this.createTornado();
                break;
            case 'eraser':
                this.eraseParticles();
                break;
            case 'explode':
                this.createExplosion();
                break;
            case 'freeze':
                this.freezeParticles();
                break;
            case 'heat':
                this.heatParticles();
                break;
        }
    }

    createParticles() {
        const particleCount = Math.max(2, Math.floor(this.tools.brushSize / 8));
        
        for (let i = 0; i < particleCount; i++) {
            if (this.particles.length >= this.maxParticles) break;
            
            const angle = Math.random() * Math.PI * 2;
            const distance = Math.random() * this.tools.brushSize / 2;
            const x = this.mouse.x + Math.cos(angle) * distance;
            const y = this.mouse.y + Math.sin(angle) * distance;
            
            // Add velocity based on mouse movement
            const vx = (this.mouse.x - this.mouse.lastX) * 0.2 + (Math.random() - 0.5) * 3;
            const vy = (this.mouse.y - this.mouse.lastY) * 0.2 + (Math.random() - 0.5) * 3;
            
            this.particles.push(new Particle(x, y, this.currentParticleType, this.particleTypes[this.currentParticleType], vx, vy));
        }
    }

    createGravityWell() {
        this.effects.push({
            type: 'gravity',
            x: this.mouse.x,
            y: this.mouse.y,
            strength: 8,
            radius: 120,
            life: 90
        });
    }

    createElectricArc() {
        const nearbyParticles = this.particles.filter(p => {
            const dx = p.x - this.mouse.x;
            const dy = p.y - this.mouse.y;
            return Math.sqrt(dx * dx + dy * dy) < 200;
        });

        nearbyParticles.slice(0, 5).forEach(particle => {
            this.effects.push({
                type: 'arc',
                x1: this.mouse.x,
                y1: this.mouse.y,
                x2: particle.x,
                y2: particle.y,
                life: 30,
                intensity: Math.random() * 0.8 + 0.4
            });
            
            particle.energy = Math.min(particle.energy + 80, 300);
            particle.vx += (Math.random() - 0.5) * 8;
            particle.vy += (Math.random() - 0.5) * 8;
        });
    }

    createTornado() {
        const nearbyParticles = this.particles.filter(p => {
            const dx = p.x - this.mouse.x;
            const dy = p.y - this.mouse.y;
            return Math.sqrt(dx * dx + dy * dy) < 100;
        });

        nearbyParticles.forEach(particle => {
            const dx = particle.x - this.mouse.x;
            const dy = particle.y - this.mouse.y;
            const angle = Math.atan2(dy, dx) + Math.PI / 2;
            const distance = Math.sqrt(dx * dx + dy * dy);
            const force = (100 - distance) / 100 * 5;
            
            particle.vx += Math.cos(angle) * force;
            particle.vy += Math.sin(angle) * force;
        });
    }

    eraseParticles() {
        const eraseRadius = this.tools.brushSize;
        this.particles = this.particles.filter(particle => {
            const dx = particle.x - this.mouse.x;
            const dy = particle.y - this.mouse.y;
            const distance = Math.sqrt(dx * dx + dy * dy);
            return distance > eraseRadius;
        });
    }

    createExplosion() {
        const explosionForce = 20;
        const explosionRadius = 150;
        
        this.effects.push({
            type: 'explosion',
            x: this.mouse.x,
            y: this.mouse.y,
            radius: 0,
            maxRadius: explosionRadius,
            life: 45
        });

        this.particles.forEach(particle => {
            const dx = particle.x - this.mouse.x;
            const dy = particle.y - this.mouse.y;
            const distance = Math.sqrt(dx * dx + dy * dy);
            
            if (distance < explosionRadius && distance > 0) {
                const force = explosionForce * (1 - distance / explosionRadius);
                particle.vx += (dx / distance) * force;
                particle.vy += (dy / distance) * force;
                particle.energy += force * 15;
            }
        });
    }

    freezeParticles() {
        this.particles.forEach(particle => {
            const dx = particle.x - this.mouse.x;
            const dy = particle.y - this.mouse.y;
            const distance = Math.sqrt(dx * dx + dy * dy);
            
            if (distance < this.tools.brushSize) {
                particle.vx *= 0.3;
                particle.vy *= 0.3;
                particle.temperature = Math.max(particle.temperature - 30, -100);
            }
        });
    }

    heatParticles() {
        this.particles.forEach(particle => {
            const dx = particle.x - this.mouse.x;
            const dy = particle.y - this.mouse.y;
            const distance = Math.sqrt(dx * dx + dy * dy);
            
            if (distance < this.tools.brushSize) {
                particle.vx += (Math.random() - 0.5) * 4;
                particle.vy += (Math.random() - 0.5) * 4;
                particle.temperature = Math.min(particle.temperature + 30, 300);
                particle.energy += 50;
            }
        });
    }

    selectParticleType(type) {
        this.currentParticleType = type;
        
        // Update UI
        document.querySelectorAll('.type-btn').forEach(btn => btn.classList.remove('active'));
        const typeBtn = document.querySelector(`[data-type="${type}"]`);
        if (typeBtn) typeBtn.classList.add('active');
    }

    selectTool(tool) {
        this.tools.current = tool;
        
        // Update UI
        document.querySelectorAll('.tool-btn').forEach(btn => btn.classList.remove('active'));
        const toolBtn = document.querySelector(`[data-tool="${tool}"]`);
        if (toolBtn) toolBtn.classList.add('active');
        
        // Update cursor
        if (this.cursor) {
            this.cursor.className = `cursor ${tool}`;
        }
    }

    onKeyDown(e) {
        if (!this.isStarted) {
            if (e.code === 'Space' || e.code === 'Enter') {
                e.preventDefault();
                this.start();
            }
            return;
        }

        const key = e.key;
        
        switch (key) {
            case ' ':
                e.preventDefault();
                this.togglePause();
                break;
            case '1': this.selectTool('brush'); break;
            case '2': this.selectTool('gravity'); break;
            case '3': this.selectTool('spark'); break;
            case '4': this.selectTool('tornado'); break;
            case '5': this.selectTool('eraser'); break;
            case '6': this.selectTool('explode'); break;
            case '7': this.selectTool('freeze'); break;
            case '8': this.selectTool('heat'); break;
            case 'c':
            case 'C':
                this.clearAll();
                break;
        }
    }

    togglePause() {
        this.isPaused = !this.isPaused;
        const btn = document.getElementById('pauseBtn');
        if (btn) {
            btn.textContent = this.isPaused ? 'Resume' : 'Pause';
        }
        
        if (!this.isPaused && !this.animationId) {
            this.gameLoop();
        }
    }

    clearAll() {
        this.particles = [];
        this.effects = [];
    }

    gameLoop(currentTime = 0) {
        if (!this.isStarted) return;
        
        if (this.isPaused) {
            this.animationId = null;
            return;
        }

        const deltaTime = currentTime - this.lastTime;
        this.lastTime = currentTime;

        this.update(deltaTime);
        this.render();
        this.updateFPS();

        this.animationId = requestAnimationFrame((time) => this.gameLoop(time));
    }

    update(deltaTime) {
        // Update particles
        for (let i = this.particles.length - 1; i >= 0; i--) {
            const particle = this.particles[i];
            particle.update(deltaTime, this.particles, this.tools.gravity, this.canvas.width, this.canvas.height);
            
            // Remove dead particles
            if (particle.life <= 0 || particle.x < -100 || particle.x > this.canvas.width + 100 || 
                particle.y < -100 || particle.y > this.canvas.height + 100) {
                this.particles.splice(i, 1);
            }
        }

        // Update effects
        this.effects = this.effects.filter(effect => {
            effect.life--;
            
            if (effect.type === 'gravity') {
                this.particles.forEach(particle => {
                    const dx = particle.x - effect.x;
                    const dy = particle.y - effect.y;
                    const distance = Math.sqrt(dx * dx + dy * dy);
                    
                    if (distance < effect.radius && distance > 5) {
                        const force = effect.strength / (distance * 0.05);
                        particle.vx -= (dx / distance) * force * 0.1;
                        particle.vy -= (dy / distance) * force * 0.1;
                    }
                });
            } else if (effect.type === 'explosion') {
                effect.radius = Math.min(effect.radius + 3, effect.maxRadius);
            }
            
            return effect.life > 0;
        });

        // Particle interactions
        this.handleParticleInteractions();
    }

    handleParticleInteractions() {
        // Simple collision detection for performance
        for (let i = 0; i < this.particles.length; i++) {
            for (let j = i + 1; j < this.particles.length; j++) {
                const p1 = this.particles[i];
                const p2 = this.particles[j];
                
                const dx = p2.x - p1.x;
                const dy = p2.y - p1.y;
                const distance = Math.sqrt(dx * dx + dy * dy);
                
                if (distance < 15 && distance > 0) {
                    this.handleCollision(p1, p2, dx, dy, distance);
                }
            }
        }
    }

    handleCollision(p1, p2, dx, dy, distance) {
        // Simple separation
        const overlap = 15 - distance;
        const separationX = (dx / distance) * overlap * 0.5;
        const separationY = (dy / distance) * overlap * 0.5;
        
        p1.x -= separationX;
        p1.y -= separationY;
        p2.x += separationX;
        p2.y += separationY;

        // Velocity exchange with damping
        const relativeVx = p2.vx - p1.vx;
        const relativeVy = p2.vy - p1.vy;
        const normalVelocity = (relativeVx * dx + relativeVy * dy) / distance;
        
        if (normalVelocity > 0) return;
        
        const restitution = 0.7;
        const impulse = 2 * normalVelocity / 2 * restitution;
        
        p1.vx += impulse * dx / distance * 0.5;
        p1.vy += impulse * dy / distance * 0.5;
        p2.vx -= impulse * dx / distance * 0.5;
        p2.vy -= impulse * dy / distance * 0.5;

        // Special interactions
        if (p1.type === 'fire' && p2.type === 'ice') {
            p1.life *= 0.95;
            p2.temperature += 15;
        }
        
        if ((p1.type === 'electric' || p2.type === 'electric') && distance < 10) {
            this.effects.push({
                type: 'arc',
                x1: p1.x,
                y1: p1.y,
                x2: p2.x,
                y2: p2.y,
                life: 8,
                intensity: 0.4
            });
        }
    }

    render() {
        // Clear canvas with fade effect for trails
        this.ctx.fillStyle = 'rgba(15, 20, 25, 0.15)';
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

        // Render effects first
        this.effects.forEach(effect => this.renderEffect(effect));

        // Render particles with glow
        this.particles.forEach(particle => particle.render(this.ctx));
    }

    renderEffect(effect) {
        this.ctx.save();
        
        switch (effect.type) {
            case 'arc':
                this.ctx.globalCompositeOperation = 'lighter';
                this.ctx.strokeStyle = `rgba(255, 255, 100, ${effect.intensity})`;
                this.ctx.lineWidth = 3 + Math.random() * 3;
                this.ctx.shadowColor = '#FFFF00';
                this.ctx.shadowBlur = 10;
                
                this.ctx.beginPath();
                this.ctx.moveTo(effect.x1, effect.y1);
                
                // Create zigzag lightning effect
                const segments = 6;
                for (let i = 1; i <= segments; i++) {
                    const t = i / segments;
                    const x = effect.x1 + (effect.x2 - effect.x1) * t;
                    const y = effect.y1 + (effect.y2 - effect.y1) * t;
                    const offset = (Math.random() - 0.5) * 25;
                    
                    this.ctx.lineTo(x + offset, y + offset);
                }
                
                this.ctx.stroke();
                break;
                
            case 'explosion':
                const alpha = Math.max(0, 1 - effect.radius / effect.maxRadius);
                this.ctx.globalCompositeOperation = 'lighter';
                this.ctx.strokeStyle = `rgba(255, 150, 50, ${alpha})`;
                this.ctx.lineWidth = 4;
                this.ctx.shadowColor = '#FF6600';
                this.ctx.shadowBlur = 15;
                
                this.ctx.beginPath();
                this.ctx.arc(effect.x, effect.y, effect.radius, 0, Math.PI * 2);
                this.ctx.stroke();
                
                // Inner ring
                if (effect.radius > 20) {
                    this.ctx.strokeStyle = `rgba(255, 200, 100, ${alpha * 0.5})`;
                    this.ctx.lineWidth = 2;
                    this.ctx.beginPath();
                    this.ctx.arc(effect.x, effect.y, effect.radius * 0.6, 0, Math.PI * 2);
                    this.ctx.stroke();
                }
                break;
        }
        
        this.ctx.restore();
    }

    updateFPS() {
        this.fpsCounter++;
        const now = Date.now();
        
        if (now - this.lastFpsUpdate > 1000) {
            this.fps = this.fpsCounter;
            this.fpsCounter = 0;
            this.lastFpsUpdate = now;
            
            const fpsDisplay = document.getElementById('fpsDisplay');
            const particleCount = document.getElementById('particleCount');
            
            if (fpsDisplay) fpsDisplay.textContent = this.fps;
            if (particleCount) particleCount.textContent = this.particles.length;
        }
    }
}

// Enhanced Particle Class
class Particle {
    constructor(x, y, type, typeData, vx = 0, vy = 0) {
        this.x = x;
        this.y = y;
        this.vx = vx;
        this.vy = vy;
        this.type = type;
        this.typeData = typeData;
        this.life = 1;
        this.maxLife = 1;
        this.age = 0;
        this.size = Math.random() * 2 + 3;
        this.color = typeData.color;
        this.temperature = 20;
        this.energy = 50;
        this.hue = 0;
        
        // Type-specific initialization
        switch (type) {
            case 'fire':
                this.life = 0.9 + Math.random() * 0.3;
                this.temperature = 120;
                this.size = Math.random() * 3 + 4;
                break;
            case 'electric':
                this.energy = 180;
                this.size = Math.random() * 2 + 2;
                break;
            case 'rainbow':
                this.hue = Math.random() * 360;
                break;
            case 'explosive':
                this.timer = typeData.timer + Math.random() * 1500;
                break;
            case 'plasma':
                this.energy = 250;
                this.size = Math.random() * 4 + 3;
                break;
        }
        
        this.maxLife = this.life;
    }

    update(deltaTime, allParticles, globalGravity, canvasWidth, canvasHeight) {
        this.age += deltaTime;
        
        // Apply gravity
        this.vy += (this.typeData.gravity + globalGravity) * 0.8;
        
        // Type-specific behaviors
        switch (this.type) {
            case 'fire':
                this.vy -= 0.3;
                this.life -= 0.006;
                this.temperature -= 0.8;
                this.vx += (Math.random() - 0.5) * 0.8;
                this.vy += (Math.random() - 0.5) * 0.3;
                break;
                
            case 'liquid':
                this.vy += 0.4;
                this.vx *= 0.99;
                this.vy *= 0.99;
                break;
                
            case 'electric':
                if (Math.random() < 0.15) {
                    this.vx += (Math.random() - 0.5) * 3;
                    this.vy += (Math.random() - 0.5) * 3;
                }
                this.energy *= 0.995;
                break;
                
            case 'rainbow':
                this.hue += 3;
                if (this.hue > 360) this.hue = 0;
                this.color = `hsl(${this.hue}, 100%, 60%)`;
                break;
                
            case 'explosive':
                this.timer -= deltaTime;
                if (this.timer <= 0) {
                    this.explode(allParticles);
                    this.life = 0;
                }
                break;
                
            case 'ice':
                this.vx *= 0.97;
                this.vy *= 0.97;
                this.temperature -= 1.5;
                break;
                
            case 'plasma':
                this.energy *= 0.998;
                if (Math.random() < 0.08) {
                    this.vx += (Math.random() - 0.5) * 4;
                    this.vy += (Math.random() - 0.5) * 4;
                }
                break;
        }

        // Update position
        this.x += this.vx;
        this.y += this.vy;
        
        // Boundary collisions with energy loss
        if (this.x <= this.size) {
            this.x = this.size;
            this.vx = Math.abs(this.vx) * 0.7;
        } else if (this.x >= canvasWidth - this.size) {
            this.x = canvasWidth - this.size;
            this.vx = -Math.abs(this.vx) * 0.7;
        }
        
        if (this.y <= this.size) {
            this.y = this.size;
            this.vy = Math.abs(this.vy) * 0.7;
        } else if (this.y >= canvasHeight - this.size) {
            this.y = canvasHeight - this.size;
            this.vy = -Math.abs(this.vy) * 0.7;
        }
        
        // Apply air resistance
        this.vx *= 0.9995;
        this.vy *= 0.9995;
    }

    explode(allParticles) {
        const explosionRadius = 80;
        const explosionForce = 12;
        
        allParticles.forEach(particle => {
            if (particle === this) return;
            
            const dx = particle.x - this.x;
            const dy = particle.y - this.y;
            const distance = Math.sqrt(dx * dx + dy * dy);
            
            if (distance < explosionRadius && distance > 0) {
                const force = explosionForce * (1 - distance / explosionRadius);
                particle.vx += (dx / distance) * force;
                particle.vy += (dy / distance) * force;
                particle.energy += force * 8;
            }
        });
    }

    render(ctx) {
        const alpha = Math.min(1, this.life / this.maxLife);
        if (alpha <= 0) return;
        
        ctx.save();
        
        // Enhanced glow effect
        const glowSize = this.size + Math.min(this.energy * 0.05, 15);
        const gradient = ctx.createRadialGradient(this.x, this.y, 0, this.x, this.y, glowSize);
        
        // Type-specific rendering with enhanced glow
        let coreColor, glowColor;
        
        switch (this.type) {
            case 'fire':
                const fireIntensity = Math.min(this.temperature / 100, 1);
                coreColor = `rgba(255, ${Math.floor(69 + fireIntensity * 100)}, 0, ${alpha})`;
                glowColor = `rgba(255, ${Math.floor(69 + fireIntensity * 50)}, 0, ${alpha * 0.3})`;
                gradient.addColorStop(0, coreColor);
                gradient.addColorStop(0.4, `rgba(255, 100, 0, ${alpha * 0.6})`);
                gradient.addColorStop(1, 'rgba(255, 0, 0, 0)');
                break;
                
            case 'electric':
                const electricIntensity = Math.min(this.energy / 200, 1);
                coreColor = `rgba(255, 255, ${Math.floor(100 + electricIntensity * 155)}, ${alpha})`;
                gradient.addColorStop(0, coreColor);
                gradient.addColorStop(0.3, `rgba(255, 255, 150, ${alpha * 0.7})`);
                gradient.addColorStop(1, 'rgba(255, 255, 0, 0)');
                
                // Add electric shimmer
                ctx.shadowColor = '#FFFF00';
                ctx.shadowBlur = 8 + Math.random() * 4;
                break;
                
            case 'ice':
                coreColor = `rgba(0, 206, 209, ${alpha})`;
                gradient.addColorStop(0, coreColor);
                gradient.addColorStop(0.5, `rgba(173, 216, 230, ${alpha * 0.6})`);
                gradient.addColorStop(1, 'rgba(135, 206, 235, 0)');
                break;
                
            case 'plasma':
                const plasmaIntensity = Math.min(this.energy / 300, 1);
                coreColor = `rgba(255, ${Math.floor(plasmaIntensity * 100)}, 255, ${alpha})`;
                gradient.addColorStop(0, coreColor);
                gradient.addColorStop(0.4, `rgba(255, 0, 255, ${alpha * 0.8})`);
                gradient.addColorStop(1, 'rgba(128, 0, 128, 0)');
                
                ctx.shadowColor = '#FF00FF';
                ctx.shadowBlur = 6 + Math.random() * 3;
                break;
                
            default:
                const rgb = this.hexToRgb(this.color);
                coreColor = `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${alpha})`;
                gradient.addColorStop(0, coreColor);
                gradient.addColorStop(0.5, `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${alpha * 0.5})`);
                gradient.addColorStop(1, `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0)`);
                break;
        }
        
        // Render glow
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.arc(this.x, this.y, glowSize, 0, Math.PI * 2);
        ctx.fill();
        
        // Render core
        ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = this.color;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.restore();
    }

    hexToRgb(hex) {
        const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
        return result ? {
            r: parseInt(result[1], 16),
            g: parseInt(result[2], 16),
            b: parseInt(result[3], 16)
        } : { r: 255, g: 255, b: 255 };
    }
}

// Initialize when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    window.particleUniverse = new ParticleUniverse();
    window.particleUniverse.init();
});

// Fallback initialization
window.addEventListener('load', () => {
    if (!window.particleUniverse) {
        window.particleUniverse = new ParticleUniverse();
        window.particleUniverse.init();
    }
});