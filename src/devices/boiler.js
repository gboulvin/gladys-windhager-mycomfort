// -----------------------------------------------------------------------------
// Device type: WINDHAGER BOILER (one device per boiler of the installation).
// Read-only sensors refreshed by polling, plus two scene triggers fired when
// the burner starts/stops and when an alarm is raised/cleared.
// -----------------------------------------------------------------------------

import {
  DEVICE_FEATURE_CATEGORIES,
  DEVICE_FEATURE_TYPES,
  DEVICE_FEATURE_UNITS,
  DEVICE_POLL_FREQUENCIES,
} from '@gladysassistant/integration-sdk';

export const DEVICE_TYPE = 'boiler';

// Scene trigger keys, as declared in the manifest. Keys are forever.
export const BURNER_CHANGED_TRIGGER = 'burner_state_changed';
export const ALARM_CHANGED_TRIGGER = 'boiler_alarm_changed';
export const SCENE_TRIGGER_KEYS = [BURNER_CHANGED_TRIGGER, ALARM_CHANGED_TRIGGER];

// Feature keys, kept in one place so discovery and polling agree.
export const FEATURE = {
  TEMPERATURE: 'boiler-temperature',
  SETPOINT: 'setpoint-temperature',
  MODULATION: 'modulation',
  BURNER: 'burner-active',
  ALARM: 'alarm',
  STARTS: 'burner-starts',
  HOURS: 'operating-hours',
};

/** The stable platform id of a boiler: the neuron id of the node. */
export function platformIdOf(boiler) {
  return String(boiler.neuronId ?? boiler.nodeId);
}

const sensor = (ids, key, name, extra) => ({
  name,
  external_id: ids.feature(key),
  read_only: true,
  has_feedback: false,
  keep_history: true,
  ...extra,
});

export function buildDevice(gladys, boiler) {
  const ids = gladys.externalIds(DEVICE_TYPE, platformIdOf(boiler));
  const temperature = {
    category: DEVICE_FEATURE_CATEGORIES.TEMPERATURE_SENSOR,
    type: DEVICE_FEATURE_TYPES.SENSOR.DECIMAL,
    unit: DEVICE_FEATURE_UNITS.CELSIUS,
    min: -50,
    max: 120,
  };
  return {
    name: boiler.name || 'Windhager boiler',
    external_id: ids.device,
    should_poll: true,
    poll_frequency: DEVICE_POLL_FREQUENCIES.EVERY_MINUTES,
    features: [
      sensor(ids, FEATURE.TEMPERATURE, 'Boiler temperature', temperature),
      sensor(ids, FEATURE.SETPOINT, 'Boiler setpoint', temperature),
      sensor(ids, FEATURE.MODULATION, 'Boiler output', {
        category: DEVICE_FEATURE_CATEGORIES.UNKNOWN,
        type: DEVICE_FEATURE_TYPES.UNKNOWN.UNKNOWN,
        unit: DEVICE_FEATURE_UNITS.PERCENT,
        min: 0,
        max: 100,
      }),
      sensor(ids, FEATURE.BURNER, 'Burner running', {
        category: DEVICE_FEATURE_CATEGORIES.INPUT,
        type: DEVICE_FEATURE_TYPES.INPUT.BINARY,
        min: 0,
        max: 1,
      }),
      sensor(ids, FEATURE.ALARM, 'Alarm', {
        category: DEVICE_FEATURE_CATEGORIES.INPUT,
        type: DEVICE_FEATURE_TYPES.INPUT.BINARY,
        min: 0,
        max: 1,
      }),
      sensor(ids, FEATURE.STARTS, 'Burner starts', {
        category: DEVICE_FEATURE_CATEGORIES.UNKNOWN,
        type: DEVICE_FEATURE_TYPES.UNKNOWN.UNKNOWN,
        min: 0,
        max: 10_000_000,
      }),
      sensor(ids, FEATURE.HOURS, 'Operating time', {
        category: DEVICE_FEATURE_CATEGORIES.DURATION,
        type: DEVICE_FEATURE_TYPES.DURATION.INTEGER,
        unit: DEVICE_FEATURE_UNITS.SECONDS,
        min: 0,
        max: 1_000_000_000,
      }),
    ],
  };
}

const toNumber = (value) => {
  if (value === null || value === undefined || value === '') return null;
  const number = Number(String(value).replace(',', '.'));
  return Number.isFinite(number) ? number : null;
};

/** Turn the raw datapoints into the values of the features (null = unknown). */
export function interpretReadings(readings) {
  const modulation = toNumber(readings.modulation);
  const alarmCode = toNumber(readings.alarmCode);
  const hours = toNumber(readings.operatingHours);
  return {
    boilerTemperature: toNumber(readings.boilerTemperature),
    setpointTemperature: toNumber(readings.setpointTemperature),
    modulation,
    burnerActive: modulation === null ? null : modulation > 0,
    alarmCode,
    alarmActive: alarmCode === null ? null : alarmCode !== 0,
    burnerStarts: toNumber(readings.burnerStarts),
    operatingSeconds: hours === null ? null : Math.round(hours * 3600),
  };
}

const bit = (flag) => (flag ? 1 : 0);

/**
 * Publish the states of a boiler and fire the triggers on a TRANSITION only
 * (`previous` is the last interpreted reading, undefined on the first read:
 * a restart must not fire an event).
 */
export async function publishReadings(gladys, boiler, values, previous) {
  const ids = gladys.externalIds(DEVICE_TYPE, platformIdOf(boiler));
  const candidates = [
    [FEATURE.TEMPERATURE, values.boilerTemperature],
    [FEATURE.SETPOINT, values.setpointTemperature],
    [FEATURE.MODULATION, values.modulation],
    [FEATURE.BURNER, values.burnerActive === null ? null : bit(values.burnerActive)],
    [FEATURE.ALARM, values.alarmActive === null ? null : bit(values.alarmActive)],
    [FEATURE.STARTS, values.burnerStarts],
    [FEATURE.HOURS, values.operatingSeconds],
  ];
  const states = candidates
    .filter(([, state]) => state !== null)
    .map(([key, state]) => ({ device_feature_external_id: ids.feature(key), state }));
  if (states.length > 0) {
    await gladys.publishStates(states);
  }
  if (!previous) return;
  if (
    values.burnerActive !== null &&
    previous.burnerActive !== null &&
    values.burnerActive !== previous.burnerActive
  ) {
    await gladys.publishSceneEvent(BURNER_CHANGED_TRIGGER, {
      device: ids.device,
      burner_active: values.burnerActive,
      modulation: values.modulation,
    });
  }
  if (
    values.alarmActive !== null &&
    previous.alarmActive !== null &&
    values.alarmActive !== previous.alarmActive
  ) {
    await gladys.publishSceneEvent(ALARM_CHANGED_TRIGGER, {
      device: ids.device,
      alarm_active: values.alarmActive,
      alarm_code: values.alarmCode,
    });
  }
}
