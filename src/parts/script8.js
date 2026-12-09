/* ==========================================================================
   TRANSPORTATION BUSINESS, PARTNERSHIP CAPITAL & TRIP LEDGER ENGINE (PART 8)
   ========================================================================== */

let trFilterMode = 'all';
let trFilterMonth = new Date().toLocaleString('default', { month: 'long' });
let trFilterYear = new Date().getFullYear().toString();
let trTripFilterMode = 'all';
let trTripFilterMonth = new Date().toLocaleString('default', { month: 'long' });
let trTripFilterYear = new Date().getFullYear().toString();
let trVehExpFilterMode = 'all';
let trVehExpFilterMonth = new Date().toLocaleString('default', { month: 'long' });
let trVehExpFilterYear = new Date().getFullYear().toString();
let trInnerActiveTab = 'trips';

let trMonthlyChartInstance = null;
let trExpensePieInstance = null;
let trCapitalVsIncomeChartInstance = null;

function getTransportState() {
    if (!db.indiaOps || typeof db.indiaOps !== 'object') db.indiaOps = {};
    if (!db.indiaOps.transportation || typeof db.indiaOps.transportation !== 'object') {
        db.indiaOps.transportation = { partners: [], capitalEntries: [], trips: [], vehicleExpenses: [], vehicleCapitals: [] };
    }
    const tr = db.indiaOps.transportation;
    if (!Array.isArray(tr.partners)) tr.partners = [];
    if (!Array.isArray(tr.capitalEntries)) tr.capitalEntries = [];
    if (!Array.isArray(tr.trips)) tr.trips = [];
    if (!Array.isArray(tr.vehicleExpenses)) tr.vehicleExpenses = [];
    if (!Array.isArray(tr.vehicleCapitals)) tr.vehicleCapitals = [];
    return tr;
}

function parseTransportDate(dStr) {
    if (!dStr) return null;
    const str = String(dStr).trim();
    if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(str)) {
        const parts = str.split('/');
        const dt = new Date(parseInt(parts[2], 10), parseInt(parts[1], 10) - 1, parseInt(parts[0], 10));
        return isNaN(dt.getTime()) ? null : dt;
    }
    if (/^\d{4}-\d{1,2}-\d{1,2}/.test(str)) {
        const parts = str.split('T')[0].split('-');
        const dt = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
        return isNaN(dt.getTime()) ? null : dt;
    }
    const fallback = new Date(str);
    return isNaN(fallback.getTime()) ? null : fallback;
}

function matchesTransportPeriod(dStr) {
    if (trFilterMode === 'all') return true;
    const dt = parseTransportDate(dStr);
    if (!dt) return false;
    const y = dt.getFullYear().toString();
    if (trFilterMode === 'yearly') {
        return y === trFilterYear;
    }
    if (trFilterMode === 'monthly') {
        const m = dt.toLocaleString('default', { month: 'long' });
        return y === trFilterYear && m.toLowerCase() === trFilterMonth.toLowerCase();
    }
    return true;
}

function getTransportPeriodLabel() {
    if (trFilterMode === 'monthly') return `${trFilterMonth} ${trFilterYear}`;
    if (trFilterMode === 'yearly') return `Year ${trFilterYear}`;
    return 'All Time';
}

function formatTransportINR(num, showSign = false) {
    const val = parseFloat(num) || 0;
    const formatted = Math.abs(val).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    if (showSign) {
        return `${val >= 0 ? '+' : '-'}₹${formatted}`;
    }
    return `${val < 0 ? '-' : ''}₹${formatted}`;
}

function setTransportFilter(mode) {
    trFilterMode = (mode || 'all').toLowerCase();

    ['Monthly', 'Yearly', 'All'].forEach(m => {
        ['btnTr', 'btnTrRep'].forEach(prefix => {
            const btn = document.getElementById(`${prefix}${m}`);
            if (btn) {
                if (trFilterMode === m.toLowerCase()) {
                    btn.className = 'px-2.5 py-1 rounded-lg bg-brand-600 text-surface-950 font-bold transition-all shadow-[0_0_10px_rgba(0,255,157,0.3)] text-[10px] font-mono uppercase tracking-wider cursor-pointer';
                } else {
                    btn.className = 'px-2.5 py-1 rounded-lg bg-transparent text-slate-400 hover:text-white hover:bg-surface-800 transition-all text-[10px] font-mono uppercase tracking-wider cursor-pointer';
                }
            }
        });
    });

    [
        { selCont: 'trSelectors', monthSel: 'trMonthSelect', yearSel: 'trYearSelect' },
        { selCont: 'trRepSelectors', monthSel: 'trRepMonthSelect', yearSel: 'trRepYearSelect' }
    ].forEach(cfg => {
        const selCont = document.getElementById(cfg.selCont);
        const monthSel = document.getElementById(cfg.monthSel);
        const yearSel = document.getElementById(cfg.yearSel);
        if (selCont && monthSel && yearSel) {
            if (trFilterMode === 'monthly') {
                selCont.classList.remove('hidden');
                monthSel.classList.remove('hidden');
                yearSel.classList.remove('hidden');
                monthSel.value = trFilterMonth;
                yearSel.value = trFilterYear;
            } else if (trFilterMode === 'yearly') {
                selCont.classList.remove('hidden');
                monthSel.classList.add('hidden');
                yearSel.classList.remove('hidden');
                yearSel.value = trFilterYear;
            } else {
                selCont.classList.add('hidden');
            }
        }
    });

    const badge = document.getElementById('trPeriodBadge');
    if (badge) badge.textContent = getTransportPeriodLabel();
    const repBadge = document.getElementById('trRepPeriodLabel');
    if (repBadge) repBadge.textContent = getTransportPeriodLabel();

    // Also keep Trip Summary & Vehicle Expenses period filters synced when global/report filter changes
    trTripFilterMode = trFilterMode;
    trTripFilterMonth = trFilterMonth;
    trTripFilterYear = trFilterYear;
    syncTripFilterUI();

    trVehExpFilterMode = trFilterMode;
    trVehExpFilterMonth = trFilterMonth;
    trVehExpFilterYear = trFilterYear;
    syncVehExpFilterUI();

    renderTransportationView();
}
window.setTransportFilter = setTransportFilter;

function updateTransportFilters(source = 'main') {
    const mId = source === 'report' ? 'trRepMonthSelect' : 'trMonthSelect';
    const yId = source === 'report' ? 'trRepYearSelect' : 'trYearSelect';
    const m = document.getElementById(mId);
    const y = document.getElementById(yId);
    if (m) trFilterMonth = m.value;
    if (y) trFilterYear = y.value;

    // Sync counterpart selects
    const otherM = document.getElementById(source === 'report' ? 'trMonthSelect' : 'trRepMonthSelect');
    const otherY = document.getElementById(source === 'report' ? 'trYearSelect' : 'trRepYearSelect');
    if (otherM) otherM.value = trFilterMonth;
    if (otherY) otherY.value = trFilterYear;

    trTripFilterMonth = trFilterMonth;
    trTripFilterYear = trFilterYear;
    syncTripFilterUI();

    trVehExpFilterMonth = trFilterMonth;
    trVehExpFilterYear = trFilterYear;
    syncVehExpFilterUI();

    const badge = document.getElementById('trPeriodBadge');
    if (badge) badge.textContent = getTransportPeriodLabel();
    renderTransportationView();
}
window.updateTransportFilters = updateTransportFilters;

function matchesTripPeriod(dStr) {
    if (trTripFilterMode === 'all') return true;
    const dt = parseTransportDate(dStr);
    if (!dt) return false;
    const y = dt.getFullYear().toString();
    if (trTripFilterMode === 'yearly') return y === trTripFilterYear;
    if (trTripFilterMode === 'monthly') {
        const m = dt.toLocaleString('default', { month: 'long' });
        return y === trTripFilterYear && m.toLowerCase() === trTripFilterMonth.toLowerCase();
    }
    return true;
}

function getTripPeriodLabel() {
    if (trTripFilterMode === 'monthly') return `${trTripFilterMonth} ${trTripFilterYear}`;
    if (trTripFilterMode === 'yearly') return `Year ${trTripFilterYear}`;
    return 'All Time';
}

function syncTripFilterUI() {
    ['Monthly', 'Yearly', 'All'].forEach(m => {
        const btn = document.getElementById(`btnTrTrip${m}`);
        if (btn) {
            if (trTripFilterMode === m.toLowerCase()) {
                btn.className = 'px-2.5 py-1 rounded-lg bg-brand-600 text-surface-950 font-bold transition-all shadow-[0_0_10px_rgba(0,255,157,0.3)] text-[10px] font-mono uppercase tracking-wider cursor-pointer';
            } else {
                btn.className = 'px-2.5 py-1 rounded-lg bg-transparent text-slate-400 hover:text-white hover:bg-surface-800 transition-all text-[10px] font-mono uppercase tracking-wider cursor-pointer';
            }
        }
    });

    const selCont = document.getElementById('trTripSelectors');
    const monthSel = document.getElementById('trTripMonthSelect');
    const yearSel = document.getElementById('trTripYearSelect');
    if (selCont && monthSel && yearSel) {
        if (trTripFilterMode === 'monthly') {
            selCont.classList.remove('hidden');
            monthSel.classList.remove('hidden');
            yearSel.classList.remove('hidden');
            monthSel.value = trTripFilterMonth;
            yearSel.value = trTripFilterYear;
        } else if (trTripFilterMode === 'yearly') {
            selCont.classList.remove('hidden');
            monthSel.classList.add('hidden');
            yearSel.classList.remove('hidden');
            yearSel.value = trTripFilterYear;
        } else {
            selCont.classList.add('hidden');
        }
    }
}

function setTripFilter(mode) {
    trTripFilterMode = (mode || 'all').toLowerCase();
    syncTripFilterUI();
    renderTransportationTrips();
}
window.setTripFilter = setTripFilter;

function updateTripFilters() {
    const m = document.getElementById('trTripMonthSelect');
    const y = document.getElementById('trTripYearSelect');
    if (m) trTripFilterMonth = m.value;
    if (y) trTripFilterYear = y.value;
    syncTripFilterUI();
    renderTransportationTrips();
}
window.updateTripFilters = updateTripFilters;

function matchesVehExpPeriod(dStr) {
    if (trVehExpFilterMode === 'all') return true;
    const dt = parseTransportDate(dStr);
    if (!dt) return false;
    const y = dt.getFullYear().toString();
    if (trVehExpFilterMode === 'yearly') return y === trVehExpFilterYear;
    if (trVehExpFilterMode === 'monthly') {
        const m = dt.toLocaleString('default', { month: 'long' });
        return y === trVehExpFilterYear && m.toLowerCase() === trVehExpFilterMonth.toLowerCase();
    }
    return true;
}

function getVehExpPeriodLabel() {
    if (trVehExpFilterMode === 'monthly') return `${trVehExpFilterMonth} ${trVehExpFilterYear}`;
    if (trVehExpFilterMode === 'yearly') return `Year ${trVehExpFilterYear}`;
    return 'All Time';
}

function syncVehExpFilterUI() {
    ['Monthly', 'Yearly', 'All'].forEach(m => {
        const btn = document.getElementById(`btnTrVehExp${m}`);
        if (btn) {
            if (trVehExpFilterMode === m.toLowerCase()) {
                btn.className = 'px-2.5 py-1 rounded-lg bg-amber-500 text-surface-950 font-bold transition-all shadow-[0_0_10px_rgba(245,158,11,0.25)] text-[10px] font-mono uppercase tracking-wider cursor-pointer';
            } else {
                btn.className = 'px-2.5 py-1 rounded-lg bg-transparent text-slate-400 hover:text-white hover:bg-surface-800 transition-all text-[10px] font-mono uppercase tracking-wider cursor-pointer';
            }
        }
    });

    const selCont = document.getElementById('trVehExpSelectors');
    const monthSel = document.getElementById('trVehExpMonthSelect');
    const yearSel = document.getElementById('trVehExpYearSelect');
    if (selCont && monthSel && yearSel) {
        if (trVehExpFilterMode === 'monthly') {
            selCont.classList.remove('hidden');
            monthSel.classList.remove('hidden');
            yearSel.classList.remove('hidden');
            monthSel.value = trVehExpFilterMonth;
            yearSel.value = trVehExpFilterYear;
        } else if (trVehExpFilterMode === 'yearly') {
            selCont.classList.remove('hidden');
            monthSel.classList.add('hidden');
            yearSel.classList.remove('hidden');
            yearSel.value = trVehExpFilterYear;
        } else {
            selCont.classList.add('hidden');
        }
    }
}

function setVehExpFilter(mode) {
    trVehExpFilterMode = (mode || 'all').toLowerCase();
    syncVehExpFilterUI();
    renderTransportationReports();
}
window.setVehExpFilter = setVehExpFilter;

function updateVehExpFilters() {
    const m = document.getElementById('trVehExpMonthSelect');
    const y = document.getElementById('trVehExpYearSelect');
    if (m) trVehExpFilterMonth = m.value;
    if (y) trVehExpFilterYear = y.value;
    syncVehExpFilterUI();
    renderTransportationReports();
}
window.updateVehExpFilters = updateVehExpFilters;

function syncTransportFilterFromEquities() {
    if (typeof eqFilterMode !== 'undefined') trFilterMode = eqFilterMode;
    if (typeof eqFilterMonth !== 'undefined') trFilterMonth = eqFilterMonth;
    if (typeof eqFilterYear !== 'undefined') trFilterYear = eqFilterYear;
    setTransportFilter(trFilterMode);
}
window.syncTransportFilterFromEquities = syncTransportFilterFromEquities;

function switchTransportInnerTab(tabKey) {
    const validTabs = ['trips', 'expenses', 'reports', 'capital', 'partnership', 'analysis'];
    trInnerActiveTab = validTabs.includes(tabKey) ? tabKey : 'trips';
    validTabs.forEach(s => {
        const el = document.getElementById(`trSection-${s}`);
        if (!el) return;
        if (trInnerActiveTab === s) {
            el.classList.remove('hidden');
        } else {
            el.classList.add('hidden');
        }
    });

    const map = {
        trips: { id: 'btnTrInnerTrips' },
        expenses: { id: 'btnTrInnerExpenses' },
        reports: { id: 'btnTrInnerReports' },
        capital: { id: 'btnTrInnerCapital' },
        partnership: { id: 'btnTrInnerPartnership' },
        analysis: { id: 'btnTrInnerAnalysis' }
    };

    Object.keys(map).forEach(k => {
        const btn = document.getElementById(map[k].id);
        if (!btn) return;
        if (k === trInnerActiveTab) {
            btn.className = 'px-3.5 py-2 rounded-xl text-[10px] font-mono uppercase tracking-wider bg-brand-600 text-surface-950 font-bold transition-all whitespace-nowrap flex items-center gap-1.5 shadow-sm cursor-pointer';
        } else {
            btn.className = 'px-3.5 py-2 rounded-xl text-[10px] font-mono uppercase tracking-wider bg-surface-900/60 border border-surface-800 text-slate-400 hover:text-white transition-all whitespace-nowrap flex items-center gap-1.5 cursor-pointer';
        }
    });

    if (trInnerActiveTab === 'expenses' || trInnerActiveTab === 'reports') {
        renderTransportationReports();
    } else if (trInnerActiveTab === 'capital') {
        renderTransportationCapital();
    } else if (trInnerActiveTab === 'partnership') {
        renderTransportationPartners();
    } else if (trInnerActiveTab === 'analysis') {
        renderTransportationAnalysis();
    }
}
window.switchTransportInnerTab = switchTransportInnerTab;

// =========================================================================
// PARTNERSHIP CRUD
// =========================================================================
function openTransportPartnerModal(id = null) {
    const tr = getTransportState();
    const idEl = document.getElementById('trPartnerId');
    const titleEl = document.getElementById('trPartnerModalTitle');
    const nameEl = document.getElementById('trPartnerNameInput');
    const roleEl = document.getElementById('trPartnerRoleInput');
    const shareEl = document.getElementById('trPartnerShareInput');
    const contactEl = document.getElementById('trPartnerContactInput');
    const notesEl = document.getElementById('trPartnerNotesInput');

    if (id) {
        const p = tr.partners.find(x => x.id === id);
        if (!p) return;
        if (titleEl) titleEl.textContent = 'Edit Business Partner';
        if (idEl) idEl.value = p.id;
        if (nameEl) nameEl.value = p.name || '';
        if (roleEl) roleEl.value = p.role || '';
        if (shareEl) shareEl.value = p.sharePercent !== undefined ? p.sharePercent : '';
        if (contactEl) contactEl.value = p.contact || '';
        if (notesEl) notesEl.value = p.notes || '';
    } else {
        if (titleEl) titleEl.textContent = 'Add Business Partner';
        if (idEl) idEl.value = '';
        if (nameEl) nameEl.value = '';
        if (roleEl) roleEl.value = 'Partner';
        const usedShare = tr.partners.reduce((acc, p) => acc + (parseFloat(p.sharePercent) || 0), 0);
        const remaining = Math.max(0, 100 - usedShare);
        if (shareEl) shareEl.value = remaining > 0 ? remaining : '';
        if (contactEl) contactEl.value = '';
        if (notesEl) notesEl.value = '';
    }
    openModal('transportPartnerModal');
}
window.openTransportPartnerModal = openTransportPartnerModal;

function saveTransportPartner() {
    const tr = getTransportState();
    const id = document.getElementById('trPartnerId')?.value || '';
    const name = (document.getElementById('trPartnerNameInput')?.value || '').trim();
    const role = (document.getElementById('trPartnerRoleInput')?.value || '').trim() || 'Partner';
    const sharePercent = parseFloat(document.getElementById('trPartnerShareInput')?.value) || 0;
    const contact = (document.getElementById('trPartnerContactInput')?.value || '').trim();
    const notes = (document.getElementById('trPartnerNotesInput')?.value || '').trim();

    if (!name) {
        showToast('Please enter the partner name', 'error');
        return;
    }

    if (id) {
        const idx = tr.partners.findIndex(x => x.id === id);
        if (idx !== -1) {
            const oldName = tr.partners[idx].name;
            tr.partners[idx] = {
                ...tr.partners[idx],
                name,
                role,
                sharePercent,
                contact,
                notes,
                updatedAt: new Date().toISOString()
            };
            if (oldName && oldName !== name) {
                tr.capitalEntries.forEach(c => {
                    if (c.partnerId === id || c.partnerName === oldName) {
                        c.partnerName = name;
                    }
                });
            }
        }
        showToast('Partner updated successfully');
    } else {
        tr.partners.push({
            id: 'tr_p_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
            name,
            role,
            sharePercent,
            contact,
            notes,
            createdAt: new Date().toISOString()
        });
        showToast('Partner added to partnership ledger');
    }

    saveDatabase();
    closeModal('transportPartnerModal');
    renderTransportationView();
}
window.saveTransportPartner = saveTransportPartner;

