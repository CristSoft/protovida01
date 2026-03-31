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
    // === 10 GENES (valores globales / manual) ===
    // 1. Boca: cuánta glucosa absorbe por tick
    MOUTH_SIZE: 0.5,
    // 2. Bolsa Digestiva: capacidad de procesamiento por tick
    DIGEST_CAPACITY: 0.2,
    // 3. Cámara de Energía: ATP producido por unidad de glucosa
    ENERGY_FACTOR: 2.5,
    // 4. Tubos de Distribución: multiplicador de eficiencia muscular (1.0 = normal)
    DISTRIBUTION_TUBES: 1.0,
    // 5. Músculo Contráctil: rango de movimiento base
    CREATURE_SPEED: 0.5,
    // 6. Sensor Químico: rango de detección de glucosa (1-10)
    SENSOR_RANGE: 5,
    // 7. Centro de Decisión: capacidad de interpretar señales (0.1-1.0)
    DECISION_CAPACITY: 0.7,
    // 8. Pared Corporal: esperanza de vida máxima
    MAX_AGE: 1500,
    // 9. Bolsa de Reserva: capacidad máxima de almacenar glucosa
    RESERVE_CAPACITY: 50,
    // 10. Sistema Reproductivo: % de la bolsa de reserva necesario para dividirse
    REPRO_THRESHOLD: 60,
    // === FIN GENES ===
    COSTO_MOVIMIENTO: 0.1,
    GASTO_BASAL: 0.05,
    COSTO_DIVISION: 20, // Energía para división
    START_POPULATION: 10, // Iniciales
    GLUCOSE_BLOBS: 15,
    INDIVIDUAL_MODE: false,
    MUTATION_RATE: 10, // % de probabilidad de mutación
    BACTERIA_SIZE: 1.0, // Tamaño visual
    MAX_EFFECTIVE_SPEED: 2.5 // Techo de velocidad: límite físico del medio (viscosidad)
};

