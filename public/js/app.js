import {
  formatIndianNumber,
  amountToIndianWords,
  wrapChequeWords,
  splitDateDigits,
  getPostDatedStatus,
  applyTextCase,
} from './indianFormat.js';
import {
  ACCOUNT_TYPES,
  loadState,
  saveState,
  nextSerialNo,
  getPartySummary,
  getMonthlyBreakdown,
  recordsToCsv,
  validateImportedBackup,
} from './store.js';

let state = loadState();
let currentView = 'home';

function escHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function getSelectedRecord() {
  const sno = Number(state.settings.selectedSno);
  return state.records.find((r) => Number(r.sno) === sno) || state.records[0] || null;
}

function switchView(viewName) {
  currentView = viewName;
  document.querySelectorAll('.nav-tab').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.view === viewName);
  });
  document.querySelectorAll('.view').forEach((sec) => {
    sec.classList.toggle('active', sec.id === `view-${viewName}`);
  });
  renderCurrentView();
}

function renderCurrentView() {
  if (currentView === 'home') renderHome();
  else if (currentView === 'issued-list') renderLedger();
  else if (currentView === 'cheque') renderChequeFront();
  else if (currentView === 'back') renderChequeBack();
  else if (currentView === 'report') renderReport();
}

function renderHome() {
  const totalCount = state.records.length;
  const totalAmount = state.records.reduce((s, r) => s + (Number(r.amount) || 0), 0);
  const pdcRecords = state.records.filter((r) => getPostDatedStatus(r.date).status === 'Post-Dated');
  const uniqueParties = new Set(state.records.map((r) => (r.name || '').trim()).filter(Boolean)).size;

  document.getElementById('home-stats').innerHTML = `
    <div class="card">
      <div class="stat-label">Total Cheques Issued</div>
      <div class="stat-value">${totalCount}</div>
    </div>
    <div class="card">
      <div class="stat-label">Total Issued Amount</div>
      <div class="stat-value">₹${formatIndianNumber(totalAmount)}</div>
    </div>
    <div class="card">
      <div class="stat-label">Post-Dated Cheques</div>
      <div class="stat-value">${pdcRecords.length}</div>
    </div>
    <div class="card">
      <div class="stat-label">Unique Parties</div>
      <div class="stat-value">${uniqueParties}</div>
    </div>
  `;

  const pdcContainer = document.getElementById('home-pdc-list');
  if (!pdcRecords.length) {
    pdcContainer.innerHTML = '<p style="color:var(--text-muted); font-size:0.9rem;">No upcoming post-dated cheques.</p>';
    return;
  }
  pdcContainer.innerHTML = `
    <div class="table-wrap">
      <table>
        <thead><tr><th>Date</th><th>Party</th><th class="num">Amount (₹)</th><th>Days Left</th></tr></thead>
        <tbody>
          ${pdcRecords.slice(0, 6).map((r) => {
            const { daysLeft } = getPostDatedStatus(r.date);
            return `<tr>
              <td>${escHtml(r.date)}</td>
              <td>${escHtml(r.name)}</td>
              <td class="num">${formatIndianNumber(r.amount)}</td>
              <td><span class="pill pill-pdc">${daysLeft}d</span></td>
            </tr>`;
          }).join('')}
        </tbody>
      </table>
    </div>
  `;
}

function renderLedger() {
  const q = (document.getElementById('ledger-search').value || '').trim().toLowerCase();
  const filtered = state.records.filter((r) => {
    if (!q) return true;
    return [r.sno, r.name, r.chequeNo, r.remarks, r.date].some((v) =>
      String(v ?? '').toLowerCase().includes(q)
    );
  });

  const tbody = document.getElementById('ledger-tbody');
  if (!filtered.length) {
    tbody.innerHTML = '<tr><td colspan="10" style="text-align:center; color:var(--text-muted);">No matching records.</td></tr>';
    return;
  }

  tbody.innerHTML = filtered.map((r) => {
    const pdc = getPostDatedStatus(r.date);
    const pill = pdc.status === 'Post-Dated'
      ? '<span class="pill pill-pdc">Post-Dated</span>'
      : pdc.status === 'Today'
        ? '<span class="pill pill-today">Today</span>'
        : '';
    return `<tr>
      <td>${r.sno}</td>
      <td>${escHtml(r.date)}</td>
      <td>${escHtml(r.name)}</td>
      <td class="num">${formatIndianNumber(r.amount)}</td>
      <td>${escHtml(r.chequeType)}</td>
      <td>${escHtml(r.chequeNo)}</td>
      <td>${pill}</td>
      <td>${pdc.daysLeft !== null ? pdc.daysLeft : ''}</td>
      <td>${escHtml(r.remarks)}</td>
      <td>
        <button class="btn btn-sm" data-action="print" data-sno="${r.sno}">Print</button>
        <button class="btn btn-sm" data-action="edit" data-sno="${r.sno}">Edit</button>
        <button class="btn btn-sm btn-danger" data-action="delete" data-sno="${r.sno}">Del</button>
      </td>
    </tr>`;
  }).join('');
}