function deleteTransportPartner(id) {
    const tr = getTransportState();
    requireConfirmation('Remove this partner from the partnership ledger?', () => {
        const item = tr.partners.find(x => x.id === id);
        const idx = tr.partners.findIndex(x => x.id === id);
        if (item && typeof recordDeletion === 'function') {
            recordDeletion({
                type: 'transportPartner',
                label: `Partner: ${item.name} (${item.sharePercent || 0}%)`,
                data: JSON.parse(JSON.stringify(item)),
                originalIndex: idx
            });
        }
        tr.partners = tr.partners.filter(x => x.id !== id);
        saveDatabase();
        renderTransportationView();
    });
}
window.deleteTransportPartner = deleteTransportPartner;

// =========================================================================
// STARTUP CAPITAL & EXPENSE LEDGER CRUD
// =========================================================================
function populateTrCapPartnerSelect(selectedPartnerVal = '') {
    const tr = getTransportState();
    const sel = document.getElementById('trCapPartnerInput');
    if (!sel) return;
    let html = `<option value="Business Joint Account">Business Joint Account</option>`;
    tr.partners.forEach(p => {
        html += `<option value="${escapeHtml(p.name)}">${escapeHtml(p.name)} (${parseFloat(p.sharePercent) || 0}%)</option>`;
    });
    sel.innerHTML = html;
    if (selectedPartnerVal) {
        const exists = Array.from(sel.options).some(o => o.value === selectedPartnerVal);
        if (!exists) {
            const opt = document.createElement('option');
            opt.value = selectedPartnerVal;
            opt.textContent = selectedPartnerVal;
            sel.appendChild(opt);
        }
        sel.value = selectedPartnerVal;
    }
}

const TR_STARTUP_COST_CATEGORIES = new Set([
    'Vehicle Purchase / Downpayment',
    'Permits, License & Registration',
    'Insurance & Fitness',
    'Office, Yard & Setup',
    'GPS & Branding'
]);

const TR_OP_EXPENSE_CATEGORIES = new Set([
    'Fuel / Diesel',
    'Driver Salary / Bata',
    'Toll & Checkpost',
    'Maintenance, Tyres & Repair',
    'Vehicle EMI / Finance'
]);

function hasExplicitPartnerCapitalPool(entries) {
    return (entries || []).some(e =>
        (e.entryType || 'Capital Injection') === 'Capital Injection' &&
        !TR_STARTUP_COST_CATEGORIES.has(e.category) &&
        !TR_OP_EXPENSE_CATEGORIES.has(e.category) &&
        e.category !== 'Partner Withdrawal'
    );
}

function resolveCapitalEntryFlags(c, hasCapitalPool) {
    const rawType = c.entryType || 'Capital Injection';
    const cat = c.category || '';
    const isJointAcct = !c.partnerName || c.partnerName === 'Business Joint Account';

    if (cat === 'Partner Withdrawal' || rawType === 'Partner Drawing') {
        return {
            countsAsCapitalIn: false,
            countsAsStartupCost: false,
            countsAsOpExpense: false,
            countsAsDrawing: true,
            displayType: 'Partner Drawing'
        };
    }
    if (rawType === 'Startup Cost') {
        return {
            countsAsCapitalIn: false,
            countsAsStartupCost: true,
            countsAsOpExpense: false,
            countsAsDrawing: false,
            displayType: 'Startup Cost'
        };
    }
    if (rawType === 'Operating Expense') {
        return {
            countsAsCapitalIn: false,
            countsAsStartupCost: false,
            countsAsOpExpense: true,
            countsAsDrawing: false,
            displayType: 'Operating Expense'
        };
    }

    // rawType === 'Capital Injection':
    if (TR_STARTUP_COST_CATEGORIES.has(cat)) {
        // If partners already logged Initial Startup Capital OR it is under Business Joint Account,
        // treat as Startup Cost outflow from the capital pool rather than additional Capital In.
        // If NO separate Capital Injection exists and a specific partner paid directly, credit partner's Capital In AND deduct as Startup Cost outflow.
        const countsAsCapitalIn = !hasCapitalPool && !isJointAcct;
        return {
            countsAsCapitalIn,
            countsAsStartupCost: true,
            countsAsOpExpense: false,
            countsAsDrawing: false,
            displayType: countsAsCapitalIn ? 'Capital Injection' : 'Startup Cost'
        };
    }
    if (TR_OP_EXPENSE_CATEGORIES.has(cat)) {
        const countsAsCapitalIn = !hasCapitalPool && !isJointAcct;
        return {
            countsAsCapitalIn,
            countsAsStartupCost: false,
            countsAsOpExpense: true,
            countsAsDrawing: false,
            displayType: countsAsCapitalIn ? 'Capital Injection' : 'Operating Expense'
        };
    }

    return {
        countsAsCapitalIn: true,
        countsAsStartupCost: false,
        countsAsOpExpense: false,
        countsAsDrawing: false,
        displayType: 'Capital Injection'
    };
}

function handleTrCapTypeChange() {
    const id = document.getElementById('trCapId')?.value || '';
    if (id) return;
    const type = document.getElementById('trCapTypeInput')?.value || '';
    const catEl = document.getElementById('trCapCategoryInput');
    if (!catEl) return;
    if (type === 'Capital Injection') catEl.value = 'Initial Startup Capital';
    else if (type === 'Startup Cost') catEl.value = 'Vehicle Purchase / Downpayment';
    else if (type === 'Operating Expense') catEl.value = 'Fuel / Diesel';
    else if (type === 'Partner Drawing') catEl.value = 'Partner Withdrawal';
}
window.handleTrCapTypeChange = handleTrCapTypeChange;

function handleTrCapCategoryChange() {
    const cat = document.getElementById('trCapCategoryInput')?.value || '';
    const typeEl = document.getElementById('trCapTypeInput');
    if (!typeEl) return;
    if (cat === 'Initial Startup Capital') typeEl.value = 'Capital Injection';
    else if (TR_STARTUP_COST_CATEGORIES.has(cat)) typeEl.value = 'Startup Cost';
    else if (TR_OP_EXPENSE_CATEGORIES.has(cat)) typeEl.value = 'Operating Expense';
    else if (cat === 'Partner Withdrawal') typeEl.value = 'Partner Drawing';
}
window.handleTrCapCategoryChange = handleTrCapCategoryChange;

function openTransportCapitalModal(id = null) {
    const tr = getTransportState();
    const todayStr = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' });
    const idEl = document.getElementById('trCapId');
    const titleEl = document.getElementById('trCapModalTitle');
    const dateEl = document.getElementById('trCapDateInput');
    const typeEl = document.getElementById('trCapTypeInput');
    const catEl = document.getElementById('trCapCategoryInput');
    const partEl = document.getElementById('trCapParticularsInput');
    const vehEl = document.getElementById('trCapVehicleInput');
    const amtEl = document.getElementById('trCapAmountInput');
    const modeEl = document.getElementById('trCapPaymentModeInput');
    const notesEl = document.getElementById('trCapNotesInput');

    if (id) {
        const item = tr.capitalEntries.find(x => x.id === id);
        if (!item) return;
        if (titleEl) titleEl.textContent = 'Edit Capital / Expense Entry';
        if (idEl) idEl.value = item.id;
        if (dateEl) {
            if (dateEl._flatpickr) dateEl._flatpickr.setDate(item.date || todayStr, true, 'd/m/Y');
            else dateEl.value = item.date || todayStr;
        }
        if (typeEl) typeEl.value = item.entryType || 'Capital Injection';
        populateTrCapPartnerSelect(item.partnerName || 'Business Joint Account');
        if (catEl) catEl.value = item.category || 'Initial Startup Capital';
        if (partEl) partEl.value = item.particulars || '';
        if (vehEl) vehEl.value = item.vehicleNo || '';
        if (amtEl) amtEl.value = item.amount !== undefined ? item.amount : '';
        if (modeEl) modeEl.value = item.paymentMode || 'Bank Transfer';
        if (notesEl) notesEl.value = item.notes || '';
    } else {
        if (titleEl) titleEl.textContent = 'Add Capital / Business Expense';
        if (idEl) idEl.value = '';
        if (dateEl) {
            if (dateEl._flatpickr) dateEl._flatpickr.setDate(todayStr, true, 'd/m/Y');
            else dateEl.value = todayStr;
        }
        if (typeEl) typeEl.value = 'Capital Injection';
        populateTrCapPartnerSelect(tr.partners.length > 0 ? tr.partners[0].name : 'Business Joint Account');
        if (catEl) catEl.value = 'Initial Startup Capital';
        if (partEl) partEl.value = '';
        if (vehEl) vehEl.value = '';
        if (amtEl) amtEl.value = '';
        if (modeEl) modeEl.value = 'Bank Transfer';
        if (notesEl) notesEl.value = '';
    }

    openModal('transportCapitalModal');
}
window.openTransportCapitalModal = openTransportCapitalModal;

function saveTransportCapital() {
    const tr = getTransportState();
    const id = document.getElementById('trCapId')?.value || '';
    const date = (document.getElementById('trCapDateInput')?.value || '').trim() || new Date().toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' });
    const entryType = document.getElementById('trCapTypeInput')?.value || 'Capital Injection';
    const partnerName = document.getElementById('trCapPartnerInput')?.value || 'Business Joint Account';
    const partnerObj = tr.partners.find(p => p.name === partnerName);
    const category = document.getElementById('trCapCategoryInput')?.value || 'Initial Startup Capital';
    const particulars = (document.getElementById('trCapParticularsInput')?.value || '').trim() || category;
    const vehicleNo = (document.getElementById('trCapVehicleInput')?.value || '').trim().toUpperCase();
    const amount = parseFloat(document.getElementById('trCapAmountInput')?.value) || 0;
    const paymentMode = document.getElementById('trCapPaymentModeInput')?.value || 'Bank Transfer';
    const notes = (document.getElementById('trCapNotesInput')?.value || '').trim();

    if (amount <= 0) {
        showToast('Please enter a valid amount', 'error');
        return;
    }

    if (id) {
        const idx = tr.capitalEntries.findIndex(x => x.id === id);
        if (idx !== -1) {
            tr.capitalEntries[idx] = {
                ...tr.capitalEntries[idx],
                date,
                entryType,
                partnerId: partnerObj ? partnerObj.id : '',
                partnerName,
                category,
                particulars,
                vehicleNo,
                amount,
                paymentMode,
                notes,
                updatedAt: new Date().toISOString()
            };
        }
        showToast('Entry updated successfully');
    } else {
        tr.capitalEntries.push({
            id: 'tr_c_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
            date,
            entryType,
            partnerId: partnerObj ? partnerObj.id : '',
            partnerName,
            category,
            particulars,
            vehicleNo,
            amount,
            paymentMode,
            notes,
            createdAt: new Date().toISOString()
        });
        showToast('Capital / Expense entry logged');
    }

    saveDatabase();
    closeModal('transportCapitalModal');
    renderTransportationView();
}
window.saveTransportCapital = saveTransportCapital;

function deleteTransportCapital(id) {
    const tr = getTransportState();
    requireConfirmation('Delete this capital / expense record?', () => {
        const item = tr.capitalEntries.find(x => x.id === id);
        const idx = tr.capitalEntries.findIndex(x => x.id === id);
        if (item && typeof recordDeletion === 'function') {
            recordDeletion({
                type: 'transportCapital',
                label: `${item.entryType}: ${item.particulars} (₹${item.amount || 0})`,
                data: JSON.parse(JSON.stringify(item)),
                originalIndex: idx
            });
        }
        tr.capitalEntries = tr.capitalEntries.filter(x => x.id !== id);
        saveDatabase();
        renderTransportationView();
    });
}
window.deleteTransportCapital = deleteTransportCapital;

// =========================================================================
// TRIP SUMMARY CRUD
// =========================================================================
function computeTransportTripAmount() {
    const qty = parseFloat(document.getElementById('trTripQtyInput')?.value);
    const perQty = parseFloat(document.getElementById('trTripPerQtyInput')?.value);
    const amtEl = document.getElementById('trTripAmountInput');
    if (!amtEl) return;
    if (!isNaN(qty) && !isNaN(perQty)) {
        amtEl.value = (qty * perQty).toFixed(2);
    }
}
window.computeTransportTripAmount = computeTransportTripAmount;

function openTransportTripModal(id = null) {
    const tr = getTransportState();
    const todayStr = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' });
    const idEl = document.getElementById('trTripId');
    const titleEl = document.getElementById('trTripModalTitle');
    const dateEl = document.getElementById('trTripDateInput');
    const invEl = document.getElementById('trTripInvoiceInput');
    const vehEl = document.getElementById('trTripVehicleInput');
    const drvEl = document.getElementById('trTripDriverInput');
    const fromEl = document.getElementById('trTripFromInput');
    const toEl = document.getElementById('trTripToInput');
    const qtyEl = document.getElementById('trTripQtyInput');
    const perQtyEl = document.getElementById('trTripPerQtyInput');
    const amtEl = document.getElementById('trTripAmountInput');
    const notesEl = document.getElementById('trTripNotesInput');

    if (id) {
        const t = tr.trips.find(x => x.id === id);
        if (!t) return;
        if (titleEl) titleEl.textContent = 'Edit Trip Summary';
        if (idEl) idEl.value = t.id;
        if (dateEl) {
            if (dateEl._flatpickr) dateEl._flatpickr.setDate(t.date || todayStr, true, 'd/m/Y');
            else dateEl.value = t.date || todayStr;
        }
        if (invEl) invEl.value = t.invoiceNo || '';
        if (vehEl) vehEl.value = t.vehicleNo || '';
        if (drvEl) drvEl.value = t.driver || '';
        if (fromEl) fromEl.value = t.from || '';
        if (toEl) toEl.value = t.to || '';
        if (qtyEl) qtyEl.value = t.qty !== undefined ? t.qty : '';
        if (perQtyEl) perQtyEl.value = t.perQty !== undefined ? t.perQty : '';
        if (amtEl) amtEl.value = t.amount !== undefined ? t.amount : '';
        if (notesEl) notesEl.value = t.notes || '';
    } else {
        if (titleEl) titleEl.textContent = 'Log Trip Summary';
        if (idEl) idEl.value = '';
        if (dateEl) {
            if (dateEl._flatpickr) dateEl._flatpickr.setDate(todayStr, true, 'd/m/Y');
            else dateEl.value = todayStr;
        }
        if (invEl) invEl.value = '';
        if (vehEl) vehEl.value = '';
        if (drvEl) drvEl.value = '';
        if (fromEl) fromEl.value = '';
        if (toEl) toEl.value = '';
        if (qtyEl) qtyEl.value = '';
        if (perQtyEl) perQtyEl.value = '';
        if (amtEl) amtEl.value = '';
        if (notesEl) notesEl.value = '';
    }

    openModal('transportTripModal');
}
window.openTransportTripModal = openTransportTripModal;

function saveTransportTrip() {
    const tr = getTransportState();
    const id = document.getElementById('trTripId')?.value || '';
    const date = (document.getElementById('trTripDateInput')?.value || '').trim() || new Date().toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' });
    const invoiceNo = (document.getElementById('trTripInvoiceInput')?.value || '').trim().toUpperCase();
    const vehicleNo = (document.getElementById('trTripVehicleInput')?.value || '').trim().toUpperCase();
    const driver = (document.getElementById('trTripDriverInput')?.value || '').trim();
    const from = (document.getElementById('trTripFromInput')?.value || '').trim();
    const to = (document.getElementById('trTripToInput')?.value || '').trim();
    const qty = parseFloat(document.getElementById('trTripQtyInput')?.value) || 0;
    const perQty = parseFloat(document.getElementById('trTripPerQtyInput')?.value) || 0;
    let amount = parseFloat(document.getElementById('trTripAmountInput')?.value);
    if (isNaN(amount)) amount = qty * perQty;
    const notes = (document.getElementById('trTripNotesInput')?.value || '').trim();

    if (!vehicleNo && !invoiceNo && amount <= 0) {
        showToast('Please enter trip details and amount', 'error');
        return;
    }

    if (id) {
        const idx = tr.trips.findIndex(x => x.id === id);
        if (idx !== -1) {
            tr.trips[idx] = {
                ...tr.trips[idx],
                date,
                invoiceNo,
                vehicleNo,
                driver,
                from,
                to,
                qty,
                perQty,
                amount,
                notes,
                updatedAt: new Date().toISOString()
            };
        }
        showToast('Trip record updated');
    } else {
        tr.trips.push({
            id: 'tr_t_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
            date,
            invoiceNo,
            vehicleNo,
            driver,
            from,
            to,
            qty,
            perQty,
            amount,
            notes,
            createdAt: new Date().toISOString()
        });
        showToast('Trip summary logged');
    }

    saveDatabase();
    closeModal('transportTripModal');
    renderTransportationView();
}
window.saveTransportTrip = saveTransportTrip;

function deleteTransportTrip(id) {
    const tr = getTransportState();
    requireConfirmation('Delete this trip summary entry?', () => {
        const item = tr.trips.find(x => x.id === id);
        const idx = tr.trips.findIndex(x => x.id === id);
        if (item && typeof recordDeletion === 'function') {
            recordDeletion({
                type: 'transportTrip',
                label: `Trip ${item.invoiceNo || item.vehicleNo || ''}: ${item.from || '-'} → ${item.to || '-'} (₹${item.amount || 0})`,
                data: JSON.parse(JSON.stringify(item)),
                originalIndex: idx
            });
        }
        tr.trips = tr.trips.filter(x => x.id !== id);
        saveDatabase();
        renderTransportationView();
    });
}
window.deleteTransportTrip = deleteTransportTrip;

// =========================================================================
// VEHICLE EXPENSES CRUD
// =========================================================================
const TR_VEH_EXP_CATEGORIES = ['Diesel', 'Garage', 'Salary', 'Tyre', 'Maintenance', 'Legal', 'Others'];

function normalizeVehExpCategory(cat) {
    const c = (cat || 'Others').trim().toLowerCase();
    if (c === 'diesel' || c === 'fuel') return 'Diesel';
    if (c === 'garage' || c === 'garrage') return 'Garage';
    if (c === 'salary' || c === 'driver salary') return 'Salary';
    if (c === 'tyre' || c === 'tire') return 'Tyre';
    if (c === 'maintenance' || c === 'maintanance' || c === 'repair') return 'Maintenance';
    if (c === 'legal' || c === 'permit' || c === 'tax' || c === 'insurance') return 'Legal';
    return 'Others';
}