// Definición de los 10 genes con rangos min/max para generación aleatoria y UI
const GENE_DEFS = {
    mouthSize:         { key: 'MOUTH_SIZE',         label: 'Boca (absorción)',              min: 0.1,  max: 2.0,  step: 0.1, unit: '' },
    digestCapacity:    { key: 'DIGEST_CAPACITY',    label: 'Bolsa Digestiva (proceso/tick)', min: 0.05, max: 1.0,  step: 0.05, unit: '' },
    energyFactor:      { key: 'ENERGY_FACTOR',      label: 'Cámara de Energía (ATP/glu)',    min: 0.5,  max: 5.0,  step: 0.1, unit: '' },
    distributionTubes: { key: 'DISTRIBUTION_TUBES', label: 'Tubos de Distribución',          min: 0.3,  max: 2.0,  step: 0.1, unit: 'x' },
    creatureSpeed:     { key: 'CREATURE_SPEED',     label: 'Músculo Contráctil (mov.)',      min: 0.1,  max: 1.5,  step: 0.1, unit: '' },
    sensorRange:       { key: 'SENSOR_RANGE',       label: 'Sensor Químico (olfato)',        min: 1,    max: 10,   step: 1, unit: '' },
    decisionCapacity:  { key: 'DECISION_CAPACITY',  label: 'Centro de Decisión (rumbo)',     min: 0.1,  max: 1.0,  step: 0.05, unit: '' },
    maxAge:            { key: 'MAX_AGE',            label: 'Pared Corporal (vida)',          min: 500,  max: 3000, step: 50, unit: '' },
    reserveCapacity:   { key: 'RESERVE_CAPACITY',   label: 'Bolsa de Reserva (cap.)',        min: 10,   max: 150,  step: 5, unit: '' },
    reproThreshold:    { key: 'REPRO_THRESHOLD',    label: 'Sistema Reproductivo (%)',       min: 10,   max: 100,  step: 5, unit: '%' }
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
        
        // === 10 GENES: Herencia genética con mutación ===
        if (parentGenes) {
            this.genes = {};
            for (const geneKey in GENE_DEFS) {
                const def = GENE_DEFS[geneKey];
                let val = this.inheritTrait(parentGenes[geneKey]);
                // Clamp dentro de los rangos permitidos
                val = Math.max(def.min, Math.min(def.max, val));
                this.genes[geneKey] = val;
            }
        } else {
            // Fundadores: valores aleatorios dentro de rangos
            this.genes = {};
            for (const geneKey in GENE_DEFS) {
                const def = GENE_DEFS[geneKey];
                const range = def.max - def.min;
                this.genes[geneKey] = def.min + Math.random() * range;
            }
        }
        // Alias de compatibilidad con sistema previo
        this.maxAgeParams = this.genes.maxAge;
        this.creatureSpeedParams = this.genes.creatureSpeed;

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

    // Helper: obtener valor efectivo de un gen (individual vs global)
    getGene(geneKey) {
        if (CONFIG.INDIVIDUAL_MODE) {
            return this.genes[geneKey];
        }
        return CONFIG[GENE_DEFS[geneKey].key];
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
        const currentEnergyFactor = this.getGene('energyFactor') || 2.5; // fallback protect
        this.glucoseValue = (this.energia / currentEnergyFactor) + this.reserva_glucosa + 5.0; 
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
        // 8. Pared Corporal: muerte natural (límite de vida)
        const currentMaxAge = this.getGene('maxAge');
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
            // 1. BOCA: el tamaño define cuánta glucosa puede absorber por tick
            const mouthSize = this.getGene('mouthSize');
            const consumed = this.env.consumeGlucose(this.x, this.y, mouthSize);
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

        // 9. Bolsa de Reserva: limitar almacenamiento
        const reserveCap = this.getGene('reserveCapacity');
        if (this.reserva_glucosa > reserveCap) {
            // Exceso se pierde como desecho
            const excess = this.reserva_glucosa - reserveCap;
            this.reserva_glucosa = reserveCap;
            this.env.addGlucose(Math.floor(this.x), Math.floor(this.y), excess * 0.5);
        }

        // 10. Sistema Reproductivo: % de la bolsa de reserva necesario para dividirse
        const reproThresholdPct = this.getGene('reproThreshold') / 100;
        const reproGlucoseNeeded = reserveCap * reproThresholdPct;
        if (this.reserva_glucosa >= reproGlucoseNeeded) {
            return this.reproducirse();
        }

        return null; // Null si no hay hijo
    }

    ingerir(cantidad) {
        this.reserva_glucosa += cantidad;
    }

    procesar_glucosa() {
        if (this.reserva_glucosa > 0) {
            // 2. BOLSA DIGESTIVA: capacidad de procesamiento por tick
            const digestCap = this.getGene('digestCapacity');
            const convertir = Math.min(this.reserva_glucosa, digestCap);
            const overflow = this.reserva_glucosa > digestCap ? Math.min(this.reserva_glucosa - digestCap, digestCap * 0.5) : 0;
            
            // 3. CÁMARA DE ENERGÍA: ATP por unidad de glucosa procesada
            const energyFactor = this.getGene('energyFactor');
            this.energia += convertir * energyFactor;
            this.reserva_glucosa -= convertir;
            
            // Overflow: glucosa no procesada causa daño y se expulsa como desecho
            if (overflow > 0) {
                this.bodyWallHealth -= overflow * 2; // Daño proporcional
                this.reserva_glucosa -= overflow;
                // La glucosa no procesada se suelta al ambiente como desecho
                this.env.addGlucose(Math.floor(this.x), Math.floor(this.y), overflow);
            }
        }
    }

    decidir_movimiento() {
        // 6. SENSOR QUÍMICO: determina rango de detección (olfato)
        const sensorRange = this.getGene('sensorRange');
        // 7. CENTRO DE DECISIÓN: capacidad de interpretar señales del sensor
        const decisionCap = this.getGene('decisionCapacity');
        
        // Generar distancias de muestreo proporcionales al sensor
        const maxSmellDist = Math.max(1, Math.floor(sensorRange));
        const smellDistances = [];
        for (let d = 1; d <= maxSmellDist; d++) {
            smellDistances.push(d);
        }
        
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
        
        // 7. CENTRO DE DECISIÓN: a menor capacidad, más ruido en la señal
        // Si decisionCap es bajo, el organismo puede percibir glucosa pero no sabe dirigirse
        const signalNoise = 1 - decisionCap; // 0 = sin ruido, 0.9 = casi ciego
        if (signalNoise > 0 && bestGlucose > this.glucose_actual) {
            // Añadir ruido angular proporcional a la falta de decisión
            const noiseAngle = (Math.random() - 0.5) * Math.PI * signalNoise;
            const origAngle = Math.atan2(bestDy, bestDx);
            const noisyAngle = origAngle + noiseAngle;
            bestDx = Math.cos(noisyAngle);
            bestDy = Math.sin(noisyAngle);
        }
        
        if (bestGlucose > this.glucose_actual && bestGlucose > 0.05) {
            // Hay glucosa detectada → dirigirse (modulado por decisión)
            const inertia = 0.3 * (1 - hungerUrgency * 0.5);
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
        } else if (this.glucose_actual < this.glucose_anterior) {
            // Vas mal, cambia dirección (modulado por decisión)
            const changeChance = (0.3 + hungerUrgency * 0.5) * (0.5 + decisionCap * 0.5);
            if (Math.random() < changeChance) {
                this.direccion_actual = this.randomDir();
            }
        } else {
            // Sin cambio en glucosa (zona muerta)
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

            // 5. MÚSCULO CONTRÁCTIL: velocidad base
            let speed = this.getGene('creatureSpeed');
            
            // 4. TUBOS DE DISTRIBUCIÓN: multiplican la eficiencia del músculo
            const tubesMult = this.getGene('distributionTubes');
            speed *= tubesMult;
            
            // Sprint de desesperación: boost de velocidad proporcional al hambre
            if (this.ticksSinceFood > 30) {
                const desperationBoost = Math.min(0.5, (this.ticksSinceFood - 30) / 100);
                speed *= (1 + desperationBoost);
            }
            
            // Techo natural de velocidad: límite físico del medio
            speed = Math.min(speed, CONFIG.MAX_EFFECTIVE_SPEED);
            
            const newX = this.x + this.direccion_actual.dx * speed;
            const newY = this.y + this.direccion_actual.dy * speed;
            
            // Wall collision check
            if (typeof checkWallCollision === 'function') {
                const collision = checkWallCollision(this.x, this.y, newX, newY);
                if (collision.blocked) {
                    // Reflect direction off wall normal
                    const dot = this.direccion_actual.dx * collision.nx + this.direccion_actual.dy * collision.ny;
                    this.direccion_actual.dx -= 2 * dot * collision.nx;
                    this.direccion_actual.dy -= 2 * dot * collision.ny;
                    // Stay at current position (don't cross wall)
                    this.energia -= CONFIG.COSTO_MOVIMIENTO;
                    return;
                }
            }
            
            this.x = newX;
            this.y = newY;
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
            // Crear el hijo: pasar TODOS los 10 genes como parentGenes
            const hijo = new BionSimplex(this.x, this.y, this.env, this.generation + 1, {
                baseLastName: this.baseLastName
            }, { ...this.genes });
            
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
        const currentMaxAge = this.getGene('maxAge');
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
            const dProg = this.disintegrateTimer / 30; // 1 → 0
            // Cuerpo se encoge y se pone ámbar/dorado
            ctx.fillStyle = `rgba(255, 200, 50, ${dProg * 0.8})`;
            rx = r * dProg;
            ry = rx;
            
            // Partículas de glucosa expandiéndose desde el cadáver
            const numParticles = 6;
            const expandRadius = (1 - dProg) * 25; // Se expande a medida que muere
            const particleAlpha = dProg * 0.6;
            for (let p = 0; p < numParticles; p++) {
                const angle = (p / numParticles) * Math.PI * 2 + this.age * 0.1;
                const dist = expandRadius * (0.4 + Math.sin(p * 1.7 + this.disintegrateTimer * 0.3) * 0.3);
                const ppx = px + Math.cos(angle) * dist;
                const ppy = py + Math.sin(angle) * dist;
                const pSize = Math.max(1, 3 * dProg);
                ctx.fillStyle = `rgba(255, 220, 80, ${particleAlpha})`;
                ctx.fillRect(ppx - pSize/2, ppy - pSize/2, pSize, pSize);
            }
            // Restaurar color del cuerpo central
            ctx.fillStyle = `rgba(255, 200, 50, ${dProg * 0.8})`;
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
            const predefinedName = getNextPredefinedClanName(this);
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
                maxAge: b.maxAgeParams,
                genes: { ...b.genes }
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
            
            // Pausar automáticamente al extinguirse
            if (typeof isRunning !== 'undefined' && isRunning) {
                const btn = document.getElementById('btn-play-pause');
                if (btn) btn.click();
            }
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
            generation: b.generation,
            genes: b.genes ? { ...b.genes } : null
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
        // Acumuladores para los 10 genes por clan
        let clanGeneAcc = {};

        for (let b of this.bacteria) {
            if (b.age < 50) newborns++;
            const currentMaxAge = b.getGene('maxAge');
            if (b.age > currentMaxAge * 0.8) elderly++;
            if (b.age > maxAgeFound) maxAgeFound = b.age;
            totalAge += b.age;

            if (!curnamesTemp[b.baseLastName]) {
                curnamesTemp[b.baseLastName] = 0;
                clanGeneAcc[b.baseLastName] = {};
                for (const gk in GENE_DEFS) {
                    clanGeneAcc[b.baseLastName][gk] = 0;
                }
            }
            curnamesTemp[b.baseLastName]++;
            for (const gk in GENE_DEFS) {
                clanGeneAcc[b.baseLastName][gk] += b.getGene(gk);
            }
        }

        this.history.newborns.push(newborns);
        this.history.elderly.push(elderly);
        this.history.maxAge.push(maxAgeFound);
        this.history.avgLife.push(this.bacteria.length > 0 ? parseFloat((totalAge / this.bacteria.length).toFixed(1)) : 0);

        // Backwards compat + new unified structure
        if(!this.history.clanSpeed) this.history.clanSpeed = {};
        if(!this.history.clanMaxAge) this.history.clanMaxAge = {};
        if(!this.history.clanGenes) this.history.clanGenes = {};
        for (const gk in GENE_DEFS) {
            if (!this.history.clanGenes[gk]) this.history.clanGenes[gk] = {};
        }

        // 1. Añadir el valor a las familias que ya están en el historial  
        for (let t in this.history.surnames) {
            this.history.surnames[t].push(curnamesTemp[t] || 0);
            
            // Backwards compat
            const spdAvg = curnamesTemp[t] ? (clanGeneAcc[t]?.creatureSpeed / curnamesTemp[t]) : null;
            if(!this.history.clanSpeed[t]) this.history.clanSpeed[t] = new Array(Math.max(0, this.history.epochs.length - 1)).fill(null);
            this.history.clanSpeed[t].push(spdAvg);

            const ageAvg = curnamesTemp[t] ? (clanGeneAcc[t]?.maxAge / curnamesTemp[t]) : null;
            if(!this.history.clanMaxAge[t]) this.history.clanMaxAge[t] = new Array(Math.max(0, this.history.epochs.length - 1)).fill(null);
            this.history.clanMaxAge[t].push(ageAvg);

            // All 10 genes
            for (const gk in GENE_DEFS) {
                const avg = curnamesTemp[t] ? (clanGeneAcc[t]?.[gk] / curnamesTemp[t]) : null;
                if (!this.history.clanGenes[gk][t]) this.history.clanGenes[gk][t] = new Array(Math.max(0, this.history.epochs.length - 1)).fill(null);
                this.history.clanGenes[gk][t].push(avg);
            }
        }
        
        // 2. Si hay familias nuevas en este tick que no estaban en el historial, acomodar su array 
        for (let t in curnamesTemp) {
            if (!this.history.surnames[t]) {
                const len = Math.max(0, this.history.epochs.length - 1);
                
                this.history.surnames[t] = new Array(len).fill(0);
                this.history.surnames[t].push(curnamesTemp[t]);
                
                this.history.clanSpeed[t] = new Array(len).fill(null);
                this.history.clanSpeed[t].push(clanGeneAcc[t].creatureSpeed / curnamesTemp[t]);

                this.history.clanMaxAge[t] = new Array(len).fill(null);
                this.history.clanMaxAge[t].push(clanGeneAcc[t].maxAge / curnamesTemp[t]);

                // All 10 genes
                for (const gk in GENE_DEFS) {
                    if (!this.history.clanGenes[gk][t]) this.history.clanGenes[gk][t] = new Array(len).fill(null);
                    this.history.clanGenes[gk][t].push(clanGeneAcc[t][gk] / curnamesTemp[t]);
                }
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
    saveToStorage(prefix = 'bion_state') {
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
                tsF: b.ticksSinceFood,
                genes: b.genes
            })),
            hist: this.history,
            deadRecs: this.deadRecords,
            founders: this.founderStats
        };
        localStorage.setItem(`${prefix}_data`, JSON.stringify(state));

        // Encode Float32Array to base64
        const binary = new Uint8Array(this.env.grid.buffer);
        let binaryString = '';
        for(let i=0; i<binary.byteLength; i+=1000) { 
            // chunked to prevent stack limits
            const chunk = Array.from(binary.subarray(i, i+1000));
            binaryString += String.fromCharCode(...chunk);
        }
        localStorage.setItem(`${prefix}_grid`, btoa(binaryString));

        if (prefix === 'bion_state' && this.epoch === 0) {
            localStorage.setItem('bion_initial_state_data', JSON.stringify(state));
            localStorage.setItem('bion_initial_state_grid', btoa(binaryString));
            localStorage.setItem('bion_initial_walls', JSON.stringify(typeof containmentWalls !== 'undefined' ? containmentWalls : []));
        }
    }

    loadFromStorage(prefix = 'bion_state') {
        try {
            const stateStr = localStorage.getItem(`${prefix}_data`);
            const gridStr = localStorage.getItem(`${prefix}_grid`);
            if (stateStr && gridStr) {
                const state = JSON.parse(stateStr);
                this.maxGeneration = state.maxGen || 1;
                this.totalInitialGlucose = state.totalInitial || 0;
                this.epoch = state.epoch || 0;
                this.extinctionEpoch = state.extinctionEpoch || null;
                this.markedCount = state.markedCount || 0;
                
                CONFIG.INDIVIDUAL_MODE = state.individualMode || false;
                document.getElementById('input-individual-mode').checked = CONFIG.INDIVIDUAL_MODE;
                // Update gene panel opacity
                updateGenePanelState();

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
                    // Restaurar genes: nuevo formato primero, luego fallback a viejo formato
                    if (bd.genes) {
                        b.genes = { ...bd.genes };
                    } else {
                        // Migración desde formato antiguo (solo tenía maxAge y speed)
                        b.genes.maxAge = bd.maxAge || b.genes.maxAge;
                        b.genes.creatureSpeed = bd.cSp || b.genes.creatureSpeed;
                    }
                    b.maxAgeParams = b.genes.maxAge;
                    b.creatureSpeedParams = b.genes.creatureSpeed;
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
                
                // Migration: ensure founderStats have genes data (older saves may not)
                for (const surname in this.founderStats) {
                    if (!this.founderStats[surname].genes) {
                        // Try to reconstruct from a living bacterium of this family
                        const member = this.bacteria.find(b => b.baseLastName === surname);
                        if (member) {
                            this.founderStats[surname].genes = { ...member.genes };
                        }
                    }
                }
                
                return true;
            }
        } catch(e) {
            console.error("Error loading state", e);
        }
        return false;
    }
}

