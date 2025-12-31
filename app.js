const DEFAULT_RULES = [
    { keyword: 'uber', category: 'Uber' },
    { keyword: '99app', category: 'Uber/99' },
    { keyword: 'ifood', category: 'iFood' },
    { keyword: 'padaria mae rainha', category: 'Padaria Mae Rainha' },
    { keyword: 'next market', category: 'Next Market' },
    { keyword: 'netflix', category: 'Streaming' },
    { keyword: 'spotify', category: 'Streaming' },
    { keyword: 'amazon', category: 'Amazon' }
];

const savedSettings = JSON.parse(localStorage.getItem('nuSettings'));
const defaultSettings = { 
    rules: DEFAULT_RULES, 
    catOverrides: {}, 
    descOverrides: {},
    subOverrides: {}
};

const currentSettings = savedSettings ? { ...defaultSettings, ...savedSettings } : defaultSettings;
if(!currentSettings.descOverrides) currentSettings.descOverrides = {};
if(!currentSettings.catOverrides) currentSettings.catOverrides = {};
if(!currentSettings.subOverrides) currentSettings.subOverrides = {};
if(!currentSettings.rules) currentSettings.rules = DEFAULT_RULES;


let appState = {
    transactions: [],
    installments: [],
    processedData: null,
    activeFilter: null,
    settings: currentSettings
};

document.addEventListener('DOMContentLoaded', () => {
    setupDragDrop();
});

function saveSettings() {
    localStorage.setItem('nuSettings', JSON.stringify(appState.settings));
}

// ------------------------------------------------------------------
// UPLOAD
// ------------------------------------------------------------------

function setupDragDrop() {
    const dropZone = document.getElementById('drop-zone');
    const fileInput = document.getElementById('fileInput');

    dropZone.addEventListener('click', () => {
        fileInput.click();
    });

    dropZone.addEventListener('dragover', (e) => { 
        e.preventDefault(); 
        dropZone.style.borderColor = '#820AD1'; 
        dropZone.style.backgroundColor = '#faf5ff';
    });
    dropZone.addEventListener('dragleave', (e) => { 
        e.preventDefault(); 
        dropZone.style.borderColor = '#ddd'; 
        dropZone.style.backgroundColor = 'white';
    });
    dropZone.addEventListener('drop', (e) => {
        e.preventDefault();
        dropZone.style.borderColor = '#ddd'; 
        dropZone.style.backgroundColor = 'white';
        if (e.dataTransfer.files.length) handleFile(e.dataTransfer.files[0]);
    });

    fileInput.addEventListener('change', () => {
        if (fileInput.files.length) handleFile(fileInput.files[0]);
    });
}

function handleFile(file) {
    const reader = new FileReader();
    reader.onload = (e) => {
        const content = e.target.result;
        let parsed = [];
        if (file.name.toLowerCase().endsWith('.csv')) parsed = parseCSV(content);
        else if (file.name.toLowerCase().endsWith('.ofx')) parsed = parseOFX(content);
        else return alert('Formato inválido. Use .csv ou .ofx');
        
        if (parsed.length === 0) return alert("Nenhuma transação válida encontrada.");

        appState.transactions = parsed;
        appState.activeFilter = null;
        processData();
        
        // Limpa o input
        document.getElementById('fileInput').value = ''; 
    };
    reader.readAsText(file);
}

// ------------------------------------------------------------------
// LÓGICA
// ------------------------------------------------------------------

function getTxKey(t) {
    return `${t.date}-${t.originalDescription}-${t.amount}`;
}

function getCategory(description) {
    const descLower = description.toLowerCase();
    if (appState.settings.catOverrides[description]) return appState.settings.catOverrides[description];
    for (const rule of appState.settings.rules) {
        if (descLower.includes(rule.keyword.toLowerCase())) return rule.category;
    }
    if (descLower.includes('drogaria') || descLower.includes('farma')) return 'Saúde';
    if (descLower.includes('posto') || descLower.includes('shell')) return 'Transporte';
    if (descLower.includes('leroy') || descLower.includes('casa')) return 'Casa';
    if (descLower.includes('restaurante')) return 'Alimentação';
    return 'Outros';
}