function openTransportVehicleExpenseModal(id = null) {
    const tr = getTransportState();
    populateTrVehicleFilter();
    const todayStr = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' });
    const idEl = document.getElementById('trVehExpId');
    const titleEl = document.getElementById('trVehExpModalTitle');
    const dateEl = document.getElementById('trVehExpDateInput');
    const vehEl = document.getElementById('trVehExpVehicleInput');
    const catEl = document.getElementById('trVehExpCategoryInput');
    const modeEl = document.getElementById('trVehExpPaymentModeInput');
    const partEl = document.getElementById('trVehExpParticularsInput');
    const amtEl = document.getElementById('trVehExpAmountInput');
    const notesEl = document.getElementById('trVehExpNotesInput');

    if (id) {
        const item = tr.vehicleExpenses.find(x => x.id === id);
        if (!item) return;
        if (titleEl) titleEl.textContent = 'Edit Vehicle Expense';
        if (idEl) idEl.value = item.id;
        if (dateEl) {
            if (dateEl._flatpickr) dateEl._flatpickr.setDate(item.date || todayStr, true, 'd/m/Y');
            else dateEl.value = item.date || todayStr;
        }
        if (vehEl) vehEl.value = item.vehicleNo || '';
        if (catEl) catEl.value = normalizeVehExpCategory(item.category);
        if (modeEl) modeEl.value = item.paymentMode || 'Cash';
        if (partEl) partEl.value = item.particulars || '';
        if (amtEl) amtEl.value = item.amount !== undefined ? item.amount : '';
        if (notesEl) notesEl.value = item.notes || '';
    } else {
        if (titleEl) titleEl.textContent = 'Add Vehicle Expense';
        if (idEl) idEl.value = '';
        if (dateEl) {
            if (dateEl._flatpickr) dateEl._flatpickr.setDate(todayStr, true, 'd/m/Y');
            else dateEl.value = todayStr;
        }
        if (vehEl) vehEl.value = '';
        if (catEl) catEl.value = 'Diesel';
        if (modeEl) modeEl.value = 'Cash';
        if (partEl) partEl.value = '';
        if (amtEl) amtEl.value = '';
        if (notesEl) notesEl.value = '';
    }
    openModal('transportVehicleExpenseModal');
}
window.openTransportVehicleExpenseModal = openTransportVehicleExpenseModal;

function saveTransportVehicleExpense() {
    const tr = getTransportState();
    const id = document.getElementById('trVehExpId')?.value || '';
    const date = (document.getElementById('trVehExpDateInput')?.value || '').trim() || new Date().toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' });
    const vehicleNo = (document.getElementById('trVehExpVehicleInput')?.value || '').trim().toUpperCase();
    const category = normalizeVehExpCategory(document.getElementById('trVehExpCategoryInput')?.value || 'Diesel');
    const paymentMode = document.getElementById('trVehExpPaymentModeInput')?.value || 'Cash';
    const particulars = (document.getElementById('trVehExpParticularsInput')?.value || '').trim() || category;
    const amount = parseFloat(document.getElementById('trVehExpAmountInput')?.value) || 0;
    const notes = (document.getElementById('trVehExpNotesInput')?.value || '').trim();

    if (amount <= 0) {
        showToast('Please enter a valid expense amount', 'error');
        return;
    }

    if (id) {
        const idx = tr.vehicleExpenses.findIndex(x => x.id === id);
        if (idx !== -1) {
            tr.vehicleExpenses[idx] = {
                ...tr.vehicleExpenses[idx],
                date,
                vehicleNo,
                category,
                paymentMode,
                particulars,
                amount,
                notes,
                updatedAt: new Date().toISOString()
            };
        }
        showToast('Vehicle expense updated');
    } else {
        tr.vehicleExpenses.push({
            id: 'tr_ve_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
            date,
            vehicleNo,
            category,
            paymentMode,
            particulars,
            amount,
            notes,
            createdAt: new Date().toISOString()
        });
        showToast('Vehicle expense added');
    }

    saveDatabase();
    closeModal('transportVehicleExpenseModal');
    renderTransportationView();
}
window.saveTransportVehicleExpense = saveTransportVehicleExpense;

function deleteTransportVehicleExpense(id) {
    const tr = getTransportState();
    requireConfirmation('Delete this vehicle expense entry?', () => {
        const item = tr.vehicleExpenses.find(x => x.id === id);
        const idx = tr.vehicleExpenses.findIndex(x => x.id === id);
        if (item && typeof recordDeletion === 'function') {
            recordDeletion({
                type: 'transportVehicleExpense',
                label: `${item.category || 'Expense'}${item.vehicleNo ? ' (' + item.vehicleNo + ')' : ''}: ₹${item.amount || 0}`,
                data: JSON.parse(JSON.stringify(item)),
                originalIndex: idx
            });
        }
        tr.vehicleExpenses = tr.vehicleExpenses.filter(x => x.id !== id);
        saveDatabase();
        renderTransportationView();
    });
}
window.deleteTransportVehicleExpense = deleteTransportVehicleExpense;

// =========================================================================
// VEHICLE CAPITAL / PURCHASE COST CRUD
// =========================================================================
function openTransportVehicleCapitalModal(vehicleNoOrId = null) {
    const tr = getTransportState();
    populateTrVehicleFilter();
    const todayStr = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' });
    const idEl = document.getElementById('trVehCapId');
    const titleEl = document.getElementById('trVehCapModalTitle');
    const vehEl = document.getElementById('trVehCapVehicleInput');
    const costEl = document.getElementById('trVehCapCostInput');
    const dateEl = document.getElementById('trVehCapDateInput');
    const notesEl = document.getElementById('trVehCapNotesInput');

    let existing = null;
    if (vehicleNoOrId) {
        const key = String(vehicleNoOrId).trim().toUpperCase();
        existing = tr.vehicleCapitals.find(x => x.id === vehicleNoOrId || (x.vehicleNo || '').trim().toUpperCase() === key);
    }

    if (existing) {
        if (titleEl) titleEl.textContent = 'Update Vehicle Purchase Capital';
        if (idEl) idEl.value = existing.id;
        if (vehEl) vehEl.value = existing.vehicleNo || '';
        if (costEl) costEl.value = existing.purchaseCost !== undefined ? existing.purchaseCost : '';
        if (dateEl) {
            if (dateEl._flatpickr) dateEl._flatpickr.setDate(existing.purchaseDate || todayStr, true, 'd/m/Y');
            else dateEl.value = existing.purchaseDate || todayStr;
        }
        if (notesEl) notesEl.value = existing.notes || '';
    } else {
        if (titleEl) titleEl.textContent = 'Set Vehicle Purchase Capital';
        if (idEl) idEl.value = '';
        if (vehEl) vehEl.value = vehicleNoOrId ? String(vehicleNoOrId).trim().toUpperCase() : '';
        if (costEl) costEl.value = '';
        if (dateEl) {
            if (dateEl._flatpickr) dateEl._flatpickr.setDate(todayStr, true, 'd/m/Y');
            else dateEl.value = todayStr;
        }
        if (notesEl) notesEl.value = '';
    }
    openModal('transportVehicleCapitalModal');
}
window.openTransportVehicleCapitalModal = openTransportVehicleCapitalModal;

function saveTransportVehicleCapital() {
    const tr = getTransportState();
    const id = document.getElementById('trVehCapId')?.value || '';
    const vehicleNo = (document.getElementById('trVehCapVehicleInput')?.value || '').trim().toUpperCase();
    const purchaseCost = parseFloat(document.getElementById('trVehCapCostInput')?.value) || 0;
    const purchaseDate = (document.getElementById('trVehCapDateInput')?.value || '').trim();
    const notes = (document.getElementById('trVehCapNotesInput')?.value || '').trim();

    if (!vehicleNo) {
        showToast('Please enter Vehicle No', 'error');
        return;
    }
    if (purchaseCost < 0) {
        showToast('Please enter a valid purchase cost', 'error');
        return;
    }

    const existingIdx = id
        ? tr.vehicleCapitals.findIndex(x => x.id === id)
        : tr.vehicleCapitals.findIndex(x => (x.vehicleNo || '').trim().toUpperCase() === vehicleNo);

    if (existingIdx !== -1) {
        tr.vehicleCapitals[existingIdx] = {
            ...tr.vehicleCapitals[existingIdx],
            vehicleNo,
            purchaseCost,
            purchaseDate,
            notes,
            updatedAt: new Date().toISOString()
        };
        showToast(`Capital updated for ${vehicleNo}`);
    } else {
        tr.vehicleCapitals.push({
            id: 'tr_vc_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
            vehicleNo,
            purchaseCost,
            purchaseDate,
            notes,
            createdAt: new Date().toISOString()
        });
        showToast(`Purchase capital saved for ${vehicleNo}`);
    }

    saveDatabase();
    closeModal('transportVehicleCapitalModal');
    renderTransportationView();
}
window.saveTransportVehicleCapital = saveTransportVehicleCapital;

function deleteTransportVehicleCapital(id) {
    const tr = getTransportState();
    requireConfirmation('Remove saved purchase capital for this vehicle?', () => {
        const item = tr.vehicleCapitals.find(x => x.id === id);
        const idx = tr.vehicleCapitals.findIndex(x => x.id === id);
        if (item && typeof recordDeletion === 'function') {
            recordDeletion({
                type: 'transportVehicleCapital',
                label: `Vehicle Capital (${item.vehicleNo}): ₹${item.purchaseCost || 0}`,
                data: JSON.parse(JSON.stringify(item)),
                originalIndex: idx
            });
        }
        tr.vehicleCapitals = tr.vehicleCapitals.filter(x => x.id !== id);
        saveDatabase();
        renderTransportationView();
    });
}
window.deleteTransportVehicleCapital = deleteTransportVehicleCapital;

// =========================================================================
// METRICS, TABLES & ANALYSIS RENDERING
// =========================================================================
function buildMonthlyIncomeExpenseStatement(trips, capEntries, vehicleExpenses) {
    const monthMap = {};
    const ensureBucket = (dStr) => {
        const dt = parseTransportDate(dStr);
        if (!dt) return null;
        const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
        const label = `${dt.toLocaleString('default', { month: 'short' })} ${dt.getFullYear()}`;
        if (!monthMap[key]) {
            monthMap[key] = {
                key,
                label,
                tripsCount: 0,
                income: 0,
                Diesel: 0,
                Garage: 0,
                Salary: 0,
                Tyre: 0,
                Maintenance: 0,
                Legal: 0,
                Others: 0,
                vehicleExpTotal: 0,
                bizExpTotal: 0,
                totalExp: 0,
                netProfit: 0
            };
        }
        return monthMap[key];
    };

    (trips || []).forEach(t => {
        const b = ensureBucket(t.date);
        if (b) {
            b.tripsCount += 1;
            b.income += (parseFloat(t.amount) || 0);
        }
    });

    (vehicleExpenses || []).forEach(v => {
        const b = ensureBucket(v.date);
        if (b) {
            const amt = parseFloat(v.amount) || 0;
            const cat = normalizeVehExpCategory(v.category);
            b[cat] += amt;
            b.vehicleExpTotal += amt;
        }
    });

    const trState = getTransportState();
    const hasCapPoolStmt = hasExplicitPartnerCapitalPool(trState.capitalEntries);
    (capEntries || []).forEach(c => {
        const flags = resolveCapitalEntryFlags(c, hasCapPoolStmt);
        if (flags.countsAsStartupCost || flags.countsAsOpExpense) {
            const b = ensureBucket(c.date);
            if (b) {
                b.bizExpTotal += (parseFloat(c.amount) || 0);
            }
        }
    });

    const rows = Object.keys(monthMap).sort().map(k => {
        const r = monthMap[k];
        r.totalExp = r.vehicleExpTotal + r.bizExpTotal;
        r.netProfit = r.income - r.totalExp;
        r.marginPct = r.income > 0 ? (r.netProfit / r.income) * 100 : (r.totalExp > 0 ? -100 : 0);
        return r;
    });

    return rows;
}

function getFilteredTransportMetrics() {
    const tr = getTransportState();
    const hasCapPool = hasExplicitPartnerCapitalPool(tr.capitalEntries);

    const filteredTrips = tr.trips.filter(t => matchesTransportPeriod(t.date));
    const filteredCapEntries = tr.capitalEntries.filter(c => matchesTransportPeriod(c.date));
    const filteredVehicleExpenses = tr.vehicleExpenses.filter(v => matchesTransportPeriod(v.date));

    // Period totals
    let periodCapitalIn = 0;
    let periodStartupCost = 0;
    let periodOpExpense = 0;
    let periodDrawings = 0;

    filteredCapEntries.forEach(c => {
        const amt = parseFloat(c.amount) || 0;
        const flags = resolveCapitalEntryFlags(c, hasCapPool);
        if (flags.countsAsCapitalIn) periodCapitalIn += amt;
        if (flags.countsAsStartupCost) periodStartupCost += amt;
        if (flags.countsAsOpExpense) periodOpExpense += amt;
        if (flags.countsAsDrawing) periodDrawings += amt;
    });

    const periodVehicleExpense = filteredVehicleExpenses.reduce((sum, v) => sum + (parseFloat(v.amount) || 0), 0);

    // All-time capital & cash metrics for ROI, Available Cash, and Partner Net Equity
    let allTimeCapitalIn = 0;
    let allTimeCapitalExpenses = 0;
    let allTimeDrawings = 0;
    tr.capitalEntries.forEach(c => {
        const amt = parseFloat(c.amount) || 0;
        const flags = resolveCapitalEntryFlags(c, hasCapPool);
        if (flags.countsAsCapitalIn) allTimeCapitalIn += amt;
        if (flags.countsAsStartupCost || flags.countsAsOpExpense) allTimeCapitalExpenses += amt;
        if (flags.countsAsDrawing) allTimeDrawings += amt;
    });
    const allTimeVehicleExpense = tr.vehicleExpenses.reduce((sum, v) => sum + (parseFloat(v.amount) || 0), 0);
    const allTimeExpenses = allTimeCapitalExpenses + allTimeVehicleExpense;
    const allTimeRevenue = tr.trips.reduce((sum, t) => sum + (parseFloat(t.amount) || 0), 0);
    const allTimeNetProfit = allTimeRevenue - allTimeExpenses;
    const allTimeCashBalance = allTimeCapitalIn + allTimeRevenue - allTimeExpenses - allTimeDrawings;

    const periodRevenue = filteredTrips.reduce((sum, t) => sum + (parseFloat(t.amount) || 0), 0);
    const periodTotalQty = filteredTrips.reduce((sum, t) => sum + (parseFloat(t.qty) || 0), 0);
    const periodCapExpenses = periodStartupCost + periodOpExpense;
    const periodTotalExpenses = periodCapExpenses + periodVehicleExpense;
    const periodNetProfit = periodRevenue - periodTotalExpenses;
    const periodMarginPct = periodRevenue > 0 ? (periodNetProfit / periodRevenue) * 100 : 0;
    const roiBase = allTimeCapitalIn > 0 ? allTimeCapitalIn : periodCapitalIn;
    const roiPct = roiBase > 0 ? (periodNetProfit / roiBase) * 100 : 0;

    const monthlyStatement = buildMonthlyIncomeExpenseStatement(filteredTrips, filteredCapEntries, filteredVehicleExpenses);

    return {
        tr,
        filteredTrips,
        filteredCapEntries,
        filteredVehicleExpenses,
        periodCapitalIn,
        periodStartupCost,
        periodOpExpense,
        periodCapExpenses,
        periodVehicleExpense,
        periodTotalExpenses,
        periodDrawings,
        periodRevenue,
        periodTotalQty,
        periodNetProfit,
        periodMarginPct,
        allTimeCapitalIn,
        allTimeVehicleExpense,
        allTimeExpenses,
        allTimeDrawings,
        allTimeRevenue,
        allTimeNetProfit,
        allTimeCashBalance,
        roiPct,
        monthlyStatement
    };
}

function renderTransportationView() {
    const m = getFilteredTransportMetrics();

    populateTrVehicleFilter();
    renderTransportationPartners(m);
    renderTransportationCapital(m);
    renderTransportationTrips(m);
    renderTransportationReports(m);
    renderTransportationAnalysis(m);
}
window.renderTransportationView = renderTransportationView;

function populateTrVehicleFilter() {
    const tr = getTransportState();
    const allVehicles = [
        ...tr.trips.map(t => (t.vehicleNo || '').trim().toUpperCase()),
        ...tr.vehicleExpenses.map(v => (v.vehicleNo || '').trim().toUpperCase()),
        ...tr.capitalEntries.map(c => (c.vehicleNo || '').trim().toUpperCase())
    ].filter(Boolean);
    const vehicles = [...new Set(allVehicles)].sort();

    ['trTripVehicleFilter', 'trVehExpVehicleFilter'].forEach(selId => {
        const sel = document.getElementById(selId);
        if (!sel) return;
        const prev = sel.value || 'ALL';
        let html = `<option value="ALL">All Vehicles (${vehicles.length})</option>`;
        vehicles.forEach(v => {
            html += `<option value="${escapeHtml(v)}">${escapeHtml(v)}</option>`;
        });
        sel.innerHTML = html;
        sel.value = vehicles.includes(prev) ? prev : 'ALL';
    });

    const dl = document.getElementById('trVehicleDatalist');
    if (dl) {
        dl.innerHTML = vehicles.map(v => `<option value="${escapeHtml(v)}">`).join('');
    }
}