// ========================================
// === HISTORY MANAGER (UNDO/REDO) ===
// ========================================
class HistoryManager {
    constructor(maxSteps = 30) {
        this.undoStack = [];
        this.redoStack = [];
        this.maxSteps = maxSteps;
        this.isRestoring = false;
    }

    saveState() {
        if (this.isRestoring || typeof simulation === 'undefined' || !simulation) return;
        const state = {
            grid: new Float32Array(simulation.env.grid),
            bacteria: simulation.bacteria.map(b => ({
                x: b.x, y: b.y, g: b.generation, age: b.age, health: b.bodyWallHealth,
                e: b.energia, r: b.reserva_glucosa, maxAge: b.maxAgeParams, cSp: b.creatureSpeedParams,
                alive: b.alive, disTimer: b.disintegrateTimer, gluVal: b.glucoseValue,
                ch: b.childrenCount, bz: b.birthZoneScore, dist: b.distanceCovered,
                fN: b.firstName, lN: b.baseLastName,
                bE: b.bornEpoch, dE: b.diedEpoch,
                mk: b.isMarked, mC: b.markerColor,
                tsF: b.ticksSinceFood,
                genes: b.genes ? { ...b.genes } : null
            })),
            walls: JSON.parse(JSON.stringify(containmentWalls)),
            pop: CONFIG.START_POPULATION
        };
        this.undoStack.push(state);
        if (this.undoStack.length > this.maxSteps) this.undoStack.shift();
        this.redoStack = []; 
        this.updateButtons();
    }

    saveCurrentTo(stack) {
        if (typeof simulation === 'undefined' || !simulation) return;
        const state = {
            grid: new Float32Array(simulation.env.grid),
            bacteria: simulation.bacteria.map(b => ({
                x: b.x, y: b.y, g: b.generation, age: b.age, health: b.bodyWallHealth,
                e: b.energia, r: b.reserva_glucosa, maxAge: b.maxAgeParams, cSp: b.creatureSpeedParams,
                alive: b.alive, disTimer: b.disintegrateTimer, gluVal: b.glucoseValue,
                ch: b.childrenCount, bz: b.birthZoneScore, dist: b.distanceCovered,
                fN: b.firstName, lN: b.baseLastName,
                bE: b.bornEpoch, dE: b.diedEpoch,
                mk: b.isMarked, mC: b.markerColor,
                tsF: b.ticksSinceFood,
                genes: b.genes ? { ...b.genes } : null
            })),
            walls: JSON.parse(JSON.stringify(containmentWalls)),
            pop: CONFIG.START_POPULATION
        };
        stack.push(state);
    }

    undo() {
        if (this.undoStack.length === 0) return;
        this.isRestoring = true;
        this.saveCurrentTo(this.redoStack);
        const state = this.undoStack.pop();
        this.restoreState(state);
        this.isRestoring = false;
        this.updateButtons();
    }

    redo() {
        if (this.redoStack.length === 0) return;
        this.isRestoring = true;
        this.saveCurrentTo(this.undoStack);
        const state = this.redoStack.pop();
        this.restoreState(state);
        this.isRestoring = false;
        this.updateButtons();
    }
    
    clear() {
        this.undoStack = [];
        this.redoStack = [];
        this.updateButtons();
    }

