// Simulación de Bión Simplex
// Características:
// 1. Boca
// 2. Bolsa digestiva
// 3. Cámara de Energía
// 4. Tubos de Distribución
// 5. Músculo Contráctil
// 6. Sensor Químico
// 7. Centro de Decisión
// 8. Pared Corporal
// 9. Bolsa de Reserva
// 10. Sistema Reproductivo por División

const CONFIG = {
    GRID_W: 100,  // Grid lógico
    GRID_H: 100,
    MAX_AGE: 1500, // Vida límite natural
    CAPACIDAD_PROCESO: 0.2, // Max glucosa rota por tick
    FACTOR_ENERGIA: 2.5,  // ATP por unidad de glucosa
    CREATURE_SPEED: 0.5,
    COSTO_MOVIMIENTO: 0.1,
    GASTO_BASAL: 0.05,
    UMBRAL_REPRODUCCION: 30, // Glucosa de reserva
    COSTO_DIVISION: 20, // Energía para división
    START_POPULATION: 10, // Iniciales
    GLUCOSE_BLOBS: 15,
    INDIVIDUAL_MODE: false,
    MUTATION_RATE: 10, // % de probabilidad de mutación
    BACTERIA_SIZE: 1.0 // Tamaño visual
};

const MARKER_COLORS = ['#ef4444', '#3b82f6', '#f59e0b', '#8b5cf6', '#ec4899', '#14b8a6', '#f97316'];

// 20 Clanes Predefinidos y Colores Estables
const PREDEFINED_CLANS = [
    { name: "Aurelius", h: 0, s: 75, l: 60 },
    { name: "Borgia", h: 18, s: 80, l: 60 },
    { name: "Corvus", h: 36, s: 80, l: 55 },
    { name: "Darius", h: 54, s: 85, l: 50 },
    { name: "Elysium", h: 72, s: 80, l: 50 },
    { name: "Fenrir", h: 90, s: 75, l: 50 },
    { name: "Galen", h: 108, s: 70, l: 50 },
    { name: "Helios", h: 126, s: 70, l: 50 },
    { name: "Icarus", h: 144, s: 70, l: 50 },
    { name: "Juno", h: 162, s: 70, l: 50 },
    { name: "Kael", h: 180, s: 75, l: 55 },
    { name: "Leonidas", h: 198, s: 80, l: 60 },
    { name: "Morpheus", h: 216, s: 85, l: 65 },
    { name: "Nova", h: 234, s: 80, l: 65 },
    { name: "Orion", h: 252, s: 75, l: 65 },
    { name: "Pandora", h: 270, s: 70, l: 65 },
    { name: "Quinn", h: 288, s: 75, l: 65 },
    { name: "Raven", h: 306, s: 80, l: 65 },
    { name: "Sirius", h: 324, s: 80, l: 60 },
    { name: "Tiberius", h: 342, s: 80, l: 60 }
];

let CLAN_COLOR_MODE = false;
const clanColorCache = {};

function getClanColor(surname) {
    if (clanColorCache[surname]) return clanColorCache[surname];
    
    // Si es un clan fijo
    const pref = PREDEFINED_CLANS.find(c => c.name === surname);
    if (pref) {
        clanColorCache[surname] = { h: pref.h, s: pref.s, l: pref.l };
        return clanColorCache[surname];
    }

    // Hash para cualquier otro nombre (fallback)
    let hash = 0;
    for (let i = 0; i < surname.length; i++) {
        hash = surname.charCodeAt(i) + ((hash << 5) - hash);
        hash = hash & hash;
    }
    const hue = Math.abs(hash) % 360;
    const sat = 65 + (Math.abs(hash >> 8) % 20);
    const light = 55 + (Math.abs(hash >> 16) % 15);
    clanColorCache[surname] = { h: hue, s: sat, l: light };
    return clanColorCache[surname];
}

if (typeof faker !== 'undefined') {
    faker.locale = "es";
}

let simulation;
let isRunning = false;
let animationFrameId = null;

const canvas = document.getElementById('simulation-canvas');
const ctx = canvas.getContext('2d');

let VW = 0, VH = 0; // Visual Width/Height

function resizeCanvas() {
    const parent = canvas.parentElement;
    canvas.width = parent.clientWidth;
    canvas.height = parent.clientHeight;
    VW = canvas.width;
    VH = canvas.height;
}
window.addEventListener('resize', resizeCanvas);


class Environment {
    constructor(width, height) {
        this.width = width;
        this.height = height;
        // Float32Array es mucho más eficiente y fácil para exportar
        this.grid = new Float32Array(width * height);
    }

    index(x, y) {
        // Clamp limits
        const cw = Math.max(0, Math.min(this.width - 1, Math.floor(x)));
        const ch = Math.max(0, Math.min(this.height - 1, Math.floor(y)));
        return ch * this.width + cw;
    }

    readGlucose(x, y) {
        return this.grid[this.index(x, y)];
    }

    consumeGlucose(x, y, amount) {
        const idx = this.index(x, y);
        const available = this.grid[idx];
        const taken = Math.min(available, amount);
        this.grid[idx] -= taken;
        return taken;
    }

    addGlucose(x, y, amount) {
        const idx = this.index(x, y);
        if (this.grid[idx] !== undefined) {
            this.grid[idx] += amount;
        }
    }

    totalGlucose() {
        let sum = 0;
        for (let i = 0; i < this.grid.length; i++) {
            sum += this.grid[i];
        }
        return sum;
    }

    // Inicializar glucosa estilo Voronoi / Perlin
    generateFood() {
        this.grid.fill(0);
        this.addRandomGlucose(CONFIG.GLUCOSE_BLOBS);
    }

    addRandomGlucose(blobs = 10, intensityMult = 1.0) {
        for (let b = 0; b < blobs; b++) {
            const rx = Math.random() * this.width;
            const ry = Math.random() * this.height;
            const maxRadius = Math.random() * 20 + 10;
            const intensity = (Math.random() * 5 + 2) * intensityMult;

            const startX = Math.max(0, Math.floor(rx - maxRadius));
            const endX = Math.min(this.width - 1, Math.ceil(rx + maxRadius));
            const startY = Math.max(0, Math.floor(ry - maxRadius));
            const endY = Math.min(this.height - 1, Math.ceil(ry + maxRadius));

            for (let y = startY; y <= endY; y++) {
                for (let x = startX; x <= endX; x++) {
                    const dx = x - rx;
                    const dy = y - ry;
                    const dist = Math.sqrt(dx*dx + dy*dy);
                    if (dist < maxRadius) {
                        const amt = Math.pow(1 - dist/maxRadius, 2) * intensity;
                        this.grid[y * this.width + x] += amt;
                    }
                }
            }
        }
    }
}

