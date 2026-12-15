import Resolver from '@forge/resolver';
import api, { route } from '@forge/api';
import { kvs } from '@forge/kvs';
import { SEED_OBSERVATIONS } from '../data/narragansettSeed';
import { evaluateObservation } from '../services/qaEngine';
import { DispositionCode, DispositionEvent } from '../types';

const resolver = new Resolver();
const EVENTS_KEY = 'qa-disposition-events-v1';
const BINDINGS_KEY = 'issue-obs-bindings-v1';
const DRIFT_KEY = 'lab-drift-checks-v1';

interface DriftCheckRecord {
  measuredDrift: number;
  checkedBy: string;
  checkedAtIso: string;
}

const QA_LABELS: Record<DispositionCode, string> = {
  A: 'qa-accepted',
  J: 'qa-estimated',
  R: 'qa-rejected',
  H: 'qa-hold',
};

export async function getAllEvents(): Promise<DispositionEvent[]> {
  const events = (await kvs.get(EVENTS_KEY)) as DispositionEvent[] | undefined;
  return Array.isArray(events) ? events : [];
}

async function getBindings(): Promise<Record<string, string>> {
  const bindings = (await kvs.get(BINDINGS_KEY)) as Record<string, string> | undefined;
  return bindings && typeof bindings === 'object' ? bindings : {};
}

async function getDriftChecks(): Promise<Record<string, DriftCheckRecord>> {
  const checks = (await kvs.get(DRIFT_KEY)) as Record<string, DriftCheckRecord> | undefined;
  return checks && typeof checks === 'object' ? checks : {};
}

function withDriftOverride(
  obs: (typeof SEED_OBSERVATIONS)[number],
  checks: Record<string, DriftCheckRecord>
) {
  const override = checks[obs.observationId];
  if (!override) return obs;
  return {
    ...obs,
    sensor: {
      ...obs.sensor,
      lastMeasuredDrift: override.measuredDrift,
    },
  };
}

async function resolveDefaultObservationForIssue(issueKey: string): Promise<string> {
  try {
    const res = await api
      .asUser()
      .requestJira(route`/rest/api/3/issue/${issueKey}?fields=summary`);
    if (res.ok) {
      const issue = await res.json();
      const summary = String(issue?.fields?.summary ?? '').toLowerCase();
      if (summary.includes('quonset') || summary.includes('salinity')) return 'NB-2026-Q4-0112';
      if (summary.includes('prudence') || summary.includes('temp')) return 'NB-2026-Q4-0118';
      if (summary.includes('greenwich') || summary.includes('apponaug')) return 'NB-2026-Q4-0125';
      if (summary.includes('conimicut') || summary.includes('hypoxia')) return 'NB-2026-Q4-0104';
    }
  } catch {
    // Fall back to default seed observation
  }
  return SEED_OBSERVATIONS[0].observationId;
}

async function fetchMatchingSop(keyword: string) {
  try {
    const cql = `type = "page" AND (title ~ "${keyword}" OR text ~ "${keyword}")`;
    const res = await api
      .asUser()
      .requestConfluence(route`/wiki/rest/api/content/search?cql=${cql}&limit=1&expand=version,space`);

    if (!res.ok) {
      return { status: 'UNAVAILABLE', message: `Confluence returned ${res.status}` };
    }

    const data = await res.json();
    const page = data?.results?.[0];
    if (!page) {
      return { status: 'NOT_FOUND', message: `No Confluence SOP found matching "${keyword}".` };
    }

    return {
      status: 'FOUND',
      id: page.id,
      title: page.title,
      version: page.version?.number ?? 1,
      spaceKey: page.space?.key ?? '',
      url: page._links?.webui ? `/wiki${page._links.webui}` : null,
    };
  } catch {
    return { status: 'UNAVAILABLE', message: 'Confluence SOP lookup unavailable for this user.' };
  }
}