    restoreState(state) {
        simulation.env.grid = new Float32Array(state.grid);
        simulation.bacteria = state.bacteria.map(bd => {
            const b = new BionSimplex(bd.x, bd.y, simulation.env, bd.g);
            b.age = bd.age;
            b.genes = bd.genes ? { ...bd.genes } : b.genes;
            b.maxAgeParams = b.genes.maxAge || bd.maxAge || b.maxAgeParams;
            b.creatureSpeedParams = b.genes.creatureSpeed || bd.cSp || b.creatureSpeedParams;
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
        
        simulation.markedBacteria = simulation.bacteria.filter(b => b.isMarked);
        
        containmentWalls = JSON.parse(JSON.stringify(state.walls));
        CONFIG.START_POPULATION = state.pop;
        if(document.getElementById('input-pop')) document.getElementById('input-pop').value = state.pop;
        
        simulation.founderStats = {};
        for (const b of simulation.bacteria) {
            simulation.founderStats[b.baseLastName] = {
                speed: b.creatureSpeedParams,
                birthZone: b.birthZoneScore,
                maxAge: b.maxAgeParams,
                genes: { ...b.genes }
            };
        }
        
        selectedBacteria = null;
        selectedGeometry = null;
        document.getElementById('inspector-panel').style.display = 'none';
        
        if (!isRunning) {
            simulation.render(ctx);
            if (typeof renderWalls === 'function') renderWalls(ctx);
            updateUI();
        }
        simulation.saveToStorage('bion_state');
    }

    updateButtons() {
        const btnUndo = document.getElementById('btn-undo');
        const btnRedo = document.getElementById('btn-redo');
        if (btnUndo) {
            btnUndo.disabled = this.undoStack.length === 0;
            btnUndo.classList.toggle('disabled', this.undoStack.length === 0);
        }
        if (btnRedo) {
            btnRedo.disabled = this.redoStack.length === 0;
            btnRedo.classList.toggle('disabled', this.redoStack.length === 0);
        }
    }
}
const historyMgr = new HistoryManager();

function getNextPredefinedClanName(sim) {
    const activeNames = new Set(sim.bacteria.map(b => b.baseLastName));
    for (const clan of PREDEFINED_CLANS) {
        if (!activeNames.has(clan.name)) {
            return clan.name;
        }
    }
    return null;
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
            const currentMaxAge = Math.floor(selectedBacteria.getGene('maxAge'));
            document.getElementById('insp-gen').innerText = selectedBacteria.generation;
            document.getElementById('insp-age').innerText = selectedBacteria.age + " / " + currentMaxAge;
            document.getElementById('insp-glu').innerText = selectedBacteria.reserva_glucosa.toFixed(1) + " / " + selectedBacteria.getGene('reserveCapacity').toFixed(0);
            document.getElementById('insp-health').innerText = selectedBacteria.bodyWallHealth.toFixed(1) + "%";
            document.getElementById('insp-children').innerText = selectedBacteria.childrenCount;
            document.getElementById('insp-birth').innerText = selectedBacteria.birthZoneScore + " / 10";
            document.getElementById('insp-died').innerText = selectedBacteria.diedEpoch !== null ? selectedBacteria.diedEpoch : "Vivo";
            
            // Mostrar genes en el inspector
            const genesEl = document.getElementById('insp-genes');
            if (genesEl) {
                let genesHtml = '';
                for (const geneKey in GENE_DEFS) {
                    const def = GENE_DEFS[geneKey];
                    const val = selectedBacteria.genes[geneKey];
                    const globalVal = CONFIG[def.key];
                    const pct = ((val - def.min) / (def.max - def.min)) * 100;
                    genesHtml += `<div class="gene-bar-row">
                        <span class="gene-bar-label">${def.label}</span>
                        <div class="gene-bar-track"><div class="gene-bar-fill" style="width:${pct}%"></div></div>
                        <span class="gene-bar-val">${val.toFixed(2)}${def.unit}</span>
                    </div>`;
                }
                genesEl.innerHTML = genesHtml;
            }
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
        // Count living members per family
        const counts = {};
        for (const b of simulation.bacteria) {
            if (b.alive) {
                counts[b.baseLastName] = (counts[b.baseLastName] || 0) + 1;
            }
        }
        
        // Build a unified list: all founder families, sorted by living count (alive first, then extinct)
        const founders = simulation.founderStats || {};
        const allFamilies = Object.keys(founders);
        const aliveFamilies = allFamilies.filter(n => (counts[n] || 0) > 0).sort((a,b) => (counts[b]||0) - (counts[a]||0));
        const extinctFamilies = allFamilies.filter(n => !counts[n] || counts[n] === 0).sort();
        const sortedFamilies = [...aliveFamilies, ...extinctFamilies];
        
        // Preserve expanded state between updates
        if (!window._familyExpandedState) window._familyExpandedState = {};
        
        let html = '';
        for (const name of sortedFamilies) {
            const count = counts[name] || 0;
            const isExtinct = count === 0;
            const hColor = getClanColor(name);
            const color = `hsl(${hColor.h}, ${hColor.s}%, ${hColor.l}%)`;
            const isExpanded = !!window._familyExpandedState[name];
            const founderData = founders[name];
            
            // Build gene bars HTML if founder has genes data
            let genesHtml = '';
            if (founderData && founderData.genes) {
                for (const geneKey in GENE_DEFS) {
                    const def = GENE_DEFS[geneKey];
                    const val = founderData.genes[geneKey];
                    if (val === undefined) continue;
                    const pct = ((val - def.min) / (def.max - def.min)) * 100;
                    genesHtml += `<div class="gene-bar-row">
                        <span class="gene-bar-label">${def.label}</span>
                        <div class="gene-bar-track"><div class="gene-bar-fill" style="width:${pct}%"></div></div>
                        <span class="gene-bar-val">${val.toFixed(2)}${def.unit}</span>
                    </div>`;
                }
            }
            
            html += `<div class="family-sidebar-card ${isExtinct ? 'extinct' : ''}" data-family-name="${name}">
                <div class="family-sidebar-header" style="border-left-color: ${color};">
                    <div class="family-sidebar-info">
                        <span class="family-sidebar-name" style="color: ${color};">Fam. ${name}</span>
                        ${isExtinct ? '<span class="family-sidebar-extinct-tag">EXTINTA</span>' : ''}
                    </div>
                    <span class="family-sidebar-count" style="${isExtinct ? 'color: #64748b;' : ''}">${isExtinct ? '✝' : count}</span>
                </div>
                <div class="family-sidebar-genes" style="display: ${isExpanded ? 'block' : 'none'};">
                    <div class="family-sidebar-genes-title">Genoma Fundador</div>
                    ${genesHtml}
                </div>
            </div>`;
        }
        familyContainer.innerHTML = html;
        
        // Attach click listeners for expand/collapse
        familyContainer.querySelectorAll('.family-sidebar-card').forEach(card => {
            card.querySelector('.family-sidebar-header').addEventListener('click', () => {
                const fname = card.dataset.familyName;
                const genesDiv = card.querySelector('.family-sidebar-genes');
                const isOpen = genesDiv.style.display !== 'none';
                genesDiv.style.display = isOpen ? 'none' : 'block';
                window._familyExpandedState[fname] = !isOpen;
            });
        });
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
    if (typeof renderWalls === 'function') renderWalls(ctx);
    
    // UI Update (throttle)
    if(timestamp - lastSaveTime > 1000) {
        updateUI();
        simulation.saveToStorage();
        lastSaveTime = timestamp;
    }

    animationFrameId = requestAnimationFrame(loop);
}

// ========================================
// === HERRAMIENTAS (TOOLS SYSTEM) ===
// ========================================
let currentTool = 'select'; // 'select' | 'populate' | 'food' | 'wall'
let currentWallShape = 'line'; // 'line' | 'rect' | 'circle' | 'triangle'
let populateCount = 1;
let brushSize = 5;       // logical units
let brushHardness = 50;  // 0-100
let containmentWalls = []; // [{x1,y1,x2,y2}, ...]
let wallDrawing = null;   // {x1,y1} while drawing
let brushAdjusting = false;
let brushAdjustStartX = 0;
let brushAdjustStartY = 0;
let brushAdjustStartSize = 0;
let brushAdjustStartHardness = 0;
let isFoodPainting = false;

// Brush preview element
const brushPreview = document.createElement('div');
brushPreview.className = 'brush-preview';
brushPreview.style.display = 'none';
const brushPreviewInner = document.createElement('div');
brushPreviewInner.className = 'brush-preview-inner';
brushPreview.appendChild(brushPreviewInner);
document.body.appendChild(brushPreview);

// Canvas container ref
const canvasContainer = canvas.parentElement;

// Load initial walls if parsing fails
let initialWallsLoaded = false;
try {
    const w = localStorage.getItem('bion_initial_walls');
    if (w) containmentWalls = JSON.parse(w);
} catch(e) {}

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
    if (typeof renderWalls === 'function') renderWalls(ctx);
    updateUI();
}

const btnPlayPause = document.getElementById('btn-play-pause');
const btnReset = document.getElementById('btn-reset');
const btnNewExp = document.getElementById('btn-new-exp');
const inputPop = document.getElementById('input-pop');
const inputSpeed = document.getElementById('input-speed');
const speedVal = document.getElementById('speed-val');
const btnRegenGlucose = document.getElementById('btn-regen-glucose');
const inputGlucoseAmt = document.getElementById('input-glucose-amt');
const gluAmtVal = document.getElementById('glu-amt-val');
const inputIndividualMode = document.getElementById('input-individual-mode');

// Initialize settings from DOM
CONFIG.START_POPULATION = parseInt(inputPop.value) || 10;
CONFIG.GLUCOSE_BLOBS = parseInt(inputGlucoseAmt.value) || 15;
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

// === GENE PANEL: Manual (Global) vs Aleatorio (Individual) ===
function updateGenePanelState() {
    const panel = document.getElementById('gene-sliders-container');
    if (!panel) return;
    const isIndividual = CONFIG.INDIVIDUAL_MODE;
    // Deshabilitar/habilitar sliders del panel de genes
    const sliders = panel.querySelectorAll('input[type=range]');
    sliders.forEach(s => {
        s.disabled = isIndividual;
    });
    panel.style.opacity = isIndividual ? '0.4' : '1';
    panel.style.pointerEvents = isIndividual ? 'none' : 'auto';
    // Update mode label
    const modeLabel = document.getElementById('gene-mode-label');
    if (modeLabel) {
        modeLabel.textContent = isIndividual ? 'Aleatorio (Individual)' : 'Manual (Global)';
        modeLabel.style.color = isIndividual ? '#f59e0b' : 'var(--accent-color)';
    }
}

inputIndividualMode.addEventListener('change', (e) => {
    CONFIG.INDIVIDUAL_MODE = e.target.checked;
    updateGenePanelState();
});

// Clan color toggle
const inputClanColor = document.getElementById('input-clan-color');
inputClanColor.checked = CLAN_COLOR_MODE;
inputClanColor.addEventListener('change', (e) => {
    CLAN_COLOR_MODE = e.target.checked;
    if (!isRunning) {
        simulation.render(ctx);
        if (typeof renderWalls === 'function') renderWalls(ctx);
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
        if (!isRunning) { simulation.render(ctx); if (typeof renderWalls === 'function') renderWalls(ctx); }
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
        if (!isRunning) { simulation.render(ctx); if (typeof renderWalls === 'function') renderWalls(ctx); }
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
        if (typeof renderWalls === 'function') renderWalls(ctx);
    }
});

inputGlucoseAmt.addEventListener('input', (e) => {
    CONFIG.GLUCOSE_BLOBS = parseInt(e.target.value);
    gluAmtVal.innerText = CONFIG.GLUCOSE_BLOBS;
    if (!isRunning) {
        simulation.env.generateFood();
        simulation.totalInitialGlucose = simulation.env.totalGlucose();
        simulation.render(ctx);
        if (typeof renderWalls === 'function') renderWalls(ctx);
        updateUI();
        simulation.saveToStorage();
    }
});

inputPop.addEventListener('input', (e) => {
    let target = parseInt(e.target.value) || 0;
    CONFIG.START_POPULATION = target;
    
    if (!isRunning) {
        while (simulation.bacteria.length < target) {
            const predefinedName = getNextPredefinedClanName(simulation);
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
                maxAge: b.maxAgeParams,
                genes: { ...b.genes }
            };
        }

        simulation.render(ctx);
        if (typeof renderWalls === 'function') renderWalls(ctx);
        updateUI();
        simulation.saveToStorage();
    }
});

function toggleModifiers(disabled) {
    if (btnPlayPause) {
        const iconPlay = document.getElementById('icon-play');
        const iconPause = document.getElementById('icon-pause');
        if (iconPlay) iconPlay.style.display = disabled ? 'none' : 'block';
        if (iconPause) iconPause.style.display = disabled ? 'block' : 'none';
        
        if (disabled) btnPlayPause.classList.add('playing');
        else btnPlayPause.classList.remove('playing');
    }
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
    simulation.render(ctx); if (typeof renderWalls === 'function') renderWalls(ctx); // Elimina el aro selector en pausa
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
    if (typeof renderWalls === 'function') renderWalls(ctx);
    simulation.saveToStorage();
});

// Tool functions

function setActiveTool(tool) {
    currentTool = tool;
    // Update button states
    document.querySelectorAll('.tool-btn:not(.tool-action)').forEach(btn => btn.classList.remove('active'));
    const btnMap = { select: 'tool-select', populate: 'tool-populate', food: 'tool-food', wall: 'tool-wall' };
    const activeBtn = document.getElementById(btnMap[tool]);
    if (activeBtn) activeBtn.classList.add('active');
    
    // Show/hide options
    document.getElementById('tool-populate-options').style.display = tool === 'populate' ? 'flex' : 'none';
    document.getElementById('tool-food-options').style.display = tool === 'food' ? 'flex' : 'none';
    document.getElementById('tool-wall-options').style.display = tool === 'wall' ? 'flex' : 'none';
    
    // Cursor class
    canvasContainer.className = 'canvas-container tool-' + tool;
    
    // Brush preview
    brushPreview.style.display = tool === 'food' ? 'block' : 'none';
}