function processData() {
    let totalSpent = 0;
    let futureDebtTotal = 0;
    let categoryMap = {};
    let merchantMap = {};
    let subscriptions = [];
    let uniqueCategories = new Set();
    appState.installments = [];

    appState.transactions.forEach(t => {
        const key = getTxKey(t);
        
        const savedDesc = appState.settings.descOverrides ? appState.settings.descOverrides[key] : null;
        t.displayDescription = savedDesc || t.originalDescription;
        
        t.category = getCategory(t.originalDescription);
        uniqueCategories.add(t.category);

        totalSpent += t.amount;
        
        let merchantName = t.originalDescription.split(/[\*\-]/)[0].trim();
        if (!merchantMap[merchantName]) merchantMap[merchantName] = 0;
        merchantMap[merchantName] += t.amount;

        const instMatch = t.originalDescription.match(/Parcela (\d+)\/(\d+)/i);
        if (instMatch) {
            const current = parseInt(instMatch[1]);
            const total = parseInt(instMatch[2]);
            const remaining = total - current;
            if (remaining > 0) {
                const totalFutureVal = t.amount * remaining;
                futureDebtTotal += totalFutureVal;
                appState.installments.push({
                    description: t.displayDescription,
                    name: t.displayDescription.split('-')[0].trim(),
                    remaining: remaining,
                    amountPerMonth: t.amount,
                    totalFuture: totalFutureVal
                });
            }
        }

        if (!categoryMap[t.category]) categoryMap[t.category] = 0;
        categoryMap[t.category] += t.amount;

        let isSub = false;
        if (appState.settings.subOverrides && appState.settings.subOverrides[key] !== undefined) {
            isSub = appState.settings.subOverrides[key];
        } else {
            if (t.category === 'Streaming' || t.originalDescription.toLowerCase().includes('microsoft')) {
                isSub = true;
            }
        }
        t.isSubscription = isSub;
        if (isSub) subscriptions.push(t);
    });

    updateDatalist(uniqueCategories);
    appState.processedData = { total: totalSpent, futureTotal: futureDebtTotal, categories: categoryMap, merchants: merchantMap, subscriptions: subscriptions };
    updateUI(appState.processedData);
}

function updateDatalist(categoriesSet) {
    const datalist = document.getElementById('existing-categories');
    datalist.innerHTML = '';
    const defaults = ['Alimentação', 'Transporte', 'Saúde', 'Casa', 'Streaming', 'Educação', 'Lazer'];
    defaults.forEach(c => categoriesSet.add(c));
    Array.from(categoriesSet).sort().forEach(cat => {
        const option = document.createElement('option');
        option.value = cat;
        datalist.appendChild(option);
    });
}

// ------------------------------------------------------------------
// UI
// ------------------------------------------------------------------

function updateUI(data) {
    document.getElementById('upload-section').classList.add('hidden');
    document.getElementById('dashboard').classList.remove('hidden');

    const fmt = (v) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

    document.getElementById('total-amount').innerText = fmt(data.total);
    document.getElementById('future-debt').innerText = fmt(data.futureTotal);
    document.getElementById('total-items').innerText = appState.transactions.length;

    renderBars('category-bars', data.categories, data.total, fmt, true);
    
    const topMerchants = Object.fromEntries(Object.entries(data.merchants).sort(([,a],[,b]) => b-a).slice(0, 5));
    renderBars('merchants-list', topMerchants, data.total, fmt, false);

    const subList = document.getElementById('subscriptions-list');
    subList.innerHTML = '';
    const uniqueSubs = [...new Map(data.subscriptions.map(i => [i.originalDescription.split(' ')[0], i])).values()];
    uniqueSubs.forEach(s => {
        subList.innerHTML += `<li>${s.displayDescription} <span>${fmt(s.amount)}</span></li>`;
    });

    renderDetailTable(fmt);
    setupModalProjection(fmt);
}

