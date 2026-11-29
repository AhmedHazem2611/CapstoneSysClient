export const REPORT_COLUMNS = [
  ['teamName', 'Team'], ['className', 'Class'], ['gradeName', 'Grade'],
  ['actualTasks', 'Actual tasks'], ['submittedTasks', 'Submitted'],
  ['notSubmittedTasks', 'Not submitted'], ['rejectedTasks', 'Rejected'],
  ['submissionPercentage', 'Submission %'],
];
export const ENGINEER_REPORT_COLUMNS = [
  ['engineerName', 'Engineer'], ['className', 'Class'], ['gradeName', 'Grade'],
  ['engineerCreatedTasks', 'Created by\nEngineer'], ['capstoneLeadCreatedTasks', 'Created by\nCapstone Lead'],
  ['totalTasks', 'Total\nTasks'], ['totalTeams', 'Total\nTeams'],
  ['expectedSubmissions', 'Expected\nSubmissions'], ['submittedTasks', 'Submitted by\nStudent'],
  ['notSubmittedTasks', 'Not\nSubmitted'],
  ['approvedTasks', 'Approved by\nEngineer'], ['rejectedTasks', 'Rejected'],
  ['approvalPercentage', 'Approved Rate\nby Engineer'],
];
export const LOGO_URL = `${import.meta.env.BASE_URL}1732864917491%20(1).png`;
export function buildReportPages(rows) {
  const grades = new Map();
  rows.forEach(row => {
    const key = `${row.gradeId}:${row.gradeName}`;
    if (!grades.has(key)) grades.set(key, []);
    grades.get(key).push(row);
  });
  return [...grades.values()];
}

export function safeFileName(value) {
  return [...String(value || 'grade')]
    .map(character => character.charCodeAt(0) < 32 || '<>:"/\\|?*'.includes(character) ? '-' : character)
    .join('').replace(/\s+/g, '-').slice(0, 80);
}

export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function displayValue(row, key) {
  return key.endsWith('Percentage')
    ? row[key] == null ? '—' : `${row[key].toFixed(2)}%`
    : row[key];
}

export async function createReportImage(rows, request, page, generatedAt) {
  const logo = new Image();
  logo.src = LOGO_URL;
  await logo.decode();
  await document.fonts.ready;
  const engineerReport = request.reportType === 'engineers';
  const columnDefinitions = engineerReport ? ENGINEER_REPORT_COLUMNS : REPORT_COLUMNS;
  const columns = columnDefinitions.filter(([key]) => request.columns.includes(key));
  const pages = buildReportPages(rows);
  const slice = pages[page] || [];
  const gradeName = slice[0]?.gradeName || 'No grade';
  const width = 1440;
  const height = 440 + slice.length * 60;
  const canvas = document.createElement('canvas');
  canvas.width = width * 2;
  canvas.height = height * 2;
  const ctx = canvas.getContext('2d');
  ctx.scale(2, 2);
  ctx.fillStyle = '#f5f6f8';
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = '#ac1731';
  ctx.fillRect(0, 0, width, 10);
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 10, width, 195);
  const ratio = Math.min(170 / logo.width, 72 / logo.height);
  ctx.drawImage(logo, 48, 43, logo.width * ratio, logo.height * ratio);
  function text(value, x, y, size = 16, color = '#253044', bold = false) {
    ctx.fillStyle = color;
    ctx.font = `${bold ? '600' : '400'} ${size}px Arial, sans-serif`;
    ctx.fillText(String(value), x, y);
  }
  text(engineerReport ? 'CAPSTONE / ENGINEER FOLLOW-UP' : 'CAPSTONE / TEAM PERFORMANCE', 255, 61, 13, '#ac1731', true);
  text(engineerReport ? 'Engineer follow-up report' : 'Team submission report', 255, 105, 34, '#172332', true);
  text(`Tasks created ${request.startDate} — ${request.endDate || 'present'}`, 255, 140, 16, '#64748b');
  text(`Generated ${new Date(generatedAt).toLocaleString()}`, 48, 181, 13, '#64748b');
  text(`${gradeName} · Page ${page + 1} / ${pages.length}`, 1040, 181, 13, '#64748b');
  const total = slice.reduce((sum, r) => sum + (r.actualTasks || 0), 0);
  const submitted = slice.reduce((sum, r) => sum + r.submittedTasks, 0);
  const taskIds = slice.flatMap(row => row.taskIds || row.TaskIds || []);
  const totalTasks = taskIds.length ? new Set(taskIds).size : slice.reduce((sum, row) => sum + (row.actualTasks || 0), 0);
  const engineerCreated = slice.reduce((sum, row) => sum + (row.engineerCreatedTasks || 0), 0);
  const approved = slice.reduce((sum, row) => sum + (row.approvedTasks || 0), 0);
  const metrics = engineerReport
    ? [[`${gradeName.toUpperCase()} ENGINEERS`, slice.length], ['CREATED BY ENGINEERS', engineerCreated], ['SUBMITTED BY STUDENTS', submitted], ['APPROVED BY ENGINEERS', approved]]
    : [[`${gradeName.toUpperCase()} TEAMS`, slice.length], ['TOTAL TASKS', totalTasks], ['SUBMITTED ASSIGNMENTS', submitted], ['SUBMISSION RATE', total ? `${(submitted * 100 / total).toFixed(2)}%` : '—']];
  metrics.forEach(([label, value], i) => {
    text(label, 48 + i * 346, 244, 12, '#64748b', true);
    text(value, 48 + i * 346, 282, 29, i === 3 ? '#ac1731' : '#172332', true);
  });
  const weights = columns.map(([key]) => key === 'teamName' || key === 'engineerName' ? 2 : key === 'gradeName' ? 1.4 : 1.2);
  const unit = 1344 / weights.reduce((sum, w) => sum + w, 0);
  ctx.fillStyle = '#172332';
  ctx.fillRect(48, 316, 1344, 48);
  let x = 48;
  columns.forEach(([, label], i) => {
    const lines = label.split('\n');
    lines.forEach((line, lineIndex) => text(line, x + 8, lines.length > 1 ? 337 + lineIndex * 16 : 346, 12, '#fff', true));
    x += weights[i] * unit;
  });
  slice.forEach((row, r) => {
    const y = 364 + r * 60;
    ctx.fillStyle = r % 2 ? '#edf0f4' : '#fff';
    ctx.fillRect(48, y, 1344, 60);
    let colX = 48;
    columns.forEach(([key], i) => {
      const value = String(displayValue(row, key));
      const available = weights[i] * unit - 24;
      if (engineerReport && key === 'approvalPercentage') {
        text(value, colX + 12, y + 27, 15, '#ac1731', true);
        text(`${row.approvedTasks || 0}/${row.submittedTasks || 0}`, colX + 12, y + 47, 11, '#64748b');
        colX += weights[i] * unit;
        return;
      }
      // Fit long team/grade names in two lines without overflowing another cell.
      ctx.font = '400 15px Arial, sans-serif';
      const lines = [''];
      for (const char of value) {
        if (ctx.measureText(lines[lines.length - 1] + char).width > available && lines.length < 2) lines.push('');
        lines[lines.length - 1] += char;
      }
      if (ctx.measureText(lines[lines.length - 1]).width > available) {
        let last = lines[lines.length - 1];
        while (last.length && ctx.measureText(`${last}…`).width > available) last = last.slice(0, -1);
        lines[lines.length - 1] = `${last}…`;
      }
      lines.forEach((line, l) => text(line, colX + 12, y + (lines.length > 1 ? 24 : 36) + l * 20, 15, key.endsWith('Percentage') ? '#ac1731' : '#253044'));
      colX += weights[i] * unit;
    });
  });
  text(engineerReport
    ? 'Expected counts applicable team-task pairs. Submitted = awaiting review + approved. Approved Rate = Approved / Submitted.'
    : 'Total tasks counts each task once in the selected grade, class, and team scope. — = no assigned tasks.', 48, height - 34, 13, '#64748b');
  return new Promise((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('Could not create image')), 'image/png'));
}