class BionSimplex {
    constructor(x, y, env, generation = 1, parentNameData = null, parentGenes = null, forceLastName = null) {
        this.env = env;
        this.generation = generation;
        
        // Identidad Falsa
        if (parentNameData) {
            this.baseLastName = parentNameData.baseLastName;
            this.firstName = (typeof faker !== 'undefined') ? faker.name.firstName() : 'Descendiente';
        } else if (forceLastName) {
            this.baseLastName = forceLastName;
            this.firstName = (typeof faker !== 'undefined') ? faker.name.firstName() : 'Sujeto';
        } else {
            this.baseLastName = (typeof faker !== 'undefined') ? faker.name.lastName() : 'Piloto';
            this.firstName = (typeof faker !== 'undefined') ? faker.name.firstName() : 'Sujeto';
        }
        this.fullName = `${this.firstName} ${this.baseLastName} ${this.generation}`;

        // Línea temporal heredada
        this.bornEpoch = (typeof simulation !== 'undefined' && simulation) ? simulation.epoch : 0;
        this.diedEpoch = null;
        
        // Estado físico
        this.x = x;
        this.y = y;
        this.age = 0;
        
        // Herencia genética con mutación
        if (parentGenes) {
            this.maxAgeParams = this.inheritTrait(parentGenes.maxAge);
            this.creatureSpeedParams = Math.max(0.05, this.inheritTrait(parentGenes.speed));
        } else {
            // Fundadores: valores aleatorios
            this.maxAgeParams = CONFIG.MAX_AGE + (Math.random()*800 - 400);
            this.creatureSpeedParams = CONFIG.CREATURE_SPEED * (0.2 + Math.random() * 2.5);
        }
        this.alive = true;
        this.bodyWallHealth = 100; // 8. Pared Corporal
        
        // Estado Metabólico
        this.energia = 10; 
        this.reserva_glucosa = 0; // 9. Bolsa de Reserva
        
        // Sensores
        this.glucose_actual = 0;
        this.glucose_anterior = 0;
        this.direccion_actual = this.randomDir();
        this.ticksSinceFood = 0; // Contador de hambre
        
        // Visual
        this.radius = 1.0;
        // Animación de división y desintegración
        this.dividing = false;
        this.divideTimer = 0;
        this.disintegrating = false;
        this.disintegrateTimer = 0;
        this.glucoseValue = 0;

        // Historial
        this.childrenCount = 0;
        this.distanceCovered = 0; // Para records
        this.birthZoneScore = this.calculateBirthZone();
        this.isMarked = false;
        this.markerColor = null;
    }

    inheritTrait(parentValue) {
        const mutationChance = CONFIG.MUTATION_RATE / 100;
        if (Math.random() < mutationChance) {
            // Mutación: varía +/- hasta un % del valor del padre (proporcional a la tasa)
            const mutationMagnitude = CONFIG.MUTATION_RATE / 100; // Ej: 10% = +-10% del valor padre
            const delta = parentValue * mutationMagnitude * (Math.random() * 2 - 1);
            return parentValue + delta;
        }
        return parentValue; // Sin mutación, hereda exacto
    }

    calculateBirthZone() {
        if (!this.env || !this.env.grid) return 0;
        let totalGlu = 0;
        let cells = 0;
        for (let dy = -5; dy <= 5; dy++) {
            for (let dx = -5; dx <= 5; dx++) {
                const checkX = Math.floor(this.x + dx);
                const checkY = Math.floor(this.y + dy);
                if (checkX >= 0 && checkX < this.env.width && checkY >= 0 && checkY < this.env.height) {
                    totalGlu += this.env.readGlucose(checkX, checkY);
                    cells++;
                }
            }
        }
        let score = (totalGlu / cells) * 5.0; // Multiplicador base
        return Math.min(10, Math.max(0, Math.round(score * 10) / 10));    
    }

    randomDir() {
        const angle = Math.random() * Math.PI * 2;
        return { dx: Math.cos(angle), dy: Math.sin(angle) };
    }

    triggerDeath() {
        this.alive = false;
        this.disintegrating = true;
        this.disintegrateTimer = 30; // 30 ticks para desvanecerse
        this.diedEpoch = (typeof simulation !== 'undefined' && simulation) ? simulation.epoch : 0;
        // Guardar record si existe simulacion
        if (typeof simulation !== 'undefined' && simulation && simulation.recordDead) {
            simulation.recordDead(this);
        }
        // Su cuerpo, energía y reserva se vuelven glucosa disponible
        this.glucoseValue = (this.energia / CONFIG.FACTOR_ENERGIA) + this.reserva_glucosa + 5.0; 
        return null;
    }

    tick() {
        if (this.disintegrating) {
            this.disintegrateTimer--;
            let drop = this.glucoseValue / 30; // 30 frames soltando glucosa
            // Dispersar la glucosa en un radio alrededor del cadáver
            const spreadRadius = 3;
            const spreadCells = [];
            for (let dy = -spreadRadius; dy <= spreadRadius; dy++) {
                for (let dx = -spreadRadius; dx <= spreadRadius; dx++) {
                    const dist = Math.sqrt(dx*dx + dy*dy);
                    if (dist <= spreadRadius) {
                        const cx = Math.floor(this.x + dx);
                        const cy = Math.floor(this.y + dy);
                        if (cx >= 0 && cx < this.env.width && cy >= 0 && cy < this.env.height) {
                            spreadCells.push({ x: cx, y: cy, weight: 1 - (dist / spreadRadius) });
                        }
                    }
                }
            }
            const totalWeight = spreadCells.reduce((s, c) => s + c.weight, 0);
            if (totalWeight > 0) {
                for (const cell of spreadCells) {
                    this.env.addGlucose(cell.x, cell.y, drop * (cell.weight / totalWeight));
                }
            } else {
                this.env.addGlucose(this.x, this.y, drop);
            }
            if (this.disintegrateTimer <= 0) return "REMOVE";
            return null;
        }

        if (!this.alive) return null;

        this.age++;
        // Muerte natural (límite de vida)
        const currentMaxAge = CONFIG.INDIVIDUAL_MODE ? this.maxAgeParams : CONFIG.MAX_AGE;
        if (this.age >= currentMaxAge) {
            return this.triggerDeath();
        }

        // Animación de división frena metabolismo
        if (this.dividing) {
            this.divideTimer--;
            if (this.divideTimer <= 0) {
                this.dividing = false;
            }
            return null; 
        }

        // 6. Sensor Químico y 1. Boca
        this.glucose_actual = this.env.readGlucose(this.x, this.y);
        
        if (this.glucose_actual > 0) {
            const consumed = this.env.consumeGlucose(this.x, this.y, 0.5); // Absorbe
            this.ingerir(consumed);
            this.ticksSinceFood = 0; // Reset hambre
        } else {
            this.ticksSinceFood++;
        }

        // 2 y 3. Bolsa Digestiva y Cámara de Energía, usan 4. Tubos
        this.procesar_glucosa();

        // 7. Centro de Decisión
        this.decidir_movimiento();

        // 5. Músculo Contráctil
        this.moverse();

        this.gastar_energia_base();

        // 8. Pared Corporal (Daño por inanición)
        if (this.energia <= 0) {
            this.energia = 0;
            this.bodyWallHealth -= 1; 
            if (this.bodyWallHealth <= 0) {
                // Muerte prematura por falta de ingesta / energía
                return this.triggerDeath();
            }
        } else {
            // Se recupera si tiene energía
            if (this.bodyWallHealth < 100) this.bodyWallHealth += 0.5;
        }

        // 10. Sistema Reproductivo
        if (this.reserva_glucosa > CONFIG.UMBRAL_REPRODUCCION) {
            return this.reproducirse();
        }

        return null; // Null si no hay hijo
    }