function syncChequeControls() {
  const s = state.settings;
  document.getElementById('opt-name-prefix').value = s.namePrefix;
  document.getElementById('opt-name-suffix').value = s.nameSuffix;
  document.getElementById('opt-amt-prefix').value = s.amountPrefix;
  document.getElementById('opt-amt-suffix').value = s.amountSuffix;
  document.getElementById('opt-words-prefix').value = s.wordsPrefix;
  document.getElementById('opt-words-suffix').value = s.wordsSuffix;
  document.getElementById('opt-text-case').value = s.textCase;
  document.getElementById('opt-rtgs-mode').value = s.rtgsMode ? 'yes' : 'no';
  document.getElementById('opt-self-bank').value = s.selfBankName;
  document.getElementById('opt-not-above').value = s.showNotAbove ? 'yes' : 'no';
  document.getElementById('opt-words-wrap').value = s.wordsMaxLine1;

  document.querySelectorAll('[data-cal]').forEach((input) => {
    input.value = s.calibration[input.dataset.cal] ?? 0;
  });

  const select = document.getElementById('cheque-record-select');
  select.innerHTML = state.records.map((r) =>
    `<option value="${r.sno}">#${r.sno} — ${escHtml(r.name)} (₹${formatIndianNumber(r.amount)})</option>`
  ).join('');
}

function renderChequeFront() {
  syncChequeControls();
  const rec = getSelectedRecord();
  const canvas = document.getElementById('cheque-front-canvas');
  if (!rec) {
    canvas.innerHTML = '<div style="padding:24px; color:#64748b;">No cheque records available. Add one in Issued List.</div>';
    return;
  }

  state.settings.selectedSno = rec.sno;
  document.getElementById('cheque-sno-input').value = rec.sno;
  document.getElementById('cheque-record-select').value = String(rec.sno);

  const s = state.settings;
  const cal = s.calibration;
  const { dd, mm, yyyy } = splitDateDigits(rec.date);

  const rawPayee = s.rtgsMode ? s.selfBankName : rec.name;
  const payeeText = applyTextCase(`${s.namePrefix}${rawPayee}${s.nameSuffix}`, s.textCase);

  const wordsRaw = amountToIndianWords(rec.amount);
  const wordsDecorated = applyTextCase(`${s.wordsPrefix}${wordsRaw}${s.wordsSuffix}`, s.textCase);
  const { line1, line2 } = wrapChequeWords(wordsDecorated, Number(s.wordsMaxLine1) || 48);

  const formattedAmt = formatIndianNumber(rec.amount, { stripZeroDecimals: false });
  const amountText = `${s.amountPrefix}${formattedAmt}${s.amountSuffix}`;
  const notAboveAmt = `${s.amountPrefix}${formatIndianNumber(rec.amount, { stripZeroDecimals: true })}${s.amountSuffix}`;

  const dateChars = [...dd, ...mm, ...yyyy];

  canvas.innerHTML = `
    <div class="chq-guide-header">CTS-2010 Preview &bull; S.No. ${rec.sno} &bull; Chq #${escHtml(rec.chequeNo || '—')}</div>
    ${rec.chequeType === 'A/c Payee' ? `<div class="chq-ac-payee" style="top:${cal.acPayeeTop}mm; left:${cal.acPayeeLeft}mm;">A/c Payee</div>` : ''}
    <div class="chq-date-boxes" style="top:${cal.dateTop}mm; right:${cal.dateRight}mm;">
      ${dateChars.map((ch) => `<span class="chq-digit">${escHtml(ch)}</span>`).join('')}
    </div>
    <div class="chq-payee" style="top:${cal.payeeTop}mm; left:${cal.payeeLeft}mm;">${escHtml(payeeText)}</div>
    <div class="chq-words-1" style="top:${cal.wordsTop}mm; left:${cal.wordsLeft}mm;">${escHtml(line1)}</div>
    ${line2 ? `<div class="chq-words-2" style="top:${Number(cal.wordsTop) + 8}mm; left:${Number(cal.wordsLeft) - 8}mm;">${escHtml(line2)}</div>` : ''}
    <div class="chq-amount-box" style="top:${cal.amountTop}mm; right:${cal.amountRight}mm;">${escHtml(amountText)}</div>
    ${s.showNotAbove ? `<div class="chq-not-above">Not Above ${escHtml(notAboveAmt)}</div>` : ''}
  `;
}

