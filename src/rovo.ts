import { SEED_OBSERVATIONS } from './data/narragansettSeed';
import { evaluateObservation } from './services/qaEngine';
import { getAllEvents } from './resolvers';

export async function getReleaseBlockers() {
  const events = await getAllEvents();

  const blockers = SEED_OBSERVATIONS.map((obs) => {
    const history = events.filter((e) => e.observationId === obs.observationId);
    const latest = history.length > 0 ? history[history.length - 1] : null;
    const assessment = evaluateObservation(obs);
    return { obs, latest, assessment };
  })
    .filter(({ latest }) => !latest || latest.code === 'H')
    .map(({ obs, latest, assessment }) => ({
      observationId: obs.observationId,
      station: obs.stationName,
      parameter: obs.parameter,
      value: `${obs.value} ${obs.unit}`,
      status: latest ? `HOLD (${latest.rationale})` : 'PENDING_REVIEW',
      severity: assessment.severity,
      flags: assessment.flags,
    }));

  return {
    releaseStatus: blockers.length === 0 ? 'READY_FOR_RELEASE' : 'BLOCKED',
    blockerCount: blockers.length,
    blockers,
  };
}

export async function inspectProvenance(payload: { observationId?: string }) {
  const id = payload?.observationId?.trim();
  const obs = SEED_OBSERVATIONS.find((o) => o.observationId === id);

  if (!obs) {
    return {
      error: `Observation "${id}" not found.`,
      availableIds: SEED_OBSERVATIONS.map((o) => o.observationId),
    };
  }

  const events = await getAllEvents();
  const history = events.filter((e) => e.observationId === obs.observationId);
  const assessment = evaluateObservation(obs);

  return {
    observation: obs,
    assessment,
    auditTrail: history,
  };
}

export async function generateQaBrief() {
  const events = await getAllEvents();

  const summary = SEED_OBSERVATIONS.map((obs) => {
    const history = events.filter((e) => e.observationId === obs.observationId);
    const latest = history.length > 0 ? history[history.length - 1] : null;
    return {
      observationId: obs.observationId,
      station: obs.stationName,
      reading: `${obs.value} ${obs.unit} (${obs.parameter})`,
      disposition: latest ? latest.code : 'PENDING',
      rationale: latest ? latest.rationale : 'Awaiting reviewer sign-off',
      reviewer: latest ? latest.reviewerName : null,
      timestamp: latest ? latest.timestampIso : null,
    };
  });

  return {
    program: 'Narragansett Bay Estuarine Monitoring — Q4 2026',
    generatedAtIso: new Date().toISOString(),
    note: 'Draft brief only. Final dataset release requires reviewer sign-off.',
    records: summary,
  };
}