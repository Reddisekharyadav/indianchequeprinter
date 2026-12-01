import {
  assertValidTemplate,
  layoutCheque,
  printCheque,
  validateTemplate,
} from '../dist/esm/index.js';
import { generateChequePdf } from '../dist/browser/pdf/index.js';
import {
  createBlankTemplate,
  exportTemplate,
  importTemplate,
} from '../dist/esm/templates/index.js';

const storageKey = 'indianchequeprinter.template.v1';
const canvas = document.querySelector('#canvas');
const stage = document.querySelector('#stage');
const editor = document.querySelector('#field-editor');
const fieldList = document.querySelector('#field-list');
const status = document.querySelector('#status');
let template = null;
let selectedId = '';
let dragging = false;
let nextFieldId = 1;

const input = (id) => document.querySelector(`#${id}`);
const numeric = (id) => input(id).value === '' ? undefined : Number(input(id).value);
const readData = () => ({
  ...JSON.parse(input('custom-data').value || '{}'),
  payee: input('payee').value,
  date: input('date').value,
  amount: numeric('amount'),
});

function showStatus(message, isError = false) {
  status.textContent = message;
  status.style.color = isError ? '#b42318' : '#35435b';
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character]);
}

function selectedField() {
  return template?.fields.find((field) => field.id === selectedId);
}

function renderFieldEditor() {
  const field = selectedField();
  if (!field) {
    editor.textContent = 'Select or add a field to edit it.';
    return;
  }
  const option = (value, label, selected) =>
    `<option value="${value}"${selected ? ' selected' : ''}>${label}</option>`;
  const formatControls = field.kind === 'date'
    ? `<label>Date format<select data-prop="dateFormat">
        ${['DD/MM/YYYY', 'DD-MM-YYYY', 'YYYY-MM-DD'].map((value) => option(value, value, (field.dateFormat ?? 'DD/MM/YYYY') === value)).join('')}
      </select></label>`
    : field.kind === 'amount'
      ? `<div class="row">
          <label>Min decimals<input data-prop="minimumFractionDigits" type="number" min="0" max="2" value="${field.amountFormat?.minimumFractionDigits ?? 0}"></label>
          <label>Max decimals<input data-prop="maximumFractionDigits" type="number" min="0" max="2" value="${field.amountFormat?.maximumFractionDigits ?? 2}"></label>
        </div>
        <label>Amount prefix/suffix<input data-prop="amountAffix" value="${escapeHtml(`${field.amountFormat?.prefix ?? ''}|${field.amountFormat?.suffix ?? ''}`)}"></label>`
      : '';
  editor.innerHTML = `
    <label>Data key<input data-prop="dataKey" value="${escapeHtml(field.dataKey ?? '')}" placeholder="e.g. beneficiaryName"></label>
    <div class="row">
      <label>X (mm)<input data-prop="xMm" type="number" step="0.1" value="${field.xMm}"></label>
      <label>Y (mm)<input data-prop="yMm" type="number" step="0.1" value="${field.yMm}"></label>
    </div>
    <div class="row">
      <label>Width (mm)<input data-prop="widthMm" type="number" min="0" step="0.1" value="${field.widthMm ?? ''}"></label>
      <label>Height (mm)<input data-prop="heightMm" type="number" min="0" step="0.1" value="${field.heightMm ?? ''}"></label>
    </div>
    <div class="row">
      <label>Font size (pt)<input data-prop="fontSizePt" type="number" min="1" max="200" value="${field.fontSizePt ?? 12}"></label>
      <label>Font family<input data-prop="fontFamily" value="${escapeHtml(field.fontFamily ?? 'Arial')}"></label>
    </div>
    <div class="row">
      <label>Alignment<select data-prop="align">
        ${['left', 'center', 'right'].map((value) => option(value, value, (field.align ?? 'left') === value)).join('')}
      </select></label>
      <label>Color<input data-prop="color" type="color" value="${field.color ?? '#000000'}"></label>
    </div>
    ${formatControls}
    <label><span><input data-prop="visible" type="checkbox"${field.visible === false ? '' : ' checked'}> Visible</span></label>
    <button id="remove-field" type="button">Remove field</button>`;
}

function updateCanvasScale() {
  if (!template) return;
  const pxPerMm = 96 / 25.4;
  const scale = Math.min(1, Math.max(0.1, (stage.clientWidth - 32) / (template.widthMm * pxPerMm)));
  canvas.style.transform = `scale(${scale})`;
  stage.style.minHeight = `${Math.max(260, template.heightMm * pxPerMm * scale + 40)}px`;
}