function crc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function writeNumber(view, offset, value, bytes) {
  if (bytes === 2) view.setUint16(offset, value, true);
  else view.setUint32(offset, value, true);
}

// Builds a standards-compliant, uncompressed ZIP without another dependency.
export async function createPngZip(files) {
  const encoder = new TextEncoder();
  const prepared = await Promise.all(files.map(async file => ({ name: encoder.encode(file.name), bytes: new Uint8Array(await file.blob.arrayBuffer()) })));
  const locals = [], centrals = [];
  let offset = 0;
  for (const file of prepared) {
    const crc = crc32(file.bytes);
    const local = new Uint8Array(30 + file.name.length + file.bytes.length);
    const lv = new DataView(local.buffer);
    writeNumber(lv, 0, 0x04034b50, 4); writeNumber(lv, 4, 20, 2); writeNumber(lv, 6, 0, 2); writeNumber(lv, 8, 0, 2);
    writeNumber(lv, 10, 0, 2); writeNumber(lv, 12, 0, 2); writeNumber(lv, 14, crc, 4); writeNumber(lv, 18, file.bytes.length, 4);
    writeNumber(lv, 22, file.bytes.length, 4); writeNumber(lv, 26, file.name.length, 2); writeNumber(lv, 28, 0, 2);
    local.set(file.name, 30); local.set(file.bytes, 30 + file.name.length); locals.push(local);

    const central = new Uint8Array(46 + file.name.length);
    const cv = new DataView(central.buffer);
    writeNumber(cv, 0, 0x02014b50, 4); writeNumber(cv, 4, 20, 2); writeNumber(cv, 6, 20, 2); writeNumber(cv, 8, 0, 2);
    writeNumber(cv, 10, 0, 2); writeNumber(cv, 12, 0, 2); writeNumber(cv, 14, 0, 2); writeNumber(cv, 16, crc, 4);
    writeNumber(cv, 20, file.bytes.length, 4); writeNumber(cv, 24, file.bytes.length, 4); writeNumber(cv, 28, file.name.length, 2);
    writeNumber(cv, 30, 0, 2); writeNumber(cv, 32, 0, 2); writeNumber(cv, 34, 0, 2); writeNumber(cv, 36, 0, 2);
    writeNumber(cv, 38, 0, 4); writeNumber(cv, 42, offset, 4); central.set(file.name, 46); centrals.push(central);
    offset += local.length;
  }
  const centralSize = centrals.reduce((sum, part) => sum + part.length, 0);
  const end = new Uint8Array(22);
  const ev = new DataView(end.buffer);
  writeNumber(ev, 0, 0x06054b50, 4); writeNumber(ev, 4, 0, 2); writeNumber(ev, 6, 0, 2);
  writeNumber(ev, 8, prepared.length, 2); writeNumber(ev, 10, prepared.length, 2); writeNumber(ev, 12, centralSize, 4);
  writeNumber(ev, 16, offset, 4); writeNumber(ev, 20, 0, 2);
  return new Blob([...locals, ...centrals, end], { type: 'application/zip' });
}