function renderChequeBack() {
  const rec = getSelectedRecord();
  const canvas = document.getElementById('cheque-back-canvas');
  document.getElementById('back-sno-label').textContent = rec ? `#${rec.sno} (${rec.name})` : 'None';
  if (!rec) {
    canvas.innerHTML = '<div style="padding:24px; color:#64748b;">No cheque record selected.</div>';
    return;
  }
  const accChars = String(rec.beneficiaryAccountNo || '').split('');
  canvas.innerHTML = `
    <div class="back-content">
      <div style="font-weight:700; font-size:11pt; border-bottom:1px solid #cbd5e1; padding-bottom:2mm; margin-bottom:2mm;">
        RTGS / NEFT Beneficiary Details (S.No. ${rec.sno})
      </div>
      <div class="back-row"><span class="back-label">Bill No.:</span><span>${escHtml(rec.billNo || '—')}</span></div>
      <div class="back-row"><span class="back-label">Beneficiary Name:</span><strong>${escHtml(rec.beneficiaryName || rec.name)}</strong></div>
      <div class="back-row"><span class="back-label">A/c Type:</span><span>${escHtml(rec.accountType || '—')}</span></div>
      <div class="back-row">
        <span class="back-label">Beneficiary A/c No.:</span>
        <div class="back-acc-boxes">
          ${accChars.length ? accChars.map((c) => `<span class="back-acc-char">${escHtml(c)}</span>`).join('') : '<span>—</span>'}
        </div>
      </div>
      <div class="back-row"><span class="back-label">Mobile No.:</span><span>${escHtml(rec.mobile || '—')}</span></div>
      <div class="back-row"><span class="back-label">Bank Name:</span><span>${escHtml(rec.bankName || '—')}</span></div>
      <div class="back-row"><span class="back-label">IFSC Code:</span><strong>${escHtml(rec.ifscCode || '—')}</strong></div>
    </div>
  `;
}

function renderReport() {
  const parties = getPartySummary(state.records);
  const grandTotal = parties.reduce((s, p) => s + p.totalAmount, 0);
  document.getElementById('report-grand-total').textContent = `Grand Total: ₹${formatIndianNumber(grandTotal)}`;
  document.getElementById('report-party-tbody').innerHTML = parties.map((p, i) => `
    <tr>
      <td>${i + 1}</td>
      <td>${escHtml(p.name)}</td>
      <td class="num">${formatIndianNumber(p.totalAmount)}</td>
      <td class="num">${p.count}</td>
    </tr>
  `).join('') || '<tr><td colspan="4" style="text-align:center; color:var(--text-muted);">No data</td></tr>';

  const startMonth = Number(document.getElementById('report-start-month').value) || 1;
  const startYear = Number(document.getElementById('report-start-year').value) || new Date().getFullYear();
  const monthly = getMonthlyBreakdown(state.records, startMonth, startYear);
  const maxAmt = Math.max(1, ...monthly.map((m) => m.totalAmount));

  document.getElementById('report-monthly-chart').innerHTML = monthly.map((m) => {
    const pct = Math.round((m.totalAmount / maxAmt) * 100);
    return `<div class="bar-row">
      <span>${escHtml(m.label)}</span>
      <div class="bar-track"><div class="bar-fill" style="width:${pct}%"></div></div>
      <span class="num">₹${formatIndianNumber(m.totalAmount)}</span>
    </div>`;
  }).join('');

  document.getElementById('report-monthly-tbody').innerHTML = monthly.map((m) => `
    <tr>
      <td>${escHtml(m.label)}</td>
      <td class="num">${formatIndianNumber(m.totalAmount)}</td>
      <td class="num">${m.count}</td>
    </tr>
  `).join('');
}

