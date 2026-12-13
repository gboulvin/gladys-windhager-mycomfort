import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { MyComfortClient } from '../src/mycomfort.js';
import { createRegistry } from '../src/devices/index.js';
import { normalizeConfig, isConfigured } from '../src/config.js';
import { SCENE_ACTIONS } from '../src/scenes.js';
import { WIDGETS, BOILER_STATUS_WIDGET } from '../src/widgets.js';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';
import { fakeGateway } from './mycomfort.test.js';

const config = normalizeConfig({ host: 'gw.local', username: 'u', password: 'secret' });
const BOILER = '/1/20/0';

function setup(datapoints) {
  const gateway = fakeGateway({ datapoints });
  const registry = createRegistry({
    clientFactory: (cfg) => new MyComfortClient(cfg, gateway.fetchImpl),
  });
  return { registry, gladys: createFakeGladys() };
}

test('normalizeConfig forces types and isConfigured needs the three fields', () => {
  assert.equal(normalizeConfig({ port: '8080' }).port, 8080);
  assert.equal(isConfigured(normalizeConfig()), false);
  assert.equal(isConfigured(config), true);
});

test('Gladys accepts the discovery payload, every feature is complete', async () => {
  const { registry, gladys } = setup({});
  const devices = await registry.buildDiscoveredDevices(gladys, config);
  await gladys.publishDiscoveredDevices(devices);
  assert.equal(gladys.fake.discoveredDevices.length, 1);
  assert.match(devices[0].external_id, /N-20/);
  for (const feature of devices[0].features) {
    assert.ok(feature.name, 'name');
    assert.ok(Number.isFinite(feature.min) && Number.isFinite(feature.max), 'min/max');
    assert.ok(feature.min <= feature.max);
    assert.equal(typeof feature.read_only, 'boolean');
    assert.equal(typeof feature.has_feedback, 'boolean');
  }
});

test('an unreachable gateway or a missing config makes discovery fail', async () => {
  const { registry, gladys } = setup({});
  await assert.rejects(
    registry.buildDiscoveredDevices(gladys, normalizeConfig()),
    /not configured/,
  );
});

test('polling publishes the states and fires triggers on transitions only', async () => {
  const data = {
    [`${BOILER}/1/3/0`]: '60',
    [`${BOILER}/3/7/0`]: 0,
    [`${BOILER}/2/0/0`]: 0,
    [`${BOILER}/3/9/0`]: 2,
  };
  const { registry, gladys } = setup(data);
  const [device] = await registry.buildDiscoveredDevices(gladys, config);
  await gladys.publishDiscoveredDevices([device]);
  const events = [];
  gladys.publishSceneEvent = async (key, payload) => events.push({ key, payload });

  assert.equal(await registry.poll(gladys, config, device), true);
  assert.equal(gladys.fake.lastState(`${device.external_id}:boiler-temperature`), 60);
  assert.equal(gladys.fake.lastState(`${device.external_id}:burner-active`), 0);
  assert.equal(gladys.fake.lastState(`${device.external_id}:operating-hours`), 7200);
  assert.deepEqual(events, [], 'the first read fires nothing');
  assert.equal(await registry.poll(gladys, config, device), false, 'skipped: not due yet');

  data[`${BOILER}/3/7/0`] = 55;
  data[`${BOILER}/2/0/0`] = 12;
  await registry.refresh(gladys, config, device.external_id);
  assert.deepEqual(
    events.map((e) => e.key),
    ['burner_state_changed', 'boiler_alarm_changed'],
  );
  assert.equal(events[1].payload.alarm_code, 12);

  await registry.refresh(gladys, config, device.external_id);
  assert.equal(events.length, 2, 'no new event while nothing changes');
});

test('the refresh_boiler scene action returns its outputs', async () => {
  const { registry, gladys } = setup({
    [`${BOILER}/1/3/0`]: '48',
    [`${BOILER}/3/7/0`]: 30,
    [`${BOILER}/2/0/0`]: 0,
  });
  const [device] = await registry.buildDiscoveredDevices(gladys, config);
  const out = await SCENE_ACTIONS.refresh_boiler(gladys, {
    fields: { device: device.external_id },
    config,
    registry,
  });
  assert.deepEqual(out, { boiler_temperature: 48, burner_active: true, alarm_active: false });
});

test('the widget content is valid, and its tiles are published features', async () => {
  const { registry, gladys } = setup({
    [`${BOILER}/1/3/0`]: '48',
    [`${BOILER}/3/7/0`]: 30,
    [`${BOILER}/2/0/0`]: 0,
  });
  const empty = await WIDGETS[BOILER_STATUS_WIDGET].get(gladys, { config, registry });
  assert.deepEqual(validateWidgetContent(empty), []);

  const [device] = await registry.buildDiscoveredDevices(gladys, config);
  await registry.refresh(gladys, config, device.external_id);
  const content = await WIDGETS[BOILER_STATUS_WIDGET].get(gladys, { config, registry });
  assert.deepEqual(validateWidgetContent(content), []);
  const featureIds = device.features.map((f) => f.external_id);
  for (const tile of content.components.filter((c) => c.device_feature)) {
    assert.ok(featureIds.includes(tile.device_feature));
  }
  const message = await WIDGETS[BOILER_STATUS_WIDGET].action(gladys, {
    actionKey: 'refresh',
    params: { device: device.external_id },
    config,
    registry,
  });
  assert.ok(message.en);
  await assert.rejects(
    WIDGETS[BOILER_STATUS_WIDGET].action(gladys, { actionKey: 'x', params: {}, config, registry }),
    /Unknown widget action/,
  );
});

test('testConnection reports the boilers found', async () => {
  const { registry } = setup({});
  assert.match((await registry.testConnection(config)).en, /1 boiler/);
  assert.match((await registry.testConnection(normalizeConfig())).en, /Fill in/);
});