    ingerir(cantidad) {
        this.reserva_glucosa += cantidad;
    }

    procesar_glucosa() {
        if (this.reserva_glucosa > 0) {
            const convertir = Math.min(this.reserva_glucosa, CONFIG.CAPACIDAD_PROCESO);
            this.energia += convertir * CONFIG.FACTOR_ENERGIA;
            this.reserva_glucosa -= convertir;
        }
    }

    decidir_movimiento() {
        // Centro de decisión mejorado: gradiente + olfato multi-distancia + instinto de hambre
        
        // Oler glucosa a múltiples distancias (no solo a una fija)
        const smellDistances = [1, 2, 3, 5];
        const numSamples = 8; // Muestrear 8 direcciones por distancia
        let bestGlucose = this.glucose_actual;
        let bestDx = 0, bestDy = 0;
        
        for (const dist of smellDistances) {
            for (let i = 0; i < numSamples; i++) {
                const angle = (i / numSamples) * Math.PI * 2;
                const checkX = Math.floor(this.x + Math.cos(angle) * dist);
                const checkY = Math.floor(this.y + Math.sin(angle) * dist);
                if (checkX >= 0 && checkX < this.env.width && checkY >= 0 && checkY < this.env.height) {
                    const g = this.env.readGlucose(checkX, checkY);
                    // Ponderar: glucosa cercana vale más que lejana
                    const weightedG = g / (1 + dist * 0.3);
                    if (weightedG > bestGlucose) {
                        bestGlucose = weightedG;
                        bestDx = Math.cos(angle);
                        bestDy = Math.sin(angle);
                    }
                }
            }
        }
        
        // Factor de desesperación basado en hambre acumulada
        const hungerUrgency = Math.min(1.0, this.ticksSinceFood / 80); // 0→1 en 80 ticks
        
        if (bestGlucose > this.glucose_actual && bestGlucose > 0.05) {
            // Hay glucosa detectada cerca → dirigirse hacia ella
            // Cuanto más hambre, más brusco el giro (menos inercia)
            const inertia = 0.3 * (1 - hungerUrgency * 0.5); // 0.3 normal → 0.15 desesperado
            this.direccion_actual.dx = this.direccion_actual.dx * inertia + bestDx * (1 - inertia);
            this.direccion_actual.dy = this.direccion_actual.dy * inertia + bestDy * (1 - inertia);
            // Normalizar
            const len = Math.sqrt(this.direccion_actual.dx**2 + this.direccion_actual.dy**2);
            if (len > 0) {
                this.direccion_actual.dx /= len;
                this.direccion_actual.dy /= len;
            }
        } else if (this.glucose_actual > this.glucose_anterior) {
            // Gradiente positivo → sigue así
            // direccion_actual se mantiene
        } else if (this.glucose_actual < this.glucose_anterior) {
            // Vas mal, cambia dirección
            const changeChance = 0.3 + hungerUrgency * 0.5; // 0.3 → 0.8 con hambre
            if (Math.random() < changeChance) {
                this.direccion_actual = this.randomDir();
            }
        } else {
            // Sin cambio en glucosa (zona muerta)
            // Probabilidad de explorar escala con hambre: 10% normal → 70% desesperado
            const exploreChance = 0.1 + hungerUrgency * 0.6;
            if (Math.random() < exploreChance) {
                this.direccion_actual = this.randomDir();
            }
        }
        this.glucose_anterior = this.glucose_actual;
    }

    moverse() {
        if (this.energia > CONFIG.COSTO_MOVIMIENTO) {
            // Añadir algo de ruido al movimiento para que sea orgánico (wobble)
            const wobble = (Math.random() - 0.5) * 0.2;
            const currentAngle = Math.atan2(this.direccion_actual.dy, this.direccion_actual.dx);
            const newAngle = currentAngle + wobble;
            this.direccion_actual.dx = Math.cos(newAngle);
            this.direccion_actual.dy = Math.sin(newAngle);

            let speed = CONFIG.INDIVIDUAL_MODE ? this.creatureSpeedParams : CONFIG.CREATURE_SPEED;
            
            // Sprint de desesperación: boost de velocidad proporcional al hambre
            // Máximo +50% de boost cuando está muy hambriento
            if (this.ticksSinceFood > 30) {
                const desperationBoost = Math.min(0.5, (this.ticksSinceFood - 30) / 100);
                speed *= (1 + desperationBoost);
            }
            
            this.x += this.direccion_actual.dx * speed;
            this.y += this.direccion_actual.dy * speed;
            this.distanceCovered += speed;
            this.energia -= CONFIG.COSTO_MOVIMIENTO;

            // Rebotar en bordes lógicos
            if (this.x < 0) { this.x = 0; this.direccion_actual.dx *= -1; }
            if (this.y < 0) { this.y = 0; this.direccion_actual.dy *= -1; }
            if (this.x >= this.env.width) { this.x = this.env.width - 1; this.direccion_actual.dx *= -1; }
            if (this.y >= this.env.height) { this.y = this.env.height - 1; this.direccion_actual.dy *= -1; }
        }
    }

    gastar_energia_base() {
        this.energia -= CONFIG.GASTO_BASAL;
    }

    reproducirse() {
        if (this.energia > CONFIG.COSTO_DIVISION) {
            // Crear el hijo (copiar estado básico, apellido, y genes heredados)
            const hijo = new BionSimplex(this.x, this.y, this.env, this.generation + 1, {
                baseLastName: this.baseLastName
            }, {
                maxAge: this.maxAgeParams,
                speed: this.creatureSpeedParams
            });
            
            // Dividir energía y recursos (ley de conservación en la división)
            this.energia = this.energia / 2;
            hijo.energia = this.energia;
            
            this.reserva_glucosa = this.reserva_glucosa / 2;
            hijo.reserva_glucosa = this.reserva_glucosa;
            
            // Reposicionar levemente
            hijo.x += (Math.random() - 0.5);
            hijo.y += (Math.random() - 0.5);
            hijo.direccion_actual = this.randomDir(); // El hijo va para otro lado
            
            // Activar animación
            this.dividing = true;
            this.divideTimer = 20;
            this.childrenCount++;
            
            hijo.dividing = true;
            hijo.divideTimer = 20;

            return hijo;
        }
        return null;
    }