function renderBars(elementId, dataObj, total, fmt, isCategory) {
    const container = document.getElementById(elementId);
    container.innerHTML = '';
    if (appState.activeFilter && isCategory) container.classList.add('has-filter');
    else container.classList.remove('has-filter');
    
    Object.entries(dataObj).sort((a,b)=>b[1]-a[1]).forEach(([label, val]) => {
        const pct = (val / total) * 100;
        const isActive = isCategory && appState.activeFilter === label;
        const div = document.createElement('div');
        div.className = `bar-item ${isActive ? 'active-filter' : ''}`;
        
        if (isCategory) {
            div.onclick = () => toggleFilter(label);
            div.title = "Clique para filtrar";
        }

        div.innerHTML = `
            <div class="bar-header">
                <span>${label} ${isActive ? '<i class="fa-solid fa-filter"></i>' : ''}</span>
                <span>${fmt(val)}</span>
            </div>
            <div class="bar-bg"><div class="bar-fill" style="width:${pct}%"></div></div>
        `;
        container.appendChild(div);
    });
}

function renderDetailTable(fmt) {
    const tbody = document.querySelector('#details-table tbody');
    const headerTitle = document.querySelector('.card-header h3');
    tbody.innerHTML = '';

    let displayTransactions = appState.transactions;
    if (appState.activeFilter) {
        displayTransactions = appState.transactions.filter(t => t.category === appState.activeFilter);
        const existingBadge = document.getElementById('filter-badge');
        if (!existingBadge) headerTitle.innerHTML = `<i class="fa-solid fa-list-ul"></i> Detalhamento <span id="filter-badge" class="filter-indicator" onclick="toggleFilter(null)">${appState.activeFilter} &times;</span>`;
        else existingBadge.innerHTML = `${appState.activeFilter} &times;`;
    } else {
        headerTitle.innerHTML = `<i class="fa-solid fa-list-ul"></i> Detalhamento Completo`;
    }

    displayTransactions.slice(0, 100).forEach((t) => {
        const row = document.createElement('tr');
        const key = getTxKey(t);
        const subClass = t.isSubscription ? 'is-active' : 'is-inactive';
        const subTitle = t.isSubscription ? 'Remover de Assinaturas' : 'Adicionar a Assinaturas';

        row.innerHTML = `
            <td>${t.date}</td>
            <td class="editable-cell" onclick="editDescription('${key}', '${t.displayDescription.replace(/'/g, "\\'")}')">
                ${t.displayDescription} <i class="fa-solid fa-pen pen-icon"></i>
            </td>
            <td class="editable-cell">
                <span onclick="makeCategoryEditable(this, '${t.originalDescription.replace(/'/g, "\\'")}', '${key}')">
                    ${t.category} <i class="fa-solid fa-tag pen-icon"></i>
                </span>
                <i class="fa-solid fa-rss sub-icon ${subClass}" title="${subTitle}" onclick="toggleSubscription('${key}', ${t.isSubscription})"></i>
            </td>
            <td>${fmt(t.amount)}</td>
        `;
        tbody.appendChild(row);
    });
    if (displayTransactions.length === 0) tbody.innerHTML = '<tr><td colspan="4" style="text-align:center; padding:20px; color:#777">Nenhum gasto nesta categoria.</td></tr>';
}

function toggleSubscription(key, currentState) {
    if (!appState.settings.subOverrides) appState.settings.subOverrides = {};
    appState.settings.subOverrides[key] = !currentState;
    saveSettings();
    processData();
}

function editDescription(key, currentText) {
    const newText = prompt("Editar anotação:", currentText);
    if (newText && newText.trim() !== "") {
        if (!appState.settings.descOverrides) appState.settings.descOverrides = {};
        appState.settings.descOverrides[key] = newText.trim();
        saveSettings();
        processData();
    }
}