// Modal Logic
const modal = document.getElementById('cheque-modal');
const form = document.getElementById('cheque-form');

function openModal(record = null) {
  form.reset();
  document.getElementById('modal-title').textContent = record ? `Edit Cheque #${record.sno}` : 'Issue New Cheque';
  form.elements.editingSno.value = record ? String(record.sno) : '';
  form.elements.date.value = record?.date || new Date().toISOString().slice(0, 10);
  form.elements.name.value = record?.name || '';
  form.elements.amount.value = record?.amount ?? '';
  form.elements.chequeType.value = record?.chequeType || 'A/c Payee';
  form.elements.chequeNo.value = record?.chequeNo || '';
  form.elements.remarks.value = record?.remarks || '';
  form.elements.billNo.value = record?.billNo || '';
  form.elements.beneficiaryName.value = record?.beneficiaryName || '';
  form.elements.accountType.value = record?.accountType || ACCOUNT_TYPES[0];
  form.elements.beneficiaryAccountNo.value = record?.beneficiaryAccountNo || '';
  form.elements.mobile.value = record?.mobile || '';
  form.elements.bankName.value = record?.bankName || '';
  form.elements.ifscCode.value = record?.ifscCode || '';
  modal.showModal();
}

function init() {
  // Populate account types & report selectors
  document.getElementById('modal-ac-type').innerHTML = ACCOUNT_TYPES.map(
    (t) => `<option value="${escHtml(t)}">${escHtml(t)}</option>`
  ).join('');

  const mSel = document.getElementById('report-start-month');
  mSel.innerHTML = Array.from({ length: 12 }, (_, i) => `<option value="${i + 1}">Month ${i + 1}</option>`).join('');
  mSel.value = '1';

  const ySel = document.getElementById('report-start-year');
  const curYear = new Date().getFullYear();
  ySel.innerHTML = Array.from({ length: 11 }, (_, i) => {
    const y = curYear - 3 + i;
    return `<option value="${y}">${y}</option>`;
  }).join('');
  ySel.value = String(curYear);

  mSel.addEventListener('change', renderReport);
  ySel.addEventListener('change', renderReport);

  // Navigation
  document.querySelectorAll('.nav-tab').forEach((btn) => {
    btn.addEventListener('click', () => switchView(btn.dataset.view));
  });
  document.querySelectorAll('[data-goto]').forEach((btn) => {
    btn.addEventListener('click', () => switchView(btn.dataset.goto));
  });

  // Home & Ledger actions
  document.getElementById('btn-home-new').addEventListener('click', () => openModal(null));
  document.getElementById('btn-add-cheque').addEventListener('click', () => openModal(null));
  document.getElementById('ledger-search').addEventListener('input', renderLedger);

  document.getElementById('ledger-tbody').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-action]');
    if (!btn) return;
    const sno = Number(btn.dataset.sno);
    const rec = state.records.find((r) => Number(r.sno) === sno);
    if (!rec) return;

    if (btn.dataset.action === 'print') {
      state.settings.selectedSno = sno;
      saveState(state);
      switchView('cheque');
    } else if (btn.dataset.action === 'edit') {
      openModal(rec);
    } else if (btn.dataset.action === 'delete') {
      state.records = state.records.filter((r) => Number(r.sno) !== sno);
      saveState(state);
      renderLedger();
    }
  });

  // Modal submit/close
  document.getElementById('btn-close-modal').addEventListener('click', () => modal.close());
  document.getElementById('btn-cancel-modal').addEventListener('click', () => modal.close());
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const fd = new FormData(form);
    const editingSno = fd.get('editingSno') ? Number(fd.get('editingSno')) : null;
    const entry = {
      sno: editingSno ?? nextSerialNo(state.records),
      date: String(fd.get('date') || ''),
      name: String(fd.get('name') || '').trim(),
      amount: Number(fd.get('amount')) || 0,
      chequeType: String(fd.get('chequeType') || 'A/c Payee'),
      chequeNo: String(fd.get('chequeNo') || '').trim(),
      remarks: String(fd.get('remarks') || '').trim(),
      billNo: String(fd.get('billNo') || '').trim(),
      beneficiaryName: String(fd.get('beneficiaryName') || '').trim(),
      accountType: String(fd.get('accountType') || ACCOUNT_TYPES[0]),
      beneficiaryAccountNo: String(fd.get('beneficiaryAccountNo') || '').trim(),
      mobile: String(fd.get('mobile') || '').trim(),
      bankName: String(fd.get('bankName') || '').trim(),
      ifscCode: String(fd.get('ifscCode') || '').trim().toUpperCase(),
    };

    if (editingSno !== null) {
      const idx = state.records.findIndex((r) => Number(r.sno) === editingSno);
      if (idx >= 0) state.records[idx] = entry;
    } else {
      state.records.push(entry);
      state.settings.selectedSno = entry.sno;
    }
    saveState(state);
    modal.close();
    renderCurrentView();
  });

  // Export / Import
  document.getElementById('btn-export-csv').addEventListener('click', () => {
    const blob = new Blob([recordsToCsv(state.records)], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'opencheque-ledger.csv';
    a.click();
  });

  document.getElementById('btn-export-json').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'opencheque-backup.json';
    a.click();
  });

  document.getElementById('input-import-json').addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      state = validateImportedBackup(parsed);
      saveState(state);
      renderCurrentView();
    } catch {
      alert('Invalid JSON backup file.');
    }
    e.target.value = '';
  });

  // Cheque selection & formatting controls
  const stepRecord = (delta) => {
    if (!state.records.length) return;
    const idx = state.records.findIndex((r) => Number(r.sno) === Number(state.settings.selectedSno));
    const nextIdx = (idx + delta + state.records.length) % state.records.length;
    state.settings.selectedSno = state.records[nextIdx].sno;
    saveState(state);
    renderChequeFront();
  };

  document.getElementById('btn-prev-cheque').addEventListener('click', () => stepRecord(-1));
  document.getElementById('btn-next-cheque').addEventListener('click', () => stepRecord(1));
  document.getElementById('cheque-sno-input').addEventListener('change', (e) => {
    state.settings.selectedSno = Number(e.target.value) || 1;
    saveState(state);
    renderChequeFront();
  });
  document.getElementById('cheque-record-select').addEventListener('change', (e) => {
    state.settings.selectedSno = Number(e.target.value) || 1;
    saveState(state);
    renderChequeFront();
  });

  const bindSetting = (id, key, transform = (v) => v) => {
    document.getElementById(id).addEventListener('input', (e) => {
      state.settings[key] = transform(e.target.value);
      saveState(state);
      renderChequeFront();
    });
  };
  bindSetting('opt-name-prefix', 'namePrefix');
  bindSetting('opt-name-suffix', 'nameSuffix');
  bindSetting('opt-amt-prefix', 'amountPrefix');
  bindSetting('opt-amt-suffix', 'amountSuffix');
  bindSetting('opt-words-prefix', 'wordsPrefix');
  bindSetting('opt-words-suffix', 'wordsSuffix');
  bindSetting('opt-text-case', 'textCase');
  bindSetting('opt-rtgs-mode', 'rtgsMode', (v) => v === 'yes');
  bindSetting('opt-self-bank', 'selfBankName');
  bindSetting('opt-not-above', 'showNotAbove', (v) => v === 'yes');
  bindSetting('opt-words-wrap', 'wordsMaxLine1', (v) => Number(v) || 48);

  document.querySelectorAll('[data-cal]').forEach((input) => {
    input.addEventListener('input', () => {
      state.settings.calibration[input.dataset.cal] = Number(input.value) || 0;
      saveState(state);
      renderChequeFront();
    });
  });

  document.getElementById('btn-print-front').addEventListener('click', () => window.print());
  document.getElementById('btn-print-back').addEventListener('click', () => window.print());

  renderHome();
}

init();