    render(ctx, scaleX, scaleY) {
        if (!this.alive && !this.disintegrating) return;
        
        ctx.save();
        const px = this.x * scaleX;
        const py = this.y * scaleY;
        
        // Vitalidad para opacidad y color (edad y HP)
        const currentMaxAge = CONFIG.INDIVIDUAL_MODE ? this.maxAgeParams : CONFIG.MAX_AGE;
        let vitality = Math.max(0, Math.min(1, (this.bodyWallHealth / 100) * (1 - this.age / currentMaxAge)));
        
        // Transparencia
        ctx.globalAlpha = Math.max(0.1, vitality + 0.2);

        // Color de la bacteria
        let currentColor;
        if (CLAN_COLOR_MODE) {
            // Color por clan con vitalidad afectando brillo
            const clan = getClanColor(this.baseLastName);
            const adjustedLight = clan.l * (0.3 + vitality * 0.7); // Oscurece al deteriorar
            currentColor = `hsl(${clan.h}, ${clan.s}%, ${adjustedLight}%)`;
        } else {
            // Color verde original tornándose marrón grisáceo si deteriora
            let r_col = Math.floor(120 + (16 - 120) * vitality);
            let g_col = Math.floor(113 + (185 - 113) * vitality);
            let b_col = Math.floor(108 + (129 - 108) * vitality);
            currentColor = `rgb(${r_col}, ${g_col}, ${b_col})`;
        }
        
        // Animación de tamaño
        let r = CONFIG.BACTERIA_SIZE * (scaleX + scaleY) / 2;
        let rx = r;
        let ry = r;
        let rot = 0;

        if (this.disintegrating) {
            ctx.fillStyle = `rgba(255, 255, 255, ${this.disintegrateTimer / 30})`;
            rx = r * (this.disintegrateTimer / 30);
            ry = rx;
        } else if (this.dividing) {
            ctx.fillStyle = '#ffff00';
            rx = r * (1 + 0.3 * Math.sin(this.divideTimer / 3));
            ry = r * (1 - 0.1 * Math.sin(this.divideTimer / 3));
        } else {
            ctx.fillStyle = currentColor;
            if (this.energia > 0) {
                // Pequeño estiramiento al desplazarse
                const pulsate = Math.sin(this.age * 0.5) * 0.3;
                rx = Math.max(0.5, r * (1.3 + pulsate));
                ry = Math.max(0.5, r * (0.8 - pulsate));
                rot = Math.atan2(this.direccion_actual.dy, this.direccion_actual.dx);
            }
        }

        ctx.beginPath();
        ctx.ellipse(px, py, rx, ry, rot, 0, Math.PI * 2);
        ctx.fill();
        
        // Dibujamos el flagelo o el "músculo contráctil" atras
        if (!this.dividing && this.energia > 0) {
            ctx.beginPath();
            ctx.moveTo(px, py);
            const tailLen = 6;
            // wiggle
            const tailAngle = Math.atan2(-this.direccion_actual.dy, -this.direccion_actual.dx) + Math.sin(this.age*0.3)*0.5;
            ctx.lineTo(px + Math.cos(tailAngle)*tailLen, py + Math.sin(tailAngle)*tailLen);
            ctx.strokeStyle = CLAN_COLOR_MODE
                ? `hsl(${getClanColor(this.baseLastName).h}, 70%, 35%)`
                : '#059669';
            ctx.lineWidth = 1;
            ctx.stroke();
        }

        ctx.restore();
    }
}

class Simulation {
    constructor() {
        this.env = new Environment(CONFIG.GRID_W, CONFIG.GRID_H);
        this.bacteria = [];
        this.maxGeneration = 1;
        this.totalInitialGlucose = 0;
        this.epoch = 0;
        this.extinctionEpoch = null;
        this.markedBacteria = [];
        this.markedCount = 0;
        
        // Datos para dashboard
        this.history = {
            epochs: [], pop: [], glucose: [], newborns: [], elderly: [], maxAge: [], avgLife: [], surnames: {},
            clanSpeed: {}, clanMaxAge: {}
        };
        this.deadRecords = [];
        this.founderStats = {}; // { surname: { speed, birthZone, maxAge } }
    }

    init() {
        this.env.generateFood();
        this.totalInitialGlucose = this.env.totalGlucose();
        
        // Spawn inicial
        for (let i = 0; i < CONFIG.START_POPULATION; i++) {
            const predefinedName = i < PREDEFINED_CLANS.length ? PREDEFINED_CLANS[i].name : null;
            const b = new BionSimplex(
                Math.random() * CONFIG.GRID_W,
                Math.random() * CONFIG.GRID_H,
                this.env,
                1, null, null, predefinedName
            );
            this.bacteria.push(b);
            // Registrar stats del fundador
            this.founderStats[b.baseLastName] = {
                speed: b.creatureSpeedParams,
                birthZone: b.birthZoneScore,
                maxAge: b.maxAgeParams
            };
        }
    }

    update() {
        const newBorns = [];
        let curMaxGen = 1;

        for (let i = this.bacteria.length - 1; i >= 0; i--) {
            const b = this.bacteria[i];
            const child = b.tick();
            
            if (child === "REMOVE") {
                this.bacteria.splice(i, 1);
            } else if (child) {
                newBorns.push(child);
            }
            if (!b.alive && !b.disintegrating) {
                this.bacteria.splice(i, 1);
            } else {
                if (b.generation > curMaxGen) curMaxGen = b.generation;
            }
        }
        
        for(let child of newBorns) {
            this.bacteria.push(child);
            if (child.generation > curMaxGen) curMaxGen = child.generation;
        }

        this.maxGeneration = Math.max(this.maxGeneration, curMaxGen);

        if (this.bacteria.length > 0) {
            this.epoch++;
            this.extinctionEpoch = null;
            // Record stats every 20 epochs for performance
            if (this.epoch % 20 === 0) {
                this.trackStats();
            }
        } else if (this.epoch > 0 && this.extinctionEpoch === null) {
            this.extinctionEpoch = this.epoch;
            this.trackStats(); // Track final state
        }
    }

    recordDead(b) {
        if (!this.deadRecords) this.deadRecords = [];
        this.deadRecords.push({
            fullName: b.fullName,
            baseLastName: b.baseLastName,
            age: b.age,
            maxAge: b.maxAgeParams,
            speed: b.creatureSpeedParams,
            birthZone: b.birthZoneScore,
            distanceCovered: b.distanceCovered,
            childrenCount: b.childrenCount,
            generation: b.generation
        });
        // Para evitar devorar la memoria por siempre, limitamos a 5000 muertos (si quieres performance)
        if (this.deadRecords.length > 5000) {
            this.deadRecords.shift();
        }
    }