// Shape tool buttons
document.querySelectorAll('.shape-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
        document.querySelectorAll('.shape-btn').forEach(b => b.classList.remove('active'));
        e.currentTarget.classList.add('active');
        currentWallShape = e.currentTarget.getAttribute('data-shape');
    });
});

// Tool button clicks
document.getElementById('tool-select').addEventListener('click', () => setActiveTool('select'));
document.getElementById('tool-populate').addEventListener('click', () => setActiveTool('populate'));
document.getElementById('tool-food').addEventListener('click', () => setActiveTool('food'));
document.getElementById('tool-wall').addEventListener('click', () => setActiveTool('wall'));

// Keyboard shortcuts
document.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
    
    if (e.ctrlKey) {
        if (e.key.toLowerCase() === 'z') { e.preventDefault(); historyMgr.undo(); }
        if (e.key.toLowerCase() === 'y') { e.preventDefault(); historyMgr.redo(); }
    } else {
        switch(e.key.toLowerCase()) {
            case 's': setActiveTool('select'); break;
            case 'p': setActiveTool('populate'); break;
            case 'a': setActiveTool('food'); break;
            case 'w': setActiveTool('wall'); break;
            case 'g': document.getElementById('btn-drop-glucose').click(); break;
        }
    }
});

// History UI buttons
const btnUndo = document.getElementById('btn-undo');
const btnRedo = document.getElementById('btn-redo');
if (btnUndo) btnUndo.addEventListener('click', () => historyMgr.undo());
if (btnRedo) btnRedo.addEventListener('click', () => historyMgr.redo());

// Populate count num-select
document.getElementById('populate-count-dec').addEventListener('click', () => {
    populateCount = Math.max(1, populateCount - 1);
    document.getElementById('populate-count-val').textContent = populateCount;
});
document.getElementById('populate-count-inc').addEventListener('click', () => {
    populateCount = Math.min(50, populateCount + 1);
    document.getElementById('populate-count-val').textContent = populateCount;
});

// Brush size / hardness sliders
const inputBrushSize = document.getElementById('input-brush-size');
const brushSizeValEl = document.getElementById('brush-size-val');
const inputBrushHardness = document.getElementById('input-brush-hardness');
const brushHardnessValEl = document.getElementById('brush-hardness-val');

inputBrushSize.addEventListener('input', (e) => {
    brushSize = parseInt(e.target.value);
    brushSizeValEl.textContent = brushSize;
});
inputBrushHardness.addEventListener('input', (e) => {
    brushHardness = parseInt(e.target.value);
    brushHardnessValEl.textContent = brushHardness + '%';
});

function updateBrushPreview(clientX, clientY) {
    if (currentTool !== 'food') return;
    const scaleX = VW / CONFIG.GRID_W;
    const pixelSize = brushSize * scaleX * 2;
    brushPreview.style.width = pixelSize + 'px';
    brushPreview.style.height = pixelSize + 'px';
    brushPreview.style.left = (clientX - pixelSize / 2) + 'px';
    brushPreview.style.top = (clientY - pixelSize / 2) + 'px';
    // Hardness inner circle (shows the hard core)
    const hardPct = brushHardness;
    brushPreviewInner.style.width = hardPct + '%';
    brushPreviewInner.style.height = hardPct + '%';
}

// Track mouse over canvas for brush preview
canvas.addEventListener('mousemove', (e) => {
    // Check resizing handle
    if (resizingGeometryHandle !== null && originalResizingBounds) {
        const rect = canvas.getBoundingClientRect();
        const scaleX = VW / CONFIG.GRID_W;
        const scaleY = VH / CONFIG.GRID_H;
        let extX = ((e.clientX - rect.left) / rect.width * VW) / scaleX;
        let extY = ((e.clientY - rect.top) / rect.height * VH) / scaleY;

        if (resizingGeometryHandle === -1 && originalDragStartPointer) {
            const dx = extX - originalDragStartPointer.x;
            const dy = extY - originalDragStartPointer.y;
            for (let j = 0; j < containmentWalls.length; j++) {
                if (containmentWalls[j].groupId === selectedGeometry) {
                    const origWall = originalResizingWalls[j];
                    containmentWalls[j].x1 = Math.max(0, Math.min(CONFIG.GRID_W - 1, origWall.x1 + dx));
                    containmentWalls[j].y1 = Math.max(0, Math.min(CONFIG.GRID_H - 1, origWall.y1 + dy));
                    containmentWalls[j].x2 = Math.max(0, Math.min(CONFIG.GRID_W - 1, origWall.x2 + dx));
                    containmentWalls[j].y2 = Math.max(0, Math.min(CONFIG.GRID_H - 1, origWall.y2 + dy));
                }
            }
            if (!isRunning) {
                simulation.render(ctx);
                renderWalls(ctx);
            }
            return;
        }

        let {minX, minY, maxX, maxY} = originalResizingBounds;
        if (resizingGeometryHandle === 0) { minX = extX; minY = extY; }
        if (resizingGeometryHandle === 1) { minY = extY; }
        if (resizingGeometryHandle === 2) { maxX = extX; minY = extY; }
        if (resizingGeometryHandle === 3) { minX = extX; }
        if (resizingGeometryHandle === 4) { maxX = extX; }
        if (resizingGeometryHandle === 5) { minX = extX; maxY = extY; }
        if (resizingGeometryHandle === 6) { maxY = extY; }
        if (resizingGeometryHandle === 7) { maxX = extX; maxY = extY; }

        const MIN_SIZE = 1.0;
        if (maxX - minX < MIN_SIZE) {
            if ([0, 3, 5].includes(resizingGeometryHandle)) minX = maxX - MIN_SIZE;
            else maxX = minX + MIN_SIZE;
        }
        if (maxY - minY < MIN_SIZE) {
            if ([0, 1, 2].includes(resizingGeometryHandle)) minY = maxY - MIN_SIZE;
            else maxY = minY + MIN_SIZE;
        }
        
        const origW = originalResizingBounds.maxX - originalResizingBounds.minX || 0.001;
        const origH = originalResizingBounds.maxY - originalResizingBounds.minY || 0.001;
        const newW = maxX - minX;
        const newH = maxY - minY;

        for (let j = 0; j < containmentWalls.length; j++) {
            if (containmentWalls[j].groupId === selectedGeometry) {
                const origWall = originalResizingWalls[j];
                const nx1 = (origWall.x1 - originalResizingBounds.minX) / origW;
                const ny1 = (origWall.y1 - originalResizingBounds.minY) / origH;
                const nx2 = (origWall.x2 - originalResizingBounds.minX) / origW;
                const ny2 = (origWall.y2 - originalResizingBounds.minY) / origH;
                containmentWalls[j].x1 = Math.max(0, Math.min(CONFIG.GRID_W - 1, minX + nx1 * newW));
                containmentWalls[j].y1 = Math.max(0, Math.min(CONFIG.GRID_H - 1, minY + ny1 * newH));
                containmentWalls[j].x2 = Math.max(0, Math.min(CONFIG.GRID_W - 1, minX + nx2 * newW));
                containmentWalls[j].y2 = Math.max(0, Math.min(CONFIG.GRID_H - 1, minY + ny2 * newH));
            }
        }
        if (!isRunning) {
            simulation.render(ctx);
            renderWalls(ctx);
        }
        return; // handled
    }

    // handle cursor updates for geometry
    if (selectedGeometry && currentTool === 'select' && !isFoodPainting && !wallDrawing && !brushAdjusting) {
        const rect = canvas.getBoundingClientRect();
        const logicalX = ((e.clientX - rect.left) / rect.width * VW) / (VW / CONFIG.GRID_W);
        const logicalY = ((e.clientY - rect.top) / rect.height * VH) / (VH / CONFIG.GRID_H);
        const handle = checkGeometryHandle(logicalX, logicalY);
        canvas.style.cursor = handle ? (handle.index === -1 ? 'move' : getGeometryHandles(0,0,0,0)[handle.index].cursor) : 'default';
    } else if (currentTool !== 'select') {
        canvas.style.cursor = 'crosshair';
    } else {
        canvas.style.cursor = 'default';
    }

    updateBrushPreview(e.clientX, e.clientY);
    
    // Brush adjustment with Alt+RMB
    if (brushAdjusting) {
        const dx = e.clientX - brushAdjustStartX;
        const dy = e.clientY - brushAdjustStartY;
        brushSize = Math.max(1, Math.min(30, Math.round(brushAdjustStartSize + dx * 0.15)));
        brushHardness = Math.max(0, Math.min(100, Math.round(brushAdjustStartHardness - dy * 0.5)));
        inputBrushSize.value = brushSize;
        brushSizeValEl.textContent = brushSize;
        inputBrushHardness.value = brushHardness;
        brushHardnessValEl.textContent = brushHardness + '%';
        updateBrushPreview(e.clientX, e.clientY);
        return;
    }
    
        // Wall preview while drawing
    if (currentTool === 'wall' && wallDrawing) {
        if (!isRunning) {
            simulation.render(ctx);
            renderWalls(ctx);
        }
        const rectC = canvas.getBoundingClientRect();
        const scaleX = VW / CONFIG.GRID_W;
        const scaleY = VH / CONFIG.GRID_H;
        let startX = wallDrawing.x1 * scaleX;
        let startY = wallDrawing.y1 * scaleY;
        let endX = (e.clientX - rectC.left) / rectC.width * VW;
        let endY = (e.clientY - rectC.top) / rectC.height * VH;
        
        ctx.beginPath();
        let sWidth = endX - startX;
        let sHeight = endY - startY;

        if (e.shiftKey) { // Regular shapes
            if (currentWallShape === 'rect') {
                const maxDim = Math.max(Math.abs(sWidth), Math.abs(sHeight));
                sWidth = Math.sign(sWidth) * maxDim;
                sHeight = Math.sign(sHeight) * maxDim;
                endX = startX + sWidth;
                endY = startY + sHeight;
            } else if (currentWallShape === 'triangle') {
                const maxDim = Math.max(Math.abs(sWidth), Math.abs(sHeight));
                sWidth = Math.sign(sWidth) * maxDim;
                sHeight = Math.sign(sHeight) * Math.abs(sWidth) * (Math.sqrt(3) / 2);
                endX = startX + sWidth;
                endY = startY + sHeight;
            } else if (currentWallShape === 'line') {
                if (Math.abs(sWidth) > Math.abs(sHeight)) endY = startY;
                else endX = startX;
            }
        }

        if (currentWallShape === 'rect') {
            ctx.rect(startX, startY, sWidth, sHeight);
        } else if (currentWallShape === 'circle') {
            let radius = Math.sqrt(sWidth*sWidth + sHeight*sHeight);
            ctx.arc(startX, startY, radius, 0, Math.PI * 2);
        } else if (currentWallShape === 'triangle') {
            ctx.moveTo(startX + sWidth / 2, startY);
            ctx.lineTo(endX, endY);
            ctx.lineTo(startX, endY);
            ctx.closePath();
        } else { // line
            ctx.moveTo(startX, startY);
            ctx.lineTo(endX, endY);
        }

        ctx.strokeStyle = 'rgba(255, 100, 100, 0.5)';
        ctx.lineWidth = 3;
        ctx.setLineDash([6, 4]);
        ctx.stroke();
        ctx.setLineDash([]);
        
        return; // skip food painting if drawing wall
    }
    
    // Food painting while held
    if (isFoodPainting && currentTool === 'food') {
        const rect = canvas.getBoundingClientRect();
        const scaleX = VW / CONFIG.GRID_W;
        const scaleY = VH / CONFIG.GRID_H;
        const logicalX = ((e.clientX - rect.left) / rect.width * VW) / scaleX;
        const logicalY = ((e.clientY - rect.top) / rect.height * VH) / scaleY;
        const isErasing = e.ctrlKey;
        applyBrush(logicalX, logicalY, isErasing);
        brushPreview.classList.toggle('erasing', isErasing);
        if (!isRunning) {
            simulation.render(ctx);
            renderWalls(ctx);
            updateUI();
        }
    }
});