async function syncDispositionToJira(issueKey: string, event: DispositionEvent): Promise<boolean> {
  if (!issueKey || issueKey === 'QUEUE' || issueKey === 'UNKNOWN') return false;
  try {
    const newLabel = QA_LABELS[event.code];
    const removeOps = Object.values(QA_LABELS)
      .filter((lbl) => lbl !== newLabel)
      .map((lbl) => ({ remove: lbl }));

    await api.asUser().requestJira(route`/rest/api/3/issue/${issueKey}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        update: {
          labels: [...removeOps, { add: newLabel }],
        },
      }),
    });

    const sopLine = event.sopTitle
      ? `SOP Cited: ${event.sopTitle} (v${event.sopVersion ?? 1})`
      : 'SOP Cited: None';

    await api.asUser().requestJira(route`/rest/api/3/issue/${issueKey}/comment`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        body: {
          type: 'doc',
          version: 1,
          content: [
            {
              type: 'paragraph',
              content: [
                {
                  type: 'text',
                  text: `[Estuarine QA/QC] Disposition ${event.code} recorded for ${event.observationId}`,
                  marks: [{ type: 'strong' }],
                },
              ],
            },
            {
              type: 'paragraph',
              content: [{ type: 'text', text: `Rationale: ${event.rationale}` }],
            },
            {
              type: 'paragraph',
              content: [
                {
                  type: 'text',
                  text: `${sopLine} | Event ID: ${event.eventId} | Reviewer: ${event.reviewerName}`,
                },
              ],
            },
          ],
        },
      }),
    });
    return true;
  } catch {
    return false;
  }
}

resolver.define('getQueueData', async () => {
  const [events, driftChecks] = await Promise.all([getAllEvents(), getDriftChecks()]);

  const items = SEED_OBSERVATIONS.map((rawObs) => {
    const obs = withDriftOverride(rawObs, driftChecks);
    const assessment = evaluateObservation(obs);
    const history = events.filter((e) => e.observationId === obs.observationId);
    const latestDecision = history.length > 0 ? history[history.length - 1] : null;
    return {
      observation: obs,
      assessment,
      latestDecision,
      history,
    };
  });

  return { items, totalEvents: events.length };
});

resolver.define('getIssueObservation', async ({ payload, context }) => {
  const issueKey = context?.extension?.issue?.key ?? 'UNKNOWN';
  const requestedId = payload?.observationId as string | undefined;

  const [bindings, driftChecks, events] = await Promise.all([
    getBindings(),
    getDriftChecks(),
    getAllEvents(),
  ]);

  let targetId = requestedId;

  if (requestedId && issueKey !== 'UNKNOWN') {
    bindings[issueKey] = requestedId;
    await kvs.set(BINDINGS_KEY, bindings);
  } else if (bindings[issueKey]) {
    targetId = bindings[issueKey];
  } else if (issueKey !== 'UNKNOWN') {
    targetId = await resolveDefaultObservationForIssue(issueKey);
    bindings[issueKey] = targetId;
    await kvs.set(BINDINGS_KEY, bindings);
  }

  const baseObs =
    SEED_OBSERVATIONS.find((o) => o.observationId === targetId) ?? SEED_OBSERVATIONS[0];
  const obs = withDriftOverride(baseObs, driftChecks);
  const assessment = evaluateObservation(obs);
  const history = events.filter((e) => e.observationId === obs.observationId);
  const sop = await fetchMatchingSop(obs.sopSearchKeyword);

  return {
    issueKey,
    observation: obs,
    assessment,
    history,
    latestDecision: history.length > 0 ? history[history.length - 1] : null,
    sop,
    allObservations: SEED_OBSERVATIONS.map((o) => ({
      observationId: o.observationId,
      stationName: o.stationName,
      parameter: o.parameter,
      value: o.value,
      unit: o.unit,
    })),
  };
});

resolver.define('submitDisposition', async ({ payload, context }) => {
  const { observationId, code, rationale, sopTitle, sopVersion } = payload as {
    observationId: string;
    code: DispositionCode;
    rationale: string;
    sopTitle?: string;
    sopVersion?: number;
  };

  if (!observationId || !code || !rationale?.trim()) {
    throw new Error('Observation ID, disposition code, and rationale are required.');
  }

  const issueKey = context?.extension?.issue?.key ?? 'QUEUE';
  const accountId = context?.accountId ?? 'unknown-user';

  let reviewerName = accountId;
  try {
    const userRes = await api.asUser().requestJira(route`/rest/api/3/myself`);
    if (userRes.ok) {
      const user = await userRes.json();
      reviewerName = user.displayName || accountId;
    }
  } catch {
    // Keep accountId fallback
  }

  const newEvent: DispositionEvent = {
    eventId: `EVT-${Date.now()}`,
    observationId,
    issueKey,
    code,
    rationale: rationale.trim(),
    reviewerAccountId: accountId,
    reviewerName,
    sopTitle,
    sopVersion,
    timestampIso: new Date().toISOString(),
  };

  const existing = await getAllEvents();
  const updated = [...existing, newEvent];
  await kvs.set(EVENTS_KEY, updated);

  const jiraSynced = await syncDispositionToJira(issueKey, newEvent);

  return {
    event: newEvent,
    history: updated.filter((e) => e.observationId === observationId),
    jiraSynced,
  };
});

resolver.define('recordDriftCheck', async ({ payload, context }) => {
  const { observationId, measuredDrift } = payload as {
    observationId: string;
    measuredDrift: number;
  };

  if (!observationId || typeof measuredDrift !== 'number' || Number.isNaN(measuredDrift)) {
    throw new Error('Valid observationId and numeric measuredDrift are required.');
  }

  let checkedBy = context?.accountId ?? 'unknown-user';
  try {
    const userRes = await api.asUser().requestJira(route`/rest/api/3/myself`);
    if (userRes.ok) {
      const user = await userRes.json();
      checkedBy = user.displayName || checkedBy;
    }
  } catch {
    // Keep fallback
  }

  const checks = await getDriftChecks();
  checks[observationId] = {
    measuredDrift,
    checkedBy,
    checkedAtIso: new Date().toISOString(),
  };
  await kvs.set(DRIFT_KEY, checks);

  const baseObs = SEED_OBSERVATIONS.find((o) => o.observationId === observationId);
  if (!baseObs) throw new Error('Observation not found.');

  const obs = withDriftOverride(baseObs, checks);
  return {
    observation: obs,
    assessment: evaluateObservation(obs),
  };
});

export const handler = resolver.getDefinitions();