    trackStats() {
        if (!this.history) return;
        this.history.epochs.push(this.epoch);
        this.history.pop.push(this.bacteria.length);
        this.history.glucose.push(Math.floor(this.env.totalGlucose()));
        
        let newborns = 0, elderly = 0, maxAgeFound = 0, totalAge = 0;
        let curnamesTemp = {};
        let clanSpdAcc = {};
        let clanAgeAcc = {};

        for (let b of this.bacteria) {
            if (b.age < 50) newborns++;
            const currentMaxAge = CONFIG.INDIVIDUAL_MODE ? b.maxAgeParams : CONFIG.MAX_AGE;
            if (b.age > currentMaxAge * 0.8) elderly++;
            if (b.age > maxAgeFound) maxAgeFound = b.age;
            totalAge += b.age;

            if (!curnamesTemp[b.baseLastName]) {
                curnamesTemp[b.baseLastName] = 0;
                clanSpdAcc[b.baseLastName] = 0;
                clanAgeAcc[b.baseLastName] = 0;
            }
            curnamesTemp[b.baseLastName]++;
            clanSpdAcc[b.baseLastName] += b.creatureSpeedParams;
            clanAgeAcc[b.baseLastName] += b.maxAgeParams;
        }

        this.history.newborns.push(newborns);
        this.history.elderly.push(elderly);
        this.history.maxAge.push(maxAgeFound);
        this.history.avgLife.push(this.bacteria.length > 0 ? parseFloat((totalAge / this.bacteria.length).toFixed(1)) : 0);

        if(!this.history.clanSpeed) this.history.clanSpeed = {};
        if(!this.history.clanMaxAge) this.history.clanMaxAge = {};

        // 1. Añadir el valor a las familias que ya están en el historial  
        for (let t in this.history.surnames) {
            this.history.surnames[t].push(curnamesTemp[t] || 0);
            
            const spdAvg = curnamesTemp[t] ? (clanSpdAcc[t] / curnamesTemp[t]) : null;
            if(!this.history.clanSpeed[t]) this.history.clanSpeed[t] = new Array(Math.max(0, this.history.epochs.length - 1)).fill(null);
            this.history.clanSpeed[t].push(spdAvg);

            const ageAvg = curnamesTemp[t] ? (clanAgeAcc[t] / curnamesTemp[t]) : null;
            if(!this.history.clanMaxAge[t]) this.history.clanMaxAge[t] = new Array(Math.max(0, this.history.epochs.length - 1)).fill(null);
            this.history.clanMaxAge[t].push(ageAvg);
        }
        
        // 2. Si hay familias nuevas en este tick que no estaban en el historial, acomodar su array 
        for (let t in curnamesTemp) {
            if (!this.history.surnames[t]) {
                const len = Math.max(0, this.history.epochs.length - 1);
                
                this.history.surnames[t] = new Array(len).fill(0);
                this.history.surnames[t].push(curnamesTemp[t]);
                
                this.history.clanSpeed[t] = new Array(len).fill(null);
                this.history.clanSpeed[t].push(clanSpdAcc[t] / curnamesTemp[t]);

                this.history.clanMaxAge[t] = new Array(len).fill(null);
                this.history.clanMaxAge[t].push(clanAgeAcc[t] / curnamesTemp[t]);
            }
        }
    }

    render(ctx) {
        ctx.clearRect(0, 0, VW, VH);
        
        const scaleX = VW / CONFIG.GRID_W;
        const scaleY = VH / CONFIG.GRID_H;

        // Renderizar glucosa (varía el tamaño por densidad en vez de solo la opacidad)
        ctx.fillStyle = 'rgba(255, 255, 255, 0.7)'; // Ligera transparencia de base
        const maxDensityVal = 2.0;

        for(let i=0; i<this.env.grid.length; i++) {
            const val = this.env.grid[i];
            if(val > 0.05) {
                const lX = i % CONFIG.GRID_W;
                const lY = Math.floor(i / CONFIG.GRID_W);
                
                // Mapeo: Si val es bajo el tamaño es chico, si es alto crece hasta un máximo de scaleX para que se toquen sin dejar huecos.
                let size = Math.max(1, Math.min(scaleX, val * (scaleX / maxDensityVal))); 
                
                const px = lX * scaleX + scaleX/2 - size/2;
                const py = lY * scaleY + scaleY/2 - size/2;
                ctx.fillRect(px, py, size, size);
            }
        }
        ctx.globalAlpha = 1.0;

        // Render bacteria
        for (let b of this.bacteria) {
            b.render(ctx, scaleX, scaleY);
        }

        // Render Selection Ring
        if (typeof selectedBacteria !== 'undefined' && selectedBacteria && (selectedBacteria.alive || selectedBacteria.disintegrating)) {
            ctx.beginPath();
            ctx.arc(selectedBacteria.x * scaleX, selectedBacteria.y * scaleY, 15, 0, Math.PI * 2);
            ctx.strokeStyle = 'white';
            ctx.lineWidth = 1.5;
            ctx.stroke();
        }

        // Render Marked Rings
        for (let b of this.markedBacteria) {
            if (b.alive || b.disintegrating) {
                ctx.beginPath();
                ctx.arc(b.x * scaleX, b.y * scaleY, 18, 0, Math.PI * 2);
                ctx.strokeStyle = b.markerColor;
                ctx.lineWidth = 2.0;
                ctx.stroke();
            }
        }
    }
    
    // Para persistencia en local storage necesitamos serializar Float32Array
    saveToStorage() {
        const state = {
            maxGen: this.maxGeneration,
            totalInitial: this.totalInitialGlucose,
            epoch: this.epoch,
            extinctionEpoch: this.extinctionEpoch,
            markedCount: this.markedCount,
            individualMode: CONFIG.INDIVIDUAL_MODE,
            bacs: this.bacteria.map(b => ({
                x: b.x, y: b.y, g: b.generation, age: b.age, health: b.bodyWallHealth,
                e: b.energia, r: b.reserva_glucosa, maxAge: b.maxAgeParams, cSp: b.creatureSpeedParams,
                alive: b.alive, disTimer: b.disintegrateTimer, gluVal: b.glucoseValue,
                ch: b.childrenCount, bz: b.birthZoneScore, dist: b.distanceCovered,
                fN: b.firstName, lN: b.baseLastName,
                bE: b.bornEpoch, dE: b.diedEpoch,
                mk: b.isMarked, mC: b.markerColor,
                tsF: b.ticksSinceFood
            })),
            hist: this.history,
            deadRecs: this.deadRecords,
            founders: this.founderStats
        };
        localStorage.setItem('bion_state_data', JSON.stringify(state));

        // Encode Float32Array to base64
        const binary = new Uint8Array(this.env.grid.buffer);
        let binaryString = '';
        for(let i=0; i<binary.byteLength; i+=1000) { 
            // chunked to prevent stack limits
            const chunk = Array.from(binary.subarray(i, i+1000));
            binaryString += String.fromCharCode(...chunk);
        }
        localStorage.setItem('bion_state_grid', btoa(binaryString));
    }