canvas.addEventListener('mouseenter', () => {
    if (currentTool === 'food') brushPreview.style.display = 'block';
});
canvas.addEventListener('mouseleave', () => {
    brushPreview.style.display = 'none';
});

// Alt+Right-click for brush adjustment
canvas.addEventListener('contextmenu', (e) => {
    if (currentTool === 'food' && e.altKey) {
        e.preventDefault();
    }
});

canvas.addEventListener('mousedown', (e) => {
    // Alt+RMB brush adjustment
    if (currentTool === 'food' && e.button === 2 && e.altKey) {
        e.preventDefault();
        brushAdjusting = true;
        brushAdjustStartX = e.clientX;
        brushAdjustStartY = e.clientY;
        brushAdjustStartSize = brushSize;
        brushAdjustStartHardness = brushHardness;
        return;
    }
    
    if (e.button !== 0) return; // Only left click for tools
    
    const rect = canvas.getBoundingClientRect();
    const clientX = e.clientX - rect.left;
    const clientY = e.clientY - rect.top;
    const scaleX = VW / CONFIG.GRID_W;
    const scaleY = VH / CONFIG.GRID_H;
    
    let logicalX = (clientX / rect.width * VW) / scaleX;
    let logicalY = (clientY / rect.height * VH) / scaleY;
    logicalX = Math.max(0, Math.min(CONFIG.GRID_W - 1, logicalX));
    logicalY = Math.max(0, Math.min(CONFIG.GRID_H - 1, logicalY));

    switch (currentTool) {
        case 'select':
            handleSelectTool(logicalX, logicalY, e);
            break;
        case 'populate':
            handlePopulateTool(logicalX, logicalY, e);
            break;
        case 'food':
            historyMgr.saveState();
            isFoodPainting = true;
            brushPreview.classList.toggle('erasing', e.ctrlKey);
            applyBrush(logicalX, logicalY, e.ctrlKey);
            if (!isRunning) {
                simulation.render(ctx);
                renderWalls(ctx);
                updateUI();
            }
            break;
        case 'wall':
            handleWallTool(logicalX, logicalY, e);
            break;
    }
});

window.addEventListener('mouseup', (e) => {
    if (resizingGeometryHandle !== null) {
        resizingGeometryHandle = null;
        originalResizingBounds = null;
        originalResizingWalls = null;
        simulation.saveToStorage('bion_state');
        return;
    }
    if (brushAdjusting) {
        brushAdjusting = false;
        return;
    }
    if (isFoodPainting) {
        isFoodPainting = false;
        if (currentTool === 'food') {
            brushPreview.classList.remove('erasing');
            simulation.saveToStorage();
        }
    }
    // Complete wall drawing
    if (currentTool === 'wall' && wallDrawing && e.button === 0) {
        const rectC = canvas.getBoundingClientRect();
        const scaleX = VW / CONFIG.GRID_W;
        const scaleY = VH / CONFIG.GRID_H;
        let endX = ((e.clientX - rectC.left) / rectC.width * VW) / scaleX;
        let endY = ((e.clientY - rectC.top) / rectC.height * VH) / scaleY;
        let startX = wallDrawing.x1;
        let startY = wallDrawing.y1;

        let w = endX - startX;
        let h = endY - startY;

        if (e.shiftKey) { // Regular shapes
            if (currentWallShape === 'rect') {
                const maxDim = Math.max(Math.abs(w), Math.abs(h));
                w = Math.sign(w) * maxDim;
                h = Math.sign(h) * maxDim;
                endX = startX + w;
                endY = startY + h;
            } else if (currentWallShape === 'triangle') {
                const maxDim = Math.max(Math.abs(w), Math.abs(h));
                w = Math.sign(w) * maxDim;
                h = Math.sign(h) * Math.abs(w) * (Math.sqrt(3) / 2);
                endX = startX + w;
                endY = startY + h;
            } else if (currentWallShape === 'line') {
                if (Math.abs(w) > Math.abs(h)) endY = startY;
                else endX = startX;
            }
        }

        const clampX = v => Math.max(0, Math.min(CONFIG.GRID_W - 1, v));
        const clampY = v => Math.max(0, Math.min(CONFIG.GRID_H - 1, v));
        const groupId = Date.now() + Math.random();

        const addSeg = (x1, y1, x2, y2) => {
            containmentWalls.push({ x1: clampX(x1), y1: clampY(y1), x2: clampX(x2), y2: clampY(y2), groupId });
        };

        const dist = Math.sqrt((endX-startX)**2 + (endY-startY)**2);
        if (dist > 1) { // Minimum length
            historyMgr.saveState();
            if (currentWallShape === 'rect') {
                addSeg(startX, startY, endX, startY);
                addSeg(endX, startY, endX, endY);
                addSeg(endX, endY, startX, endY);
                addSeg(startX, endY, startX, startY);
            } else if (currentWallShape === 'triangle') {
                addSeg(startX + w/2, startY, endX, endY);
                addSeg(endX, endY, startX, endY);
                addSeg(startX, endY, startX + w/2, startY);
            } else if (currentWallShape === 'circle') {
                const segs = 24;
                const r = dist;
                let prevX = startX + r, prevY = startY;
                for (let i = 1; i <= segs; i++) {
                    const angle = (i / segs) * Math.PI * 2;
                    const cx = startX + Math.cos(angle) * r;
                    const cy = startY + Math.sin(angle) * r;
                    addSeg(prevX, prevY, cx, cy);
                    prevX = cx; prevY = cy;
                }
            } else { // line
                addSeg(startX, startY, endX, endY);
            }

            if (!isRunning) {
                simulation.render(ctx);
                renderWalls(ctx);
            }
        }
        wallDrawing = null;
    }
});

// === TOOL HANDLERS ===
let selectedGeometry = null;
let resizingGeometryHandle = null;
let originalResizingBounds = null;
let originalResizingWalls = null;
let originalDragStartPointer = null;

function getGeometryHandles(minX, minY, maxX, maxY) {
    const mx = (minX + maxX) / 2;
    const my = (minY + maxY) / 2;
    return [
        {x: minX, y: minY, cursor: 'nwse-resize'}, // 0 TL
        {x: mx, y: minY, cursor: 'ns-resize'},     // 1 TC
        {x: maxX, y: minY, cursor: 'nesw-resize'}, // 2 TR
        {x: minX, y: my, cursor: 'ew-resize'},     // 3 ML
        {x: maxX, y: my, cursor: 'ew-resize'},     // 4 MR
        {x: minX, y: maxY, cursor: 'nesw-resize'}, // 5 BL
        {x: mx, y: maxY, cursor: 'ns-resize'},     // 6 BC
        {x: maxX, y: maxY, cursor: 'nwse-resize'}  // 7 BR
    ];
}

