// Dashboard Logic
document.addEventListener('DOMContentLoaded', () => {
    const btnDashboard = document.getElementById('btn-dashboard');
    const btnClose = document.getElementById('btn-close-dashboard');
    const modal = document.getElementById('dashboard-modal');
    
    const tabBtns = document.querySelectorAll('.tab-btn');
    const tabContents = document.querySelectorAll('.tab-content');

    let timelineChart, scatterChart, generationsChart, mutationsChart, successChart;

    const COLORS = [
        '#ef4444', '#3b82f6', '#f59e0b', '#8b5cf6', '#ec4899', '#14b8a6', '#f97316',
        '#84cc16', '#6366f1', '#d946ef', '#0ea5e9', '#10b981', '#f43f5e'
    ];

    let globalLegendTimeout = null;
    function createLegendClickHandler() {
        return function(e, legendItem, legend) {
            const index = legendItem.datasetIndex;
            const ci = legend.chart;

            if (e.native.detail === 2) {
                // DOBLE CLICK: Aislar
                clearTimeout(globalLegendTimeout);
                
                let allOthersHidden = true;
                for (let i = 0; i < ci.data.datasets.length; i++) {
                    if (i !== index && ci.isDatasetVisible(i)) {
                        allOthersHidden = false; break;
                    }
                }

                if (allOthersHidden && ci.isDatasetVisible(index)) {
                    // Restaurar todos
                    ci.data.datasets.forEach((ds, i) => ci.show(i));
                } else {
                    // Aislar
                    ci.data.datasets.forEach((ds, i) => {
                        if (i === index) ci.show(i);
                        else ci.hide(i);
                    });
                }
                ci.update();
                return;
            }

            // CLICK SIMPLE: Toggle individual (Chart.js estilo nativo)
            globalLegendTimeout = setTimeout(() => {
                if (ci.isDatasetVisible(index)) ci.hide(index);
                else ci.show(index);
                ci.update();
            }, 250);
        };
    }

    // Mapa de colores persistente por familia
    let familyColorMap = {};
    let familySortedNames = [];

    function buildFamilyColorMap() {
        familyColorMap = {};
        const surnames = new Set();
        // Recolectar SOLO de founderStats para que sólo las familias iniciales esten en la referencia
        if (simulation.founderStats) {
            for (const s in simulation.founderStats) surnames.add(s);
        }

        familySortedNames = [...surnames].sort();
        familySortedNames.forEach((name) => {
            const hColor = getClanColor(name);
            familyColorMap[name] = `hsl(${hColor.h}, ${hColor.s}%, ${hColor.l}%)`;
        });
    }

    function buildFamilyInfoHTML() {
        if (familySortedNames.length === 0) return '';
        const founders = simulation.founderStats || {};
        let html = '<div class="family-info-bar">';
        for (const name of familySortedNames) {
            const color = familyColorMap[name];
            const f = founders[name];
            const speedText = f ? f.speed.toFixed(2) : '?';
            const cunaText = f ? f.birthZone.toFixed(1) : '?';
            const maxAgeText = f ? Math.floor(f.maxAge) : '?';
            html += `<div class="family-chip" style="border-left: 4px solid ${color};">
                <strong style="color:${color};">Fam. ${name}</strong>
                <span>Vel: ${speedText}</span>
                <span>Recursos: ${cunaText}</span>
                <span>MaxAge: ${maxAgeText}</span>
            </div>`;
        }
        html += '</div>';
        return html;
    }

    btnDashboard.addEventListener('click', () => {
        // Pausar
        if (typeof isRunning !== 'undefined' && isRunning) {
            document.getElementById('btn-stop').click();
        }
        modal.style.display = 'flex';
        buildFamilyColorMap();
        renderDashboard();
    });

    btnClose.addEventListener('click', () => {
        modal.style.display = 'none';
        if (timelineChart) timelineChart.destroy();
        if (scatterChart) scatterChart.destroy();
        if (generationsChart) generationsChart.destroy();
        if (mutationsChart) mutationsChart.destroy();
        if (successChart) successChart.destroy();
    });

    tabBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            tabBtns.forEach(b => b.classList.remove('active'));
            tabContents.forEach(c => c.classList.remove('active'));
            
            btn.classList.add('active');
            document.getElementById(`tab-${btn.dataset.tab}`).classList.add('active');
        });
    });

    document.querySelectorAll('input[name="scatter-type"]').forEach(radio => {
        radio.addEventListener('change', () => {
            renderScatterCharts();
        });
    });

    document.querySelectorAll('input[name="mutation-type"], input[name="mutation-axis"]').forEach(radio => {
        radio.addEventListener('change', () => {
            renderMutations();
        });
    });

    document.querySelectorAll('input[name="success-type"]').forEach(radio => {
        radio.addEventListener('change', () => {
            renderSuccessRate();
        });
    });

    document.getElementById('btn-close-icard').addEventListener('click', () => {
        document.getElementById('individual-card-modal').style.display = 'none';
    });

    function renderDashboard() {
        if (!simulation) return;
        
        renderTimeline();
        renderGenerations();
        renderScatterCharts();
        renderMutations();
        renderSuccessRate();
        renderRecords();
    }

    function renderTimeline() {
        if (timelineChart) timelineChart.destroy();
        
        const container = document.getElementById('tab-timeline');
        // Insert family info before chart
        let infoDiv = container.querySelector('.family-info-bar');
        if (infoDiv) infoDiv.remove();
        container.insertAdjacentHTML('afterbegin', buildFamilyInfoHTML());
        
        // Add a reset zoom button if it doesn't exist
        if (!document.getElementById('btn-reset-zoom-timeline')) {
            container.insertAdjacentHTML('beforeend', '<button id="btn-reset-zoom-timeline" class="btn secondary" style="margin-top: 10px; font-size: 0.8rem;">Restablecer Zoom</button>');
            document.getElementById('btn-reset-zoom-timeline').addEventListener('click', () => {
                if (timelineChart) timelineChart.resetZoom();
            });
        }

        const ctxT = document.getElementById('chart-timeline').getContext('2d');
        const hist = simulation.history;

        if (!hist || hist.epochs.length === 0) return;

        const datasets = [
            {
                label: 'Población Total',
                data: hist.pop,
                borderColor: '#e2e8f0',
                backgroundColor: 'rgba(226, 232, 240, 0.1)',
                fill: true,
                tension: 0.1,
                yAxisID: 'y'
            },
            {
                label: 'Glucosa',
                data: hist.glucose,
                borderColor: '#10b981',
                borderDash: [5, 5],
                tension: 0.1,
                yAxisID: 'y1'
            },
            {
                label: 'Ancianos',
                data: hist.elderly,
                borderColor: '#94a3b8',
                tension: 0.1,
                yAxisID: 'y'
            },
            {
                label: 'Neonatos',
                data: hist.newborns,
                borderColor: '#f472b6',
                tension: 0.1,
                yAxisID: 'y'
            },
            {
                label: 'Mayor Edad',
                data: hist.maxAge,
                borderColor: '#f59e0b',
                tension: 0.1,
                hidden: true,
                yAxisID: 'y1'
            },
            {
                label: 'Esperanza de vida prom.',
                data: hist.avgLife,
                borderColor: '#8b5cf6',
                tension: 0.1,
                hidden: true,
                yAxisID: 'y1'
            }
        ];

        for (const surname in hist.surnames) {
            datasets.push({
                label: `Fam. ${surname}`,
                data: hist.surnames[surname],
                borderColor: familyColorMap[surname] || '#ffffff',
                tension: 0.1,
                yAxisID: 'y',
                hidden: true
            });
        }

        timelineChart = new Chart(ctxT, {
            type: 'line',
            data: {
                labels: hist.epochs,
                datasets: datasets
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                color: '#e2e8f0',
                interaction: {
                    mode: 'index',
                    intersect: false,
                },
                scales: {
                    x: {
                        title: { display: true, text: 'Épocas', color: '#94a3b8' },
                        grid: { color: 'rgba(255,255,255,0.05)' }
                    },
                    y: {
                        type: 'linear',
                        display: true,
                        position: 'left',
                        title: { display: true, text: 'Individuos', color: '#94a3b8' },
                        grid: { color: 'rgba(255,255,255,0.05)' }
                    },
                    y1: {
                        type: 'linear',
                        display: true,
                        position: 'right',
                        title: { display: true, text: 'Glucosa / Edad', color: '#94a3b8' },
                        grid: { drawOnChartArea: false }
                    }
                },
                plugins: {
                    legend: {
                        position: 'bottom',
                        labels: { 
                            color: '#e2e8f0',
                            usePointStyle: true,
                            padding: 15,
                            font: { size: 11 }
                        },
                        onClick: createLegendClickHandler()
                    },
                    zoom: {
                        zoom: { wheel: { enabled: true }, pinch: { enabled: true }, mode: 'x' },
                        pan: { enabled: true, mode: 'x' }
                    }
                }
            }
        });
    }

    function renderGenerations() {
        if (generationsChart) generationsChart.destroy();

        const container = document.getElementById('tab-generations');
        let infoDiv = container.querySelector('.family-info-bar');
        if (infoDiv) infoDiv.remove();
        container.insertAdjacentHTML('afterbegin', buildFamilyInfoHTML());

        // Collect all individuals (alive + dead)
        let allIndividuals = [...simulation.deadRecords];
        for (const b of simulation.bacteria) {
            allIndividuals.push({
                fullName: b.fullName,
                baseLastName: b.baseLastName,
                age: b.age,
                maxAge: b.maxAgeParams,
                speed: b.creatureSpeedParams,
                birthZone: b.birthZoneScore,
                distanceCovered: b.distanceCovered,
                childrenCount: b.childrenCount,
                generation: b.generation,
                aliveTag: '(Vivo)'
            });
        }

        if (allIndividuals.length === 0) return;

        // Build map: generation -> { surname -> count }
        const genMap = {};
        const allSurnames = new Set();

        for (const b of allIndividuals) {
            const gen = b.generation || 1;
            const surname = b.baseLastName;
            allSurnames.add(surname);
            if (!genMap[gen]) genMap[gen] = {};
            if (!genMap[gen][surname]) genMap[gen][surname] = 0;
            genMap[gen][surname]++;
        }

        const generations = Object.keys(genMap).map(Number).sort((a, b) => a - b);
        const surnames = familySortedNames.filter(s => allSurnames.has(s));

        const datasets = surnames.map(surname => ({
            label: `Fam. ${surname}`,
            data: generations.map(g => genMap[g][surname] || 0),
            backgroundColor: familyColorMap[surname] || '#ffffff',
            borderColor: 'rgba(0,0,0,0.2)',
            borderWidth: 1
        }));

        generationsChart = new Chart(document.getElementById('chart-generations').getContext('2d'), {
            type: 'bar',
            data: {
                labels: generations.map(g => `Gen ${g}`),
                datasets: datasets
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                color: '#e2e8f0',
                scales: {
                    x: {
                        stacked: true,
                        title: { display: true, text: 'Generación', color: '#94a3b8' },
                        grid: { color: 'rgba(255,255,255,0.05)' },
                        ticks: { color: '#94a3b8' }
                    },
                    y: {
                        stacked: true,
                        title: { display: true, text: 'Cantidad de Individuos', color: '#94a3b8' },
                        grid: { color: 'rgba(255,255,255,0.05)' },
                        ticks: { color: '#94a3b8' },
                        beginAtZero: true
                    }
                },
                plugins: {
                    legend: { 
                        position: 'bottom',
                        labels: { color: '#e2e8f0', usePointStyle: true, padding: 15, font: { size: 11 } },
                        onClick: createLegendClickHandler()
                    },
                    zoom: {
                        zoom: { wheel: { enabled: true }, pinch: { enabled: true }, mode: 'x' },
                        pan: { enabled: true, mode: 'x' }
                    },
                    tooltip: {
                        callbacks: {
                            afterBody: function(tooltipItems) {
                                const gen = tooltipItems[0].dataIndex;
                                let total = 0;
                                for (const ds of tooltipItems[0].chart.data.datasets) {
                                    total += ds.data[gen] || 0;
                                }
                                return `Total en generación: ${total}`;
                            }
                        }
                    }
                }
            }
        });
    }

    function showIndividualCard(b) {
        document.getElementById('individual-card-modal').style.display = 'flex';
        document.getElementById('icard-title').innerText = b.fullName || b.firstName + " " + b.baseLastName;
        
        const maxAgeVal = b.maxAge || b.maxAgeParams;
        const speedVal = b.speed || b.creatureSpeedParams;
        const cunaVal = b.birthZone || b.birthZoneScore;
        const percentage = ((b.age / maxAgeVal) * 100).toFixed(1);
        const famColor = familyColorMap[b.baseLastName] || '#10b981';

        document.getElementById('icard-title').style.color = famColor;

        document.getElementById('icard-list').innerHTML = `
            <li><span class="stat-label">Familia:</span> <span class="stat-value" style="color:${famColor};">${b.baseLastName}</span></li>
            <li><span class="stat-label">Estado:</span> <span class="stat-value">${b.aliveTag || 'Terminado'}</span></li>
            <li><span class="stat-label">Edad (Ticks):</span> <span class="stat-value">${b.age} / ${Math.floor(maxAgeVal)} (${percentage}%)</span></li>
            <li><span class="stat-label">Recursos Iniciales:</span> <span class="stat-value">${cunaVal} / 10</span></li>
        `;
    }

    function renderScatterCharts() {
        if (scatterChart) scatterChart.destroy();

        const container = document.getElementById('tab-scatter');
        let infoDiv = container.querySelector('.family-info-bar');
        if (infoDiv) infoDiv.remove();
        
        const filterControls = container.querySelector('.filter-controls');
        filterControls.insertAdjacentHTML('afterend', buildFamilyInfoHTML());
        
        let allIndividuals = [ ...simulation.deadRecords ];
        for (const b of simulation.bacteria) {
            allIndividuals.push({
                fullName: b.fullName,
                firstName: b.firstName,
                baseLastName: b.baseLastName,
                age: b.age,
                maxAge: b.maxAgeParams,
                birthZone: b.birthZoneScore,
                speed: b.creatureSpeedParams,
                distanceCovered: b.distanceCovered,
                childrenCount: b.childrenCount,
                aliveTag: '(Vivo)'
            });
        }

        const scatterType = document.querySelector('input[name="scatter-type"]:checked').value;
        const xAxisTitle = scatterType === 'birthZone' ? 'Recursos (0-10)' : 'Rango de Movimiento';
        const yAxisTitle = 'Vida Total Alcanzada (%)';

        const familyGroups = {};
        for (const b of allIndividuals) {
            if (!familyGroups[b.baseLastName]) familyGroups[b.baseLastName] = [];
            familyGroups[b.baseLastName].push(b);
        }

        const datasets = [];

        for (const surname of familySortedNames) {
            const members = familyGroups[surname];
            if (!members) continue;
            const color = familyColorMap[surname];

            datasets.push({
                label: `Fam. ${surname}`,
                data: members.map(b => {
                    const xVal = scatterType === 'birthZone' ? b.birthZone : b.speed;
                    const yVal = (b.age / b.maxAge) * 100;
                    return { x: xVal, y: yVal, r: 4, original: b };
                }),
                backgroundColor: color + '99',
                borderColor: color
            });
        }

        const tooltipCallback = {
            label: function(context) {
                const b = context.raw.original;
                const perc = ((b.age / b.maxAge) * 100).toFixed(1);
                return `${b.fullName}: Realidad ${perc}% | Recursos ${b.birthZone} | Vel ${b.speed.toFixed(2)}`;
            }
        };

        const onClickEvent = (e, elements, chart) => {
            if(elements.length > 0) {
                const dsIdx = elements[0].datasetIndex;
                const idx = elements[0].index;
                const b = chart.data.datasets[dsIdx].data[idx].original;
                showIndividualCard(b);
            }
        };

        if (!document.getElementById('btn-reset-zoom-scatter')) {
            filterControls.insertAdjacentHTML('beforeend', '<button id="btn-reset-zoom-scatter" class="btn secondary" style="margin-left:auto; font-size:0.8rem;">Restablecer Zoom</button>');
            document.getElementById('btn-reset-zoom-scatter').addEventListener('click', () => {
                if (scatterChart) scatterChart.resetZoom();
            });
        }

        scatterChart = new Chart(document.getElementById('chart-scatter').getContext('2d'), {
            type: 'bubble',
            data: { datasets: datasets },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                color: '#e2e8f0',
                onClick: onClickEvent,
                scales: {
                    x: {
                        title: { display: true, text: xAxisTitle, color: '#94a3b8' },
                        grid: { color: 'rgba(255,255,255,0.05)' },
                        min: 0
                    },
                    y: {
                        title: { display: true, text: yAxisTitle, color: '#94a3b8' },
                        grid: { color: 'rgba(255,255,255,0.05)' },
                        min: 0,
                        max: 120 
                    }
                },
                plugins: {
                    legend: { 
                        position: 'bottom',
                        labels: { color: '#e2e8f0', usePointStyle: true, padding: 10, font: { size: 10 } },
                        onClick: createLegendClickHandler()
                    },
                    tooltip: { callbacks: tooltipCallback },
                    zoom: {
                        zoom: { wheel: { enabled: true }, pinch: { enabled: true }, mode: 'xy' },
                        pan: { enabled: true, mode: 'xy' }
                    }
                }
            }
        });
    }

    function renderMutations() {
        if (mutationsChart) mutationsChart.destroy();
        
        const container = document.getElementById('tab-mutations');
        let infoDiv = container.querySelector('.family-info-bar');
        if (infoDiv) infoDiv.remove();
        
        // Insert info bar after the filter controls so it stays at the top but below the tabs
        const filterControls = container.querySelector('.filter-controls');
        filterControls.insertAdjacentHTML('afterend', buildFamilyInfoHTML());

        if (!document.getElementById('btn-reset-zoom-mutations')) {
            container.insertAdjacentHTML('beforeend', '<button id="btn-reset-zoom-mutations" class="btn secondary" style="margin-top: 10px; font-size: 0.8rem;">Restablecer Zoom</button>');
            document.getElementById('btn-reset-zoom-mutations').addEventListener('click', () => {
                if (mutationsChart) mutationsChart.resetZoom();
            });
        }

        const type = document.querySelector('input[name="mutation-type"]:checked').value;
        const axis = document.querySelector('input[name="mutation-axis"]:checked').value;
        const hist = simulation.history;

        if (!hist || hist.epochs.length === 0) return;

        const titleText = type === 'maxAge' ? 'Esperanza de Vida (Max Age)' : 'Rango de Movimiento (Speed)';
        const datasets = [];
        let chartLabels = [];
        let xAxisLabel = 'Épocas';

        if (axis === 'epoch') {
            xAxisLabel = 'Épocas';
            chartLabels = hist.epochs;
            const dataMap = type === 'maxAge' ? hist.clanMaxAge : hist.clanSpeed;
            if(dataMap) {
                for (const surname in dataMap) {
                    if (familySortedNames.includes(surname)) {
                        datasets.push({
                            label: `Fam. ${surname}`,
                            data: dataMap[surname],
                            borderColor: familyColorMap[surname] || '#ffffff',
                            backgroundColor: familyColorMap[surname] || '#ffffff',
                            tension: 0.2,
                            borderWidth: 2,
                            fill: false,
                            spanGaps: true
                        });
                    }
                }
            }
        } else {
            xAxisLabel = 'Generaciones';
            const allIndividuals = [...simulation.deadRecords, ...simulation.bacteria];
            let maxGen = 1;

            const genMap = {}; 
            for (const b of allIndividuals) {
                const surname = b.baseLastName;
                if (!familySortedNames.includes(surname)) continue;
                
                const gen = b.generation || 1;
                if (gen > maxGen) maxGen = gen;

                if (!genMap[surname]) genMap[surname] = {};
                if (!genMap[surname][gen]) genMap[surname][gen] = { sum: 0, count: 0 };
                
                const val = type === 'maxAge' ? (b.maxAgeParams !== undefined ? b.maxAgeParams : b.maxAge) : (b.creatureSpeedParams !== undefined ? b.creatureSpeedParams : b.speed);
                genMap[surname][gen].sum += val;
                genMap[surname][gen].count++;
            }

            chartLabels = Array.from({length: maxGen}, (_, i) => i + 1);

            for (const surname of familySortedNames) {
                if (!genMap[surname]) continue;
                
                const data = [];
                for (let g = 1; g <= maxGen; g++) {
                    if (genMap[surname][g]) {
                        data.push(genMap[surname][g].sum / genMap[surname][g].count);
                    } else {
                        data.push(null);
                    }
                }

                datasets.push({
                    label: `Fam. ${surname}`,
                    data: data,
                    borderColor: familyColorMap[surname] || '#ffffff',
                    backgroundColor: familyColorMap[surname] || '#ffffff',
                    tension: 0.2,
                    borderWidth: 2,
                    fill: false,
                    spanGaps: true
                });
            }
        }

        mutationsChart = new Chart(document.getElementById('chart-mutations').getContext('2d'), {
            type: 'line',
            data: {
                labels: chartLabels,
                datasets: datasets
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                color: '#e2e8f0',
                interaction: {
                    mode: 'nearest',
                    axis: 'x',
                    intersect: false
                },
                scales: {
                    x: {
                        title: { display: true, text: xAxisLabel, color: '#94a3b8' },
                        grid: { color: 'rgba(255,255,255,0.05)' }
                    },
                    y: {
                        type: 'linear',
                        display: true,
                        position: 'left',
                        title: { display: true, text: `Promedio Mutacional (${titleText})`, color: '#94a3b8' },
                        grid: { color: 'rgba(255,255,255,0.05)' }
                    }
                },
                plugins: {
                    legend: {
                        position: 'bottom',
                        labels: { 
                            color: '#e2e8f0',
                            usePointStyle: true,
                            padding: 15,
                            font: { size: 11 }
                        },
                        onClick: createLegendClickHandler()
                    },
                    zoom: {
                        zoom: { wheel: { enabled: true }, pinch: { enabled: true }, mode: 'x' },
                        pan: { enabled: true, mode: 'x' }
                    }
                }
            }
        });
    }

    function renderSuccessRate() {
        if (successChart) successChart.destroy();

        const container = document.getElementById('tab-success');
        let infoDiv = container.querySelector('.family-info-bar');
        if (infoDiv) infoDiv.remove();

        const filterControls = container.querySelector('.filter-controls');
        filterControls.insertAdjacentHTML('afterend', buildFamilyInfoHTML());

        const type = document.querySelector('input[name="success-type"]:checked').value;
        const allDead = simulation.deadRecords || [];

        // No podemos deducir un éxito si nunca ha muerto nadie
        if (allDead.length === 0) {
            return;
        }

        let buckets = [];
        let xAxisLabel = '';

        if (type === 'birthZone') {
            xAxisLabel = 'Recursos (0-10)';
            buckets = Array.from({length: 11}, (_, i) => ({ label: i.toString(), min: i - 0.5, max: i + 0.5 }));
        } else {
            let min = Infinity, max = -Infinity;
            for (const b of allDead) {
                let val = type === 'maxAge' ? b.maxAge : b.speed;
                if (val < min) min = val;
                if (val > max) max = val;
            }
            if (min === Infinity) min = 0;
            if (max === -Infinity || max === min) max = min + 1;
            
            xAxisLabel = type === 'maxAge' ? 'Longevidad (Esperanza de vida base)' : 'Dispersión (Velocidad)';
            const bucketCount = 10;
            const step = (max - min) / bucketCount;
            for (let i = 0; i < bucketCount; i++) {
                const bMin = min + i * step;
                const bMax = min + (i + 1) * step;
                let label = type === 'speed' ? `${bMin.toFixed(2)}-${bMax.toFixed(2)}` : `${Math.floor(bMin)}-${Math.floor(bMax)}`;
                buckets.push({ label, min: bMin, max: (i === bucketCount - 1 ? max + 0.1 : bMax) });
            }
        }

        const familyData = { 'Todas': Array.from({length: buckets.length}, () => ({total: 0, successes: 0})) };
        for (const surname of familySortedNames) {
            familyData[surname] = Array.from({length: buckets.length}, () => ({total: 0, successes: 0}));
        }

        for (const b of allDead) {
            let val = type === 'birthZone' ? b.birthZone : (type === 'maxAge' ? b.maxAge : b.speed);
            
            let bIdx = buckets.findIndex(bk => val >= bk.min && val < bk.max);
            if (bIdx === -1) {
                if (val >= buckets[buckets.length-1].min) bIdx = buckets.length - 1;
                else if (val <= buckets[0].max) bIdx = 0;
            }

            const isSuccess = (b.age >= (b.maxAge * 0.90));

            if (bIdx !== -1) {
                familyData['Todas'][bIdx].total++;
                if (isSuccess) familyData['Todas'][bIdx].successes++;
                
                if (familyData[b.baseLastName]) {
                    familyData[b.baseLastName][bIdx].total++;
                    if (isSuccess) familyData[b.baseLastName][bIdx].successes++;
                }
            }
        }

        const labels = buckets.map(b => b.label);
        const datasets = [];

        datasets.push({
            label: 'Población Total',
            data: familyData['Todas'].map(bk => bk.total > 0 ? (bk.successes / bk.total) * 100 : null),
            borderColor: '#ffffff',
            backgroundColor: '#ffffff',
            borderStyle: 'dashed',
            borderDash: [5, 5],
            borderWidth: 3,
            tension: 0.3,
            spanGaps: true
        });

        for (const surname of familySortedNames) {
            datasets.push({
                label: `Fam. ${surname}`,
                data: familyData[surname].map(bk => bk.total > 0 ? (bk.successes / bk.total) * 100 : null),
                borderColor: familyColorMap[surname],
                backgroundColor: familyColorMap[surname],
                borderWidth: 2,
                tension: 0.3,
                spanGaps: true
            });
        }

        if (!document.getElementById('btn-reset-zoom-success')) {
            filterControls.insertAdjacentHTML('beforeend', '<button id="btn-reset-zoom-success" class="btn secondary" style="margin-left:auto; font-size:0.8rem;">Restablecer Zoom</button>');
            document.getElementById('btn-reset-zoom-success').addEventListener('click', () => {
                if (successChart) successChart.resetZoom();
            });
        }

        successChart = new Chart(document.getElementById('chart-success').getContext('2d'), {
            type: 'line',
            data: { labels, datasets },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                color: '#e2e8f0',
                interaction: {
                    mode: 'nearest',
                    axis: 'x',
                    intersect: false
                },
                scales: {
                    x: {
                        title: { display: true, text: xAxisLabel, color: '#94a3b8' },
                        grid: { color: 'rgba(255,255,255,0.05)' }
                    },
                    y: {
                        type: 'linear',
                        display: true,
                        position: 'left',
                        min: 0,
                        max: 100,
                        title: { display: true, text: 'Tasa de Éxito Vital (%)', color: '#f59e0b' },
                        grid: { color: 'rgba(255,255,255,0.05)' }
                    }
                },
                plugins: {
                    legend: {
                        position: 'bottom',
                        labels: { color: '#e2e8f0', usePointStyle: true, padding: 15, font: { size: 11 } },
                        onClick: createLegendClickHandler()
                    },
                    zoom: {
                        zoom: { wheel: { enabled: true }, pinch: { enabled: true }, mode: 'x' },
                        pan: { enabled: true, mode: 'x' }
                    },
                    tooltip: {
                        callbacks: {
                            afterBody: function(tooltipItems) {
                                const dsIdx = tooltipItems[0].datasetIndex;
                                const index = tooltipItems[0].dataIndex;
                                const dsLabel = tooltipItems[0].dataset.label;
                                let key = 'Todas';
                                if (dsLabel.startsWith('Fam.')) {
                                    key = dsLabel.split(' ')[1];
                                }
                                const bk = familyData[key][index];
                                if (!bk || bk.total === 0) return 'Sin datos';
                                return `Completado: ${bk.successes} de ${bk.total} ind.`;
                            }
                        }
                    }
                }
            }
        });
    }

    function renderRecords() {
        let all = [ ...simulation.deadRecords ];
        for (const b of simulation.bacteria) {
            all.push({
                fullName: b.fullName,
                baseLastName: b.baseLastName,
                age: b.age,
                speed: b.creatureSpeedParams,
                distanceCovered: b.distanceCovered,
                childrenCount: b.childrenCount,
                aliveTag: '(Vivo)'
            });
        }

        const container = document.getElementById('tab-records');
        let infoDiv = container.querySelector('.family-info-bar');
        if (infoDiv) infoDiv.remove();
        container.insertAdjacentHTML('afterbegin', buildFamilyInfoHTML());

        if (all.length === 0) {
            document.getElementById('records-container').innerHTML = '<p>No hay datos suficientes.</p>';
            return;
        }

        const maxAge = Math.max(...all.map(b => b.age));
        const minAge = Math.min(...all.map(b => b.age));
        const maxSpeed = Math.max(...all.map(b => b.speed));
        const minSpeed = Math.min(...all.map(b => b.speed));
        const maxExp = Math.max(...all.map(b => b.distanceCovered));
        const minExp = Math.min(...all.map(b => b.distanceCovered));
        const maxChi = Math.max(...all.map(b => b.childrenCount));
        const minChi = Math.min(...all.map(b => b.childrenCount));

        const longestList = all.filter(b => b.age === maxAge);
        const shortestList = all.filter(b => b.age === minAge);
        const fastestList = all.filter(b => b.speed === maxSpeed);
        const slowestList = all.filter(b => b.speed === minSpeed);
        const mostExpList = all.filter(b => b.distanceCovered === maxExp);
        const leastExpList = all.filter(b => b.distanceCovered === minExp);
        const mostChiList = all.filter(b => b.childrenCount === maxChi);
        const leastChiList = all.filter(b => b.childrenCount === minChi);

        const formatNames = (list) => {
            const lines = list.map(b => {
                const color = familyColorMap[b.baseLastName] || '#e2e8f0';
                return `<span style="color:${color};">●</span> ${b.fullName} ${b.aliveTag || '(Muerto)'}`;
            }).slice(0, 15);
            if (list.length > 15) lines.push(`...y ${list.length - 15} más`);
            return lines.join('<br>');
        };

        const html = `
            <div class="record-card">
                <h3>Más Longevo</h3>
                <p style="white-space: pre-wrap;">${formatNames(longestList)}</p>
                <div class="stat-value">${maxAge} Ticks</div>
            </div>
            <div class="record-card">
                <h3>Más Fugaz</h3>
                <p style="white-space: pre-wrap;">${formatNames(shortestList)}</p>
                <div class="stat-value">${minAge} Ticks</div>
            </div>
            <div class="record-card">
                <h3>Más Veloz</h3>
                <p style="white-space: pre-wrap;">${formatNames(fastestList)}</p>
                <div class="stat-value">${maxSpeed.toFixed(2)}</div>
            </div>
            <div class="record-card">
                <h3>Más Lento</h3>
                <p style="white-space: pre-wrap;">${formatNames(slowestList)}</p>
                <div class="stat-value">${minSpeed.toFixed(2)}</div>
            </div>
            <div class="record-card">
                <h3>Más Explorador</h3>
                <p style="white-space: pre-wrap;">${formatNames(mostExpList)}</p>
                <div class="stat-value">${maxExp.toFixed(0)} Dist.</div>
            </div>
            <div class="record-card">
                <h3>Menos Explorador</h3>
                <p style="white-space: pre-wrap;">${formatNames(leastExpList)}</p>
                <div class="stat-value">${minExp.toFixed(0)} Dist.</div>
            </div>
            <div class="record-card">
                <h3>Más Fertilidad</h3>
                <p style="white-space: pre-wrap;">${formatNames(mostChiList)}</p>
                <div class="stat-value">${maxChi} Hijos</div>
            </div>
            <div class="record-card">
                <h3>Menos Fertilidad</h3>
                <p style="white-space: pre-wrap;">${formatNames(leastChiList)}</p>
                <div class="stat-value">${minChi} Hijos</div>
            </div>
        `;

        document.getElementById('records-container').innerHTML = html;
    }
});