    loadFromStorage() {
        try {
            const stateStr = localStorage.getItem('bion_state_data');
            const gridStr = localStorage.getItem('bion_state_grid');
            if (stateStr && gridStr) {
                const state = JSON.parse(stateStr);
                this.maxGeneration = state.maxGen || 1;
                this.totalInitialGlucose = state.totalInitial || 0;
                this.epoch = state.epoch || 0;
                this.extinctionEpoch = state.extinctionEpoch || null;
                this.markedCount = state.markedCount || 0;
                
                CONFIG.INDIVIDUAL_MODE = state.individualMode || false;
                document.getElementById('input-individual-mode').checked = CONFIG.INDIVIDUAL_MODE;
                document.getElementById('input-creature-speed').disabled = CONFIG.INDIVIDUAL_MODE;
                document.getElementById('container-creature-speed').style.opacity = CONFIG.INDIVIDUAL_MODE ? "0.5" : "1";
                document.getElementById('label-creature-speed').style.opacity = CONFIG.INDIVIDUAL_MODE ? "0.5" : "1";

                // Decode Grid
                const binaryStr = atob(gridStr);
                const bytes = new Uint8Array(binaryStr.length);
                for (let i = 0; i < binaryStr.length; i++) {
                    bytes[i] = binaryStr.charCodeAt(i);
                }
                this.env.grid = new Float32Array(bytes.buffer);

                // Decode Bacteria
                this.bacteria = state.bacs.map(bd => {
                    const b = new BionSimplex(bd.x, bd.y, this.env, bd.g);
                    b.age = bd.age;
                    b.maxAgeParams = bd.maxAge || (CONFIG.MAX_AGE + (Math.random()*800 - 400));
                    b.creatureSpeedParams = bd.cSp || (CONFIG.CREATURE_SPEED * (0.2 + Math.random() * 2.5));
                    b.bodyWallHealth = bd.health;
                    b.energia = bd.e;
                    b.reserva_glucosa = bd.r;
                    b.childrenCount = bd.ch || 0;
                    b.birthZoneScore = bd.bz || 0;
                    b.firstName = bd.fN || 'Sujeto';
                    b.baseLastName = bd.lN || 'Anónimo';
                    b.fullName = `${b.firstName} ${b.baseLastName} ${b.generation}`;
                    b.bornEpoch = bd.bE || 0;
                    b.diedEpoch = bd.dE || null;
                    b.isMarked = bd.mk || false;
                    b.markerColor = bd.mC || null;

                    if (b.isMarked) {
                        this.markedBacteria.push(b);
                    }

                    if (bd.alive === false) {
                        b.alive = false;
                        b.disintegrating = true;
                        b.disintegrateTimer = bd.disTimer || 0;
                        b.glucoseValue = bd.gluVal || 0;
                    }
                    if (bd.dist) b.distanceCovered = bd.dist;
                    b.ticksSinceFood = bd.tsF || 0;
                    return b;
                });
                
                // Decode Dashboard Stats
                this.history = state.hist || { epochs: [], pop: [], glucose: [], newborns: [], elderly: [], maxAge: [], avgLife: [], surnames: {}, clanSpeed: {}, clanMaxAge: {} };
                this.deadRecords = state.deadRecs || [];
                this.founderStats = state.founders || {};
                
                return true;
            }
        } catch(e) {
            console.error("Error loading state", e);
        }
        return false;
    }
}


let selectedBacteria = null;

function updateUI() {
    document.getElementById('stat-population').innerText = simulation.bacteria.length;
    document.getElementById('stat-generation').innerText = simulation.maxGeneration;
    const currentGlucose = Math.floor(simulation.env.totalGlucose());
    const total = Math.floor(simulation.totalInitialGlucose);
    document.getElementById('stat-glucose').innerText = `${currentGlucose} / ${total}`;

    document.getElementById('stat-epoch').innerText = simulation.epoch;
    if (simulation.extinctionEpoch !== null) {
        document.getElementById('extinct-div').style.display = 'block';
        document.getElementById('extinct-box').style.display = 'flex';
        document.getElementById('stat-extinction').innerText = simulation.extinctionEpoch;
    } else {
        document.getElementById('extinct-div').style.display = 'none';
        document.getElementById('extinct-box').style.display = 'none';
    }

    // Update Inspector
    const inspPanel = document.getElementById('inspector-panel');
    const btnMarkInspector = document.getElementById('btn-mark-inspector');

    if (inspPanel.style.display !== 'none' && selectedBacteria) {
        document.getElementById('insp-name').innerText = selectedBacteria.fullName;
        document.getElementById('insp-born').innerText = selectedBacteria.bornEpoch;
        
        if (!selectedBacteria.alive && !selectedBacteria.disintegrating) {
            document.getElementById('insp-health').innerText = "DESINTEGRADO";
            document.getElementById('insp-age').innerText = "0";
            document.getElementById('insp-glu').innerText = "0";
            document.getElementById('insp-died').innerText = selectedBacteria.diedEpoch || "N/A";
        } else {
            const currentMaxAge = Math.floor(CONFIG.INDIVIDUAL_MODE ? selectedBacteria.maxAgeParams : CONFIG.MAX_AGE);
            document.getElementById('insp-gen').innerText = selectedBacteria.generation;
            document.getElementById('insp-age').innerText = selectedBacteria.age + " / " + currentMaxAge;
            document.getElementById('insp-glu').innerText = selectedBacteria.reserva_glucosa.toFixed(1);
            document.getElementById('insp-health').innerText = selectedBacteria.bodyWallHealth.toFixed(1) + "%";
            document.getElementById('insp-children').innerText = selectedBacteria.childrenCount;
            document.getElementById('insp-birth').innerText = selectedBacteria.birthZoneScore + " / 10";
            document.getElementById('insp-died').innerText = selectedBacteria.diedEpoch !== null ? selectedBacteria.diedEpoch : "Vivo";
        }

        if (selectedBacteria.isMarked) {
            btnMarkInspector.innerText = "Desmarcar";
            btnMarkInspector.className = "btn danger";
        } else {
            btnMarkInspector.innerText = "Marcar Individuo";
            btnMarkInspector.className = "btn warning";
        }
    }

    // Update Family Sidebar
    const familyContainer = document.getElementById('family-list-container');
    if (familyContainer) {
        const counts = {};
        for (const b of simulation.bacteria) {
            if (b.alive) {
                counts[b.baseLastName] = (counts[b.baseLastName] || 0) + 1;
            }
        }
        
        let html = '';
        for (const [name, count] of Object.entries(counts).sort((a,b) => b[1] - a[1])) {
            const hColor = getClanColor(name);
            const color = `hsl(${hColor.h}, ${hColor.s}%, ${hColor.l}%)`;
            html += `<div style="display: flex; justify-content: space-between; align-items: center; background: rgba(0,0,0,0.3); padding: 5px 10px; border-radius: 4px; border-left: 3px solid ${color};">
                <span style="color: ${color}; font-weight: 600;">Fam. ${name}</span>
                <span style="color: #e2e8f0;">${count}</span>
            </div>`;
        }
        familyContainer.innerHTML = html;
    }
}