function renderTransportationPartners(metrics) {
    const m = metrics || getFilteredTransportMetrics();
    const body = document.getElementById('trPartnersTableBody');
    const foot = document.getElementById('trPartnersTableFoot');
    const badge = document.getElementById('trPartnerShareStatusBadge');
    if (!body) return;
    body.innerHTML = '';

    const partners = m.tr.partners;
    const totalShare = partners.reduce((acc, p) => acc + (parseFloat(p.sharePercent) || 0), 0);

    if (badge) {
        if (partners.length === 0) {
            badge.textContent = 'No Partners Configured';
            badge.className = 'px-2 py-0.5 rounded-md bg-surface-950 border border-surface-700 text-slate-400 font-mono text-[10px]';
        } else if (Math.abs(totalShare - 100) < 0.01) {
            badge.textContent = '100% Equity Allocated';
            badge.className = 'px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/35 text-emerald-400 font-mono text-[10px] font-bold';
        } else {
            badge.textContent = `${totalShare.toFixed(1)}% Allocated (Target 100%)`;
            badge.className = 'px-2 py-0.5 rounded-md bg-amber-500/15 border border-amber-500/35 text-amber-400 font-mono text-[10px] font-bold';
        }
    }

    if (partners.length === 0) {
        body.innerHTML = `<tr><td colspan="9" class="p-8 text-center text-slate-500 font-light"><i class="fa-solid fa-handshake text-2xl mb-2 block opacity-40"></i> No partners added yet. Click <strong>+ Add Partner</strong> to set up partnership share % and startup capital tracking.</td></tr>`;
        if (foot) foot.innerHTML = '';
        return;
    }

    let sumCap = 0, sumProfitShare = 0, sumDrawings = 0, sumNetEquity = 0;

    partners.forEach((p, idx) => {
        const sharePct = parseFloat(p.sharePercent) || 0;
        let partnerCap = 0;
        let partnerDraw = 0;

        const hasCapPoolP = hasExplicitPartnerCapitalPool(m.tr.capitalEntries);
        m.tr.capitalEntries.forEach(c => {
            if (c.partnerId === p.id || (c.partnerName || '').toLowerCase() === (p.name || '').toLowerCase()) {
                const amt = parseFloat(c.amount) || 0;
                const flags = resolveCapitalEntryFlags(c, hasCapPoolP);
                if (flags.countsAsCapitalIn) partnerCap += amt;
                if (flags.countsAsDrawing) partnerDraw += amt;
            }
        });

        const periodShareAmt = m.periodNetProfit * (sharePct / 100);
        const allTimeShareAmt = m.allTimeNetProfit * (sharePct / 100);
        const netPartnerEquity = partnerCap + allTimeShareAmt - partnerDraw;

        sumCap += partnerCap;
        sumProfitShare += periodShareAmt;
        sumDrawings += partnerDraw;
        sumNetEquity += netPartnerEquity;

        const shareColor = periodShareAmt >= 0 ? 'text-emerald-400' : 'text-rose-400';
        const eqColor = netPartnerEquity >= 0 ? 'text-brand-400' : 'text-rose-400';

        const trEl = document.createElement('tr');
        trEl.className = 'group hover:bg-surface-800/20 transition-colors';
        trEl.innerHTML = `
            <td class="py-2 px-4 text-center font-mono text-xs text-slate-400">${(idx + 1).toString().padStart(2, '0')}</td>
            <td class="py-2 px-4">
                <div class="font-display font-semibold text-white">${escapeHtml(p.name)}</div>
            </td>
            <td class="py-2 px-4"><span class="px-2 py-0.5 rounded-md bg-purple-500/10 border border-purple-500/25 text-purple-300 font-mono text-[10px]">${escapeHtml(p.role || 'Partner')}</span></td>
            <td class="py-2 px-4 text-center font-mono font-bold text-purple-300">${sharePct.toFixed(2).replace(/\.00$/, '')}%</td>
            <td class="py-2 px-4 text-right font-mono text-blue-400">${formatTransportINR(partnerCap)}</td>
            <td class="py-2 px-4 text-right font-mono font-semibold ${shareColor}">${formatTransportINR(periodShareAmt, true)}</td>
            <td class="py-2 px-4 text-right font-mono text-amber-400">${formatTransportINR(partnerDraw)}</td>
            <td class="py-2 px-4 text-right font-mono font-bold ${eqColor}">${formatTransportINR(netPartnerEquity)}</td>
            <td class="py-2 px-4 text-center">
                <div class="flex items-center justify-center gap-2 opacity-0 group-hover:opacity-100 focus-within:opacity-100 pointer-events-none group-hover:pointer-events-auto focus-within:pointer-events-auto transition-opacity duration-200">
                    <button onclick="openTransportPartnerModal('${p.id}')" class="w-7 h-7 rounded-lg bg-surface-800/80 hover:bg-purple-500/20 text-slate-400 hover:text-purple-300 transition-colors flex items-center justify-center cursor-pointer" title="Edit Partner"><i class="fa-solid fa-pen text-xs"></i></button>
                    <button onclick="deleteTransportPartner('${p.id}')" class="w-7 h-7 rounded-lg bg-surface-800/80 hover:bg-rose-500/20 text-slate-400 hover:text-rose-400 transition-colors flex items-center justify-center cursor-pointer" title="Delete Partner"><i class="fa-solid fa-trash text-xs"></i></button>
                </div>
            </td>
        `;
        body.appendChild(trEl);
    });

    if (foot) {
        foot.innerHTML = `
            <tr class="bg-surface-900/95 border-t border-surface-700">
                <td colspan="3" class="py-3 px-4 text-right uppercase tracking-wider text-slate-400 font-bold">Total Partnership Pool:</td>
                <td class="py-3 px-4 text-center font-bold text-purple-300">${totalShare.toFixed(2).replace(/\.00$/, '')}%</td>
                <td class="py-3 px-4 text-right font-bold text-blue-400">${formatTransportINR(sumCap)}</td>
                <td class="py-3 px-4 text-right font-bold ${sumProfitShare >= 0 ? 'text-emerald-400' : 'text-rose-400'}">${formatTransportINR(sumProfitShare, true)}</td>
                <td class="py-3 px-4 text-right font-bold text-amber-400">${formatTransportINR(sumDrawings)}</td>
                <td class="py-3 px-4 text-right font-bold text-brand-400">${formatTransportINR(sumNetEquity)}</td>
                <td></td>
            </tr>
        `;
    }
}

function renderTransportationCapital(metrics) {
    const m = metrics || getFilteredTransportMetrics();
    const body = document.getElementById('trCapitalTableBody');
    const foot = document.getElementById('trCapitalTableFoot');
    if (!body) return;
    body.innerHTML = '';

    const hasCapPoolTbl = hasExplicitPartnerCapitalPool(m.tr.capitalEntries);
    const typeFilter = document.getElementById('trCapTypeFilter')?.value || 'ALL';
    let entries = [...m.filteredCapEntries];
    if (typeFilter !== 'ALL') {
        entries = entries.filter(e => resolveCapitalEntryFlags(e, hasCapPoolTbl).displayType === typeFilter);
    }

    // Chronological order from top to bottom (oldest -> newest)
    entries.sort((a, b) => {
        const da = parseTransportDate(a.date)?.getTime() || 0;
        const dbTime = parseTransportDate(b.date)?.getTime() || 0;
        if (da !== dbTime) return da - dbTime;
        return String(a.createdAt || '').localeCompare(String(b.createdAt || ''));
    });

    if (entries.length === 0) {
        body.innerHTML = `<tr><td colspan="9" class="p-8 text-center text-slate-500 font-light"><i class="fa-solid fa-file-invoice-dollar text-2xl mb-2 block opacity-40"></i> No startup capital or business expense entries found for this period.</td></tr>`;
        if (foot) foot.innerHTML = '';
        return;
    }

    let totalCap = 0, totalExp = 0, totalDraw = 0;

    entries.forEach((entry, idx) => {
        const amt = parseFloat(entry.amount) || 0;
        const flags = resolveCapitalEntryFlags(entry, hasCapPoolTbl);
        let badgeHtml = '';
        let amtColor = 'text-slate-200';
        if (flags.displayType === 'Capital Injection') {
            totalCap += amt;
            badgeHtml = `<span class="px-2 py-0.5 rounded-md bg-blue-500/15 border border-blue-500/30 text-blue-400 font-mono text-[10px]">Capital In</span>`;
            amtColor = 'text-blue-400';
        } else if (flags.displayType === 'Startup Cost') {
            totalExp += amt;
            badgeHtml = `<span class="px-2 py-0.5 rounded-md bg-amber-500/15 border border-amber-500/30 text-amber-400 font-mono text-[10px]">Startup Cost</span>`;
            amtColor = 'text-amber-400';
        } else if (flags.displayType === 'Operating Expense') {
            totalExp += amt;
            badgeHtml = `<span class="px-2 py-0.5 rounded-md bg-rose-500/15 border border-rose-500/30 text-rose-400 font-mono text-[10px]">Op Expense</span>`;
            amtColor = 'text-rose-400';
        } else {
            totalDraw += amt;
            badgeHtml = `<span class="px-2 py-0.5 rounded-md bg-purple-500/15 border border-purple-500/30 text-purple-300 font-mono text-[10px]">Drawing</span>`;
            amtColor = 'text-purple-300';
        }

        const trEl = document.createElement('tr');
        trEl.className = 'group hover:bg-surface-800/20 transition-colors';
        trEl.innerHTML = `
            <td class="py-2 px-4 text-center font-mono text-xs text-slate-400">${(idx + 1).toString().padStart(2, '0')}</td>
            <td class="py-2 px-4 font-mono text-xs text-slate-300">${escapeHtml(entry.date || '-')}</td>
            <td class="py-2 px-4">${badgeHtml}</td>
            <td class="py-2 px-4 text-xs text-slate-200 font-medium">${escapeHtml(entry.partnerName || 'Business Joint Account')}</td>
            <td class="py-2 px-4 text-xs text-slate-400">${escapeHtml(entry.category || '-')}</td>
            <td class="py-2 px-4">
                <div class="text-white font-medium text-xs sm:text-sm">${escapeHtml(entry.particulars || '-')}</div>
            </td>
            <td class="py-2 px-4 font-mono text-[11px] text-slate-400">${escapeHtml(entry.paymentMode || 'Bank')}</td>
            <td class="py-2 px-4 text-right font-mono font-bold ${amtColor}">${formatTransportINR(amt)}</td>
            <td class="py-2 px-4 text-center">
                <div class="flex items-center justify-center gap-2 opacity-0 group-hover:opacity-100 focus-within:opacity-100 pointer-events-none group-hover:pointer-events-auto focus-within:pointer-events-auto transition-opacity duration-200">
                    <button onclick="openTransportCapitalModal('${entry.id}')" class="w-7 h-7 rounded-lg bg-surface-800/80 hover:bg-accent-blue/20 text-slate-400 hover:text-accent-blue transition-colors flex items-center justify-center cursor-pointer" title="Edit"><i class="fa-solid fa-pen text-xs"></i></button>
                    <button onclick="deleteTransportCapital('${entry.id}')" class="w-7 h-7 rounded-lg bg-surface-800/80 hover:bg-rose-500/20 text-slate-400 hover:text-rose-400 transition-colors flex items-center justify-center cursor-pointer" title="Delete"><i class="fa-solid fa-trash text-xs"></i></button>
                </div>
            </td>
        `;
        body.appendChild(trEl);
    });

    if (foot) {
        const netTotal = totalCap - totalExp - totalDraw;
        foot.innerHTML = `
            <tr class="bg-surface-900/95 border-t border-surface-700">
                <td colspan="7" class="py-3 px-4 text-right text-slate-400 font-bold">
                    Capital In: <span class="text-blue-400 mr-3">${formatTransportINR(totalCap)}</span>
                    Expenses: <span class="text-rose-400 mr-3">${formatTransportINR(totalExp)}</span>
                    Drawings: <span class="text-purple-300">${formatTransportINR(totalDraw)}</span>
                </td>
                <td class="py-3 px-4 text-right font-bold ${netTotal >= 0 ? 'text-brand-400' : 'text-rose-400'}">${formatTransportINR(netTotal)}</td>
                <td></td>
            </tr>
        `;
    }
}
window.renderTransportationCapital = renderTransportationCapital;

function renderTransportationTrips(metrics) {
    const m = metrics || getFilteredTransportMetrics();
    const body = document.getElementById('trTripsTableBody');
    const foot = document.getElementById('trTripsTableFoot');
    const mobile = document.getElementById('trTripsMobileCards');
    if (!body || !mobile) return;
    body.innerHTML = '';
    mobile.innerHTML = '';

    const search = (document.getElementById('trTripSearchInput')?.value || '').trim().toLowerCase();
    const vehicleFilter = (document.getElementById('trTripVehicleFilter')?.value || 'ALL').toUpperCase();

    let trips = m.tr.trips.filter(t => matchesTripPeriod(t.date));
    if (vehicleFilter !== 'ALL') {
        trips = trips.filter(t => (t.vehicleNo || '').trim().toUpperCase() === vehicleFilter);
    }
    if (search) {
        trips = trips.filter(t => {
            const hay = `${t.date || ''} ${t.invoiceNo || ''} ${t.vehicleNo || ''} ${t.driver || ''} ${t.from || ''} ${t.to || ''} ${t.notes || ''}`.toLowerCase();
            return hay.includes(search);
        });
    }

    // Chronological order from top to bottom (oldest -> newest)
    trips.sort((a, b) => {
        const da = parseTransportDate(a.date)?.getTime() || 0;
        const dbTime = parseTransportDate(b.date)?.getTime() || 0;
        if (da !== dbTime) return da - dbTime;
        return String(a.createdAt || '').localeCompare(String(b.createdAt || ''));
    });

    if (trips.length === 0) {
        body.innerHTML = `<tr><td colspan="11" class="p-10 text-center text-slate-500 font-light"><i class="fa-solid fa-truck-fast text-2xl mb-2 block opacity-40"></i> No trip summaries recorded for ${escapeHtml(getTripPeriodLabel())}.</td></tr>`;
        mobile.innerHTML = `<div class="p-8 text-center text-slate-500 text-sm opacity-60"><i class="fa-solid fa-truck-fast text-2xl mb-2 block"></i> No trips found for ${escapeHtml(getTripPeriodLabel())}.</div>`;
        if (foot) foot.innerHTML = '';
        return;
    }

    let totalQty = 0;
    let totalAmount = 0;

    trips.forEach((t, idx) => {
        const qty = parseFloat(t.qty) || 0;
        const perQty = parseFloat(t.perQty) || 0;
        const amt = parseFloat(t.amount) || (qty * perQty);
        totalQty += qty;
        totalAmount += amt;

        const trEl = document.createElement('tr');
        trEl.className = 'group hover:bg-surface-800/20 transition-colors';
        trEl.innerHTML = `
            <td class="py-2 px-3 text-center font-mono text-xs text-slate-400">${(idx + 1).toString().padStart(2, '0')}</td>
            <td class="py-2 px-3 font-mono text-xs text-slate-300">${escapeHtml(t.date || '-')}</td>
            <td class="py-2 px-3 font-mono text-xs text-brand-400 font-semibold">${escapeHtml(t.invoiceNo || '-')}</td>
            <td class="py-2 px-3 font-mono text-xs text-white font-semibold">${escapeHtml(t.vehicleNo || '-')}</td>
            <td class="py-2 px-3 text-xs text-slate-200">${escapeHtml(t.driver || '-')}</td>
            <td class="py-2 px-3 text-xs text-slate-300">${escapeHtml(t.from || '-')}</td>
            <td class="py-2 px-3 text-xs text-slate-300">${escapeHtml(t.to || '-')}</td>
            <td class="py-2 px-3 text-right font-mono text-xs text-slate-200">${qty.toLocaleString('en-IN', { maximumFractionDigits: 2 })}</td>
            <td class="py-2 px-3 text-right font-mono text-xs text-slate-400">₹${perQty.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
            <td class="py-2 px-3 text-right font-mono text-xs font-bold text-emerald-400">${formatTransportINR(amt)}</td>
            <td class="py-2 px-3 text-center">
                <div class="flex items-center justify-center gap-2 opacity-0 group-hover:opacity-100 focus-within:opacity-100 pointer-events-none group-hover:pointer-events-auto focus-within:pointer-events-auto transition-opacity duration-200">
                    <button onclick="openTransportTripModal('${t.id}')" class="w-7 h-7 rounded-lg bg-surface-800/80 hover:bg-brand-500/20 text-slate-400 hover:text-brand-400 transition-colors flex items-center justify-center cursor-pointer" title="Edit Trip"><i class="fa-solid fa-pen text-xs"></i></button>
                    <button onclick="deleteTransportTrip('${t.id}')" class="w-7 h-7 rounded-lg bg-surface-800/80 hover:bg-rose-500/20 text-slate-400 hover:text-rose-400 transition-colors flex items-center justify-center cursor-pointer" title="Delete Trip"><i class="fa-solid fa-trash text-xs"></i></button>
                </div>
            </td>
        `;
        body.appendChild(trEl);

        const card = document.createElement('div');
        card.className = 'p-4 group flex flex-col gap-2.5 hover:bg-surface-800/30 transition-colors';
        card.innerHTML = `
            <div class="flex items-start justify-between gap-2">
                <div>
                    <div class="flex items-center gap-2 flex-wrap">
                        <span class="font-mono text-xs font-bold text-brand-400">${escapeHtml(t.invoiceNo || 'NO INV')}</span>
                        <span class="font-mono text-[10px] px-2 py-0.5 rounded bg-surface-800 border border-surface-700 text-white">${escapeHtml(t.vehicleNo || '-')}</span>
                        <span class="font-mono text-[10px] text-slate-400">${escapeHtml(t.date || '-')}</span>
                    </div>
                    <div class="text-xs text-slate-200 font-medium mt-1">${escapeHtml(t.from || '-')} <i class="fa-solid fa-arrow-right text-[10px] text-brand-400 mx-1"></i> ${escapeHtml(t.to || '-')}</div>
                    <div class="text-[11px] text-slate-400 mt-0.5">Driver: ${escapeHtml(t.driver || '-')}</div>
                </div>
                <div class="flex items-center gap-1.5 opacity-0 group-hover:opacity-100 focus-within:opacity-100 pointer-events-none group-hover:pointer-events-auto focus-within:pointer-events-auto transition-opacity duration-200">
                    <button onclick="openTransportTripModal('${t.id}')" class="p-1.5 text-slate-400 hover:text-brand-400 cursor-pointer"><i class="fa-solid fa-pen text-xs"></i></button>
                    <button onclick="deleteTransportTrip('${t.id}')" class="p-1.5 text-slate-400 hover:text-rose-400 cursor-pointer"><i class="fa-solid fa-trash text-xs"></i></button>
                </div>
            </div>
            <div class="grid grid-cols-3 gap-2 pt-2 border-t border-surface-800/60 text-xs font-mono">
                <div><span class="text-[9px] text-slate-500 block">QTY</span>${qty}</div>
                <div><span class="text-[9px] text-slate-500 block">PER QTY</span>₹${perQty.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</div>
                <div class="text-right"><span class="text-[9px] text-slate-500 block">AMOUNT</span><span class="text-emerald-400 font-bold">${formatTransportINR(amt)}</span></div>
            </div>
        `;
        mobile.appendChild(card);
    });

    if (foot) {
        foot.innerHTML = `
            <tr class="bg-surface-900/95 border-t-2 border-surface-700">
                <td colspan="7" class="py-3.5 px-4 text-right uppercase tracking-wider text-slate-300 font-bold">
                    Trip Summary Total (${trips.length} ${trips.length === 1 ? 'Trip' : 'Trips'}):
                </td>
                <td class="py-3.5 px-3 text-right font-bold text-amber-400">${totalQty.toLocaleString('en-IN', { maximumFractionDigits: 2 })}</td>
                <td class="py-3.5 px-3 text-right text-slate-500">-</td>
                <td class="py-3.5 px-3 text-right font-bold text-sm text-emerald-400">${formatTransportINR(totalAmount)}</td>
                <td></td>
            </tr>
        `;
    }
}
window.renderTransportationTrips = renderTransportationTrips;

