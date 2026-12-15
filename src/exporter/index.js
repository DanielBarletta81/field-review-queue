import { invoke } from '@forge/bridge';

let queueData = null;
let currentFilter = 'ALL';
let lastExportMsg = '';

function buildEvidenceCsv(items) {
  const headers = [
    'observationId', 'stationId', 'stationName', 'depthMeters',
    'recordedAtIso', 'parameter', 'value', 'unit', 'sensorId',
    'daysSinceCalibration', 'calibrationIntervalDays', 'lastMeasuredDrift',
    'zScore', 'severity', 'disposition', 'rationale',
    'reviewerName', 'sopTitle', 'sopVersion', 'decisionTimestampIso',
  ];

  const escape = (val) => {
    if (val === null || val === undefined) return '';
    const str = String(val);
    return /[",\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
  };

  const rows = items.map(({ observation: obs, assessment, latestDecision }) =>
    [
      obs.observationId, obs.stationId, obs.stationName, obs.depthMeters,
      obs.recordedAtIso, obs.parameter, obs.value, obs.unit, obs.sensor.sensorId,
      obs.sensor.daysSinceCalibration, obs.sensor.calibrationIntervalDays,
      obs.sensor.lastMeasuredDrift ?? 'UNVERIFIED',
      assessment.zScore ?? 'INSUFFICIENT_BASELINE', assessment.severity,
      latestDecision?.code ?? 'PENDING', latestDecision?.rationale ?? '',
      latestDecision?.reviewerName ?? '', latestDecision?.sopTitle ?? '',
      latestDecision?.sopVersion ?? '', latestDecision?.timestampIso ?? '',
    ].map(escape).join(',')
  );

  return [headers.join(','), ...rows].join('\n');
}

function triggerDownload(content, filename, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function getFilteredItems() {
  return queueData.items.filter((item) => {
    const code = item.latestDecision?.code;
    if (currentFilter === 'BLOCKERS') return !code || code === 'H';
    if (currentFilter === 'REVIEWED') return code && code !== 'H';
    return true;
  });
}

function severityClass(sev) {
  if (sev === 'HIGH') return 'badge-red';
  if (sev === 'MEDIUM') return 'badge-yellow';
  return 'badge-green';
}

function codeClass(code) {
  if (code === 'A') return 'badge-green';
  if (code === 'J') return 'badge-blue';
  if (code === 'R') return 'badge-red';
  if (code === 'H') return 'badge-yellow';
  return 'badge-gray';
}
function renderBaselineBar(obs, assessment) {
  if (assessment.insufficientReferenceEvidence || !assessment.baseline) {
    const n = assessment.baseline?.sampleCount ?? 0;
    return `
      <div class="baseline-cell">
        <span class="badge badge-yellow">Sparse baseline (n=${n})</span>
        <div class="range-labels"><span>Min 5 samples req.</span></div>
      </div>
    `;
  }

  const { minObserved, maxObserved, mean } = assessment.baseline;
  const span = maxObserved - minObserved || 1;
  // Pad visual axis by 35% on each side so outliers visibly sit outside the blue normal band
  const axisMin = minObserved - span * 0.35;
  const axisMax = maxObserved + span * 0.35;
  const toPct = (v) => Math.max(2, Math.min(98, ((v - axisMin) / (axisMax - axisMin)) * 100));

  const bandLeft = toPct(minObserved);
  const bandWidth = Math.max(4, toPct(maxObserved) - bandLeft);
  const meanLeft = toPct(mean);
  const valLeft = toPct(obs.value);
  const dotCls =
    assessment.severity === 'HIGH'
      ? 'dot-high'
      : assessment.severity === 'MEDIUM'
      ? 'dot-medium'
      : 'dot-low';

  return `
    <div class="baseline-cell">
      <div class="range-track" title="Observed: ${obs.value} ${obs.unit} | Q4 Mean: ${mean} | Range: ${minObserved}–${maxObserved}">
        <div class="range-band" style="left:${bandLeft}%;width:${bandWidth}%;"></div>
        <div class="range-mean" style="left:${meanLeft}%;"></div>
        <div class="range-dot ${dotCls}" style="left:${valLeft}%;"></div>
      </div>
      <div class="range-labels">
        <span>${minObserved}–${maxObserved} ${obs.unit}</span>
        <span>Z = ${assessment.zScore}</span>
      </div>
    </div>
  `;
}

function render() {
  const root = document.getElementById('root');
  if (!queueData) return;

  const filtered = getFilteredItems();
  const blockersCount = queueData.items.filter(
    (i) => !i.latestDecision || i.latestDecision.code === 'H'
  ).length;
  const clearedCount = queueData.items.length - blockersCount;

  root.innerHTML = `
    <h1>Narragansett Bay Estuarine QA/QC Queue (Q4 2026)</h1>
    <div class="toolbar">
      <span class="badge ${blockersCount > 0 ? 'badge-red' : 'badge-green'}">
        ${blockersCount > 0 ? `${blockersCount} RELEASE BLOCKERS` : 'READY FOR RELEASE'}
      </span>
      <span class="meta">Total Audit Events: ${queueData.totalEvents}</span>
      <button id="btn-all" class="${currentFilter === 'ALL' ? 'primary' : ''}">All (${queueData.items.length})</button>
      <button id="btn-blockers" class="${currentFilter === 'BLOCKERS' ? 'primary' : ''}">Blockers (${blockersCount})</button>
      <button id="btn-cleared" class="${currentFilter === 'REVIEWED' ? 'primary' : ''}">Cleared (${clearedCount})</button>
      <button id="btn-csv" class="download">Download CSV</button>
      <button id="btn-json" class="download">Download JSON</button>
    </div>
    <table>
      <thead>
        <tr>
          <th>Observation ID</th>
          <th>Station</th>
          <th>Reading</th>
          <th>Q4 Baseline Context</th>
          <th>Severity</th>
          <th>Disposition</th>
          <th>Latest Reviewer</th>
        </tr>
      </thead>
      <tbody>
        ${filtered.map(({ observation: obs, assessment, latestDecision }) => `
          <tr>
            <td><strong>${obs.observationId}</strong></td>
            <td>${obs.stationName}</td>
            <td>${obs.value} ${obs.unit} (${obs.parameter})</td>
            <td><span class="badge ${severityClass(assessment.severity)}">${assessment.severity}</span></td>
            <td>${renderBaselineBar(obs, assessment)}</td>
            <td><span class="badge ${codeClass(latestDecision?.code)}">${latestDecision ? latestDecision.code : 'PENDING'}</span></td>
            <td>${latestDecision ? latestDecision.reviewerName : '—'}</td>
          </tr>
        `).join('')}
      </tbody>
    </table>
    ${lastExportMsg ? `<p class="notice">${lastExportMsg}</p>` : ''}
  `;

  document.getElementById('btn-all').addEventListener('click', () => { currentFilter = 'ALL'; render(); });
  document.getElementById('btn-blockers').addEventListener('click', () => { currentFilter = 'BLOCKERS'; render(); });
  document.getElementById('btn-cleared').addEventListener('click', () => { currentFilter = 'REVIEWED'; render(); });

  document.getElementById('btn-csv').addEventListener('click', () => {
    const stamp = new Date().toISOString().slice(0, 10);
    const filename = `narragansett-bay-qa-evidence-${stamp}.csv`;
    triggerDownload(buildEvidenceCsv(filtered), filename, 'text/csv;charset=utf-8;');
    lastExportMsg = `Downloaded ${filename} (${filtered.length} records).`;
    render();
  });

  document.getElementById('btn-json').addEventListener('click', () => {
    const stamp = new Date().toISOString().slice(0, 10);
    const filename = `narragansett-bay-qa-evidence-${stamp}.json`;
    const payload = JSON.stringify(
      {
        program: 'Narragansett Bay Estuarine Monitoring — Q4 2026',
        exportedAtIso: new Date().toISOString(),
        filter: currentFilter,
        recordCount: filtered.length,
        records: filtered,
      },
      null,
      2
    );
    triggerDownload(payload, filename, 'application/json');
    lastExportMsg = `Downloaded ${filename} (${filtered.length} records).`;
    render();
  });
}

async function init() {
  try {
    queueData = await invoke('getQueueData');
    render();
  } catch (err) {
    document.getElementById('root').innerHTML = `<p>Error loading queue: ${err.message}</p>`;
  }
}

init();