let lastSaveTime = 0;
let logicAccumulator = 0;

function loop(timestamp) {
    if(!isRunning) return;

    // Actualizamos logica considerando velocidad y acumulador para velocidades < 1.0
    logicAccumulator += simulationSpeed;
    while(logicAccumulator >= 1.0) {
        simulation.update();
        logicAccumulator -= 1.0;
    }
    
    simulation.render(ctx);
    
    // UI Update (throttle)
    if(timestamp - lastSaveTime > 1000) {
        updateUI();
        simulation.saveToStorage();
        lastSaveTime = timestamp;
    }

    animationFrameId = requestAnimationFrame(loop);
}

// Inicialización general

resizeCanvas(); 
simulation = new Simulation();

// Intenta cargar si existe, si no, inicializa
if (!simulation.loadFromStorage()) {
    simulation.init();
    simulation.saveToStorage();
} else {
    // Renderear el estado guardado al iniciar
    simulation.render(ctx);
    updateUI();
}

// Controls
const btnStart = document.getElementById('btn-start');
const btnStop = document.getElementById('btn-stop');
const btnReset = document.getElementById('btn-reset');
const inputPop = document.getElementById('input-pop');
const inputSpeed = document.getElementById('input-speed');
const speedVal = document.getElementById('speed-val');
const btnRegenGlucose = document.getElementById('btn-regen-glucose');
const inputGlucoseAmt = document.getElementById('input-glucose-amt');
const gluAmtVal = document.getElementById('glu-amt-val');
const inputIndividualMode = document.getElementById('input-individual-mode');
const inputCreatureSpeed = document.getElementById('input-creature-speed');
const cSpeedVal = document.getElementById('c-speed-val');
const containerCreatureSpeed = document.getElementById('container-creature-speed');
const labelCreatureSpeed = document.getElementById('label-creature-speed');

// Initialize settings from DOM
CONFIG.START_POPULATION = parseInt(inputPop.value) || 10;
CONFIG.GLUCOSE_BLOBS = parseInt(inputGlucoseAmt.value) || 15;
CONFIG.CREATURE_SPEED = parseFloat(inputCreatureSpeed.value) || 0.5;
CONFIG.INDIVIDUAL_MODE = inputIndividualMode.checked;
let simulationSpeed = parseFloat(inputSpeed.value) || 1.0;

speedVal.innerText = simulationSpeed.toFixed(1) + 'x';

const inputMutation = document.getElementById('input-mutation');
const mutationVal = document.getElementById('mutation-val');
CONFIG.MUTATION_RATE = parseInt(inputMutation.value) || 10;

inputMutation.addEventListener('input', (e) => {
    CONFIG.MUTATION_RATE = parseInt(e.target.value);
    mutationVal.innerText = CONFIG.MUTATION_RATE + '%';
});

inputIndividualMode.addEventListener('change', (e) => {
    CONFIG.INDIVIDUAL_MODE = e.target.checked;
    inputCreatureSpeed.disabled = CONFIG.INDIVIDUAL_MODE;
    containerCreatureSpeed.style.opacity = CONFIG.INDIVIDUAL_MODE ? "0.5" : "1";
    labelCreatureSpeed.style.opacity = CONFIG.INDIVIDUAL_MODE ? "0.5" : "1";
});

// Clan color toggle
const inputClanColor = document.getElementById('input-clan-color');
inputClanColor.checked = CLAN_COLOR_MODE;
inputClanColor.addEventListener('change', (e) => {
    CLAN_COLOR_MODE = e.target.checked;
    if (!isRunning) {
        simulation.render(ctx);
    }
});

// Sidebar toggles
const btnToggleLeft = document.getElementById('btn-toggle-left');
const leftSidebar = document.getElementById('left-sidebar');

btnToggleLeft.addEventListener('click', () => {
    const isCollapsed = leftSidebar.classList.toggle('collapsed');
    btnToggleLeft.classList.toggle('collapsed', isCollapsed);
    btnToggleLeft.textContent = isCollapsed ? '\u276F' : '\u276E';
    setTimeout(() => {
        resizeCanvas();
        if (!isRunning) simulation.render(ctx);
    }, 350);
});

const btnToggleRight = document.getElementById('btn-toggle-right');
const familySidebar = document.getElementById('family-sidebar');

btnToggleRight.addEventListener('click', () => {
    const isCollapsed = familySidebar.classList.toggle('collapsed');
    btnToggleRight.classList.toggle('collapsed', isCollapsed);
    btnToggleRight.textContent = isCollapsed ? '\u276E' : '\u276F';
    setTimeout(() => {
        resizeCanvas();
        if (!isRunning) simulation.render(ctx);
    }, 350);
});

// Bacteria size slider
const inputBacteriaSize = document.getElementById('input-bacteria-size');
const bacteriaSizeVal = document.getElementById('bacteria-size-val');
inputBacteriaSize.value = CONFIG.BACTERIA_SIZE;
bacteriaSizeVal.innerText = CONFIG.BACTERIA_SIZE.toFixed(1);

inputBacteriaSize.addEventListener('input', (e) => {
    CONFIG.BACTERIA_SIZE = parseFloat(e.target.value);
    bacteriaSizeVal.innerText = CONFIG.BACTERIA_SIZE.toFixed(1);
    if (!isRunning) {
        simulation.render(ctx);
    }
});

inputGlucoseAmt.addEventListener('input', (e) => {
    CONFIG.GLUCOSE_BLOBS = parseInt(e.target.value);
    gluAmtVal.innerText = CONFIG.GLUCOSE_BLOBS;
    if (!isRunning) {
        simulation.env.generateFood();
        simulation.totalInitialGlucose = simulation.env.totalGlucose();
        simulation.render(ctx);
        updateUI();
        simulation.saveToStorage();
    }
});