function buildVehicleCapitalComparison(metrics) {
    const m = metrics || getFilteredTransportMetrics();
    const tr = m.tr;

    const normVehKey = (s) => String(s || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');

    // Collect canonical fleet vehicle numbers from trips, vehicle expenses, and capital entries
    const knownVehicles = [...new Set([
        ...tr.trips.map(t => (t.vehicleNo || '').trim().toUpperCase()),
        ...tr.vehicleExpenses.map(v => (v.vehicleNo || '').trim().toUpperCase()),
        ...tr.capitalEntries.map(c => (c.vehicleNo || '').trim().toUpperCase())
    ].filter(Boolean))];

    const normToCanonical = {};
    knownVehicles.forEach(v => {
        const nk = normVehKey(v);
        if (nk && !normToCanonical[nk]) normToCanonical[nk] = v;
    });
    const sortedKnownNorms = Object.keys(normToCanonical).filter(k => k.length >= 4).sort((a, b) => b.length - a.length);

    const resolveCapitalVehicle = (c) => {
        const explicit = (c.vehicleNo || '').trim().toUpperCase();
        if (explicit) {
            const nk = normVehKey(explicit);
            return normToCanonical[nk] || explicit;
        }
        const text = normVehKey(`${c.particulars || ''} ${c.notes || ''}`);
        if (text) {
            for (const nk of sortedKnownNorms) {
                if (text.includes(nk)) return normToCanonical[nk];
            }
        }
        return '';
    };

    // Auto-extract vehicle purchase / startup capital from the Capital page (tr.capitalEntries)
    const explicitPurchaseByVeh = {};
    const taggedInjectionByVeh = {};
    let untaggedPurchaseCost = 0;
    let totalCapitalInjections = 0;
    let totalStartupCosts = 0;

    const hasCapPoolComp = hasExplicitPartnerCapitalPool(tr.capitalEntries);
    tr.capitalEntries.forEach(c => {
        const amt = parseFloat(c.amount) || 0;
        if (amt <= 0) return;
        const veh = resolveCapitalVehicle(c);
        const cat = c.category || '';
        const flags = resolveCapitalEntryFlags(c, hasCapPoolComp);
        const isVehiclePurchaseCat = cat === 'Vehicle Purchase / Downpayment' || cat === 'Vehicle EMI / Finance';

        if (flags.countsAsCapitalIn) totalCapitalInjections += amt;
        if (flags.countsAsStartupCost) totalStartupCosts += amt;

        if (isVehiclePurchaseCat || (flags.countsAsStartupCost && veh)) {
            if (veh) explicitPurchaseByVeh[veh] = (explicitPurchaseByVeh[veh] || 0) + amt;
            else untaggedPurchaseCost += amt;
        } else if (flags.countsAsCapitalIn && veh) {
            taggedInjectionByVeh[veh] = (taggedInjectionByVeh[veh] || 0) + amt;
        }
    });

    const vehStats = {};
    const ensureVeh = (raw) => {
        const key = (raw || 'UNASSIGNED').trim().toUpperCase();
        if (!vehStats[key]) {
            vehStats[key] = {
                vehicleNo: key,
                purchaseCost: 0,
                trips: 0,
                income: 0,
                expense: 0,
                netIncome: 0,
                balanceVsCapital: 0,
                recoveryPct: 0,
                assessment: '',
                assessmentBadgeClass: '',
                isPoolRow: false
            };
        }
        return vehStats[key];
    };

    m.filteredTrips.forEach(t => {
        const v = ensureVeh(t.vehicleNo);
        v.trips += 1;
        v.income += (parseFloat(t.amount) || 0);
    });

    m.filteredVehicleExpenses.forEach(e => {
        const v = ensureVeh(e.vehicleNo);
        v.expense += (parseFloat(e.amount) || 0);
    });

    Object.keys(explicitPurchaseByVeh).forEach(k => ensureVeh(k));
    Object.keys(taggedInjectionByVeh).forEach(k => ensureVeh(k));

    // Apply vehicle-specific capital from Capital page
    let totalAssignedPurchase = 0;
    Object.keys(vehStats).forEach(k => {
        const cost = explicitPurchaseByVeh[k] || taggedInjectionByVeh[k] || 0;
        vehStats[k].purchaseCost = cost;
        totalAssignedPurchase += cost;
    });

    // If general purchase cost or general startup capital exists on Capital page without vehicle tags, allocate cleanly
    let poolCapital = 0;
    if (untaggedPurchaseCost > 0) {
        poolCapital = untaggedPurchaseCost;
    } else if (totalAssignedPurchase === 0) {
        poolCapital = totalCapitalInjections > 0 ? totalCapitalInjections : totalStartupCosts;
    }

    const fleetKeys = Object.keys(vehStats);
    if (poolCapital > 0) {
        if (fleetKeys.length === 1 && vehStats[fleetKeys[0]].purchaseCost === 0) {
            vehStats[fleetKeys[0]].purchaseCost = poolCapital;
            poolCapital = 0;
        } else if (fleetKeys.length === 0) {
            const poolRow = ensureVeh('FLEET CAPITAL');
            poolRow.purchaseCost = poolCapital;
            poolRow.isPoolRow = true;
            poolCapital = 0;
        }
    }

    const rows = Object.values(vehStats).map(v => {
        v.netIncome = v.income - v.expense;
        v.balanceVsCapital = v.netIncome - v.purchaseCost;
        if (v.purchaseCost > 0) {
            v.recoveryPct = (v.netIncome / v.purchaseCost) * 100;
            if (v.netIncome < 0) {
                v.assessment = 'Operating Loss';
                v.assessmentBadgeClass = 'bg-rose-500/15 border-rose-500/35 text-rose-400';
            } else if (v.recoveryPct >= 100) {
                v.assessment = 'Capital Recovered';
                v.assessmentBadgeClass = 'bg-emerald-500/15 border-emerald-500/35 text-emerald-400';
            } else if (v.recoveryPct >= 50) {
                v.assessment = 'Strong Recovery';
                v.assessmentBadgeClass = 'bg-brand-500/15 border-brand-500/35 text-brand-400';
            } else if (v.recoveryPct > 0) {
                v.assessment = 'Recovering';
                v.assessmentBadgeClass = 'bg-amber-500/15 border-amber-500/35 text-amber-400';
            } else {
                v.assessment = 'No Income Yet';
                v.assessmentBadgeClass = 'bg-slate-500/15 border-slate-500/35 text-slate-400';
            }
        } else {
            v.recoveryPct = 0;
            v.assessment = poolCapital > 0 ? 'Shared Fleet Capital' : 'No Capital Entry';
            v.assessmentBadgeClass = 'bg-blue-500/15 border-blue-500/35 text-blue-300';
        }
        return v;
    }).sort((a, b) => (b.purchaseCost + b.income) - (a.purchaseCost + a.income));

    const totalCapital = rows.reduce((s, r) => s + r.purchaseCost, 0) + poolCapital;
    const totalIncome = rows.reduce((s, r) => s + r.income, 0);
    const totalExpense = rows.reduce((s, r) => s + r.expense, 0);
    const totalNet = totalIncome - totalExpense;
    const totalGap = totalNet - totalCapital;
    const totalRecoveryPct = totalCapital > 0 ? (totalNet / totalCapital) * 100 : 0;

    return { rows, poolCapital, totalCapital, totalIncome, totalExpense, totalNet, totalGap, totalRecoveryPct };
}

function renderTransportationAnalysis(metrics) {
    const m = metrics || getFilteredTransportMetrics();
    const capComp = buildVehicleCapitalComparison(m);

    // 0. Vehicle Purchase Capital vs Income Comparison (Simple View)
    const setEl = (id, text, cls) => {
        const el = document.getElementById(id);
        if (!el) return;
        el.textContent = text;
        if (cls) el.className = cls;
    };

    const vehCount = capComp.rows.filter(r => !r.isPoolRow).length;
    setEl('trAnTotalVehCapital', formatTransportINR(capComp.totalCapital));
    setEl('trAnVehCapitalCount', vehCount > 0 ? `${vehCount} ${vehCount === 1 ? 'Vehicle' : 'Vehicles'}` : 'From Capital Ledger');
    setEl('trAnTotalVehIncome', formatTransportINR(capComp.totalIncome));
    setEl('trAnTotalVehNet', `Net after Exp: ${formatTransportINR(capComp.totalNet, true)}`);

    if (capComp.totalCapital > 0) {
        if (capComp.totalGap >= 0) {
            setEl('trAnCapitalRecoveryGap', formatTransportINR(capComp.totalGap, true), 'text-base sm:text-lg font-bold font-mono text-emerald-400');
            setEl('trAnCapitalRecoveryStatus', 'Profit Above Capital');
        } else {
            setEl('trAnCapitalRecoveryGap', formatTransportINR(Math.abs(capComp.totalGap)), 'text-base sm:text-lg font-bold font-mono text-amber-400');
            setEl('trAnCapitalRecoveryStatus', 'Remaining to Recover');
        }
        setEl('trAnCapitalRecoveryPct', `${capComp.totalRecoveryPct.toFixed(1)}%`, `text-base sm:text-lg font-bold font-mono ${capComp.totalRecoveryPct >= 100 ? 'text-emerald-400' : 'text-brand-400'}`);
        const noteText = capComp.totalRecoveryPct >= 100
            ? 'Capital 100% Recovered'
            : capComp.totalRecoveryPct >= 50
                ? 'Good Earning Progress'
                : capComp.totalNet > 0
                    ? 'Recovering Gradually'
                    : 'Awaiting Positive Return';
        setEl('trAnCapitalRecoveryNote', noteText);
    } else {
        setEl('trAnCapitalRecoveryGap', formatTransportINR(capComp.totalNet, true), 'text-base sm:text-lg font-bold font-mono text-slate-300');
        setEl('trAnCapitalRecoveryStatus', 'No Capital Logged Yet');
        setEl('trAnCapitalRecoveryPct', '0.0%', 'text-base sm:text-lg font-bold font-mono text-slate-400');
        setEl('trAnCapitalRecoveryNote', 'Auto-extracted from Capital');
    }

    const capBody = document.getElementById('trVehCapitalAnalysisBody');
    const capFoot = document.getElementById('trVehCapitalAnalysisFoot');
    if (capBody) {
        if (capComp.rows.length === 0) {
            capBody.innerHTML = `<tr><td colspan="9" class="p-8 text-center text-slate-500 font-light">No vehicles or capital entries found yet. Log entries in the <strong>Capital</strong> page and trips in <strong>Trip Summary</strong> to compare purchase cost vs income.</td></tr>`;
            if (capFoot) capFoot.innerHTML = '';
        } else {
            capBody.innerHTML = capComp.rows.map(r => {
                const netColor = r.netIncome >= 0 ? 'text-emerald-400' : 'text-rose-400';
                const gapColor = r.balanceVsCapital >= 0 ? 'text-emerald-400' : 'text-amber-400';
                const gapText = r.purchaseCost > 0
                    ? (r.balanceVsCapital >= 0 ? `${formatTransportINR(r.balanceVsCapital, true)} Surplus` : `-${formatTransportINR(Math.abs(r.balanceVsCapital))} Pending`)
                    : '-';
                const pctClamped = Math.max(0, Math.min(100, r.recoveryPct));
                const barColor = r.recoveryPct >= 100 ? 'bg-emerald-500' : r.recoveryPct >= 50 ? 'bg-brand-500' : 'bg-amber-500';

                return `
                    <tr class="hover:bg-surface-800/20 transition-colors">
                        <td class="py-2.5 px-4 font-mono font-bold text-white">${escapeHtml(r.vehicleNo)}</td>
                        <td class="py-2.5 px-3 text-center font-mono text-slate-300">${r.trips}</td>
                        <td class="py-2.5 px-4 text-right font-mono font-semibold text-blue-400">
                            ${r.purchaseCost > 0 ? formatTransportINR(r.purchaseCost) : '<span class="text-slate-500">-</span>'}
                        </td>
                        <td class="py-2.5 px-4 text-right font-mono font-semibold text-emerald-400">${formatTransportINR(r.income)}</td>
                        <td class="py-2.5 px-4 text-right font-mono text-amber-400">${formatTransportINR(r.expense)}</td>
                        <td class="py-2.5 px-4 text-right font-mono font-bold ${netColor}">${formatTransportINR(r.netIncome, true)}</td>
                        <td class="py-2.5 px-4 text-right font-mono text-xs font-semibold ${gapColor}">${gapText}</td>
                        <td class="py-2.5 px-4">
                            <div class="flex items-center gap-2">
                                <div class="flex-1 h-2 bg-surface-950 rounded-full overflow-hidden border border-surface-800">
                                    <div class="h-full ${barColor} rounded-full transition-all duration-500" style="width: ${pctClamped.toFixed(1)}%"></div>
                                </div>
                                <span class="font-mono text-[10px] font-bold text-slate-300 w-11 text-right">${r.purchaseCost > 0 ? r.recoveryPct.toFixed(1) + '%' : '-'}</span>
                            </div>
                        </td>
                        <td class="py-2.5 px-4"><span class="px-2 py-0.5 rounded-md border font-mono text-[10px] font-semibold ${r.assessmentBadgeClass}">${escapeHtml(r.assessment)}</span></td>
                    </tr>
                `;
            }).join('');

            if (capFoot) {
                const netCls = capComp.totalNet >= 0 ? 'text-emerald-400' : 'text-rose-400';
                const gapCls = capComp.totalGap >= 0 ? 'text-emerald-400' : 'text-amber-400';
                const footGap = capComp.totalCapital > 0
                    ? (capComp.totalGap >= 0 ? `${formatTransportINR(capComp.totalGap, true)} Surplus` : `-${formatTransportINR(Math.abs(capComp.totalGap))} Pending`)
                    : '-';
                capFoot.innerHTML = `
                    <tr class="bg-surface-900/95 border-t-2 border-surface-700 font-bold">
                        <td class="py-3 px-4 uppercase tracking-wider text-slate-300">Total Fleet</td>
                        <td class="py-3 px-3 text-center text-slate-200">${m.filteredTrips.length}</td>
                        <td class="py-3 px-4 text-right text-blue-400">${formatTransportINR(capComp.totalCapital)}</td>
                        <td class="py-3 px-4 text-right text-emerald-400">${formatTransportINR(capComp.totalIncome)}</td>
                        <td class="py-3 px-4 text-right text-amber-400">${formatTransportINR(capComp.totalExpense)}</td>
                        <td class="py-3 px-4 text-right ${netCls}">${formatTransportINR(capComp.totalNet, true)}</td>
                        <td class="py-3 px-4 text-right ${gapCls}">${footGap}</td>
                        <td class="py-3 px-4 text-right text-brand-400">${capComp.totalCapital > 0 ? capComp.totalRecoveryPct.toFixed(1) + '%' : '-'}</td>
                        <td></td>
                    </tr>
                `;
            }
        }
    }

    // 1. Vehicle Performance Matrix
    const vehBody = document.getElementById('trVehicleAnalysisBody');
    if (vehBody) {
        const vehMap = {};
        m.filteredTrips.forEach(t => {
            const v = (t.vehicleNo || 'UNASSIGNED').trim().toUpperCase();
            if (!vehMap[v]) vehMap[v] = { trips: 0, qty: 0, rev: 0 };
            vehMap[v].trips += 1;
            vehMap[v].qty += (parseFloat(t.qty) || 0);
            vehMap[v].rev += (parseFloat(t.amount) || 0);
        });
        const vehRows = Object.entries(vehMap).sort((a, b) => b[1].rev - a[1].rev);
        if (vehRows.length === 0) {
            vehBody.innerHTML = `<tr><td colspan="5" class="p-6 text-center text-slate-500">No trip data for vehicle analysis.</td></tr>`;
        } else {
            vehBody.innerHTML = vehRows.map(([v, d]) => {
                const share = m.periodRevenue > 0 ? (d.rev / m.periodRevenue) * 100 : 0;
                return `
                    <tr class="hover:bg-surface-800/20">
                        <td class="py-2.5 px-4 font-mono font-bold text-white">${escapeHtml(v)}</td>
                        <td class="py-2.5 px-4 text-center font-mono text-slate-300">${d.trips}</td>
                        <td class="py-2.5 px-4 text-right font-mono text-amber-400">${d.qty.toLocaleString('en-IN', { maximumFractionDigits: 2 })}</td>
                        <td class="py-2.5 px-4 text-right font-mono font-bold text-emerald-400">${formatTransportINR(d.rev)}</td>
                        <td class="py-2.5 px-4 text-right font-mono text-brand-400">${share.toFixed(1)}%</td>
                    </tr>
                `;
            }).join('');
        }
    }

    // 2. Driver & Route Performance Matrix
    const drvBody = document.getElementById('trDriverAnalysisBody');
    if (drvBody) {
        const drvMap = {};
        m.filteredTrips.forEach(t => {
            const drv = (t.driver || 'Unassigned').trim();
            const route = `${t.from || '-'} → ${t.to || '-'}`;
            if (!drvMap[drv]) drvMap[drv] = { trips: 0, qty: 0, rev: 0, routes: {} };
            drvMap[drv].trips += 1;
            drvMap[drv].qty += (parseFloat(t.qty) || 0);
            drvMap[drv].rev += (parseFloat(t.amount) || 0);
            drvMap[drv].routes[route] = (drvMap[drv].routes[route] || 0) + 1;
        });
        const drvRows = Object.entries(drvMap).sort((a, b) => b[1].rev - a[1].rev);
        if (drvRows.length === 0) {
            drvBody.innerHTML = `<tr><td colspan="5" class="p-6 text-center text-slate-500">No trip data for driver analysis.</td></tr>`;
        } else {
            drvBody.innerHTML = drvRows.map(([drv, d]) => {
                const topRoute = Object.entries(d.routes).sort((a, b) => b[1] - a[1])[0]?.[0] || '-';
                return `
                    <tr class="hover:bg-surface-800/20">
                        <td class="py-2.5 px-4 font-medium text-white">${escapeHtml(drv)}</td>
                        <td class="py-2.5 px-4 text-center font-mono text-slate-300">${d.trips}</td>
                        <td class="py-2.5 px-4 text-right font-mono text-amber-400">${d.qty.toLocaleString('en-IN', { maximumFractionDigits: 2 })}</td>
                        <td class="py-2.5 px-4 text-right font-mono font-bold text-emerald-400">${formatTransportINR(d.rev)}</td>
                        <td class="py-2.5 px-4 text-xs text-slate-400">${escapeHtml(topRoute)}</td>
                    </tr>
                `;
            }).join('');
        }
    }

    // 3. Charts (if Chart.js available)
    if (typeof Chart === 'undefined') return;

    // Purchase Capital vs Trip Income & Net Return Chart
    const capCtx = document.getElementById('trCapitalVsIncomeCanvas')?.getContext('2d');
    if (capCtx) {
        const capLabels = capComp.rows.map(r => r.vehicleNo);
        const capData = capComp.rows.map(r => r.purchaseCost);
        const incData = capComp.rows.map(r => r.income);
        const netData = capComp.rows.map(r => r.netIncome);

        if (trCapitalVsIncomeChartInstance) trCapitalVsIncomeChartInstance.destroy();
        trCapitalVsIncomeChartInstance = new Chart(capCtx, {
            type: 'bar',
            data: {
                labels: capLabels.length ? capLabels : ['No Vehicles'],
                datasets: [
                    {
                        label: 'Purchase Capital',
                        data: capData.length ? capData : [0],
                        backgroundColor: 'rgba(59, 130, 246, 0.72)',
                        borderColor: '#3b82f6',
                        borderWidth: 1,
                        borderRadius: 6
                    },
                    {
                        label: 'Trip Income',
                        data: incData.length ? incData : [0],
                        backgroundColor: 'rgba(16, 185, 129, 0.72)',
                        borderColor: '#10b981',
                        borderWidth: 1,
                        borderRadius: 6
                    },
                    {
                        label: 'Net Return',
                        data: netData.length ? netData : [0],
                        backgroundColor: 'rgba(0, 255, 157, 0.5)',
                        borderColor: '#00FF9D',
                        borderWidth: 1,
                        borderRadius: 6
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { labels: { color: '#cbd5e1', font: { size: 10 } } }
                },
                scales: {
                    x: { ticks: { color: '#94a3b8' }, grid: { color: 'rgba(255,255,255,0.04)' } },
                    y: { ticks: { color: '#94a3b8' }, grid: { color: 'rgba(255,255,255,0.06)' } }
                }
            }
        });
    }

    // Monthly Revenue vs Expenses & Profit Chart
    const monthlyCtx = document.getElementById('trMonthlyChartCanvas')?.getContext('2d');
    if (monthlyCtx) {
        const rows = m.monthlyStatement || [];
        const labels = rows.map(r => r.label);
        const revData = rows.map(r => r.income);
        const expData = rows.map(r => r.totalExp);
        const profitData = rows.map(r => r.netProfit);

        if (trMonthlyChartInstance) trMonthlyChartInstance.destroy();
        trMonthlyChartInstance = new Chart(monthlyCtx, {
            type: 'bar',
            data: {
                labels: labels.length ? labels : ['No Data'],
                datasets: [
                    {
                        label: 'Trip Revenue',
                        data: revData.length ? revData : [0],
                        backgroundColor: 'rgba(16, 185, 129, 0.7)',
                        borderColor: '#10b981',
                        borderWidth: 1,
                        borderRadius: 6
                    },
                    {
                        label: 'Total Expenses',
                        data: expData.length ? expData : [0],
                        backgroundColor: 'rgba(244, 63, 94, 0.65)',
                        borderColor: '#f43f5e',
                        borderWidth: 1,
                        borderRadius: 6
                    },
                    {
                        label: 'Net Profit',
                        data: profitData.length ? profitData : [0],
                        type: 'line',
                        borderColor: '#00FF9D',
                        backgroundColor: 'rgba(0, 255, 157, 0.15)',
                        tension: 0.3,
                        fill: false,
                        pointRadius: 4
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { labels: { color: '#cbd5e1', font: { size: 10 } } }
                },
                scales: {
                    x: { ticks: { color: '#94a3b8' }, grid: { color: 'rgba(255,255,255,0.04)' } },
                    y: { ticks: { color: '#94a3b8' }, grid: { color: 'rgba(255,255,255,0.06)' } }
                }
            }
        });
    }

    // Expense Category Breakdown Doughnut Chart
    const pieCtx = document.getElementById('trExpensePieCanvas')?.getContext('2d');
    if (pieCtx) {
        const catMap = {};
        m.filteredVehicleExpenses.forEach(v => {
            const cat = normalizeVehExpCategory(v.category);
            catMap[cat] = (catMap[cat] || 0) + (parseFloat(v.amount) || 0);
        });
        const hasCapPoolPie = hasExplicitPartnerCapitalPool(m.tr.capitalEntries);
        m.filteredCapEntries.forEach(c => {
            const flags = resolveCapitalEntryFlags(c, hasCapPoolPie);
            if (flags.countsAsStartupCost || flags.countsAsOpExpense) {
                const cat = c.category || 'Other';
                catMap[cat] = (catMap[cat] || 0) + (parseFloat(c.amount) || 0);
            }
        });
        const catLabels = Object.keys(catMap);
        const catVals = Object.values(catMap);

        if (trExpensePieInstance) trExpensePieInstance.destroy();
        trExpensePieInstance = new Chart(pieCtx, {
            type: 'doughnut',
            data: {
                labels: catLabels.length ? catLabels : ['No Expenses'],
                datasets: [{
                    data: catVals.length ? catVals : [1],
                    backgroundColor: catLabels.length
                        ? ['#f59e0b', '#38bdf8', '#a855f7', '#ec4899', '#f43f5e', '#10b981', '#6366f1', '#14b8a6']
                        : ['rgba(148,163,184,0.2)'],
                    borderColor: '#040906',
                    borderWidth: 2
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                cutout: '62%',
                plugins: {
                    legend: {
                        position: 'bottom',
                        labels: { color: '#cbd5e1', font: { size: 10 }, boxWidth: 10 }
                    }
                }
            }
        });
    }
}

// =========================================================================
// REPORTS: MONTHLY INCOME & EXPENSE REPORT + VEHICLE EXPENSES LEDGER
// =========================================================================
function getVehExpCatBadge(cat) {
    const c = normalizeVehExpCategory(cat);
    const styles = {
        Diesel: 'bg-amber-500/15 border-amber-500/35 text-amber-300',
        Garage: 'bg-sky-500/15 border-sky-500/35 text-sky-300',
        Salary: 'bg-purple-500/15 border-purple-500/35 text-purple-300',
        Tyre: 'bg-pink-500/15 border-pink-500/35 text-pink-300',
        Maintenance: 'bg-rose-500/15 border-rose-500/35 text-rose-300',
        Legal: 'bg-indigo-500/15 border-indigo-500/35 text-indigo-300',
        Others: 'bg-slate-500/15 border-slate-500/35 text-slate-300'
    };
    return `<span class="px-2 py-0.5 rounded-md border font-mono text-[10px] font-semibold ${styles[c] || styles.Others}">${escapeHtml(c)}</span>`;
}

function renderTransportationReports(metrics) {
    const m = metrics || getFilteredTransportMetrics();

    // 1. Update Quick Summary Strip
    const setVal = (id, text, cls) => {
        const el = document.getElementById(id);
        if (!el) return;
        el.textContent = text;
        if (cls) el.className = cls;
    };

    setVal('trRepPeriodLabel', getTransportPeriodLabel());
    setVal('trRepTotalIncome', formatTransportINR(m.periodRevenue));
    setVal('trRepTripCount', `${m.filteredTrips.length} ${m.filteredTrips.length === 1 ? 'Trip' : 'Trips'}`);
    setVal('trRepVehicleExpense', formatTransportINR(m.periodVehicleExpense));
    setVal('trRepVehicleExpCount', `${m.filteredVehicleExpenses.length} ${m.filteredVehicleExpenses.length === 1 ? 'Entry' : 'Entries'}`);
    setVal('trRepOtherExpense', formatTransportINR(m.periodCapExpenses));
    const pnlCls = `text-base sm:text-lg font-bold font-mono ${m.periodNetProfit >= 0 ? 'text-emerald-400' : 'text-rose-400'}`;
    setVal('trRepNetProfit', formatTransportINR(m.periodNetProfit, true), pnlCls);
    setVal('trRepMargin', `${m.periodMarginPct.toFixed(1)}% Operating Margin`);

    // 2. Render Monthly Income & Expense Report Table
    const repBody = document.getElementById('trMonthlyReportBody');
    const repFoot = document.getElementById('trMonthlyReportFoot');
    if (repBody) {
        const rows = m.monthlyStatement || [];
        if (rows.length === 0) {
            repBody.innerHTML = `<tr><td colspan="15" class="p-8 text-center text-slate-500 font-light"><i class="fa-solid fa-calendar-xmark text-2xl mb-2 block opacity-40"></i> No trip income or vehicle expenses logged for ${escapeHtml(getTransportPeriodLabel())}.</td></tr>`;
            if (repFoot) repFoot.innerHTML = '';
        } else {
            let sumTrips = 0, sumIncome = 0, sumDiesel = 0, sumGarage = 0, sumSalary = 0, sumTyre = 0, sumMaint = 0, sumLegal = 0, sumOthers = 0, sumVehExp = 0, sumBizExp = 0, sumTotalExp = 0;

            repBody.innerHTML = rows.map(r => {
                sumTrips += r.tripsCount;
                sumIncome += r.income;
                sumDiesel += r.Diesel;
                sumGarage += r.Garage;
                sumSalary += r.Salary;
                sumTyre += r.Tyre;
                sumMaint += r.Maintenance;
                sumLegal += r.Legal;
                sumOthers += r.Others;
                sumVehExp += r.vehicleExpTotal;
                sumBizExp += r.bizExpTotal;
                sumTotalExp += r.totalExp;

                const pnlColor = r.netProfit >= 0 ? 'text-emerald-400' : 'text-rose-400';
                const fCell = (v) => v > 0 ? formatTransportINR(v) : '<span class="text-slate-600">-</span>';

                return `
                    <tr class="hover:bg-surface-800/20 transition-colors">
                        <td class="py-2.5 px-3 font-mono font-bold text-white">${escapeHtml(r.label)}</td>
                        <td class="py-2.5 px-3 text-center font-mono text-slate-300">${r.tripsCount}</td>
                        <td class="py-2.5 px-3 text-right font-mono font-semibold text-emerald-400">${formatTransportINR(r.income)}</td>
                        <td class="py-2.5 px-3 text-right font-mono text-xs text-slate-300">${fCell(r.Diesel)}</td>
                        <td class="py-2.5 px-3 text-right font-mono text-xs text-slate-300">${fCell(r.Garage)}</td>
                        <td class="py-2.5 px-3 text-right font-mono text-xs text-slate-300">${fCell(r.Salary)}</td>
                        <td class="py-2.5 px-3 text-right font-mono text-xs text-slate-300">${fCell(r.Tyre)}</td>
                        <td class="py-2.5 px-3 text-right font-mono text-xs text-slate-300">${fCell(r.Maintenance)}</td>
                        <td class="py-2.5 px-3 text-right font-mono text-xs text-slate-300">${fCell(r.Legal)}</td>
                        <td class="py-2.5 px-3 text-right font-mono text-xs text-slate-300">${fCell(r.Others)}</td>
                        <td class="py-2.5 px-3 text-right font-mono font-semibold text-amber-400">${formatTransportINR(r.vehicleExpTotal)}</td>
                        <td class="py-2.5 px-3 text-right font-mono text-rose-400">${fCell(r.bizExpTotal)}</td>
                        <td class="py-2.5 px-3 text-right font-mono font-bold text-rose-300">${formatTransportINR(r.totalExp)}</td>
                        <td class="py-2.5 px-3 text-right font-mono font-bold ${pnlColor}">${formatTransportINR(r.netProfit, true)}</td>
                        <td class="py-2.5 px-3 text-right font-mono text-xs ${pnlColor}">${r.marginPct.toFixed(1)}%</td>
                    </tr>
                `;
            }).join('');

            if (repFoot) {
                const netSum = sumIncome - sumTotalExp;
                const netMargin = sumIncome > 0 ? (netSum / sumIncome) * 100 : 0;
                const netColor = netSum >= 0 ? 'text-emerald-400' : 'text-rose-400';
                repFoot.innerHTML = `
                    <tr class="bg-surface-900/95 border-t-2 border-surface-700 font-bold">
                        <td class="py-3 px-3 uppercase tracking-wider text-slate-300">Total</td>
                        <td class="py-3 px-3 text-center text-slate-200">${sumTrips}</td>
                        <td class="py-3 px-3 text-right text-emerald-400">${formatTransportINR(sumIncome)}</td>
                        <td class="py-3 px-3 text-right text-slate-200">${formatTransportINR(sumDiesel)}</td>
                        <td class="py-3 px-3 text-right text-slate-200">${formatTransportINR(sumGarage)}</td>
                        <td class="py-3 px-3 text-right text-slate-200">${formatTransportINR(sumSalary)}</td>
                        <td class="py-3 px-3 text-right text-slate-200">${formatTransportINR(sumTyre)}</td>
                        <td class="py-3 px-3 text-right text-slate-200">${formatTransportINR(sumMaint)}</td>
                        <td class="py-3 px-3 text-right text-slate-200">${formatTransportINR(sumLegal)}</td>
                        <td class="py-3 px-3 text-right text-slate-200">${formatTransportINR(sumOthers)}</td>
                        <td class="py-3 px-3 text-right text-amber-400">${formatTransportINR(sumVehExp)}</td>
                        <td class="py-3 px-3 text-right text-rose-400">${formatTransportINR(sumBizExp)}</td>
                        <td class="py-3 px-3 text-right text-rose-300">${formatTransportINR(sumTotalExp)}</td>
                        <td class="py-3 px-3 text-right ${netColor}">${formatTransportINR(netSum, true)}</td>
                        <td class="py-3 px-3 text-right ${netColor}">${netMargin.toFixed(1)}%</td>
                    </tr>
                `;
            }
        }
    }

    // 3. Render Vehicle Expenses Ledger
    const vehBody = document.getElementById('trVehExpTableBody');
    const vehFoot = document.getElementById('trVehExpTableFoot');
    const vehMobile = document.getElementById('trVehExpMobileCards');
    if (!vehBody || !vehMobile) return;

    vehBody.innerHTML = '';
    vehMobile.innerHTML = '';

    const vehFilter = (document.getElementById('trVehExpVehicleFilter')?.value || 'ALL').toUpperCase();
    const catFilter = document.getElementById('trVehExpCategoryFilter')?.value || 'ALL';

    let items = m.tr.vehicleExpenses.filter(v => matchesVehExpPeriod(v.date));
    if (vehFilter !== 'ALL') {
        items = items.filter(v => (v.vehicleNo || '').trim().toUpperCase() === vehFilter);
    }
    if (catFilter !== 'ALL') {
        items = items.filter(v => normalizeVehExpCategory(v.category) === catFilter);
    }

    // Chronological order from top to bottom (oldest -> newest)
    items.sort((a, b) => {
        const da = parseTransportDate(a.date)?.getTime() || 0;
        const dbTime = parseTransportDate(b.date)?.getTime() || 0;
        if (da !== dbTime) return da - dbTime;
        return String(a.createdAt || '').localeCompare(String(b.createdAt || ''));
    });

    if (items.length === 0) {
        vehBody.innerHTML = `<tr><td colspan="8" class="p-8 text-center text-slate-500 font-light"><i class="fa-solid fa-gas-pump text-2xl mb-2 block opacity-40"></i> No vehicle expenses recorded for ${escapeHtml(getVehExpPeriodLabel())}. Hover the header and click <strong>+ Add Vehicle Expense</strong> to log expenses.</td></tr>`;
        vehMobile.innerHTML = `<div class="p-8 text-center text-slate-500 text-sm opacity-60">No vehicle expenses found for ${escapeHtml(getVehExpPeriodLabel())}.</div>`;
        if (vehFoot) vehFoot.innerHTML = '';
        return;
    }

    let totalVehAmt = 0;
    items.forEach((v, idx) => {
        const amt = parseFloat(v.amount) || 0;
        totalVehAmt += amt;
        const cat = normalizeVehExpCategory(v.category);

        const trEl = document.createElement('tr');
        trEl.className = 'group hover:bg-surface-800/20 transition-colors';
        trEl.innerHTML = `
            <td class="py-2 px-4 text-center font-mono text-xs text-slate-400">${(idx + 1).toString().padStart(2, '0')}</td>
            <td class="py-2 px-4 font-mono text-xs text-slate-300">${escapeHtml(v.date || '-')}</td>
            <td class="py-2 px-4 font-mono text-xs text-white font-semibold">${escapeHtml(v.vehicleNo || '-')}</td>
            <td class="py-2 px-4">${getVehExpCatBadge(cat)}</td>
            <td class="py-2 px-4 text-xs sm:text-sm text-white font-medium">${escapeHtml(v.particulars || cat)}</td>
            <td class="py-2 px-4 font-mono text-[11px] text-slate-400">${escapeHtml(v.paymentMode || 'Cash')}</td>
            <td class="py-2 px-4 text-right font-mono font-bold text-amber-400">${formatTransportINR(amt)}</td>
            <td class="py-2 px-4 text-center">
                <div class="flex items-center justify-center gap-2 opacity-0 group-hover:opacity-100 focus-within:opacity-100 pointer-events-none group-hover:pointer-events-auto focus-within:pointer-events-auto transition-opacity duration-200">
                    <button onclick="openTransportVehicleExpenseModal('${v.id}')" class="w-7 h-7 rounded-lg bg-surface-800/80 hover:bg-amber-500/20 text-slate-400 hover:text-amber-300 transition-colors flex items-center justify-center cursor-pointer" title="Edit Expense"><i class="fa-solid fa-pen text-xs"></i></button>
                    <button onclick="deleteTransportVehicleExpense('${v.id}')" class="w-7 h-7 rounded-lg bg-surface-800/80 hover:bg-rose-500/20 text-slate-400 hover:text-rose-400 transition-colors flex items-center justify-center cursor-pointer" title="Delete Expense"><i class="fa-solid fa-trash text-xs"></i></button>
                </div>
            </td>
        `;
        vehBody.appendChild(trEl);

        const card = document.createElement('div');
        card.className = 'p-4 group flex flex-col gap-2 hover:bg-surface-800/30 transition-colors';
        card.innerHTML = `
            <div class="flex items-start justify-between gap-2">
                <div>
                    <div class="flex items-center gap-2 flex-wrap">
                        ${getVehExpCatBadge(cat)}
                        <span class="font-mono text-[10px] px-2 py-0.5 rounded bg-surface-800 border border-surface-700 text-white">${escapeHtml(v.vehicleNo || 'UNASSIGNED')}</span>
                        <span class="font-mono text-[10px] text-slate-400">${escapeHtml(v.date || '-')}</span>
                    </div>
                    <div class="text-xs text-white font-medium mt-1">${escapeHtml(v.particulars || cat)}</div>
                </div>
                <div class="flex items-center gap-1.5 opacity-0 group-hover:opacity-100 focus-within:opacity-100 pointer-events-none group-hover:pointer-events-auto focus-within:pointer-events-auto transition-opacity duration-200">
                    <button onclick="openTransportVehicleExpenseModal('${v.id}')" class="p-1.5 text-slate-400 hover:text-amber-300 cursor-pointer"><i class="fa-solid fa-pen text-xs"></i></button>
                    <button onclick="deleteTransportVehicleExpense('${v.id}')" class="p-1.5 text-slate-400 hover:text-rose-400 cursor-pointer"><i class="fa-solid fa-trash text-xs"></i></button>
                </div>
            </div>
            <div class="flex items-center justify-between pt-2 border-t border-surface-800/60 text-xs font-mono">
                <span class="text-slate-400">${escapeHtml(v.paymentMode || 'Cash')}</span>
                <span class="text-amber-400 font-bold">${formatTransportINR(amt)}</span>
            </div>
        `;
        vehMobile.appendChild(card);
    });

    if (vehFoot) {
        vehFoot.innerHTML = `
            <tr class="bg-surface-900/95 border-t-2 border-surface-700">
                <td colspan="6" class="py-3 px-4 text-right uppercase tracking-wider text-slate-300 font-bold">
                    Vehicle Expenses Total (${items.length} ${items.length === 1 ? 'Entry' : 'Entries'}):
                </td>
                <td class="py-3 px-4 text-right font-bold text-sm text-amber-400">${formatTransportINR(totalVehAmt)}</td>
                <td></td>
            </tr>
        `;
    }
}
window.renderTransportationReports = renderTransportationReports;

// =========================================================================
// EXCEL & PDF EXPORTS
// =========================================================================
function exportTransportationExcel() {
    if (typeof XLSX === 'undefined') {
        showToast('Excel library not loaded yet', 'error');
        return;
    }

    const m = getFilteredTransportMetrics();
    const periodLabel = getTransportPeriodLabel();
    const wb = XLSX.utils.book_new();

    // Sheet 1: Executive Summary
    const summaryRows = [
        ['TRANSPORTATION BUSINESS & PARTNERSHIP REPORT'],
        ['Filter Period', periodLabel],
        ['Generated On', new Date().toLocaleString()],
        [],
        ['FINANCIAL METRIC', 'AMOUNT (INR)'],
        ['Partner Capital Invested (Selected Period)', m.periodCapitalIn],
        ['Partner Capital Invested (All-Time)', m.allTimeCapitalIn],
        ['Startup Costs (Selected Period)', m.periodStartupCost],
        ['Operating Expenses (Selected Period)', m.periodOpExpense],
        ['Vehicle Expenses (Selected Period)', m.periodVehicleExpense],
        ['Total Expenses (Selected Period)', m.periodTotalExpenses],
        ['Trip Revenue / Income (Selected Period)', m.periodRevenue],
        ['Net Operating Profit / Loss (Selected Period)', m.periodNetProfit],
        ['Partner Drawings (Selected Period)', m.periodDrawings],
        ['All-Time Available Cash Balance', m.allTimeCashBalance],
        ['Total Trips', m.filteredTrips.length],
        ['Total Quantity Moved', m.periodTotalQty]
    ];
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(summaryRows), 'Executive_Summary');

    // Sheet 2: Monthly Income & Expense Report
    const monthlyReportRows = (m.monthlyStatement || []).map(r => ({
        'Month / Year': r.label,
        'Trips': r.tripsCount,
        'Trip Income': r.income,
        'Diesel': r.Diesel,
        'Garage': r.Garage,
        'Salary': r.Salary,
        'Tyre': r.Tyre,
        'Maintenance': r.Maintenance,
        'Legal': r.Legal,
        'Others': r.Others,
        'Total Vehicle Exp': r.vehicleExpTotal,
        'Startup / Biz Exp': r.bizExpTotal,
        'Total Expenses': r.totalExp,
        'Net Profit / Loss': r.netProfit,
        'Margin %': Number(r.marginPct.toFixed(1))
    }));
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(monthlyReportRows), 'Monthly_Income_Expense');

    // Sheet 3: Trip Summary
    const sortedTrips = [...m.filteredTrips].sort((a, b) => {
        const da = parseTransportDate(a.date)?.getTime() || 0;
        const dbTime = parseTransportDate(b.date)?.getTime() || 0;
        if (da !== dbTime) return da - dbTime;
        return String(a.createdAt || '').localeCompare(String(b.createdAt || ''));
    });
    const tripRows = sortedTrips.map((t, idx) => ({
        'S.No': idx + 1,
        'Date': t.date || '',
        'Invoice No': t.invoiceNo || '',
        'Vehicle No': t.vehicleNo || '',
        'Driver': t.driver || '',
        'From': t.from || '',
        'To': t.to || '',
        'Qty': parseFloat(t.qty) || 0,
        'Per Qty': parseFloat(t.perQty) || 0,
        'Amount': parseFloat(t.amount) || 0,
        'Notes': t.notes || ''
    }));
    tripRows.push({
        'S.No': 'TOTAL',
        'Date': '',
        'Invoice No': `${sortedTrips.length} Trips`,
        'Vehicle No': '',
        'Driver': '',
        'From': '',
        'To': '',
        'Qty': m.periodTotalQty,
        'Per Qty': '',
        'Amount': m.periodRevenue,
        'Notes': ''
    });
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(tripRows), 'Trip_Summary');

    // Sheet 4: Vehicle Expenses
    const sortedVehExp = [...m.filteredVehicleExpenses].sort((a, b) => {
        const da = parseTransportDate(a.date)?.getTime() || 0;
        const dbTime = parseTransportDate(b.date)?.getTime() || 0;
        if (da !== dbTime) return da - dbTime;
        return String(a.createdAt || '').localeCompare(String(b.createdAt || ''));
    });
    const vehExpRows = sortedVehExp.map((v, idx) => ({
        'S.No': idx + 1,
        'Date': v.date || '',
        'Vehicle No': v.vehicleNo || '',
        'Category': normalizeVehExpCategory(v.category),
        'Particulars': v.particulars || '',
        'Payment Mode': v.paymentMode || '',
        'Amount': parseFloat(v.amount) || 0,
        'Notes': v.notes || ''
    }));
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(vehExpRows), 'Vehicle_Expenses');

    // Sheet 5: Startup Capital & Business Expenses
    const sortedCapEntries = [...m.filteredCapEntries].sort((a, b) => {
        const da = parseTransportDate(a.date)?.getTime() || 0;
        const dbTime = parseTransportDate(b.date)?.getTime() || 0;
        if (da !== dbTime) return da - dbTime;
        return String(a.createdAt || '').localeCompare(String(b.createdAt || ''));
    });
    const hasCapPoolXl = hasExplicitPartnerCapitalPool(m.tr.capitalEntries);
    const capRows = sortedCapEntries.map((c, idx) => ({
        'S.No': idx + 1,
        'Date': c.date || '',
        'Entry Type': resolveCapitalEntryFlags(c, hasCapPoolXl).displayType,
        'Partner': c.partnerName || 'Business Joint Account',
        'Category': c.category || '',
        'Particulars': c.particulars || '',
        'Payment Mode': c.paymentMode || '',
        'Amount': parseFloat(c.amount) || 0,
        'Notes': c.notes || ''
    }));
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(capRows), 'Capital_And_Expenses');

    // Sheet 6: Partnership Equity Split
    const partnerRows = m.tr.partners.map((p, idx) => {
        const sharePct = parseFloat(p.sharePercent) || 0;
        let capIn = 0, draw = 0;
        m.tr.capitalEntries.forEach(c => {
            if (c.partnerId === p.id || (c.partnerName || '').toLowerCase() === (p.name || '').toLowerCase()) {
                const amt = parseFloat(c.amount) || 0;
                const flags = resolveCapitalEntryFlags(c, hasCapPoolXl);
                if (flags.countsAsCapitalIn) capIn += amt;
                if (flags.countsAsDrawing) draw += amt;
            }
        });
        const periodProfitShare = m.periodNetProfit * (sharePct / 100);
        const allTimeProfitShare = m.allTimeNetProfit * (sharePct / 100);
        return {
            'S.No': idx + 1,
            'Partner Name': p.name || '',
            'Role': p.role || 'Partner',
            'Share %': sharePct,
            'Capital Invested': capIn,
            'Period Profit Share': periodProfitShare,
            'Drawings': draw,
            'Net Partner Equity': capIn + allTimeProfitShare - draw
        };
    });
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(partnerRows), 'Partnership_Equity');

    // Sheet 7: Vehicle Purchase Capital vs Income Comparison
    const capComp = buildVehicleCapitalComparison(m);
    const vehCapRows = capComp.rows.map((r, idx) => ({
        'S.No': idx + 1,
        'Vehicle No': r.vehicleNo,
        'Trips': r.trips,
        'Purchase Capital': r.purchaseCost,
        'Trip Income': r.income,
        'Vehicle Expenses': r.expense,
        'Net Return': r.netIncome,
        'Capital vs Net': r.balanceVsCapital,
        'Recovery %': Number(r.recoveryPct.toFixed(1)),
        'Assessment': r.assessment
    }));
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(vehCapRows), 'Vehicle_Capital_Analysis');

    const safePeriod = periodLabel.replace(/[^a-zA-Z0-9_-]/g, '_');
    XLSX.writeFile(wb, `Transportation_Ledger_${safePeriod}_${new Date().toISOString().split('T')[0]}.xlsx`);
    showToast('Transportation Excel report downloaded');
}
window.exportTransportationExcel = exportTransportationExcel;