function render() {
  if (!template) {
    canvas.replaceChildren();
    canvas.style.width = '100%';
    canvas.style.height = '18rem';
    canvas.style.transform = 'none';
    return;
  }

  const result = validateTemplate(template);
  if (!result.valid) {
    showStatus(result.errors.join('; '), true);
    return;
  }
  let layout;
  try {
    layout = layoutCheque(template, readData());
  } catch (error) {
    showStatus(error.message, true);
    return;
  }
  canvas.style.width = `${layout.widthMm}mm`;
  canvas.style.height = `${layout.heightMm}mm`;
  canvas.style.backgroundImage = layout.backgroundImageDataUrl
    ? `url("${layout.backgroundImageDataUrl}")`
    : 'none';
  canvas.style.backgroundSize = '100% 100%';
  canvas.replaceChildren(...layout.fields.map((field) => {
    const node = document.createElement('span');
    node.dataset.field = field.id;
    node.textContent = field.text;
    node.classList.toggle('selected', field.id === selectedId);
    Object.assign(node.style, {
      left: `${field.leftMm}mm`,
      top: `${field.topMm}mm`,
      width: field.widthMm === undefined ? '' : `${field.widthMm}mm`,
      height: field.heightMm === undefined ? '' : `${field.heightMm}mm`,
      fontSize: `${field.fontSizePt}pt`,
      fontFamily: field.fontFamily ?? 'Arial',
      fontWeight: field.fontWeight,
      color: field.color,
      textAlign: field.align,
    });
    return node;
  }));
  fieldList.innerHTML = `<option value="">None</option>${template.fields.map((field) =>
    `<option value="${escapeHtml(field.id)}"${field.id === selectedId ? ' selected' : ''}>${escapeHtml(field.id)} (${field.kind})</option>`
  ).join('')}`;
  updateCanvasScale();
  showStatus(`${template.fields.length} field(s); ${template.widthMm} × ${template.heightMm} mm`);
}

function ensureTemplateFromDimensions() {
  const widthMm = numeric('width');
  const heightMm = numeric('height');
  if (!widthMm || !heightMm || widthMm < 1 || heightMm < 1) {
    if (!template) render();
    showStatus('Enter measured width and height in millimeters to begin.', true);
    return;
  }
  if (!template) {
    template = createBlankTemplate({
      id: `custom-${Date.now()}`,
      name: 'Measured custom cheque',
      widthMm,
      heightMm,
    });
  } else {
    template.widthMm = widthMm;
    template.heightMm = heightMm;
  }
  render();
}

function updateFieldProperty(property, value) {
  const field = selectedField();
  if (!field) return;
  if (['xMm', 'yMm', 'widthMm', 'heightMm', 'fontSizePt'].includes(property)) {
    field[property] = value === '' ? undefined : Number(value);
  } else if (property === 'visible') {
    field.visible = Boolean(value);
  } else if (property === 'minimumFractionDigits' || property === 'maximumFractionDigits') {
    field.amountFormat ??= {};
    field.amountFormat[property] = Number(value);
  } else if (property === 'amountAffix') {
    const [prefix = '', suffix = ''] = String(value).split('|', 2);
    field.amountFormat = { ...field.amountFormat, prefix, suffix };
  } else {
    field[property] = value;
  }
  render();
}

input('width').addEventListener('change', ensureTemplateFromDimensions);
input('height').addEventListener('change', ensureTemplateFromDimensions);
input('offset-x').addEventListener('input', () => {
  if (template) template.offsetXmm = numeric('offset-x');
  render();
});
input('offset-y').addEventListener('input', () => {
  if (template) template.offsetYmm = numeric('offset-y');
  render();
});
for (const id of ['payee', 'date', 'amount', 'custom-data']) input(id).addEventListener('input', render);

document.querySelector('#add-field').addEventListener('click', () => {
  if (!template) {
    showStatus('Enter measured cheque dimensions first.', true);
    return;
  }
  const kind = input('new-kind').value;
  let id;
  do {
    id = `field-${nextFieldId++}`;
  } while (template.fields.some((field) => field.id === id));
  const dataKey = kind === 'date' ? 'date' : kind === 'amount' || kind === 'amount-in-words' ? 'amount' : 'payee';
  template.fields.push({ id, kind, dataKey, xMm: 0, yMm: 0, fontSizePt: 12 });
  selectedId = id;
  renderFieldEditor();
  render();
  showStatus('New fields start at the top-left; drag and calibrate them against your sample.');
});

fieldList.addEventListener('change', () => {
  selectedId = fieldList.value;
  renderFieldEditor();
  render();
});

editor.addEventListener('input', (event) => {
  const target = event.target;
  if (!target.matches('[data-prop]')) return;
  updateFieldProperty(target.dataset.prop, target.type === 'checkbox' ? target.checked : target.value);
});
editor.addEventListener('change', (event) => {
  const target = event.target;
  if (target.dataset.prop === 'dateFormat' || target.dataset.prop === 'align') {
    updateFieldProperty(target.dataset.prop, target.value);
  }
  renderFieldEditor();
});
editor.addEventListener('click', (event) => {
  if (event.target.id !== 'remove-field' || !template) return;
  template.fields = template.fields.filter((field) => field.id !== selectedId);
  selectedId = '';
  renderFieldEditor();
  render();
});