inputPop.addEventListener('input', (e) => {
    let target = parseInt(e.target.value) || 0;
    CONFIG.START_POPULATION = target;
    
    if (!isRunning) {
        while (simulation.bacteria.length < target) {
            const len = simulation.bacteria.length;
            const predefinedName = len < PREDEFINED_CLANS.length ? PREDEFINED_CLANS[len].name : null;
            const b = new BionSimplex(
                Math.random() * CONFIG.GRID_W,
                Math.random() * CONFIG.GRID_H,
                simulation.env,
                1, null, null, predefinedName
            );
            simulation.bacteria.push(b);
        }
        while (simulation.bacteria.length > target) {
            simulation.bacteria.pop();
        }

        // Reconstruimos founderStats para reflejar exactamente la población inicial que quedó en pantalla
        simulation.founderStats = {};
        for (const b of simulation.bacteria) {
            simulation.founderStats[b.baseLastName] = {
                speed: b.creatureSpeedParams,
                birthZone: b.birthZoneScore,
                maxAge: b.maxAgeParams
            };
        }

        simulation.render(ctx);
        updateUI();
        simulation.saveToStorage();
    }
});

function toggleModifiers(disabled) {
    document.getElementById('input-pop').disabled = disabled;
    document.getElementById('input-glucose-amt').disabled = disabled;
    document.getElementById('btn-regen-glucose').disabled = disabled;
    
    document.getElementById('input-pop').parentElement.style.opacity = disabled ? "0.5" : "1";
    document.getElementById('input-glucose-amt').parentElement.style.opacity = disabled ? "0.5" : "1";
    document.getElementById('btn-regen-glucose').style.opacity = disabled ? "0.5" : "1";
}

document.getElementById('btn-close-inspector').addEventListener('click', () => {
    document.getElementById('inspector-panel').style.display = 'none';
    selectedBacteria = null;
    simulation.render(ctx); // Elimina el aro selector en pausa
});

document.getElementById('btn-mark-inspector').addEventListener('click', () => {
    if (!selectedBacteria) return;
    const idx = simulation.markedBacteria.indexOf(selectedBacteria);
    if (idx !== -1) {
        simulation.markedBacteria.splice(idx, 1);
        selectedBacteria.isMarked = false;
    } else {
        if (!selectedBacteria.markerColor) {
            selectedBacteria.markerColor = MARKER_COLORS[simulation.markedCount % MARKER_COLORS.length];
            simulation.markedCount++;
        }
        selectedBacteria.isMarked = true;
        simulation.markedBacteria.push(selectedBacteria);
    }
    updateUI();
    simulation.render(ctx);
    simulation.saveToStorage();
});

// Poblar o Eliminar a mano / Seleccionar
canvas.addEventListener('mousedown', (e) => {
    const rect = canvas.getBoundingClientRect();
    const clientX = e.clientX - rect.left;
    const clientY = e.clientY - rect.top;
    const scaleX = VW / CONFIG.GRID_W;
    const scaleY = VH / CONFIG.GRID_H;
    
    let logicalX = clientX / scaleX;
    let logicalY = clientY / scaleY;

    logicalX = Math.max(0, Math.min(CONFIG.GRID_W - 1, logicalX));
    logicalY = Math.max(0, Math.min(CONFIG.GRID_H - 1, logicalY));

    let clickedIndex = -1;
    let minDist = 3.0; // Distancia lógica
    for (let i = 0; i < simulation.bacteria.length; i++) {
        const b = simulation.bacteria[i];
        if (!b.alive && !b.disintegrating) continue;
        const dx = b.x - logicalX;
        const dy = b.y - logicalY;
        const dist = Math.sqrt(dx*dx + dy*dy);
        if (dist < minDist) {
            minDist = dist;
            clickedIndex = i;
        }
    }

    if (!isRunning) {
        if (clickedIndex !== -1) {
            simulation.bacteria.splice(clickedIndex, 1);
        } else {
            const len = simulation.bacteria.length;
            const predefinedName = len < PREDEFINED_CLANS.length ? PREDEFINED_CLANS[len].name : null;
            const b = new BionSimplex(logicalX, logicalY, simulation.env, 1, null, null, predefinedName);
            simulation.bacteria.push(b);
        }
        
        // Reconstruimos founderStats para reflejar todos los presentes en esta fase de pre-simulación (incluso los agregados/borrados a mano)
        simulation.founderStats = {};
        for (const b of simulation.bacteria) {
            simulation.founderStats[b.baseLastName] = {
                speed: b.creatureSpeedParams,
                birthZone: b.birthZoneScore,
                maxAge: b.maxAgeParams
            };
        }

        CONFIG.START_POPULATION = simulation.bacteria.length;
        inputPop.value = CONFIG.START_POPULATION;
        
        simulation.render(ctx);
        updateUI();
        simulation.saveToStorage();
    } else {
        if (clickedIndex !== -1) {
            selectedBacteria = simulation.bacteria[clickedIndex];
            document.getElementById('inspector-panel').style.display = 'flex';
            updateUI();
        }
    }
});

inputCreatureSpeed.addEventListener('input', (e) => {
    CONFIG.CREATURE_SPEED = parseFloat(e.target.value);
    cSpeedVal.innerText = CONFIG.CREATURE_SPEED.toFixed(1) + 'x';
});

inputSpeed.addEventListener('input', (e) => {
    simulationSpeed = parseFloat(e.target.value);
    speedVal.innerText = simulationSpeed.toFixed(1) + 'x';
});

btnRegenGlucose.addEventListener('click', () => {
    simulation.env.generateFood();
    simulation.totalInitialGlucose = simulation.env.totalGlucose();
    simulation.saveToStorage();
    simulation.render(ctx);
    updateUI();
});

document.getElementById('btn-drop-glucose').addEventListener('click', () => {
    if (simulation && simulation.env) {
        simulation.env.addRandomGlucose(5, 2.0); // 5 focos medianos pero el doble de densos
        simulation.render(ctx);
        if(!isRunning) updateUI();
    }
});

btnStart.addEventListener('click', () => {
    if (!isRunning) {
        isRunning = true;
        toggleModifiers(true);
        lastSaveTime = performance.now();
        loop(performance.now());
    }
});

btnStop.addEventListener('click', () => {
    isRunning = false;
    toggleModifiers(false);
    if (animationFrameId) cancelAnimationFrame(animationFrameId);
    simulation.saveToStorage();
    updateUI();
});

btnReset.addEventListener('click', () => {
    isRunning = false;
    toggleModifiers(false);
    selectedBacteria = null;
    document.getElementById('inspector-panel').style.display = 'none';
    if (animationFrameId) cancelAnimationFrame(animationFrameId);
    localStorage.removeItem('bion_state_data');
    localStorage.removeItem('bion_state_grid');
    
    CONFIG.START_POPULATION = parseInt(inputPop.value) || 10;
    
    simulation = new Simulation();
    simulation.init();
    simulation.render(ctx);
    updateUI();
    simulation.saveToStorage();
});