function exportTransportationPDF() {
    const m = getFilteredTransportMetrics();
    const periodLabel = getTransportPeriodLabel();

    if (!window.jspdf || !window.jspdf.jsPDF) {
        window.print();
        return;
    }

    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });

    const fmtPdfINR = (val) => {
        const n = parseFloat(val) || 0;
        const abs = Math.abs(n).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
        return `${n < 0 ? '-' : ''}Rs. ${abs}`;
    };

    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const marginX = 34;
    const contentWidth = pageWidth - marginX * 2;
    const now = new Date();
    const genDateStr = `${now.toLocaleDateString('en-GB')} ${now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;

    const COLORS = {
        navyDark: [11, 19, 30],
        navyCard: [19, 31, 48],
        navyBorder: [34, 53, 82],
        slate900: [15, 23, 42],
        slate700: [51, 65, 85],
        slate500: [100, 116, 139],
        slate200: [226, 232, 240],
        surfaceAlt: [248, 250, 252],
        emerald: [5, 150, 105],
        emeraldBright: [16, 185, 129],
        emeraldMint: [52, 211, 153],
        emeraldSoftBg: [236, 253, 245],
        emeraldSoftBorder: [110, 231, 183],
        rose: [190, 18, 60],
        blue: [29, 78, 216],
        amber: [180, 83, 9],
        purple: [109, 40, 217],
        teal: [13, 148, 136]
    };

    const ensureSpace = (y, minNeeded = 110) => {
        if (y > pageHeight - minNeeded) {
            doc.addPage();
            return 44;
        }
        return y;
    };

    const drawSectionHeader = (y, title, badgeText = '', accentColor = COLORS.emeraldBright) => {
        const safeY = ensureSpace(y, 115);
        // Left accent vertical pill
        doc.setFillColor(...accentColor);
        doc.roundedRect(marginX, safeY - 10, 4, 14, 1.5, 1.5, 'F');

        // Section Title
        doc.setTextColor(...COLORS.slate900);
        doc.setFontSize(11.5);
        doc.setFont('helvetica', 'bold');
        doc.text(title, marginX + 10, safeY + 1);

        // Right Pill Badge
        if (badgeText) {
            doc.setFontSize(7.5);
            doc.setFont('helvetica', 'bold');
            const txtW = doc.getTextWidth(badgeText);
            const pillW = txtW + 14;
            const pillX = pageWidth - marginX - pillW;
            doc.setFillColor(241, 245, 249);
            doc.setDrawColor(...COLORS.slate200);
            doc.setLineWidth(0.6);
            doc.roundedRect(pillX, safeY - 10, pillW, 14, 7, 7, 'FD');
            doc.setTextColor(...COLORS.slate700);
            doc.text(badgeText, pillX + 7, safeY - 0.5);
        }

        // Hairline Divider
        doc.setDrawColor(...COLORS.slate200);
        doc.setLineWidth(0.7);
        doc.line(marginX, safeY + 7, pageWidth - marginX, safeY + 7);
        return safeY + 14;
    };

    // =========================================================================
    // PAGE 1 EXECUTIVE HEADER BANNER
    // =========================================================================
    doc.setFillColor(...COLORS.navyDark);
    doc.rect(0, 0, pageWidth, 74, 'F');
    doc.setFillColor(...COLORS.emeraldBright);
    doc.rect(0, 72, pageWidth, 2.5, 'F');

    doc.setTextColor(...COLORS.emeraldMint);
    doc.setFontSize(8);
    doc.setFont('helvetica', 'bold');
    doc.text('EQ LEDGER  |  FLEET & PARTNERSHIP DIVISION', marginX, 22);

    doc.setTextColor(255, 255, 255);
    doc.setFontSize(18);
    doc.setFont('helvetica', 'bold');
    doc.text('TRANSPORTATION & FLEET OPERATIONS', marginX, 42);

    doc.setTextColor(148, 163, 184);
    doc.setFontSize(8.5);
    doc.setFont('helvetica', 'normal');
    doc.text('Executive Financial Statement, Capital Ledger, Partnership Attribution & Trip Summary', marginX, 58);

    // Right Metadata Card inside Banner
    const metaW = 205;
    const metaX = pageWidth - marginX - metaW;
    doc.setFillColor(...COLORS.navyCard);
    doc.setDrawColor(...COLORS.navyBorder);
    doc.setLineWidth(0.8);
    doc.roundedRect(metaX, 14, metaW, 46, 5, 5, 'FD');

    doc.setTextColor(148, 163, 184);
    doc.setFontSize(7);
    doc.setFont('helvetica', 'bold');
    doc.text('REPORTING PERIOD', metaX + 12, 27);
    doc.setTextColor(...COLORS.emeraldMint);
    doc.setFontSize(9.5);
    doc.text(periodLabel.toUpperCase(), metaX + 12, 39);

    doc.setTextColor(148, 163, 184);
    doc.setFontSize(6.8);
    doc.setFont('helvetica', 'normal');
    doc.text(`Generated: ${genDateStr}`, metaX + 12, 52);

    let secNo = 1;
    let currentY = 94;
    const hasCapPoolPdf = hasExplicitPartnerCapitalPool(m.tr.capitalEntries);

    // =========================================================================
    // 1. EXECUTIVE FINANCIAL SUMMARY (6 VISUAL KPI CARDS)
    // =========================================================================
    currentY = drawSectionHeader(currentY, `${secNo++}. Executive Financial Summary`, periodLabel, COLORS.emeraldBright);

    const kpiCards = [
        {
            label: 'PARTNER CAPITAL IN',
            value: fmtPdfINR(m.periodCapitalIn),
            sub: `${m.tr.partners.length} ${m.tr.partners.length === 1 ? 'Partner' : 'Partners'} Pool`,
            accent: COLORS.blue,
            valColor: COLORS.blue,
            highlight: false
        },
        {
            label: 'STARTUP / BIZ COSTS',
            value: fmtPdfINR(m.periodCapExpenses),
            sub: 'Vehicle & Setup Costs',
            accent: COLORS.rose,
            valColor: COLORS.rose,
            highlight: false
        },
        {
            label: 'VEHICLE EXPENSES',
            value: fmtPdfINR(m.periodVehicleExpense),
            sub: `${m.filteredVehicleExpenses.length} Fleet Entries`,
            accent: COLORS.amber,
            valColor: COLORS.amber,
            highlight: false
        },
        {
            label: 'TRIP INCOME',
            value: fmtPdfINR(m.periodRevenue),
            sub: `${m.filteredTrips.length} Completed Trips`,
            accent: COLORS.emerald,
            valColor: COLORS.emerald,
            highlight: false
        },
        {
            label: 'NET OPERATING P&L',
            value: fmtPdfINR(m.periodNetProfit),
            sub: `Margin: ${m.periodMarginPct.toFixed(1)}%`,
            accent: m.periodNetProfit >= 0 ? COLORS.emerald : COLORS.rose,
            valColor: m.periodNetProfit >= 0 ? COLORS.emerald : COLORS.rose,
            highlight: false
        },
        {
            label: 'AVAILABLE CASH',
            value: fmtPdfINR(m.allTimeCashBalance),
            sub: 'Net Cash Remaining',
            accent: COLORS.emeraldBright,
            valColor: m.allTimeCashBalance >= 0 ? COLORS.emerald : COLORS.rose,
            highlight: true
        }
    ];

    const cardGap = 8;
    const cardW = (contentWidth - cardGap * (kpiCards.length - 1)) / kpiCards.length;
    const cardH = 54;

    kpiCards.forEach((card, i) => {
        const cx = marginX + i * (cardW + cardGap);
        const cy = currentY;
        if (card.highlight) {
            doc.setFillColor(...COLORS.emeraldSoftBg);
            doc.setDrawColor(...COLORS.emeraldSoftBorder);
        } else {
            doc.setFillColor(...COLORS.surfaceAlt);
            doc.setDrawColor(...COLORS.slate200);
        }
        doc.setLineWidth(0.8);
        doc.roundedRect(cx, cy, cardW, cardH, 5, 5, 'FD');

        // Top Accent Bar
        doc.setFillColor(...card.accent);
        doc.roundedRect(cx, cy, cardW, 3.5, 2, 2, 'F');

        // Label
        doc.setTextColor(...COLORS.slate500);
        doc.setFontSize(6.6);
        doc.setFont('helvetica', 'bold');
        doc.text(card.label, cx + 8, cy + 16);

        // Value (auto-fit font size for long INR figures)
        doc.setTextColor(...card.valColor);
        doc.setFont('helvetica', 'bold');
        let valFontSize = 10.2;
        doc.setFontSize(valFontSize);
        while (doc.getTextWidth(card.value) > cardW - 14 && valFontSize > 7.2) {
            valFontSize -= 0.5;
            doc.setFontSize(valFontSize);
        }
        doc.text(card.value, cx + 8, cy + 33);

        // Subtitle
        doc.setTextColor(...COLORS.slate500);
        doc.setFontSize(6.8);
        doc.setFont('helvetica', 'normal');
        doc.text(card.sub, cx + 8, cy + 46);
    });

    currentY += cardH + 22;

    const baseTableOpts = {
        margin: { top: 44, left: marginX, right: marginX, bottom: 38 },
        styles: {
            font: 'helvetica',
            fontSize: 8,
            cellPadding: { top: 5.5, right: 6, bottom: 5.5, left: 6 },
            lineColor: COLORS.slate200,
            lineWidth: 0.45,
            textColor: COLORS.slate700,
            overflow: 'linebreak'
        },
        headStyles: {
            fillColor: COLORS.slate900,
            textColor: [255, 255, 255],
            fontStyle: 'bold',
            fontSize: 8,
            cellPadding: { top: 6.5, right: 6, bottom: 6.5, left: 6 }
        },
        alternateRowStyles: {
            fillColor: COLORS.surfaceAlt
        },
        footStyles: {
            fillColor: COLORS.slate900,
            textColor: COLORS.emeraldMint,
            fontStyle: 'bold',
            fontSize: 8,
            cellPadding: { top: 6.5, right: 6, bottom: 6.5, left: 6 }
        },
        showFoot: 'lastPage'
    };

    // =========================================================================
    // 2. STARTUP CAPITAL & BUSINESS EXPENSE LEDGER
    // =========================================================================
    if (m.filteredCapEntries.length > 0) {
        currentY = drawSectionHeader(
            currentY,
            `${secNo++}. Startup Capital & Business Expense Ledger`,
            `${m.filteredCapEntries.length} ${m.filteredCapEntries.length === 1 ? 'Entry' : 'Entries'}`,
            COLORS.blue
        );

        const sortedCapPdf = [...m.filteredCapEntries].sort((a, b) => {
            const da = parseTransportDate(a.date)?.getTime() || 0;
            const dbTime = parseTransportDate(b.date)?.getTime() || 0;
            if (da !== dbTime) return da - dbTime;
            return String(a.createdAt || '').localeCompare(String(b.createdAt || ''));
        });

        let pdfCapIn = 0;
        let pdfCapExp = 0;
        let pdfCapDraw = 0;
        const capBody = sortedCapPdf.map((c, idx) => {
            const amt = parseFloat(c.amount) || 0;
            const flags = resolveCapitalEntryFlags(c, hasCapPoolPdf);
            if (flags.countsAsCapitalIn) pdfCapIn += amt;
            if (flags.countsAsStartupCost || flags.countsAsOpExpense) pdfCapExp += amt;
            if (flags.countsAsDrawing) pdfCapDraw += amt;

            return [
                idx + 1,
                c.date || '-',
                flags.displayType,
                c.partnerName || '-',
                c.category || '-',
                c.particulars || '-',
                c.paymentMode || '-',
                fmtPdfINR(amt)
            ];
        });

        const pdfCapNet = pdfCapIn - pdfCapExp - pdfCapDraw;
        const capSummaryLabel = `Cap In: ${fmtPdfINR(pdfCapIn)}  |  Costs/Exp: ${fmtPdfINR(pdfCapExp)}${pdfCapDraw > 0 ? '  |  Drawings: ' + fmtPdfINR(pdfCapDraw) : ''}`;

        doc.autoTable({
            ...baseTableOpts,
            startY: currentY,
            head: [['S.No', 'Date', 'Type', 'Partner', 'Category', 'Particulars', 'Mode', 'Amount']],
            body: capBody,
            foot: [[
                '',
                'TOTAL',
                '',
                '',
                '',
                capSummaryLabel,
                'Net Bal:',
                fmtPdfINR(pdfCapNet)
            ]],
            columnStyles: {
                0: { halign: 'center', cellWidth: 34 },
                1: { halign: 'center', cellWidth: 64 },
                2: { cellWidth: 88, fontStyle: 'bold' },
                6: { halign: 'center', cellWidth: 68 },
                7: { halign: 'right', cellWidth: 96, fontStyle: 'bold' }
            },
            didParseCell: (data) => {
                if (data.section === 'body') {
                    if (data.column.index === 2) {
                        const val = String(data.cell.raw || '');
                        if (val === 'Capital Injection') data.cell.styles.textColor = COLORS.blue;
                        else if (val === 'Startup Cost') data.cell.styles.textColor = COLORS.amber;
                        else if (val === 'Operating Expense') data.cell.styles.textColor = COLORS.rose;
                        else if (val === 'Partner Drawing') data.cell.styles.textColor = COLORS.purple;
                    }
                    if (data.column.index === 7) {
                        const rowType = String(data.row.raw?.[2] || '');
                        if (rowType === 'Capital Injection') data.cell.styles.textColor = COLORS.blue;
                        else if (rowType === 'Partner Drawing') data.cell.styles.textColor = COLORS.purple;
                        else data.cell.styles.textColor = COLORS.rose;
                    }
                }
                if (data.section === 'foot' && data.column.index === 7) {
                    data.cell.styles.halign = 'right';
                }
            }
        });

        currentY = doc.lastAutoTable.finalY + 20;
    }

    // =========================================================================
    // 3. PARTNERSHIP EQUITY & PROFIT ATTRIBUTION
    // =========================================================================
    if (m.tr.partners.length > 0) {
        currentY = drawSectionHeader(
            currentY,
            `${secNo++}. Partnership Equity & Profit Attribution`,
            `${m.tr.partners.length} ${m.tr.partners.length === 1 ? 'Partner' : 'Partners'}`,
            COLORS.purple
        );

        let sumSharePct = 0, sumCapIn = 0, sumPeriodShare = 0, sumDraw = 0, sumNetEq = 0;
        const partnerBody = m.tr.partners.map((p, idx) => {
            const sharePct = parseFloat(p.sharePercent) || 0;
            let capIn = 0, draw = 0;
            m.tr.capitalEntries.forEach(c => {
                if (c.partnerId === p.id || (c.partnerName || '').toLowerCase() === (p.name || '').toLowerCase()) {
                    const amt = parseFloat(c.amount) || 0;
                    const flags = resolveCapitalEntryFlags(c, hasCapPoolPdf);
                    if (flags.countsAsCapitalIn) capIn += amt;
                    if (flags.countsAsDrawing) draw += amt;
                }
            });
            const periodProfitShare = m.periodNetProfit * (sharePct / 100);
            const allTimeProfitShare = m.allTimeNetProfit * (sharePct / 100);
            const netEq = capIn + allTimeProfitShare - draw;
            sumSharePct += sharePct;
            sumCapIn += capIn;
            sumPeriodShare += periodProfitShare;
            sumDraw += draw;
            sumNetEq += netEq;

            return [
                idx + 1,
                p.name || '-',
                p.role || 'Partner',
                `${sharePct.toFixed(2).replace(/\.00$/, '')}%`,
                fmtPdfINR(capIn),
                fmtPdfINR(periodProfitShare),
                fmtPdfINR(draw),
                fmtPdfINR(netEq)
            ];
        });

        doc.autoTable({
            ...baseTableOpts,
            startY: currentY,
            head: [['S.No', 'Partner Name', 'Role', 'Share %', 'Capital Invested', 'Period Profit Share', 'Drawings', 'Net Equity']],
            body: partnerBody,
            foot: [[
                '',
                'TOTAL',
                '',
                `${sumSharePct.toFixed(2).replace(/\.00$/, '')}%`,
                fmtPdfINR(sumCapIn),
                fmtPdfINR(sumPeriodShare),
                fmtPdfINR(sumDraw),
                fmtPdfINR(sumNetEq)
            ]],
            columnStyles: {
                0: { halign: 'center', cellWidth: 34 },
                1: { fontStyle: 'bold', textColor: COLORS.slate900 },
                3: { halign: 'center', fontStyle: 'bold', textColor: COLORS.purple, cellWidth: 58 },
                4: { halign: 'right', textColor: COLORS.blue },
                5: { halign: 'right', fontStyle: 'bold' },
                6: { halign: 'right', textColor: COLORS.amber },
                7: { halign: 'right', fontStyle: 'bold' }
            },
            didParseCell: (data) => {
                if (data.section === 'body' && (data.column.index === 5 || data.column.index === 7)) {
                    const raw = String(data.cell.raw || '');
                    data.cell.styles.textColor = raw.startsWith('-') ? COLORS.rose : COLORS.emerald;
                }
                if (data.section === 'foot') {
                    if (data.column.index === 3) data.cell.styles.halign = 'center';
                    if (data.column.index >= 4) data.cell.styles.halign = 'right';
                }
            }
        });

        currentY = doc.lastAutoTable.finalY + 20;
    }

    // =========================================================================
    // 4. MONTHLY INCOME & EXPENSE STATEMENT
    // =========================================================================
    if (m.monthlyStatement && m.monthlyStatement.length > 0) {
        currentY = drawSectionHeader(
            currentY,
            `${secNo++}. Monthly Income & Expense Statement`,
            `${m.monthlyStatement.length} ${m.monthlyStatement.length === 1 ? 'Month' : 'Months'}`,
            COLORS.emerald
        );

        let sumTrips = 0, sumInc = 0, sumDiesel = 0, sumGarage = 0, sumSalary = 0, sumTyre = 0, sumMaint = 0, sumLegal = 0, sumOthers = 0, sumTotExp = 0, sumNetPnl = 0;
        const monthlyBody = m.monthlyStatement.map(r => {
            sumTrips += r.tripsCount;
            sumInc += r.income;
            sumDiesel += r.Diesel;
            sumGarage += r.Garage;
            sumSalary += r.Salary;
            sumTyre += r.Tyre;
            sumMaint += r.Maintenance;
            sumLegal += r.Legal;
            sumOthers += r.Others;
            sumTotExp += r.totalExp;
            sumNetPnl += r.netProfit;
            return [
                r.label,
                r.tripsCount,
                fmtPdfINR(r.income),
                fmtPdfINR(r.Diesel),
                fmtPdfINR(r.Garage),
                fmtPdfINR(r.Salary),
                fmtPdfINR(r.Tyre),
                fmtPdfINR(r.Maintenance),
                fmtPdfINR(r.Legal),
                fmtPdfINR(r.Others),
                fmtPdfINR(r.totalExp),
                fmtPdfINR(r.netProfit)
            ];
        });

        doc.autoTable({
            ...baseTableOpts,
            startY: currentY,
            styles: { ...baseTableOpts.styles, fontSize: 7.2, cellPadding: { top: 4.5, right: 4, bottom: 4.5, left: 4 } },
            headStyles: { ...baseTableOpts.headStyles, fontSize: 7.2, cellPadding: { top: 5.5, right: 4, bottom: 5.5, left: 4 } },
            footStyles: { ...baseTableOpts.footStyles, fontSize: 7.2, cellPadding: { top: 5.5, right: 4, bottom: 5.5, left: 4 } },
            head: [['Month', 'Trips', 'Income', 'Diesel', 'Garage', 'Salary', 'Tyre', 'Maint.', 'Legal', 'Others', 'Total Exp', 'Net P&L']],
            body: monthlyBody,
            foot: [[
                'TOTAL',
                sumTrips,
                fmtPdfINR(sumInc),
                fmtPdfINR(sumDiesel),
                fmtPdfINR(sumGarage),
                fmtPdfINR(sumSalary),
                fmtPdfINR(sumTyre),
                fmtPdfINR(sumMaint),
                fmtPdfINR(sumLegal),
                fmtPdfINR(sumOthers),
                fmtPdfINR(sumTotExp),
                fmtPdfINR(sumNetPnl)
            ]],
            columnStyles: {
                0: { fontStyle: 'bold', textColor: COLORS.slate900 },
                1: { halign: 'center' },
                2: { halign: 'right', fontStyle: 'bold', textColor: COLORS.emerald },
                3: { halign: 'right' },
                4: { halign: 'right' },
                5: { halign: 'right' },
                6: { halign: 'right' },
                7: { halign: 'right' },
                8: { halign: 'right' },
                9: { halign: 'right' },
                10: { halign: 'right', fontStyle: 'bold', textColor: COLORS.rose },
                11: { halign: 'right', fontStyle: 'bold' }
            },
            didParseCell: (data) => {
                if (data.section === 'body' && data.column.index === 11) {
                    const raw = String(data.cell.raw || '');
                    data.cell.styles.textColor = raw.startsWith('-') ? COLORS.rose : COLORS.emerald;
                }
                if (data.section === 'foot') {
                    if (data.column.index === 1) data.cell.styles.halign = 'center';
                    if (data.column.index >= 2) data.cell.styles.halign = 'right';
                }
            }
        });

        currentY = doc.lastAutoTable.finalY + 20;
    }

    // =========================================================================
    // 5. TRIP SUMMARY LEDGER
    // =========================================================================
    currentY = drawSectionHeader(
        currentY,
        `${secNo++}. Trip Summary Ledger`,
        `${m.filteredTrips.length} ${m.filteredTrips.length === 1 ? 'Trip' : 'Trips'}`,
        COLORS.emeraldBright
    );

    const sortedTrips = [...m.filteredTrips].sort((a, b) => {
        const da = parseTransportDate(a.date)?.getTime() || 0;
        const dbTime = parseTransportDate(b.date)?.getTime() || 0;
        if (da !== dbTime) return da - dbTime;
        return String(a.createdAt || '').localeCompare(String(b.createdAt || ''));
    });
    const tripBody = sortedTrips.map((t, idx) => [
        idx + 1,
        t.date || '-',
        t.invoiceNo || '-',
        t.vehicleNo || '-',
        t.driver || '-',
        t.from || '-',
        t.to || '-',
        (parseFloat(t.qty) || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 }),
        (parseFloat(t.perQty) || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 }),
        fmtPdfINR(parseFloat(t.amount) || 0),
        t.notes || '-'
    ]);

    doc.autoTable({
        ...baseTableOpts,
        startY: currentY,
        styles: { ...baseTableOpts.styles, fontSize: 7.5, cellPadding: { top: 4.5, right: 4.5, bottom: 4.5, left: 4.5 } },
        headStyles: { ...baseTableOpts.headStyles, fontSize: 7.5, cellPadding: { top: 5.5, right: 4.5, bottom: 5.5, left: 4.5 } },
        footStyles: { ...baseTableOpts.footStyles, fontSize: 7.5, cellPadding: { top: 5.5, right: 4.5, bottom: 5.5, left: 4.5 } },
        head: [['S.No', 'Date', 'Invoice No', 'Vehicle No', 'Driver', 'From', 'To', 'Qty', 'Per Qty', 'Amount', 'Notes']],
        body: tripBody,
        foot: [[
            '',
            'TOTAL',
            `${sortedTrips.length} Trips`,
            '',
            '',
            '',
            '',
            m.periodTotalQty.toLocaleString('en-IN', { maximumFractionDigits: 2 }),
            '',
            fmtPdfINR(m.periodRevenue),
            ''
        ]],
        columnStyles: {
            0: { halign: 'center', cellWidth: 30 },
            1: { halign: 'center', cellWidth: 56 },
            2: { fontStyle: 'bold', textColor: COLORS.slate900 },
            3: { fontStyle: 'bold' },
            7: { halign: 'right' },
            8: { halign: 'right' },
            9: { halign: 'right', fontStyle: 'bold', textColor: COLORS.emerald }
        },
        didParseCell: (data) => {
            if (data.section === 'foot' && (data.column.index === 7 || data.column.index === 9)) {
                data.cell.styles.halign = 'right';
            }
        }
    });

    currentY = doc.lastAutoTable.finalY + 20;

    // =========================================================================
    // 6. VEHICLE EXPENSES LEDGER
    // =========================================================================
    if (m.filteredVehicleExpenses.length > 0) {
        currentY = drawSectionHeader(
            currentY,
            `${secNo++}. Vehicle Expenses Ledger`,
            `${m.filteredVehicleExpenses.length} ${m.filteredVehicleExpenses.length === 1 ? 'Entry' : 'Entries'}`,
            COLORS.amber
        );

        const sortedVehExpPdf = [...m.filteredVehicleExpenses].sort((a, b) => {
            const da = parseTransportDate(a.date)?.getTime() || 0;
            const dbTime = parseTransportDate(b.date)?.getTime() || 0;
            if (da !== dbTime) return da - dbTime;
            return String(a.createdAt || '').localeCompare(String(b.createdAt || ''));
        });

        let sumVehExpPdf = 0;
        const vehExpBody = sortedVehExpPdf.map((v, idx) => {
            const amt = parseFloat(v.amount) || 0;
            sumVehExpPdf += amt;
            return [
                idx + 1,
                v.date || '-',
                v.vehicleNo || '-',
                normalizeVehExpCategory(v.category),
                v.particulars || '-',
                v.paymentMode || '-',
                fmtPdfINR(amt),
                v.notes || '-'
            ];
        });

        doc.autoTable({
            ...baseTableOpts,
            startY: currentY,
            head: [['S.No', 'Date', 'Vehicle No', 'Category', 'Particulars', 'Mode', 'Amount', 'Notes']],
            body: vehExpBody,
            foot: [[
                '',
                'TOTAL',
                `${sortedVehExpPdf.length} Entries`,
                '',
                '',
                '',
                fmtPdfINR(sumVehExpPdf),
                ''
            ]],
            columnStyles: {
                0: { halign: 'center', cellWidth: 32 },
                1: { halign: 'center', cellWidth: 58 },
                2: { fontStyle: 'bold', textColor: COLORS.slate900 },
                3: { fontStyle: 'bold', textColor: COLORS.amber },
                5: { halign: 'center', cellWidth: 62 },
                6: { halign: 'right', fontStyle: 'bold', textColor: COLORS.amber }
            },
            didParseCell: (data) => {
                if (data.section === 'foot' && data.column.index === 6) {
                    data.cell.styles.halign = 'right';
                }
            }
        });

        currentY = doc.lastAutoTable.finalY + 20;
    }

    // =========================================================================
    // 7. VEHICLE PURCHASE CAPITAL VS INCOME COMPARISON
    // =========================================================================
    const capCompPdf = buildVehicleCapitalComparison(m);
    if (capCompPdf.rows.length > 0) {
        currentY = drawSectionHeader(
            currentY,
            `${secNo++}. Vehicle Purchase Capital vs Income Comparison`,
            `${capCompPdf.rows.length} ${capCompPdf.rows.length === 1 ? 'Vehicle' : 'Vehicles'}`,
            COLORS.teal
        );

        const capCompBody = capCompPdf.rows.map(r => [
            r.vehicleNo,
            r.trips,
            fmtPdfINR(r.purchaseCost),
            fmtPdfINR(r.income),
            fmtPdfINR(r.expense),
            fmtPdfINR(r.netIncome),
            `${r.purchaseCost > 0 ? r.recoveryPct.toFixed(1) + '%' : '-'}`,
            r.assessment
        ]);

        doc.autoTable({
            ...baseTableOpts,
            startY: currentY,
            head: [['Vehicle No', 'Trips', 'Purchase Capital', 'Trip Income', 'Vehicle Exp', 'Net Return', 'Recovery %', 'Assessment']],
            body: capCompBody,
            foot: [[
                'TOTAL FLEET',
                m.filteredTrips.length,
                fmtPdfINR(capCompPdf.totalCapital),
                fmtPdfINR(capCompPdf.totalIncome),
                fmtPdfINR(capCompPdf.totalExpense),
                fmtPdfINR(capCompPdf.totalNet),
                `${capCompPdf.totalCapital > 0 ? capCompPdf.totalRecoveryPct.toFixed(1) + '%' : '-'}`,
                ''
            ]],
            columnStyles: {
                0: { fontStyle: 'bold', textColor: COLORS.slate900 },
                1: { halign: 'center', cellWidth: 44 },
                2: { halign: 'right', fontStyle: 'bold', textColor: COLORS.blue },
                3: { halign: 'right', fontStyle: 'bold', textColor: COLORS.emerald },
                4: { halign: 'right', textColor: COLORS.amber },
                5: { halign: 'right', fontStyle: 'bold' },
                6: { halign: 'center', fontStyle: 'bold' },
                7: { fontStyle: 'bold' }
            },
            didParseCell: (data) => {
                if (data.section === 'body') {
                    if (data.column.index === 5) {
                        const raw = String(data.cell.raw || '');
                        data.cell.styles.textColor = raw.startsWith('-') ? COLORS.rose : COLORS.emerald;
                    }
                    if (data.column.index === 7) {
                        const txt = String(data.cell.raw || '');
                        if (txt.includes('Recovered') || txt.includes('Strong')) data.cell.styles.textColor = COLORS.emerald;
                        else if (txt.includes('Loss')) data.cell.styles.textColor = COLORS.rose;
                        else if (txt.includes('Recovering')) data.cell.styles.textColor = COLORS.amber;
                        else data.cell.styles.textColor = COLORS.slate500;
                    }
                }
                if (data.section === 'foot') {
                    if (data.column.index === 1 || data.column.index === 6) data.cell.styles.halign = 'center';
                    if (data.column.index >= 2 && data.column.index <= 5) data.cell.styles.halign = 'right';
                }
            }
        });
    }

    // =========================================================================
    // RUNNING CONTINUATION HEADER (PAGES 2+) & EXECUTIVE FOOTER (ALL PAGES)
    // =========================================================================
    const totalPages = doc.internal.getNumberOfPages();
    for (let p = 1; p <= totalPages; p++) {
        doc.setPage(p);

        if (p > 1) {
            doc.setFillColor(...COLORS.navyDark);
            doc.rect(0, 0, pageWidth, 26, 'F');
            doc.setFillColor(...COLORS.emeraldBright);
            doc.rect(0, 25, pageWidth, 1.5, 'F');

            doc.setTextColor(...COLORS.emeraldMint);
            doc.setFontSize(7.5);
            doc.setFont('helvetica', 'bold');
            doc.text('EQ LEDGER  •  TRANSPORTATION & FLEET OPERATIONS', marginX, 16);

            doc.setTextColor(203, 213, 225);
            doc.setFontSize(7.5);
            doc.setFont('helvetica', 'normal');
            doc.text(`PERIOD: ${periodLabel.toUpperCase()}`, pageWidth - marginX, 16, { align: 'right' });
        }

        // Bottom Footer Divider & Labels
        const footY = pageHeight - 24;
        doc.setDrawColor(...COLORS.slate200);
        doc.setLineWidth(0.6);
        doc.line(marginX, footY - 8, pageWidth - marginX, footY - 8);

        doc.setTextColor(...COLORS.slate500);
        doc.setFontSize(7.2);
        doc.setFont('helvetica', 'normal');
        doc.text('EQ LEDGER  •  CONFIDENTIAL FLEET & PARTNERSHIP FINANCIAL REPORT', marginX, footY + 2);
        doc.text(`Generated: ${genDateStr}`, pageWidth / 2, footY + 2, { align: 'center' });

        doc.setFont('helvetica', 'bold');
        doc.setTextColor(...COLORS.slate700);
        doc.text(`Page ${p} of ${totalPages}`, pageWidth - marginX, footY + 2, { align: 'right' });
    }

    const safePeriod = periodLabel.replace(/[^a-zA-Z0-9_-]/g, '_');
    doc.save(`Transportation_Report_${safePeriod}_${new Date().toISOString().split('T')[0]}.pdf`);
    showToast('Transportation PDF report downloaded');
}
window.exportTransportationPDF = exportTransportationPDF;