canvas.addEventListener('pointerdown', (event) => {
  const fieldNode = event.target.closest('[data-field]');
  if (!fieldNode || !template) return;
  selectedId = fieldNode.dataset.field;
  dragging = true;
  canvas.setPointerCapture(event.pointerId);
  renderFieldEditor();
  render();
});
canvas.addEventListener('pointermove', (event) => {
  if (!dragging || !template) return;
  const rect = canvas.getBoundingClientRect();
  const field = selectedField();
  if (!field) return;
  field.xMm = Math.max(0, Math.round((((event.clientX - rect.left) / rect.width * template.widthMm) - (template.offsetXmm ?? 0)) * 10) / 10);
  field.yMm = Math.max(0, Math.round((((event.clientY - rect.top) / rect.height * template.heightMm) - (template.offsetYmm ?? 0)) * 10) / 10);
  renderFieldEditor();
  render();
});
canvas.addEventListener('pointerup', () => { dragging = false; });
canvas.addEventListener('pointercancel', () => { dragging = false; });
window.addEventListener('resize', updateCanvasScale);

input('background').addEventListener('change', (event) => {
  const file = event.target.files?.[0];
  if (!file) return;
  if (!template) {
    showStatus('Enter measured cheque dimensions before uploading a background.', true);
    event.target.value = '';
    return;
  }
  if (file.size > 5 * 1024 * 1024 || !['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
    showStatus('Choose a PNG, JPEG, or WebP image smaller than 5 MB.', true);
    event.target.value = '';
    return;
  }
  const reader = new FileReader();
  reader.addEventListener('load', () => {
    template.backgroundImageDataUrl = String(reader.result);
    try {
      assertValidTemplate(template);
      render();
    } catch (error) {
      template.backgroundImageDataUrl = undefined;
      showStatus(error.message, true);
    }
  });
  reader.readAsDataURL(file);
});

document.querySelector('#save').addEventListener('click', () => {
  if (!template) return showStatus('Create a measured template first.', true);
  try {
    assertValidTemplate(template);
    localStorage.setItem(storageKey, exportTemplate(template));
    showStatus('Template saved in this browser.');
  } catch (error) {
    showStatus(error.message, true);
  }
});

document.querySelector('#export').addEventListener('click', () => {
  if (!template) return showStatus('Create a measured template first.', true);
  try {
    assertValidTemplate(template);
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([exportTemplate(template)], { type: 'application/json' }));
    link.download = `${template.id}.json`;
    link.click();
    URL.revokeObjectURL(link.href);
    showStatus('Template JSON exported.');
  } catch (error) {
    showStatus(error.message, true);
  }
});

document.querySelector('#import-button').addEventListener('click', () => input('import-file').click());
input('import-file').addEventListener('change', async (event) => {
  const file = event.target.files?.[0];
  if (!file) return;
  try {
    template = importTemplate(await file.text());
    input('width').value = template.widthMm;
    input('height').value = template.heightMm;
    input('offset-x').value = template.offsetXmm ?? 0;
    input('offset-y').value = template.offsetYmm ?? 0;
    selectedId = '';
    renderFieldEditor();
    render();
  } catch (error) {
    showStatus(error.message, true);
  }
  event.target.value = '';
});

document.querySelector('#print').addEventListener('click', () => {
  try {
    if (!template) throw new Error('Create a measured template first.');
    printCheque(template, readData());
  } catch (error) {
    showStatus(error.message, true);
  }
});
document.querySelector('#test-print').addEventListener('click', () => {
  try {
    if (!template) throw new Error('Create a measured template first.');
    printCheque(template, { payee: 'CALIBRATION TEST', date: '2026-01-01', amount: 123.45 });
  } catch (error) {
    showStatus(error.message, true);
  }
});
document.querySelector('#download-pdf').addEventListener('click', async () => {
  try {
    if (!template) throw new Error('Create a measured template first.');
    const bytes = await generateChequePdf(template, readData());
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
    link.download = `${template.id}.pdf`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 0);
    showStatus('PDF downloaded at the measured cheque size.');
  } catch (error) {
    showStatus(error.message, true);
  }
});

try {
  const saved = localStorage.getItem(storageKey);
  if (saved) {
    template = importTemplate(saved);
    input('width').value = template.widthMm;
    input('height').value = template.heightMm;
    input('offset-x').value = template.offsetXmm ?? 0;
    input('offset-y').value = template.offsetYmm ?? 0;
  } else {
    showStatus('Enter measured width and height in millimeters to begin.');
  }
} catch (error) {
  showStatus(error.message, true);
}
renderFieldEditor();
render();
