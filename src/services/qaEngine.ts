import { NARRAGANSETT_BASELINES } from '../data/narragansettSeed';
import { BaselineStats, RawObservation } from '../types';

export interface AnomalyAssessment {
  observationId: string;
  baseline: BaselineStats | null;
  zScore: number | null;
  insufficientReferenceEvidence: boolean;
  calibrationOverdue: boolean;
  driftVerified: boolean;
  flags: string[];
  severity: 'HIGH' | 'MEDIUM' | 'LOW';
}

export function evaluateObservation(obs: RawObservation): AnomalyAssessment {
  const baseline =
    NARRAGANSETT_BASELINES.find(
      (b) => b.stationId === obs.stationId && b.parameter === obs.parameter
    ) ?? null;

  const flags: string[] = [];
  let zScore: number | null = null;
  let insufficientReferenceEvidence = false;

  if (!baseline || baseline.sampleCount < 5 || baseline.stdDev === 0) {
    insufficientReferenceEvidence = true;
    flags.push(
      `Insufficient reference baseline (n=${baseline?.sampleCount ?? 0}; minimum 5 required)`
    );
  } else {
    zScore = Number(((obs.value - baseline.mean) / baseline.stdDev).toFixed(2));
    if (Math.abs(zScore) >= 3) {
      flags.push(`Extreme statistical deviation (Z = ${zScore})`);
    } else if (Math.abs(zScore) >= 2) {
      flags.push(`Moderate statistical deviation (Z = ${zScore})`);
    }
    if (obs.value < baseline.minObserved || obs.value > baseline.maxObserved) {
      flags.push(
        `Outside historical Q4 range (${baseline.minObserved}–${baseline.maxObserved} ${obs.unit})`
      );
    }
  }

  if (obs.parameter === 'TEMP_C' && (obs.value > 35 || obs.value < -2)) {
    flags.push('Plausible unit transcription error (°F recorded as °C)');
  }

  const calibrationOverdue =
    obs.sensor.daysSinceCalibration > obs.sensor.calibrationIntervalDays;
  const driftVerified = obs.sensor.lastMeasuredDrift !== null;

  if (calibrationOverdue) {
    flags.push(
      `Calibration overdue (${obs.sensor.daysSinceCalibration}d vs ${obs.sensor.calibrationIntervalDays}d interval — drift ${
        driftVerified ? `measured at ${obs.sensor.lastMeasuredDrift} ${obs.sensor.driftUnit}` : 'unverified'
      })`
    );
  }

  const severity: 'HIGH' | 'MEDIUM' | 'LOW' =
    flags.length >= 2 || (zScore !== null && Math.abs(zScore) >= 3)
      ? 'HIGH'
      : flags.length === 1
      ? 'MEDIUM'
      : 'LOW';

  return {
    observationId: obs.observationId,
    baseline,
    zScore,
    insufficientReferenceEvidence,
    calibrationOverdue,
    driftVerified,
    flags,
    severity,
  };
}