function checkGeometryHandle(logicalX, logicalY) {
    if (!selectedGeometry) return null;
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const w of containmentWalls) {
        if (w.groupId === selectedGeometry) {
            minX = Math.min(minX, w.x1, w.x2);
            minY = Math.min(minY, w.y1, w.y2);
            maxX = Math.max(maxX, w.x1, w.x2);
            maxY = Math.max(maxY, w.y1, w.y2);
        }
    }
    if (minX === Infinity) return null;
    const handles = getGeometryHandles(minX, minY, maxX, maxY);
    const THRESHOLD = 3.0;
    for (let i = 0; i < handles.length; i++) {
        const d = Math.max(Math.abs(handles[i].x - logicalX), Math.abs(handles[i].y - logicalY));
        if (d < THRESHOLD) return { index: i, bounds: {minX, minY, maxX, maxY} };
    }
    if (logicalX >= minX && logicalX <= maxX && logicalY >= minY && logicalY <= maxY) {
        return { index: -1, bounds: {minX, minY, maxX, maxY} };
    }
    return null;
}

function handleSelectTool(logicalX, logicalY, e) {
    if (selectedGeometry) {
        const handle = checkGeometryHandle(logicalX, logicalY);
        if (handle) {
            historyMgr.saveState();
            resizingGeometryHandle = handle.index;
            originalResizingBounds = handle.bounds;
            originalResizingWalls = JSON.parse(JSON.stringify(containmentWalls));
            if (handle.index === -1) {
                originalDragStartPointer = { x: logicalX, y: logicalY };
            }
            return;
        }
    }

    let clickedGeometryGroupId = null;
    let minDistG = 2.0;
    for (const w of containmentWalls) {
        const d = pointToSegmentDist(logicalX, logicalY, w.x1, w.y1, w.x2, w.y2);
        if (d < minDistG) {
            minDistG = d;
            clickedGeometryGroupId = w.groupId;
        }
    }

    let clickedIndex = -1;
    let minDistB = 3.0;
    for (let i = 0; i < simulation.bacteria.length; i++) {
        const b = simulation.bacteria[i];
        if (!b.alive && !b.disintegrating) continue;
        const dx = b.x - logicalX;
        const dy = b.y - logicalY;
        const dist = Math.sqrt(dx*dx + dy*dy);
        if (dist < minDistB) {
            minDistB = dist;
            clickedIndex = i;
        }
    }
    
    if (clickedIndex !== -1 && minDistB <= minDistG) {
        selectedBacteria = simulation.bacteria[clickedIndex];
        selectedGeometry = null;
        document.getElementById('inspector-panel').style.display = 'flex';
        updateUI();
        if (!isRunning) { simulation.render(ctx); renderWalls(ctx); }
    } else if (clickedGeometryGroupId !== null) {
        selectedGeometry = clickedGeometryGroupId;
        selectedBacteria = null;
        document.getElementById('inspector-panel').style.display = 'none';
        updateUI();
        if (!isRunning) { simulation.render(ctx); renderWalls(ctx); }
    } else {
        selectedBacteria = null;
        selectedGeometry = null;
        document.getElementById('inspector-panel').style.display = 'none';
        updateUI();
        if (!isRunning) { simulation.render(ctx); renderWalls(ctx); }
    }
}

function handlePopulateTool(logicalX, logicalY, e) {
    historyMgr.saveState();
    if (e.ctrlKey) {
        // Delete nearest bacteria
        let clickedIndex = -1;
        let minDist = 3.0;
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
        if (clickedIndex !== -1) {
            simulation.bacteria.splice(clickedIndex, 1);
        }
    } else {
        // Place bacteria
        for (let n = 0; n < populateCount; n++) {
            const offsetX = populateCount > 1 ? (Math.random() - 0.5) * 3 : 0;
            const offsetY = populateCount > 1 ? (Math.random() - 0.5) * 3 : 0;
            const px = Math.max(0, Math.min(CONFIG.GRID_W - 1, logicalX + offsetX));
            const py = Math.max(0, Math.min(CONFIG.GRID_H - 1, logicalY + offsetY));
            const predefinedName = getNextPredefinedClanName(simulation);
            const b = new BionSimplex(px, py, simulation.env, 1, null, null, predefinedName);
            simulation.bacteria.push(b);
        }
    }
    
    // Update founder stats
    simulation.founderStats = {};
    for (const b of simulation.bacteria) {
        simulation.founderStats[b.baseLastName] = {
            speed: b.creatureSpeedParams,
            birthZone: b.birthZoneScore,
            maxAge: b.maxAgeParams,
            genes: { ...b.genes }
        };
    }
    CONFIG.START_POPULATION = simulation.bacteria.length;
    inputPop.value = CONFIG.START_POPULATION;
    simulation.render(ctx);
    renderWalls(ctx);
    updateUI();
    simulation.saveToStorage();
}

function applyBrush(logicalX, logicalY, erasing) {
    const radius = brushSize;
    const hardness = brushHardness / 100;
    const intensity = erasing ? 0 : 2.0;
    
    const startX = Math.max(0, Math.floor(logicalX - radius));
    const endX = Math.min(CONFIG.GRID_W - 1, Math.ceil(logicalX + radius));
    const startY = Math.max(0, Math.floor(logicalY - radius));
    const endY = Math.min(CONFIG.GRID_H - 1, Math.ceil(logicalY + radius));
    
    for (let y = startY; y <= endY; y++) {
        for (let x = startX; x <= endX; x++) {
            const dx = x - logicalX;
            const dy = y - logicalY;
            const dist = Math.sqrt(dx*dx + dy*dy);
            if (dist <= radius) {
                const normalDist = dist / radius; // 0 at center, 1 at edge
                // Hardness: at 100% the brush is solid, at 0% it's a soft gradient
                let falloff;
                if (hardness >= 0.99) {
                    falloff = 1.0;
                } else {
                    // Sigmoid-like falloff controlled by hardness
                    const edge = hardness;
                    if (normalDist <= edge) {
                        falloff = 1.0;
                    } else {
                        falloff = 1.0 - ((normalDist - edge) / (1.0 - edge));
                        falloff = Math.max(0, falloff * falloff); // Quadratic fade
                    }
                }
                
                const idx = y * CONFIG.GRID_W + x;
                if (erasing) {
                    simulation.env.grid[idx] = Math.max(0, simulation.env.grid[idx] - 0.5 * falloff);
                } else {
                    simulation.env.grid[idx] += intensity * falloff * 0.3;
                }
            }
        }
    }
}

function handleWallTool(logicalX, logicalY, e) {
    if (e.ctrlKey) {
        historyMgr.saveState();
        // Delete nearest wall (and its whole group)
        let foundGroupId = null;
        let bestIdx = -1;
        let bestDist = 2.0; // threshold in logical units
        for (let i = 0; i < containmentWalls.length; i++) {
            const w = containmentWalls[i];
            const d = pointToSegmentDist(logicalX, logicalY, w.x1, w.y1, w.x2, w.y2);
            if (d < bestDist) {
                bestDist = d;
                bestIdx = i;
                foundGroupId = w.groupId;
            }
        }
        if (bestIdx !== -1) {
            if (foundGroupId !== undefined && foundGroupId !== null) {
                containmentWalls = containmentWalls.filter(w => w.groupId !== foundGroupId);
            } else {
                containmentWalls.splice(bestIdx, 1);
            }
            if (!isRunning) {
                simulation.render(ctx);
                renderWalls(ctx);
            }
        }
    } else {
        // Start drawing wall
        wallDrawing = { x1: logicalX, y1: logicalY };
    }
}

// === WALL COLLISION UTILITIES ===
function pointToSegmentDist(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const lenSq = dx*dx + dy*dy;
    if (lenSq === 0) return Math.sqrt((px-x1)**2 + (py-y1)**2);
    let t = ((px-x1)*dx + (py-y1)*dy) / lenSq;
    t = Math.max(0, Math.min(1, t));
    const projX = x1 + t*dx;
    const projY = y1 + t*dy;
    return Math.sqrt((px-projX)**2 + (py-projY)**2);
}

function segmentsIntersect(ax1, ay1, ax2, ay2, bx1, by1, bx2, by2) {
    const d1x = ax2 - ax1, d1y = ay2 - ay1;
    const d2x = bx2 - bx1, d2y = by2 - by1;
    const cross = d1x * d2y - d1y * d2x;
    if (Math.abs(cross) < 1e-10) return false;
    const t = ((bx1 - ax1) * d2y - (by1 - ay1) * d2x) / cross;
    const u = ((bx1 - ax1) * d1y - (by1 - ay1) * d1x) / cross;
    return t >= 0 && t <= 1 && u >= 0 && u <= 1;
}

// Check wall collision and deflect
function checkWallCollision(oldX, oldY, newX, newY) {
    for (const wall of containmentWalls) {
        if (segmentsIntersect(oldX, oldY, newX, newY, wall.x1, wall.y1, wall.x2, wall.y2)) {
            // Reflect: compute wall normal
            const wx = wall.x2 - wall.x1;
            const wy = wall.y2 - wall.y1;
            const wLen = Math.sqrt(wx*wx + wy*wy);
            const nx = -wy / wLen;
            const ny = wx / wLen;
            return { blocked: true, nx, ny };
        }
    }
    return { blocked: false };
}