function makeCategoryEditable(span, originalDescription, key) {
    const td = span.parentElement;
    if (td.querySelector('input')) return;
    const currentVal = span.innerText.trim();
    span.style.display = 'none'; 
    const input = document.createElement('input');
    input.type = 'text';
    input.value = currentVal === "Outros" ? "" : currentVal;
    input.setAttribute('list', 'existing-categories');
    input.className = "inline-edit-input";
    input.style.width = "70%";
    input.style.display = "inline-block";
    const save = () => {
        if (input.value && input.value.trim() !== "") {
            if (!appState.settings.catOverrides) appState.settings.catOverrides = {};
            appState.settings.catOverrides[originalDescription] = input.value.trim();
            saveSettings();
        }
        processData(); 
    };
    input.addEventListener('blur', save);
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') input.blur(); });
    td.insertBefore(input, td.firstChild);
    input.focus();
}

function toggleFilter(categoryName) {
    if (appState.activeFilter === categoryName) appState.activeFilter = null;
    else appState.activeFilter = categoryName;
    processData(); 
    if (appState.activeFilter) document.getElementById('details-table').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function exportReportCSV() {
    if (appState.transactions.length === 0) return alert("Sem dados.");
    let csvContent = "data:text/csv;charset=utf-8,Data,Descricao Original,Descricao Personalizada,Categoria,Assinatura,Valor\n";
    appState.transactions.forEach(t => {
        const row = [t.date, `"${t.originalDescription}"`, `"${t.displayDescription}"`, `"${t.category}"`, t.isSubscription ? "Sim" : "Nao", t.amount.toFixed(2).replace('.', ',')];
        csvContent += row.join(",") + "\n";
    });
    const link = document.createElement("a");
    link.href = encodeURI(csvContent);
    link.download = "relatorio_nucontrole.csv";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}

async function exportReportPDF() {
    if (!appState.processedData) return alert("Sem dados.");
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();
    const data = appState.processedData;
    const fmt = (v) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

    doc.setFontSize(18);
    doc.setTextColor(130, 10, 209);
    doc.text("NuControle - Relatório Financeiro", 14, 20);
    doc.setFontSize(10);
    doc.setTextColor(100);
    doc.text(`Gerado em: ${new Date().toLocaleDateString('pt-BR')}`, 14, 28);
    doc.text(`Total Fatura: ${fmt(data.total)}`, 14, 34);

    let finalY = 40;

    const catData = Object.entries(data.categories).sort((a,b) => b[1] - a[1]).map(([cat, val]) => [cat, fmt(val)]);
    doc.setFontSize(14);
    doc.setTextColor(0);
    doc.text("1. Detalhamento de Categorias", 14, finalY);
    doc.autoTable({ startY: finalY + 5, head: [['Categoria', 'Total']], body: catData, theme: 'grid', headStyles: { fillColor: [130, 10, 209] } });
    finalY = doc.lastAutoTable.finalY + 15;

    if (data.subscriptions.length > 0) {
        const subData = data.subscriptions.map(s => [s.date, s.displayDescription, fmt(s.amount)]);
        doc.text("2. Assinaturas Detectadas", 14, finalY);
        doc.autoTable({ startY: finalY + 5, head: [['Data', 'Serviço', 'Valor']], body: subData, theme: 'striped', headStyles: { fillColor: [50, 50, 50] } });
        finalY = doc.lastAutoTable.finalY + 15;
    }

    if (finalY > 250) { doc.addPage(); finalY = 20; }
    const allData = appState.transactions.map(t => [t.date, t.displayDescription, t.category + (t.isSubscription ? " (Assinatura)" : ""), fmt(t.amount)]);
    doc.text("3. Extrato Detalhado", 14, finalY);
    doc.autoTable({ startY: finalY + 5, head: [['Data', 'Descrição', 'Categoria', 'Valor']], body: allData, theme: 'grid', styles: { fontSize: 8 }, headStyles: { fillColor: [130, 10, 209] } });
    doc.save("relatorio_nucontrole.pdf");
}

function toggleModal(show) {
    const modal = document.getElementById('installments-modal');
    if (show) modal.classList.remove('hidden'); else modal.classList.add('hidden');
}

function setupModalProjection(fmt) {
    let monthlyTotals = {};
    const today = new Date();
    for(let i=1; i<=12; i++) {
        const d = new Date(today.getFullYear(), today.getMonth() + i, 1);
        const key = d.toLocaleString('pt-BR', { month: 'long', year: 'numeric' });
        let total = 0;
        appState.installments.forEach(inst => { if (inst.remaining >= i) total += inst.amountPerMonth; });
        if (total > 0) monthlyTotals[key] = { val: total, index: i };
    }
    const list = document.getElementById('future-months-list');
    list.innerHTML = '';
    Object.entries(monthlyTotals).forEach(([label, data]) => {
        const div = document.createElement('div');
        div.className = 'month-card';
        div.onclick = () => filterModalTable(data.index, label, fmt);
        div.innerHTML = `<span class="month-name">${label}</span><span class="month-value">${fmt(data.val)}</span>`;
        list.appendChild(div);
    });
    const firstKey = Object.keys(monthlyTotals)[0];
    if (firstKey) filterModalTable(monthlyTotals[firstKey].index, firstKey, fmt);
}

function filterModalTable(monthIndex, monthLabel, fmt) {
    document.querySelectorAll('.month-card').forEach(c => c.classList.remove('active'));
    document.querySelectorAll('.month-card').forEach(c => { if(c.innerText.includes(monthLabel)) c.classList.add('active'); });
    document.getElementById('modal-table-title').innerText = `Detalhamento de ${monthLabel}`;
    const tbody = document.querySelector('#installments-table tbody');
    tbody.innerHTML = '';
    let filtered = appState.installments.filter(inst => inst.remaining >= monthIndex);
    filtered.sort((a, b) => b.amountPerMonth - a.amountPerMonth);
    filtered.forEach(inst => {
        tbody.innerHTML += `<tr><td>${inst.description}</td><td><span style="font-size:0.8rem; background:#eee; padding:2px 6px; border-radius:4px">Na fatura</span></td><td style="color:var(--nu-purple); font-weight:bold">${fmt(inst.amountPerMonth)}</td></tr>`;
    });
}

function parseCSV(content) {
    const lines = content.split(/\r?\n/);
    const trans = [];
    for (let i = 1; i < lines.length; i++) {
        if (!lines[i].trim()) continue;
        const parts = lines[i].split(',');
        if (parts.length >= 3) {
            const desc = parts.slice(1, parts.length - 1).join(',');
            const amountStr = parts[parts.length - 1];
            if (!amountStr) continue;
            trans.push({ date: parts[0], originalDescription: desc, displayDescription: desc, amount: parseFloat(amountStr) });
        }
    }
    return trans.filter(t => !isNaN(t.amount) && t.originalDescription !== 'Pagamento recebido');
}

function parseOFX(content) {
    const trans = [];
    const rawTransactions = content.split('<STMTTRN>');
    rawTransactions.forEach(block => {
        if (!block.includes('</STMTTRN>')) return;
        const dateMatch = block.match(/<DTPOSTED>(.*?)\[/);
        const amountMatch = block.match(/<TRNAMT>(.*?)\s*</);
        const memoMatch = block.match(/<MEMO>(.*?)\s*</);
        if (dateMatch && amountMatch && memoMatch) {
            const dateRaw = dateMatch[1];
            const dateFormatted = `${dateRaw.substring(0,4)}-${dateRaw.substring(4,6)}-${dateRaw.substring(6,8)}`;
            const desc = memoMatch[1];
            trans.push({ date: dateFormatted, originalDescription: desc, displayDescription: desc, amount: Math.abs(parseFloat(amountMatch[1])) });
        }
    });
    return trans;
}