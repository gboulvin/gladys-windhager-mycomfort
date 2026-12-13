// -----------------------------------------------------------------------------
// Entry point of the Gladys external integration: SDK wiring only. The
// gateway logic lives in src/ (mycomfort.js, devices/, scenes.js, widgets.js).
// Handlers are registered BEFORE connect().
// -----------------------------------------------------------------------------

import { GladysIntegration, logger } from '@gladysassistant/integration-sdk';
import { normalizeConfig, isConfigured } from './src/config.js';
import { createRegistry } from './src/devices/index.js';
import { SCENE_ACTIONS } from './src/scenes.js';
import { WIDGETS, refreshWidgets } from './src/widgets.js';

const gladys = new GladysIntegration();
const registry = createRegistry();

// Current configuration (hot-reloaded via onConfigUpdated).
let config = normalizeConfig();

const NOT_CONFIGURED = {
  en: 'Gateway address and credentials are not configured.',
  fr: "L'adresse de la passerelle et les identifiants ne sont pas renseignés.",
  de: 'Gateway-Adresse und Zugangsdaten sind nicht eingetragen.',
  es: 'La dirección de la pasarela y las credenciales no están configuradas.',
};

async function publishDevices() {
  if (!isConfigured(config)) {
    await gladys.setConnectionStatus(false, NOT_CONFIGURED);
    return;
  }
  try {
    await gladys.publishDiscoveredDevices(await registry.buildDiscoveredDevices(gladys, config));
    await gladys.setConnectionStatus(true);
  } catch (err) {
    logger.error('Gateway discovery failed', err.message);
    await gladys.setConnectionStatus(false, {
      en: `Gateway unreachable: ${err.message}`,
      fr: `Passerelle injoignable : ${err.message}`,
      de: `Gateway nicht erreichbar: ${err.message}`,
      es: `Pasarela inaccesible: ${err.message}`,
    });
  }
}

gladys.onScanRequest(async () => {
  logger.info('onScanRequest -> discovering the boilers');
  await publishDevices();
});

// The boilers are read-only: Gladys has nothing to command.
gladys.onSetValue(async (device, feature) => {
  throw new Error(`${feature.external_id} is read-only`);
});

// Gladys polls once a minute; the registry applies the user's interval.
gladys.onPoll(async (device) => {
  if (!(await registry.poll(gladys, config, device))) {
    logger.debug(`onPoll skipped for ${device.external_id}`);
  }
});

// Manifest action: the "Test the connection" button of the Configuration screen.
gladys.onAction('test_connection', () => registry.testConnection(config));

for (const [actionKey, handler] of Object.entries(SCENE_ACTIONS)) {
  gladys.onSceneAction(actionKey, (fields) => handler(gladys, { fields, config, registry }));
}

for (const [widgetKey, widget] of Object.entries(WIDGETS)) {
  gladys.onWidgetGet(widgetKey, (request) => widget.get(gladys, { ...request, config, registry }));
  gladys.onWidgetAction(widgetKey, (actionKey, params, { settings }) =>
    widget.action(gladys, { actionKey, params, settings, config, registry }),
  );
}

gladys.onConfigUpdated(async (newConfig) => {
  logger.info('onConfigUpdated -> new configuration received');
  config = normalizeConfig(newConfig);
  await publishDevices();
  refreshWidgets(gladys);
});

gladys.on('connected', async () => {
  try {
    config = normalizeConfig(await gladys.getConfig());
    await publishDevices();
    refreshWidgets(gladys);
  } catch (err) {
    logger.error('Post-connection initialization failed', err);
  }
});

gladys.handleShutdown((signal) => {
  logger.info(`Received ${signal} -> graceful shutdown`);
});

logger.info('Starting the Windhager myComfort integration...');
gladys.connect().catch((err) => {
  logger.error('Initial connection failed', err);
  process.exit(1);
});