// Render walls on canvas
function renderWalls(ctx) {
    if (containmentWalls.length === 0) return;
    const scaleX = VW / CONFIG.GRID_W;
    const scaleY = VH / CONFIG.GRID_H;
    
    ctx.save();
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    
    for (const wall of containmentWalls) {
        const isSelected = selectedGeometry === wall.groupId;
        // Glow
        ctx.strokeStyle = isSelected ? 'rgba(50, 150, 255, 0.4)' : 'rgba(255, 80, 80, 0.25)';
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.moveTo(wall.x1 * scaleX, wall.y1 * scaleY);
        ctx.lineTo(wall.x2 * scaleX, wall.y2 * scaleY);
        ctx.stroke();
        // Core
        ctx.strokeStyle = isSelected ? 'rgba(50, 200, 255, 0.9)' : 'rgba(255, 100, 100, 0.8)';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(wall.x1 * scaleX, wall.y1 * scaleY);
        ctx.lineTo(wall.x2 * scaleX, wall.y2 * scaleY);
        ctx.stroke();
        // Endpoints
        ctx.fillStyle = isSelected ? 'rgba(50, 200, 255, 0.9)' : 'rgba(255, 120, 120, 0.9)';
        ctx.beginPath();
        ctx.arc(wall.x1 * scaleX, wall.y1 * scaleY, 3, 0, Math.PI*2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(wall.x2 * scaleX, wall.y2 * scaleY, 3, 0, Math.PI*2);
        ctx.fill();
    }

    // Draw selection handles
    if (selectedGeometry && currentTool === 'select') {
        let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
        for (const w of containmentWalls) {
            if (w.groupId === selectedGeometry) {
                minX = Math.min(minX, w.x1, w.x2);
                minY = Math.min(minY, w.y1, w.y2);
                maxX = Math.max(maxX, w.x1, w.x2);
                maxY = Math.max(maxY, w.y1, w.y2);
            }
        }
        if (minX !== Infinity) {
            // box
            ctx.strokeStyle = '#3b82f6';
            ctx.lineWidth = 1;
            ctx.setLineDash([4, 4]);
            ctx.strokeRect(minX * scaleX, minY * scaleY, (maxX - minX) * scaleX, (maxY - minY) * scaleY);
            ctx.setLineDash([]);
            // handles
            const handles = getGeometryHandles(minX, minY, maxX, maxY);
            ctx.fillStyle = '#ffffff';
            ctx.strokeStyle = '#3b82f6';
            ctx.lineWidth = 1;
            for (const h of handles) {
                ctx.fillRect(h.x * scaleX - 3, h.y * scaleY - 3, 6, 6);
                ctx.strokeRect(h.x * scaleX - 3, h.y * scaleY - 3, 6, 6);
            }
        }
    }

    ctx.restore();
}

// Glucose rain (moved from old button)
document.getElementById('btn-drop-glucose').addEventListener('click', () => {
    if (simulation && simulation.env) {
        historyMgr.saveState();
        simulation.env.addRandomGlucose(5, 2.0);
        simulation.render(ctx);
        renderWalls(ctx);
        if(!isRunning) updateUI();
    }
});

inputSpeed.addEventListener('input', (e) => {
    simulationSpeed = parseFloat(e.target.value);
    speedVal.innerText = simulationSpeed.toFixed(1) + 'x';
});

btnRegenGlucose.addEventListener('click', () => {
    historyMgr.saveState();
    simulation.env.generateFood();
    simulation.totalInitialGlucose = simulation.env.totalGlucose();
    simulation.saveToStorage();
    simulation.render(ctx);
    renderWalls(ctx);
    updateUI();
});

btnPlayPause.addEventListener('click', () => {
    if (!isRunning) {
        isRunning = true;
        toggleModifiers(true);
        lastSaveTime = performance.now();
        loop(performance.now());
    } else {
        isRunning = false;
        toggleModifiers(false);
        if (animationFrameId) cancelAnimationFrame(animationFrameId);
        simulation.saveToStorage();
        updateUI();
    }
});

btnReset.addEventListener('click', () => {
    isRunning = false;
    toggleModifiers(false);
    selectedBacteria = null;
    document.getElementById('inspector-panel').style.display = 'none';
    if (animationFrameId) cancelAnimationFrame(animationFrameId);
    
    if (localStorage.getItem('bion_initial_state_data')) {
        simulation = new Simulation();
        simulation.loadFromStorage('bion_initial_state');
        
        const wallsStr = localStorage.getItem('bion_initial_walls');
        if (wallsStr) {
            try { containmentWalls = JSON.parse(wallsStr); } catch(e) { containmentWalls = []; }
        } else {
            containmentWalls = [];
        }
    } else {
        localStorage.removeItem('bion_state_data');
        localStorage.removeItem('bion_state_grid');
        containmentWalls = [];
        CONFIG.START_POPULATION = parseInt(inputPop.value) || 10;
        simulation = new Simulation();
        simulation.init();
    }
    
    selectedGeometry = null;
    historyMgr.clear();
    
    simulation.render(ctx);
    if (typeof renderWalls === 'function') renderWalls(ctx);
    updateUI();
    simulation.saveToStorage('bion_state');
});

if (btnNewExp) {
    btnNewExp.addEventListener('click', () => {
        if (!confirm('¿Estás seguro de iniciar un nuevo experimento? Se perderán los datos actuales y la simulación se reiniciará por completo.')) {
            return;
        }
        isRunning = false;
        toggleModifiers(false);
        selectedBacteria = null;
        document.getElementById('inspector-panel').style.display = 'none';
        if (animationFrameId) cancelAnimationFrame(animationFrameId);
        
        localStorage.removeItem('bion_state_data');
        localStorage.removeItem('bion_state_grid');
        localStorage.removeItem('bion_initial_state_data');
        localStorage.removeItem('bion_initial_state_grid');
        localStorage.removeItem('bion_initial_walls');
        containmentWalls = [];
        
        CONFIG.START_POPULATION = parseInt(inputPop.value) || 10;
        
        selectedGeometry = null;
        historyMgr.clear();
        
        simulation = new Simulation();
        simulation.init();
        simulation.render(ctx);
        if (typeof renderWalls === 'function') renderWalls(ctx);
        updateUI();
        simulation.saveToStorage('bion_state');
    });
}

// === GENE PANEL INITIALIZATION ===
(function initGenePanel() {
    const container = document.getElementById('gene-sliders-container');
    if (!container) return;
    
    let html = '';
    for (const geneKey in GENE_DEFS) {
        const def = GENE_DEFS[geneKey];
        const configVal = CONFIG[def.key];
        const decimals = def.step < 1 ? 2 : 0;
        html += `<div class="gene-slider-card" data-gene="${geneKey}">
            <div class="gene-slider-header">
                <label>${def.label}</label>
                <span class="gene-slider-val" id="gene-val-${geneKey}">${configVal.toFixed(decimals)}${def.unit}</span>
            </div>
            <div class="range-container">
                <input type="range" id="gene-input-${geneKey}" 
                    min="${def.min}" max="${def.max}" step="${def.step}" value="${configVal}">
            </div>
        </div>`;
    }
    container.innerHTML = html;
    
    // Attach listeners
    for (const geneKey in GENE_DEFS) {
        const def = GENE_DEFS[geneKey];
        const decimals = def.step < 1 ? 2 : 0;
        const input = document.getElementById(`gene-input-${geneKey}`);
        const valDisplay = document.getElementById(`gene-val-${geneKey}`);
        if (input) {
            input.addEventListener('input', (e) => {
                const val = parseFloat(e.target.value);
                CONFIG[def.key] = val;
                valDisplay.innerText = val.toFixed(decimals) + def.unit;
            });
        }
    }
    
    updateGenePanelState();
})();

// Gene panel toggle (collapsible)
const genePanelToggle = document.getElementById('gene-panel-toggle');
if (genePanelToggle) {
    genePanelToggle.addEventListener('click', () => {
        const content = document.getElementById('gene-panel-content');
        const icon = document.getElementById('gene-panel-icon');
        if (content) {
            const isHidden = content.style.display === 'none';
            content.style.display = isHidden ? 'flex' : 'none';
            if (icon) icon.textContent = isHidden ? '▾' : '▸';
        }
    });
}

// Env panel toggle (collapsible)
const envPanelToggle = document.getElementById('env-panel-toggle');
if (envPanelToggle) {
    envPanelToggle.addEventListener('click', () => {
        const content = document.getElementById('env-panel-content');
        const icon = document.getElementById('env-panel-icon');
        if (content) {
            const isHidden = content.style.display === 'none';
            content.style.display = isHidden ? 'flex' : 'none';
            if (icon) icon.textContent = isHidden ? '▾' : '▸';
        }
    });
}

// Sim panel toggle (collapsible)
const simPanelToggle = document.getElementById('sim-panel-toggle');
if (simPanelToggle) {
    simPanelToggle.addEventListener('click', () => {
        const content = document.getElementById('sim-panel-content');
        const icon = document.getElementById('sim-panel-icon');
        if (content) {
            const isHidden = content.style.display === 'none';
            content.style.display = isHidden ? 'flex' : 'none';
            if (icon) icon.textContent = isHidden ? '▾' : '▸';
        }
    });
}

