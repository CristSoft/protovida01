// Dashboard Logic
document.addEventListener('DOMContentLoaded', () => {
    const btnDashboard = document.getElementById('btn-dashboard');
    const btnClose = document.getElementById('btn-close-dashboard');
    const modal = document.getElementById('dashboard-modal');
    
    const tabBtns = document.querySelectorAll('.tab-btn');
    const tabContents = document.querySelectorAll('.tab-content');

    let timelineChart, scatterChart, generationsChart, mutationsChart, genomesChart, successChart;

    const COLORS = [
        '#ef4444', '#3b82f6', '#f59e0b', '#8b5cf6', '#ec4899', '#14b8a6', '#f97316',
        '#84cc16', '#6366f1', '#d946ef', '#0ea5e9', '#10b981', '#f43f5e'
    ];



    // Mapa de colores persistente y estado de visibilidad
    let familyColorMap = {};
    let familySortedNames = [];
    let hiddenFamilies = new Set();
    let hiddenGenes = new Set();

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

    function attachFamilyChipListeners(container) {
        const chips = container.querySelectorAll('.family-chip');
        chips.forEach(chip => {
            let clickTimeout = null;
            chip.addEventListener('click', () => {
                const name = chip.dataset.family;
                if (clickTimeout) {
                    // Doble clic: aislar familia
                    clearTimeout(clickTimeout);
                    clickTimeout = null;
                    
                    const allOthersHidden = (familySortedNames.length - 1 === hiddenFamilies.size) && !hiddenFamilies.has(name);
                    
                    if (allOthersHidden) {
                        // Si ya estaba aislada devolvemos a todas
                        hiddenFamilies.clear();
                    } else {
                        // Ocultamos a todas menos a la elegida
                        familySortedNames.forEach(f => {
                            if (f !== name) hiddenFamilies.add(f);
                        });
                        hiddenFamilies.delete(name);
                    }
                    updateAllChartsVisibility();
                } else {
                    // Single click
                    clickTimeout = setTimeout(() => {
                        clickTimeout = null;
                        if (hiddenFamilies.has(name)) {
                            hiddenFamilies.delete(name);
                        } else {
                            hiddenFamilies.add(name);
                        }
                        updateAllChartsVisibility();
                    }, 250);
                }
            });
        });
    }

    function buildGeneInfoHTML() {
        if (typeof GENE_DEFS === 'undefined') return '';
        const geneKeys = Object.keys(GENE_DEFS);
        let html = '<div class="family-info-bar">';
        let i = 0;
        for (const key of geneKeys) {
            const gene = GENE_DEFS[key];
            const color = COLORS[i % COLORS.length];
            const isActive = !hiddenGenes.has(key);
            html += `<div class="gene-chip ${isActive ? 'active' : ''}" data-gene="${key}" style="border-left: 3px solid ${color};">
                <span class="gene-badge" style="background: ${color}; color: #000;">${i+1}</span>
                <strong style="color: ${color}; white-space: nowrap;">${gene.label}</strong>
            </div>`;
            i++;
        }
        html += '</div>';
        return html;
    }

    function attachGeneChipListeners(container) {
        const chips = container.querySelectorAll('.gene-chip');
        const geneKeys = Object.keys(GENE_DEFS);
        chips.forEach(chip => {
            let clickTimeout = null;
            chip.addEventListener('click', () => {
                const name = chip.dataset.gene;
                if (clickTimeout) {
                    clearTimeout(clickTimeout);
                    clickTimeout = null;
                    
                    const allOthersHidden = (geneKeys.length - 1 === hiddenGenes.size) && !hiddenGenes.has(name);
                    
                    if (allOthersHidden) {
                        hiddenGenes.clear();
                    } else {
                        geneKeys.forEach(f => {
                            if (f !== name) hiddenGenes.add(f);
                        });
                        hiddenGenes.delete(name);
                    }
                    updateAllChartsVisibility();
                } else {
                    clickTimeout = setTimeout(() => {
                        clickTimeout = null;
                        if (hiddenGenes.has(name)) {
                            hiddenGenes.delete(name);
                        } else {
                            hiddenGenes.add(name);
                        }
                        updateAllChartsVisibility();
                    }, 250);
                }
            });
        });
    }

    function updateAllChartsVisibility() {
        // Actualizar visualmente todos los chips en todas las pestañas
        document.querySelectorAll('.family-chip').forEach(c => {
            const fname = c.dataset.family;
            if (hiddenFamilies.has(fname)) c.classList.remove('active');
            else c.classList.add('active');
        });
        
        document.querySelectorAll('.gene-chip').forEach(c => {
            const gname = c.dataset.gene;
            if (hiddenGenes.has(gname)) c.classList.remove('active');
            else c.classList.add('active');
        });
        
        // Actualizar visibilidad en todos los gráficos activos para ECharts
        [timelineChart, generationsChart, scatterChart, mutationsChart, successChart].forEach(chart => {
            if (chart) {
                familySortedNames.forEach(fname => {
                    chart.dispatchAction({
                        type: hiddenFamilies.has(fname) ? 'legendUnSelect' : 'legendSelect',
                        name: `Fam. ${fname}`
                    });
                });
            }
        });
        
        if (genomesChart) {
            Object.values(GENE_DEFS).forEach(gene => {
                genomesChart.dispatchAction({
                    type: hiddenGenes.has(gene.key) ? 'legendUnSelect' : 'legendSelect',
                    name: gene.label
                });
            });
        }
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
            const isActive = !hiddenFamilies.has(name);
            html += `<div class="family-chip ${isActive ? 'active' : ''}" data-family="${name}" style="border-left: 4px solid ${color};">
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
        if (timelineChart) timelineChart.dispose();
        if (scatterChart) scatterChart.dispose();
        if (generationsChart) generationsChart.dispose();
        if (mutationsChart) mutationsChart.dispose();
        if (genomesChart) genomesChart.dispose();
        if (successChart) successChart.dispose();
    });

    tabBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            tabBtns.forEach(b => b.classList.remove('active'));
            tabContents.forEach(c => c.classList.remove('active'));
            
            btn.classList.add('active');
            document.getElementById(`tab-${btn.dataset.tab}`).classList.add('active');

            // Fix squashed ECharts on hidden tabs
            setTimeout(() => {
                const map = {
                    'timeline': timelineChart,
                    'generations': generationsChart,
                    'scatter': scatterChart,
                    'mutations': mutationsChart,
                    'genomes': genomesChart,
                    'success': successChart
                };
                if (map[btn.dataset.tab]) map[btn.dataset.tab].resize();
            }, 10);
        });
    });

    document.querySelectorAll('input[name="scatter-type"]').forEach(radio => {
        radio.addEventListener('change', () => {
            renderScatterCharts();
        });
    });

    // Mutation Gene Selector Dropdown
    const mutGeneBtn = document.getElementById('mutation-gene-btn');
    const mutGeneDropdown = document.getElementById('mutation-gene-dropdown');
    const mutGeneLabel = document.getElementById('mutation-gene-label');
    let selectedMutationGene = 'maxAge';

    mutGeneBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const isOpen = mutGeneDropdown.classList.contains('open');
        mutGeneDropdown.classList.toggle('open');
        mutGeneBtn.classList.toggle('open');
    });

    document.addEventListener('click', () => {
        mutGeneDropdown.classList.remove('open');
        mutGeneBtn.classList.remove('open');
    });

    mutGeneDropdown.addEventListener('click', (e) => {
        e.stopPropagation();
    });

    document.querySelectorAll('#mutation-gene-dropdown .gene-option').forEach(opt => {
        opt.addEventListener('click', () => {
            selectedMutationGene = opt.dataset.gene;
            mutGeneLabel.textContent = opt.querySelector('.gene-opt-name').textContent;
            document.querySelectorAll('#mutation-gene-dropdown .gene-option').forEach(o => o.classList.remove('selected'));
            opt.classList.add('selected');
            mutGeneDropdown.classList.remove('open');
            mutGeneBtn.classList.remove('open');
            renderMutations();
        });
    });

    // Mutation Axis Segmented Control
    let selectedMutationAxis = 'epoch';
    const segmentHighlight = document.querySelector('#mutation-axis-control .segment-highlight');

    document.querySelectorAll('#mutation-axis-control .segment-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            selectedMutationAxis = btn.dataset.axis;
            document.querySelectorAll('#mutation-axis-control .segment-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            if (selectedMutationAxis === 'generation') {
                segmentHighlight.classList.add('right');
            } else {
                segmentHighlight.classList.remove('right');
            }
            renderMutations();
        });
    });

    // Genome Tab Controls
    const genomeClanBtn = document.getElementById('genome-clan-btn');
    const genomeClanDropdown = document.getElementById('genome-clan-dropdown');
    const genomeClanLabel = document.getElementById('genome-clan-label');
    let selectedGenomeClan = null;

    genomeClanBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const isOpen = genomeClanDropdown.classList.contains('open');
        genomeClanDropdown.classList.toggle('open');
        genomeClanBtn.classList.toggle('open');
        
        // Popule list if not already
        if (!isOpen) {
            genomeClanDropdown.innerHTML = '';
            familySortedNames.forEach(name => {
                const opt = document.createElement('div');
                opt.className = `gene-option ${selectedGenomeClan === name ? 'selected' : ''}`;
                opt.dataset.clan = name;
                opt.innerHTML = `
                    <span class="gene-opt-num" style="background: ${familyColorMap[name]}; color: #000; border: none;">Fam</span>
                    <span class="gene-opt-name">${name}</span>
                    <span class="gene-opt-check">✓</span>
                `;
                opt.addEventListener('click', () => {
                    selectedGenomeClan = name;
                    genomeClanLabel.innerHTML = `<span style="color: ${familyColorMap[name]}">Fam. ${name}</span>`;
                    document.querySelectorAll('#genome-clan-dropdown .gene-option').forEach(o => o.classList.remove('selected'));
                    opt.classList.add('selected');
                    genomeClanDropdown.classList.remove('open');
                    genomeClanBtn.classList.remove('open');
                    renderGenomes();
                });
                genomeClanDropdown.appendChild(opt);
            });
        }
    });

    document.addEventListener('click', () => {
        genomeClanDropdown.classList.remove('open');
        genomeClanBtn.classList.remove('open');
    });

    genomeClanDropdown.addEventListener('click', (e) => {
        e.stopPropagation();
    });

    let selectedGenomeAxis = 'epoch';
    const genomeSegmentHighlight = document.querySelector('#genome-axis-control .segment-highlight');

    document.querySelectorAll('#genome-axis-control .segment-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            selectedGenomeAxis = btn.dataset.axis;
            document.querySelectorAll('#genome-axis-control .segment-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            if (selectedGenomeAxis === 'generation') {
                genomeSegmentHighlight.classList.add('right');
            } else {
                genomeSegmentHighlight.classList.remove('right');
            }
            renderGenomes();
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
        
        // Auto-select first clan for genomes if null
        if (!selectedGenomeClan && familySortedNames.length > 0) {
            selectedGenomeClan = familySortedNames[0];
            const lbl = document.getElementById('genome-clan-label');
            if(lbl) lbl.innerHTML = `<span style="color: ${familyColorMap[selectedGenomeClan]}">Fam. ${selectedGenomeClan}</span>`;
        }

        renderTimeline();
        renderGenerations();
        renderScatterCharts();
        renderMutations();
        renderGenomes();
        renderSuccessRate();
        renderRecords();
    }

    function renderTimeline() {
        if (timelineChart) timelineChart.dispose();
        
        const container = document.getElementById('tab-timeline');
        let infoDiv = container.querySelector('.family-info-bar');
        if (infoDiv) infoDiv.remove();
        container.insertAdjacentHTML('afterbegin', buildFamilyInfoHTML());
        attachFamilyChipListeners(container);

        const dom = document.getElementById('chart-timeline');
        timelineChart = echarts.init(dom);

        const hist = simulation.history;
        if (!hist || hist.epochs.length === 0) return;

        const series = [
            {
                name: 'Población Total',
                type: 'line',
                data: hist.pop,
                lineStyle: { color: '#e2e8f0' },
                itemStyle: { color: '#e2e8f0' },
                areaStyle: { color: 'rgba(226, 232, 240, 0.1)' },
                smooth: true,
                symbol: 'none',
                yAxisIndex: 0
            },
            {
                name: 'Glucosa',
                type: 'line',
                data: hist.glucose,
                lineStyle: { color: '#10b981', type: 'dashed' },
                itemStyle: { color: '#10b981' },
                smooth: true,
                symbol: 'none',
                yAxisIndex: 1
            },
            {
                name: 'Ancianos',
                type: 'line',
                data: hist.elderly,
                lineStyle: { color: '#94a3b8' },
                itemStyle: { color: '#94a3b8' },
                smooth: true,
                symbol: 'none',
                yAxisIndex: 0
            },
            {
                name: 'Neonatos',
                type: 'line',
                data: hist.newborns,
                lineStyle: { color: '#f472b6' },
                itemStyle: { color: '#f472b6' },
                smooth: true,
                symbol: 'none',
                yAxisIndex: 0
            }
        ];

        for (const surname in hist.surnames) {
            let data = hist.surnames[surname];
            let processedData = [];
            let hasBeenAlive = false;
            let hasDied = false;

            for (let i = 0; i < data.length; i++) {
                if (data[i] > 0) {
                    hasBeenAlive = true;
                    hasDied = false;
                    processedData.push(data[i]);
                } else {
                    if (hasBeenAlive && !hasDied) {
                        hasDied = true;
                        processedData.push(0);
                    } else {
                        processedData.push(null);
                    }
                }
            }

            series.push({
                name: `Fam. ${surname}`,
                type: 'line',
                data: processedData,
                lineStyle: { color: familyColorMap[surname] || '#ffffff' },
                itemStyle: { color: familyColorMap[surname] || '#ffffff' },
                smooth: true,
                symbol: 'none',
                yAxisIndex: 0
            });
        }

        const option = {
            backgroundColor: 'transparent',
            tooltip: { trigger: 'axis', axisPointer: { type: 'cross' } },
            legend: { 
                show: true, 
                data: ['Población Total', 'Glucosa', 'Ancianos', 'Neonatos'],
                bottom: 0,
                textStyle: { color: '#e2e8f0' }
            },
            toolbox: {
                feature: {
                    dataZoom: { yAxisIndex: 'none', title: { zoom: 'Zoom-Area', back: 'Restaurar' } },
                    restore: { title: 'Restaurar' }
                },
                iconStyle: { borderColor: '#94a3b8' }
            },
            dataZoom: [
                { type: 'inside', start: 0, end: 100 },
                { 
                    type: 'slider', 
                    start: 0, 
                    end: 100, 
                    bottom: 30,
                    textStyle: { color: '#94a3b8' },
                    borderColor: 'rgba(255,255,255,0.1)',
                    fillerColor: 'rgba(59, 130, 246, 0.2)',
                    handleStyle: { color: '#3b82f6' }
                }
            ],
            grid: { left: '3%', right: '4%', bottom: '20%', containLabel: true },
            xAxis: {
                type: 'category',
                boundaryGap: false,
                data: hist.epochs,
                axisLabel: { color: '#94a3b8' },
                axisLine: { lineStyle: { color: '#334155' } }
            },
            yAxis: [
                {
                    type: 'value',
                    name: 'Individuos',
                    nameTextStyle: { color: '#94a3b8' },
                    axisLabel: { color: '#94a3b8' },
                    splitLine: { lineStyle: { color: 'rgba(255,255,255,0.05)' } }
                },
                {
                    type: 'value',
                    name: 'Glucosa',
                    nameTextStyle: { color: '#94a3b8' },
                    axisLabel: { color: '#94a3b8' },
                    splitLine: { show: false }
                }
            ],
            series: series
        };

        timelineChart.setOption(option);
    }

    function renderGenerations() {
        if (generationsChart) generationsChart.dispose();

        const container = document.getElementById('tab-generations');
        let infoDiv = container.querySelector('.family-info-bar');
        if (infoDiv) infoDiv.remove();
        container.insertAdjacentHTML('afterbegin', buildFamilyInfoHTML());
        attachFamilyChipListeners(container);

        let allIndividuals = [...simulation.deadRecords];
        for (const b of simulation.bacteria) {
            allIndividuals.push({ baseLastName: b.baseLastName, generation: b.generation });
        }

        if (allIndividuals.length === 0) return;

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

        const series = surnames.map(surname => ({
            name: `Fam. ${surname}`,
            type: 'bar',
            stack: 'total',
            data: generations.map(g => genMap[g][surname] || 0),
            itemStyle: { color: familyColorMap[surname] || '#ffffff' }
        }));

        generationsChart = echarts.init(document.getElementById('chart-generations'));
        generationsChart.setOption({
            backgroundColor: 'transparent',
            tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
            legend: { show: false },
            toolbox: {
                feature: {
                    dataZoom: { yAxisIndex: 'none', title: { zoom: 'Zoom-Area', back: 'Restaurar' } },
                    restore: { title: 'Restaurar' }
                },
                iconStyle: { borderColor: '#94a3b8' }
            },
            dataZoom: [
                { type: 'inside', xAxisIndex: 0 },
                { type: 'inside', yAxisIndex: 0 }
            ],
            grid: { left: '3%', right: '4%', bottom: '5%', containLabel: true },
            xAxis: {
                type: 'category',
                data: generations.map(g => `Gen ${g}`),
                axisLabel: { color: '#94a3b8' },
                axisLine: { lineStyle: { color: '#334155' } }
            },
            yAxis: {
                type: 'value',
                name: 'Individuos',
                nameTextStyle: { color: '#94a3b8' },
                axisLabel: { color: '#94a3b8' },
                splitLine: { lineStyle: { color: 'rgba(255,255,255,0.05)' } }
            },
            series: series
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
        if (scatterChart) scatterChart.dispose();

        const container = document.getElementById('tab-scatter');
        let infoDiv = container.querySelector('.family-info-bar');
        if (infoDiv) infoDiv.remove();
        
        const filterControls = container.querySelector('.filter-controls');
        filterControls.insertAdjacentHTML('afterend', buildFamilyInfoHTML());
        attachFamilyChipListeners(container);
        
        let allIndividuals = [ ...simulation.deadRecords ];
        for (const b of simulation.bacteria) {
            allIndividuals.push({
                fullName: b.fullName,
                firstName: b.firstName,
                baseLastName: b.baseLastName,
                age: b.age,
                maxAge: b.maxAgeParams !== undefined ? b.maxAgeParams : b.maxAge,
                birthZone: b.birthZoneScore !== undefined ? b.birthZoneScore : b.birthZone,
                speed: b.creatureSpeedParams !== undefined ? b.creatureSpeedParams : b.speed,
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

        const series = [];
        for (const surname of familySortedNames) {
            const members = familyGroups[surname];
            if (!members) continue;
            const color = familyColorMap[surname];

            series.push({
                name: `Fam. ${surname}`,
                type: 'scatter',
                data: members.map(b => {
                    const xVal = scatterType === 'birthZone' ? b.birthZone : b.speed;
                    const yVal = (b.age / b.maxAge) * 100;
                    return [xVal, yVal, b]; 
                }),
                itemStyle: { color: color, opacity: 0.7 },
                symbolSize: 8
            });
        }

        scatterChart = echarts.init(document.getElementById('chart-scatter'));
        scatterChart.setOption({
            backgroundColor: 'transparent',
            tooltip: {
                trigger: 'item',
                formatter: function (params) {
                    const b = params.data[2];
                    const perc = ((b.age / b.maxAge) * 100).toFixed(1);
                    return `${b.fullName}: Realidad ${perc}% <br/> Recursos ${b.birthZone} <br/> Vel ${b.speed.toFixed(2)}`;
                }
            },
            legend: { show: false },
            toolbox: {
                feature: {
                    dataZoom: { title: { zoom: 'Zoom-Area', back: 'Restaurar' } },
                    brush: { type: ['rect', 'polygon', 'clear'] },
                    restore: { title: 'Restaurar' }
                },
                iconStyle: { borderColor: '#94a3b8' }
            },
            dataZoom: [
                { type: 'inside', xAxisIndex: 0, filterMode: 'empty' },
                { type: 'inside', yAxisIndex: 0, filterMode: 'empty' }
            ],
            grid: { left: '3%', right: '8%', bottom: '5%', containLabel: true },
            xAxis: {
                type: 'value',
                name: xAxisTitle,
                nameLocation: 'middle',
                nameGap: 30,
                nameTextStyle: { color: '#94a3b8' },
                axisLabel: { color: '#94a3b8' },
                splitLine: { lineStyle: { color: 'rgba(255,255,255,0.05)' } }
            },
            yAxis: {
                type: 'value',
                name: yAxisTitle,
                nameTextStyle: { color: '#94a3b8' },
                min: 0,
                max: 120,
                axisLabel: { color: '#94a3b8' },
                splitLine: { lineStyle: { color: 'rgba(255,255,255,0.05)' } }
            },
            series: series
        });

        scatterChart.on('click', function(params) {
            const b = params.data[2];
            showIndividualCard(b);
        });
    }

    function renderMutations() {
        if (mutationsChart) mutationsChart.dispose();
        
        const container = document.getElementById('tab-mutations');
        let infoDiv = container.querySelector('.family-info-bar');
        if (infoDiv) infoDiv.remove();
        
        const filterControls = container.querySelector('.filter-controls');
        filterControls.insertAdjacentHTML('afterend', buildFamilyInfoHTML());
        attachFamilyChipListeners(container);

        const geneKey = selectedMutationGene;
        const axis = selectedMutationAxis;
        const hist = simulation.history;

        if (!hist || hist.epochs.length === 0) return;

        // Get gene label for Y axis
        const geneDef = typeof GENE_DEFS !== 'undefined' ? GENE_DEFS[geneKey] : null;
        const titleText = geneDef ? geneDef.label : geneKey;
        const series = [];
        let chartLabels = [];
        let xAxisLabel = 'Épocas';

        if (axis === 'epoch') {
            xAxisLabel = 'Épocas';
            chartLabels = hist.epochs;

            // Use new unified clanGenes if available, else fall back to legacy
            let dataMap = null;
            if (hist.clanGenes && hist.clanGenes[geneKey]) {
                dataMap = hist.clanGenes[geneKey];
            } else if (geneKey === 'maxAge' && hist.clanMaxAge) {
                dataMap = hist.clanMaxAge;
            } else if (geneKey === 'creatureSpeed' && hist.clanSpeed) {
                dataMap = hist.clanSpeed;
            }

            if (dataMap) {
                for (const surname in dataMap) {
                    if (familySortedNames.includes(surname)) {
                        series.push({
                            name: `Fam. ${surname}`,
                            type: 'line',
                            data: dataMap[surname],
                            itemStyle: { color: familyColorMap[surname] || '#ffffff' },
                            smooth: true,
                            symbol: 'none'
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
                
                // Try to get the value from genes object, then fall back to legacy fields
                let val = null;
                if (b.genes && b.genes[geneKey] !== undefined) {
                    val = b.genes[geneKey];
                } else if (geneKey === 'maxAge') {
                    val = b.maxAgeParams !== undefined ? b.maxAgeParams : b.maxAge;
                } else if (geneKey === 'creatureSpeed') {
                    val = b.creatureSpeedParams !== undefined ? b.creatureSpeedParams : b.speed;
                }
                
                if (val !== null && val !== undefined) {
                    genMap[surname][gen].sum += val;
                    genMap[surname][gen].count++;
                }
            }

            chartLabels = Array.from({length: maxGen}, (_, i) => i + 1);

            for (const surname of familySortedNames) {
                if (!genMap[surname]) continue;
                const data = [];
                for (let g = 1; g <= maxGen; g++) {
                    if (genMap[surname][g] && genMap[surname][g].count > 0) {
                        data.push(genMap[surname][g].sum / genMap[surname][g].count);
                    } else {
                        data.push(null);
                    }
                }
                series.push({
                    name: `Fam. ${surname}`,
                    type: 'line',
                    data: data,
                    itemStyle: { color: familyColorMap[surname] || '#ffffff' },
                    smooth: true,
                    symbol: 'none',
                    connectNulls: true
                });
            }
        }

        mutationsChart = echarts.init(document.getElementById('chart-mutations'));
        mutationsChart.setOption({
            backgroundColor: 'transparent',
            tooltip: { trigger: 'axis' },
            legend: { show: false },
            toolbox: {
                feature: {
                    dataZoom: { yAxisIndex: 'none', title: { zoom: 'Zoom-Area', back: 'Restaurar' } },
                    restore: { title: 'Restaurar' }
                },
                iconStyle: { borderColor: '#94a3b8' }
            },
            dataZoom: [
                { type: 'inside', xAxisIndex: 0 },
                { type: 'inside', yAxisIndex: 0 }
            ],
            grid: { left: '3%', right: '4%', bottom: '5%', containLabel: true },
            xAxis: {
                type: 'category',
                boundaryGap: false,
                data: chartLabels,
                name: xAxisLabel,
                nameLocation: 'middle',
                nameGap: 25,
                axisLabel: { color: '#94a3b8' }
            },
            yAxis: {
                type: 'value',
                name: titleText,
                nameTextStyle: { color: '#94a3b8' },
                axisLabel: { color: '#94a3b8' },
                splitLine: { lineStyle: { color: 'rgba(255,255,255,0.05)' } }
            },
            series: series
        });
    }

    function renderGenomes() {
        if (genomesChart) genomesChart.dispose();
        
        const container = document.getElementById('tab-genomes');
        let infoDiv = container.querySelector('.family-info-bar');
        if (infoDiv) infoDiv.remove();
        
        const filterControls = container.querySelector('.filter-controls');
        filterControls.insertAdjacentHTML('afterend', buildGeneInfoHTML());
        attachGeneChipListeners(container);

        const clan = selectedGenomeClan;
        const axis = selectedGenomeAxis;
        const hist = simulation.history;

        if (!clan || !hist || hist.epochs.length === 0) return;

        const series = [];
        let chartLabels = [];
        let xAxisLabel = 'Épocas';
        const geneKeys = Object.keys(GENE_DEFS);

        // Funciones auxiliares para retro-cálculo y backfill
        const getFounderVal = (key) => {
            if (!simulation.founderStats || !simulation.founderStats[clan]) return null;
            const f = simulation.founderStats[clan];
            if (f.genes && f.genes[key] !== undefined) return f.genes[key];
            if (key === 'maxAge') return f.maxAge;
            if (key === 'creatureSpeed') return f.speed;
            return null;
        };

        if (axis === 'epoch') {
            xAxisLabel = 'Épocas';
            chartLabels = hist.epochs;

            for (let i = 0; i < geneKeys.length; i++) {
                const key = geneKeys[i];
                const def = GENE_DEFS[key];
                const color = COLORS[i % COLORS.length];
                let dataMap = null;
                
                if (hist.clanGenes && hist.clanGenes[key]) {
                    dataMap = hist.clanGenes[key];
                } else if (key === 'maxAge' && hist.clanMaxAge) {
                    dataMap = hist.clanMaxAge;
                } else if (key === 'creatureSpeed' && hist.clanSpeed) {
                    dataMap = hist.clanSpeed;
                }

                if (dataMap && dataMap[clan]) {
                    const rawData = dataMap[clan];
                    // Backfill de valores fundacionales (solo ceros/nulls iniciales)
                    const fVal = getFounderVal(key);
                    const firstValidIdx = rawData.findIndex(v => v !== null && v !== undefined);
                    
                    let yData = [];
                    for (let j = 0; j < chartLabels.length; j++) {
                        if ((firstValidIdx === -1 || j < firstValidIdx) && fVal !== null) {
                            yData.push(fVal); // Relleno fundacional desde época 0
                        } else {
                            yData.push(rawData[j]); // Datos reales o muerte (null)
                        }
                    }

                    const baseY = 11 - (i + 1); // Gene 1 -> Y=10, Gene 10 -> Y=1
                    const normalizedData = yData.map(val => {
                        if (val === null || val === undefined) return null;
                        let perc = (val - def.min) / (def.max - def.min);
                        perc = Math.max(0, Math.min(1, perc)); // Clamping seguro
                        return baseY + (perc * 0.8); // 80% de amplitud para que no pise al gen de arriba
                    });

                    series.push({
                        name: def.label,
                        type: 'line',
                        data: normalizedData,
                        itemStyle: { color: color, width: 2 },
                        smooth: true,
                        symbol: 'none',
                        connectNulls: true
                    });
                }
            }
        } else {
            xAxisLabel = 'Generaciones';
            const allIndividuals = [...simulation.deadRecords, ...simulation.bacteria];
            let maxGen = 1;

            const genMap = {}; 
            for (const key of geneKeys) genMap[key] = {};

            for (const b of allIndividuals) {
                if (b.baseLastName !== clan) continue;
                
                const gen = b.generation || 1;
                if (gen > maxGen) maxGen = gen;

                for (const key of geneKeys) {
                    if (!genMap[key][gen]) genMap[key][gen] = { sum: 0, count: 0 };
                    
                    let val = null;
                    if (b.genes && b.genes[key] !== undefined) {
                        val = b.genes[key];
                    } else if (key === 'maxAge') {
                        val = b.maxAgeParams !== undefined ? b.maxAgeParams : b.maxAge;
                    } else if (key === 'creatureSpeed') {
                        val = b.creatureSpeedParams !== undefined ? b.creatureSpeedParams : b.speed;
                    }
                    
                    if (val !== null && val !== undefined) {
                        genMap[key][gen].sum += val;
                        genMap[key][gen].count++;
                    }
                }
            }

            chartLabels = Array.from({length: maxGen}, (_, i) => i + 1);

            for (let i = 0; i < geneKeys.length; i++) {
                const key = geneKeys[i];
                const def = GENE_DEFS[key];
                const color = COLORS[i % COLORS.length];
                const data = [];
                const fVal = getFounderVal(key);

                // Determinar el primer índice válido (generación)
                let firstValidG = -1;
                for (let g = 1; g <= maxGen; g++) {
                    if (genMap[key][g] && genMap[key][g].count > 0) {
                        firstValidG = g; break;
                    }
                }

                for (let g = 1; g <= maxGen; g++) {
                    let rawVal = null;
                    if (genMap[key][g] && genMap[key][g].count > 0) {
                        rawVal = genMap[key][g].sum / genMap[key][g].count;
                    } else if ((firstValidG === -1 || g < firstValidG) && fVal !== null) {
                        rawVal = fVal; // Relleno fundacional
                    }

                    if (rawVal !== null) {
                        const baseY = 11 - (i + 1);
                        let perc = (rawVal - def.min) / (def.max - def.min);
                        perc = Math.max(0, Math.min(1, perc));
                        data.push(baseY + (perc * 0.8));
                    } else {
                        data.push(null);
                    }
                }

                series.push({
                    name: def.label,
                    type: 'line',
                    data: data,
                    itemStyle: { color: color, width: 2 },
                    smooth: true,
                    symbol: 'none',
                    connectNulls: true
                });
            }
        }

        // Crear mapa de etiquetas para el eje Y
        const yLabels = {};
        for(let i=0; i<geneKeys.length; i++) {
            yLabels[11 - (i+1)] = GENE_DEFS[geneKeys[i]].label;
        }

        genomesChart = echarts.init(document.getElementById('chart-genomes'));
        genomesChart.setOption({
            backgroundColor: 'transparent',
            tooltip: { 
                trigger: 'axis',
                formatter: function (params) {
                    let text = `Expresión Genética (Fam. ${clan})<br/>`;
                    if (axis === 'epoch') text += `Época ${params[0].name}<br/>`;
                    else text += `Generación ${params[0].name}<br/>`;

                    params.forEach(p => {
                        const dKey = geneKeys.find(k => GENE_DEFS[k].label === p.seriesName);
                        if(!dKey) return;
                        const def = GENE_DEFS[dKey];
                        const index = geneKeys.indexOf(dKey);
                        const baseY = 11 - (index + 1);
                        
                        // Retrocálculo del valor real original
                        const perc = (p.value - baseY) / 0.8;
                        const realVal = perc * (def.max - def.min) + def.min;
                        
                        text += `${p.marker} ${p.seriesName}: <b>${realVal.toFixed(2)}${def.unit}</b><br/>`;
                    });
                    return text;
                }
            },
            legend: { show: false },
            toolbox: {
                feature: {
                    dataZoom: { yAxisIndex: 'none', title: { zoom: 'Zoom-Area', back: 'Restaurar' } },
                    restore: { title: 'Restaurar' }
                },
                iconStyle: { borderColor: '#94a3b8' }
            },
            dataZoom: [
                { type: 'inside', xAxisIndex: 0 },
                { type: 'inside', yAxisIndex: 0 } // Descomentar zoom Y si es necesario
            ],
            grid: { left: '3%', right: '4%', bottom: '5%', containLabel: true },
            xAxis: {
                type: 'category',
                boundaryGap: false,
                data: chartLabels,
                name: xAxisLabel,
                nameLocation: 'middle',
                nameGap: 25,
                axisLabel: { color: '#94a3b8' }
            },
            yAxis: {
                type: 'value',
                min: 0,
                max: 11,
                interval: 1,
                splitLine: { 
                    lineStyle: { color: 'rgba(255,255,255,0.05)' } 
                },
                axisLabel: { 
                    color: '#94a3b8',
                    formatter: function(val) {
                        // val es el entero 1 al 10
                        if (yLabels[val]) {
                            // Calcula el verdadero índice 1-10 (1 es Boca que está en val=10)
                            const realNumber = 11 - val; 
                            return `${realNumber}. ${yLabels[val]}`;
                        }
                        return '';
                    }
                }
            },
            series: series
        });
        
        updateAllChartsVisibility();
    }

    function renderSuccessRate() {
        if (successChart) successChart.dispose();

        const container = document.getElementById('tab-success');
        let infoDiv = container.querySelector('.family-info-bar');
        if (infoDiv) infoDiv.remove();

        const filterControls = container.querySelector('.filter-controls');
        filterControls.insertAdjacentHTML('afterend', buildFamilyInfoHTML());
        attachFamilyChipListeners(container);

        const type = document.querySelector('input[name="success-type"]:checked').value;
        const allDead = simulation.deadRecords || [];

        if (allDead.length === 0) return;

        let buckets = [];
        let xAxisLabel = '';

        if (type === 'birthZone') {
            xAxisLabel = 'Recursos en Zona Natal (0-10)';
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
        const series = [];

        series.push({
            name: 'Población Total',
            type: 'line',
            data: familyData['Todas'].map(bk => bk.total > 0 ? (bk.successes / bk.total) * 100 : null),
            lineStyle: { color: '#ffffff', type: 'dashed', width: 3 },
            itemStyle: { color: '#ffffff' },
            smooth: true,
            connectNulls: true
        });

        for (const surname of familySortedNames) {
            series.push({
                name: `Fam. ${surname}`,
                type: 'line',
                data: familyData[surname].map(bk => bk.total > 0 ? (bk.successes / bk.total) * 100 : null),
                itemStyle: { color: familyColorMap[surname] },
                smooth: true,
                connectNulls: true
            });
        }

        successChart = echarts.init(document.getElementById('chart-success'));
        successChart.setOption({
            backgroundColor: 'transparent',
            tooltip: {
                trigger: 'axis',
                formatter: function(params) {
                    let text = params[0].name + '<br/>';
                    params.forEach(p => {
                        let key = p.seriesName.replace('Fam. ', '');
                        if (p.seriesName === 'Población Total') key = 'Todas';
                        const bk = familyData[key][p.dataIndex];
                        text += `${p.marker} ${p.seriesName}: ${bk.successes}/${bk.total} (${p.value.toFixed(1)}%)<br/>`;
                    });
                    return text;
                }
            },
            legend: { 
                show: true,
                data: ['Población Total'],
                bottom: 0,
                textStyle: { color: '#e2e8f0' }
            },
            toolbox: {
                feature: {
                    dataZoom: { yAxisIndex: 'none', title: { zoom: 'Zoom-Area', back: 'Restaurar' } },
                    restore: { title: 'Restaurar' }
                },
                iconStyle: { borderColor: '#94a3b8' }
            },
            dataZoom: [
                { type: 'inside', xAxisIndex: 0 },
                { type: 'inside', yAxisIndex: 0 }
            ],
            grid: { left: '3%', right: '4%', bottom: '15%', containLabel: true },
            xAxis: {
                type: 'category',
                boundaryGap: false,
                data: labels,
                name: xAxisLabel,
                nameLocation: 'middle',
                nameGap: 30,
                axisLabel: { color: '#94a3b8' }
            },
            yAxis: {
                type: 'value',
                name: 'Tasa de Éxito Vital (%)',
                nameTextStyle: { color: '#f59e0b' },
                min: 0,
                max: 100,
                axisLabel: { color: '#94a3b8' },
                splitLine: { lineStyle: { color: 'rgba(255,255,255,0.05)' } }
            },
            series: series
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

    window.addEventListener('resize', () => {
        if (timelineChart) timelineChart.resize();
        if (generationsChart) generationsChart.resize();
        if (scatterChart) scatterChart.resize();
        if (mutationsChart) mutationsChart.resize();
        if (genomesChart) genomesChart.resize();
        if (successChart) successChart.resize();
    });

});
