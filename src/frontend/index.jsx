import React, { useEffect, useState } from 'react';
import ForgeReconciler, {
  Box,
  Button,
  CodeBlock,
  DynamicTable,
  Heading,
  Inline,
  Label,
  Link,
  Lozenge,
  SectionMessage,
  Select,
  Spinner,
  Stack,
  Strong,
  Text,
  TextArea,
  Textfield,
  useProductContext,
} from '@forge/react';
import { invoke } from '@forge/bridge';

const DISPOSITION_OPTIONS = [
  { label: 'A — Accepted (Release-ready)', value: 'A' },
  { label: 'J — Estimated / Qualified', value: 'J' },
  { label: 'R — Rejected (Exclude from release)', value: 'R' },
  { label: 'H — Hold (Blocks Q4 release)', value: 'H' },
];

const SEVERITY_APPEARANCE = {
  HIGH: 'removed',
  MEDIUM: 'moved',
  LOW: 'success',
};

const CODE_APPEARANCE = {
  A: 'success',
  J: 'inprogress',
  R: 'removed',
  H: 'moved',
};

function IssueReviewPanel() {
  const [data, setData] = useState(null);
  const [selectedObsId, setSelectedObsId] = useState(undefined);
  const [code, setCode] = useState('H');
  const [rationale, setRationale] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [savedNotice, setSavedNotice] = useState(null);
  const [driftInput, setDriftInput] = useState('');
  const [savingDrift, setSavingDrift] = useState(false);

  const loadObservation = async (obsId) => {
    setLoading(true);
    setError(null);
    try {
      const res = await invoke('getIssueObservation', { observationId: obsId });
      setData(res);
      setSelectedObsId(res.observation.observationId);
    } catch (err) {
      setError(err.message || 'Failed to load observation.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadObservation(undefined);
  }, []);

  const handleSubmit = async () => {
    if (!rationale.trim()) {
      setError('A scientific rationale is required before recording a disposition.');
      return;
    }
    setSubmitting(true);
    setError(null);
    setSavedNotice(
  `Recorded disposition ${res.event.code} (${res.event.eventId})${
    res.jiraSynced ? ' — synced comment & label to Jira.' : '.'
  }`
);
    try {
      const res = await invoke('submitDisposition', {
        observationId: data.observation.observationId,
        code,
        rationale,
        sopTitle: data.sop?.status === 'FOUND' ? data.sop.title : undefined,
        sopVersion: data.sop?.status === 'FOUND' ? data.sop.version : undefined,
      });
      setData((prev) => ({
        ...prev,
        latestDecision: res.event,
        history: res.history,
      }));
      setRationale('');
      setSavedNotice(
  `Recorded disposition ${res.event.code} (${res.event.eventId})${
    res.jiraSynced ? ' — synced comment & label to Jira.' : '.'
  }`
);
    } catch (err) {
      setError(err.message || 'Failed to save disposition.');
    } finally {
      setSubmitting(false);
    }
  };
const handleRecordDrift = async () => {
  const numeric = parseFloat(driftInput);
  if (Number.isNaN(numeric)) {
    setError('Enter a valid numeric lab drift value (e.g., 0.06).');
    return;
  }
  setSavingDrift(true);
  setError(null);
  try {
    const res = await invoke('recordDriftCheck', {
      observationId: data.observation.observationId,
      measuredDrift: numeric,
    });
    setData((prev) => ({
      ...prev,
      observation: res.observation,
      assessment: res.assessment,
    }));
    setDriftInput('');
    setSavedNotice(`Lab post-check recorded: ${numeric} ${res.observation.sensor.driftUnit} drift.`);
  } catch (err) {
    setError(err.message || 'Failed to record lab drift check.');
  } finally {
    setSavingDrift(false);
  }
};

  if (loading && !data) {
    return (
      <Inline space="space.100" alignBlock="center">
        <Spinner size="small" />
        <Text>Loading Narragansett Bay telemetry...</Text>
      </Inline>
    );
  }

  if (!data) {
    return (
      <SectionMessage appearance="error" title="Unable to load observation">
        <Text>{error || 'Unknown error'}</Text>
      </SectionMessage>
    );
  }

  const { observation: obs, assessment, history, latestDecision, sop, allObservations } = data;
  const obsOptions = allObservations.map((o) => ({
    label: `${o.observationId} — ${o.stationName} (${o.value} ${o.unit})`,
    value: o.observationId,
  }));

  return (
    <Stack space="space.200">
      <Inline spread="space-between" alignBlock="center">
        <Heading as="h3">Estuarine QA/QC Review — {obs.observationId}</Heading>
        <Inline space="space.100">
          <Lozenge appearance={SEVERITY_APPEARANCE[assessment.severity]}>
            {assessment.severity} ANOMALY
          </Lozenge>
          <Lozenge appearance={latestDecision ? CODE_APPEARANCE[latestDecision.code] : 'default'}>
            {latestDecision ? `STATUS: ${latestDecision.code}` : 'PENDING REVIEW'}
          </Lozenge>
        </Inline>
      </Inline>

      <Box>
        <Label labelFor="obs-select">Switch Observation (Narragansett Bay Q4 Seed)</Label>
        <Select
          inputId="obs-select"
          options={obsOptions}
          value={obsOptions.find((o) => o.value === selectedObsId)}
          onChange={(opt) => loadObservation(opt.value)}
        />
      </Box>

      {/* Immutable Raw Observation */}
      <SectionMessage appearance="information" title="Immutable Raw Observation">
        <Stack space="space.050">
          <Text>
            <Strong>Station:</Strong> {obs.stationName} ({obs.depthMeters}m depth)
          </Text>
          <Text>
            <Strong>Reading:</Strong> {obs.value} {obs.unit} ({obs.parameter}) at {obs.recordedAtIso}
          </Text>
          <Text>
            <Strong>Collector:</Strong> {obs.collector}
          </Text>
          <Text>
            <Strong>Field Note:</Strong> {obs.fieldNote}
          </Text>
        </Stack>
      </SectionMessage>

      {/* Automated Anomaly Context */}
      <SectionMessage
        appearance={assessment.severity === 'HIGH' ? 'error' : 'warning'}
        title="Automated Anomaly & Sensor Context"
      >
        <Stack space="space.050">
          <Text>
            <Strong>Sensor:</Strong> {obs.sensor.model} ({obs.sensor.sensorId})
          </Text>
          <Text>
            <Strong>Calibration Age:</Strong> {obs.sensor.daysSinceCalibration} days (interval:{' '}
            {obs.sensor.calibrationIntervalDays}d) | <Strong>Measured Drift:</Strong>{' '}
            {obs.sensor.lastMeasuredDrift !== null
              ? `${obs.sensor.lastMeasuredDrift} ${obs.sensor.driftUnit}`
              : 'Unverified (pending lab post-check)'}
          </Text>
          <Text>
            <Strong>Q4 Reference Baseline:</Strong>{' '}
            {assessment.insufficientReferenceEvidence
              ? `Insufficient evidence (n=${assessment.baseline?.sampleCount ?? 0})`
              : `Mean ${assessment.baseline.mean} ± ${assessment.baseline.stdDev} ${obs.unit} (n=${assessment.baseline.sampleCount}, Z=${assessment.zScore})`}
          </Text>
          {assessment.flags.map((flag, i) => (
            <Text key={i}>• {flag}</Text>
          ))}
          {obs.sensor.lastMeasuredDrift === null && (
  <Inline space="space.100" alignBlock="center">
    <Textfield
      placeholder={`Lab drift (${obs.sensor.driftUnit}), e.g. 0.06`}
      value={driftInput}
      onChange={(e) => setDriftInput(e.target.value)}
    />
    <Button onClick={handleRecordDrift} isDisabled={savingDrift}>
      {savingDrift ? 'Saving...' : 'Log Lab Post-Check'}
    </Button>
  </Inline>
)}
        </Stack>
      </SectionMessage>

      {/* Confluence SOP Bridge */}
      <Box padding="space.100">
        <Text>
          <Strong>Applicable Confluence SOP:</Strong>{' '}
          {sop?.status === 'FOUND' ? (
            <>
              <Link href={sop.url}>{sop.title}</Link> (v{sop.version})
            </>
          ) : (
            sop?.message || 'No matching SOP found.'
          )}
        </Text>
      </Box>

      {/* QA/QC Disposition Form */}
      <Stack space="space.100">
        <Heading as="h4">Record QA/QC Disposition (Append-Only)</Heading>
        {error && (
          <SectionMessage appearance="error" title="Validation Error">
            <Text>{error}</Text>
          </SectionMessage>
        )}
        {savedNotice && (
          <SectionMessage appearance="success" title="Audit Event Saved">
            <Text>{savedNotice}</Text>
          </SectionMessage>
        )}
        <Label labelFor="disp-code">Qualifier Code</Label>
        <Select
          inputId="disp-code"
          options={DISPOSITION_OPTIONS}
          value={DISPOSITION_OPTIONS.find((o) => o.value === code)}
          onChange={(opt) => setCode(opt.value)}
        />
        <Label labelFor="disp-rationale">Scientific Rationale</Label>
        <TextArea
          id="disp-rationale"
          placeholder="Cite baseline, sensor calibration status, field note, or SOP..."
          value={rationale}
          onChange={(e) => setRationale(e.target.value)}
        />
        <Inline>
          <Button appearance="primary" onClick={handleSubmit} isDisabled={submitting}>
            {submitting ? 'Saving...' : 'Commit Disposition'}
          </Button>
        </Inline>
      </Stack>

      {/* Immutable Audit Trail */}
      <Stack space="space.100">
        <Heading as="h4">Audit Trail ({history.length})</Heading>
        {history.length === 0 ? (
          <Text>No dispositions recorded yet for this observation.</Text>
        ) : (
          history
            .slice()
            .reverse()
            .map((evt) => (
              <Box key={evt.eventId} padding="space.100">
                <Inline space="space.100" alignBlock="center">
                  <Lozenge appearance={CODE_APPEARANCE[evt.code]}>{evt.code}</Lozenge>
                  <Text>
                    <Strong>{evt.reviewerName}</Strong> ({evt.timestampIso})
                  </Text>
                </Inline>
                <Text>{evt.rationale}</Text>
                {evt.sopTitle && (
                  <Text>
                    SOP cited: {evt.sopTitle} (v{evt.sopVersion})
                  </Text>
                )}
              </Box>
            ))
        )}
      </Stack>
    </Stack>
  );
}

function buildEvidenceCsv(items) {
  const headers = [
    'observationId',
    'stationId',
    'stationName',
    'depthMeters',
    'recordedAtIso',
    'parameter',
    'value',
    'unit',
    'sensorId',
    'daysSinceCalibration',
    'calibrationIntervalDays',
    'lastMeasuredDrift',
    'zScore',
    'severity',
    'disposition',
    'rationale',
    'reviewerName',
    'sopTitle',
    'sopVersion',
    'decisionTimestampIso',
  ];

  const escape = (val) => {
    if (val === null || val === undefined) return '';
    const str = String(val);
    return /[",\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
  };

  const rows = items.map(({ observation: obs, assessment, latestDecision }) =>
    [
      obs.observationId,
      obs.stationId,
      obs.stationName,
      obs.depthMeters,
      obs.recordedAtIso,
      obs.parameter,
      obs.value,
      obs.unit,
      obs.sensor.sensorId,
      obs.sensor.daysSinceCalibration,
      obs.sensor.calibrationIntervalDays,
      obs.sensor.lastMeasuredDrift ?? 'UNVERIFIED',
      assessment.zScore ?? 'INSUFFICIENT_BASELINE',
      assessment.severity,
      latestDecision?.code ?? 'PENDING',
      latestDecision?.rationale ?? '',
      latestDecision?.reviewerName ?? '',
      latestDecision?.sopTitle ?? '',
      latestDecision?.sopVersion ?? '',
      latestDecision?.timestampIso ?? '',
    ]
      .map(escape)
      .join(',')
  );

  return [headers.join(','), ...rows].join('\n');
}

function ProjectQueuePage() {
  const [queue, setQueue] = useState(null);
  const [filter, setFilter] = useState('ALL');
  const [exportFormat, setExportFormat] = useState(null); // null | 'CSV' | 'JSON'

  const loadQueue = async () => {
    const res = await invoke('getQueueData');
    setQueue(res);
  };

  useEffect(() => {
    loadQueue();
  }, []);

  if (!queue) {
    return (
      <Inline space="space.100" alignBlock="center">
        <Spinner size="medium" />
        <Text>Loading Narragansett Bay QA/QC Queue...</Text>
      </Inline>
    );
  }

  const filtered = queue.items.filter((item) => {
    const code = item.latestDecision?.code;
    if (filter === 'BLOCKERS') return !code || code === 'H';
    if (filter === 'REVIEWED') return code && code !== 'H';
    return true;
  });

  const blockersCount = queue.items.filter(
    (i) => !i.latestDecision || i.latestDecision.code === 'H'
  ).length;

  const head = {
    cells: [
      { key: 'id', content: 'Observation ID' },
      { key: 'station', content: 'Station' },
      { key: 'reading', content: 'Reading' },
      { key: 'severity', content: 'Severity' },
      { key: 'status', content: 'Disposition' },
      { key: 'reviewer', content: 'Latest Reviewer' },
    ],
  };

  const rows = filtered.map(({ observation: obs, assessment, latestDecision }) => ({
    key: obs.observationId,
    cells: [
      { key: 'id', content: <Strong>{obs.observationId}</Strong> },
      { key: 'station', content: obs.stationName },
      { key: 'reading', content: `${obs.value} ${obs.unit} (${obs.parameter})` },
      {
        key: 'severity',
        content: (
          <Lozenge appearance={SEVERITY_APPEARANCE[assessment.severity]}>
            {assessment.severity}
          </Lozenge>
        ),
      },
      {
        key: 'status',
        content: (
          <Lozenge appearance={latestDecision ? CODE_APPEARANCE[latestDecision.code] : 'default'}>
            {latestDecision ? latestDecision.code : 'PENDING'}
          </Lozenge>
        ),
      },
      {
        key: 'reviewer',
        content: latestDecision ? latestDecision.reviewerName : '—',
      },
    ],
  }));

  const exportText =
    exportFormat === 'CSV'
      ? buildEvidenceCsv(filtered)
      : exportFormat === 'JSON'
      ? JSON.stringify(
          {
            program: 'Narragansett Bay Estuarine Monitoring — Q4 2026',
            exportedAtIso: new Date().toISOString(),
            filter,
            recordCount: filtered.length,
            records: filtered,
          },
          null,
          2
        )
      : '';

  return (
    <Stack space="space.200">
      <Heading as="h2">Narragansett Bay Estuarine QA/QC Queue (Q4 2026)</Heading>

      <Inline space="space.150" alignBlock="center" shouldWrap>
        <Lozenge appearance={blockersCount > 0 ? 'removed' : 'success'}>
          {blockersCount > 0 ? `${blockersCount} RELEASE BLOCKERS` : 'READY FOR RELEASE'}
        </Lozenge>
        <Text>Total Audit Events: {queue.totalEvents}</Text>
        <Button onClick={() => setFilter('ALL')} appearance={filter === 'ALL' ? 'primary' : 'default'}>
          All ({queue.items.length})
        </Button>
        <Button
          onClick={() => setFilter('BLOCKERS')}
          appearance={filter === 'BLOCKERS' ? 'primary' : 'default'}
        >
          Blockers ({blockersCount})
        </Button>
        <Button
          onClick={() => setFilter('REVIEWED')}
          appearance={filter === 'REVIEWED' ? 'primary' : 'default'}
        >
          Cleared ({queue.items.length - blockersCount})
        </Button>
        <Button
          appearance={exportFormat === 'CSV' ? 'primary' : 'default'}
          onClick={() => setExportFormat((v) => (v === 'CSV' ? null : 'CSV'))}
        >
          {exportFormat === 'CSV' ? 'Hide CSV' : 'Preview CSV'}
        </Button>
        <Button
          appearance={exportFormat === 'JSON' ? 'primary' : 'default'}
          onClick={() => setExportFormat((v) => (v === 'JSON' ? null : 'JSON'))}
        >
          {exportFormat === 'JSON' ? 'Hide JSON' : 'Preview JSON'}
        </Button>
      </Inline>

      <DynamicTable head={head} rows={rows} emptyView="No observations match this filter." />

      {exportFormat && (
        <Stack space="space.100">
          <Heading as="h4">Audit-Ready Evidence Packet ({exportFormat})</Heading>
          <CodeBlock
            language={exportFormat === 'JSON' ? 'json' : 'text'}
            text={exportText}
            showLineNumbers={false}
          />
        </Stack>
      )}
    </Stack>
  );
}

const App = () => {
  const context = useProductContext();
  if (!context) {
    return <Spinner size="small" />;
  }
  const isProjectPage = context?.extension?.type === 'jira:projectPage';
  return isProjectPage ? <ProjectQueuePage /> : <IssueReviewPanel />;
};

ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);