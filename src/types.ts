export type StationId = 'CONIMICUT' | 'QUONSET' | 'PRUDENCE' | 'GREENWICH';

export type ParameterType = 'DO_MG_L' | 'SALINITY_PSU' | 'TEMP_C';

export type DispositionCode = 'A' | 'J' | 'R' | 'H'; // Accepted, Estimated/Qualified, Rejected, Hold

export interface SensorCalibration {
  sensorId: string;
  model: string;
  lastCalibratedIso: string;
  daysSinceCalibration: number;
  calibrationIntervalDays: number;
  lastMeasuredDrift: number | null; // null = not yet post-checked
  driftUnit: string;
}

export interface BaselineStats {
  stationId: StationId;
  parameter: ParameterType;
  season: 'Q4_FALL';
  sampleCount: number; // < 5 triggers "Insufficient Reference Evidence"
  mean: number;
  stdDev: number;
  minObserved: number;
  maxObserved: number;
}

export interface RawObservation {
  observationId: string;
  issueKeyHint?: string; // optional link to demo Jira issue
  stationId: StationId;
  stationName: string;
  depthMeters: number;
  recordedAtIso: string;
  parameter: ParameterType;
  value: number;
  unit: string;
  fieldNote: string;
  collector: string;
  sensor: SensorCalibration;
  sopSearchKeyword: string; // used to pull matching Confluence SOP
}

export interface DispositionEvent {
  eventId: string;
  observationId: string;
  issueKey: string;
  code: DispositionCode;
  rationale: string;
  reviewerAccountId: string;
  reviewerName: string;
  sopTitle?: string;
  sopVersion?: number;
  timestampIso: string;
}