// -----------------------------------------------------------------------------
// Device registry and runtime state.
//
// The boilers are DISCOVERED on the gateway (the installation tree), so the
// registry is a runtime object, not a static list: `createRegistry` holds the
// boilers found, their last readings and the gateway client. index.js, the
// scene actions and the widget all share the one instance.
// -----------------------------------------------------------------------------

import { DEVICE_POLL_FREQUENCIES } from '@gladysassistant/integration-sdk';
import { MyComfortClient } from '../mycomfort.js';
import { isConfigured } from '../config.js';
import {
  SCENE_TRIGGER_KEYS as BOILER_TRIGGERS,
  buildDevice,
  interpretReadings,
  publishReadings,
} from './boiler.js';
import { platformIdOf, DEVICE_TYPE } from './boiler.js';

// Every scene trigger key the devices fire (checked against the manifest).
export const SCENE_TRIGGER_KEYS = BOILER_TRIGGERS;

// Gladys' poll ticks drift by a few milliseconds: a read due within the next
// half-minute runs now, so a 300 s interval does not slip to 360 s.
const POLL_TOLERANCE_MS = DEVICE_POLL_FREQUENCIES.EVERY_MINUTES / 2;

export function createRegistry({ clientFactory = (config) => new MyComfortClient(config) } = {}) {
  let client;
  let clientKey = '';
  let boilers = [];
  let gateway;
  const lastValues = new Map(); // external_id -> interpreted readings
  const lastReads = new Map(); // external_id -> timestamp of the last poll

  function getClient(config) {
    const key = JSON.stringify([config.host, config.port, config.username, config.password]);
    if (!client || key !== clientKey) {
      client = clientFactory(config);
      clientKey = key;
      boilers = [];
      gateway = undefined;
      lastValues.clear();
      lastReads.clear();
    }
    return client;
  }

  const externalIdOf = (gladys, boiler) =>
    gladys.externalIds(DEVICE_TYPE, platformIdOf(boiler)).device;

  const registry = {
    /** Ask the gateway for its boilers. Throws when it cannot be reached. */
    async discover(config) {
      if (!isConfigured(config)) {
        throw new Error('Gateway address and credentials are not configured');
      }
      const found = await getClient(config).lookupBoilers();
      boilers = found.boilers;
      gateway = found.gateway;
      return boilers;
    },

    boilers: () => boilers,
    gateway: () => gateway,
    lastValues: (externalId) => lastValues.get(externalId),

    findBoiler(gladys, externalId) {
      return boilers.find((boiler) => externalIdOf(gladys, boiler) === externalId);
    },

    /** Discovery payload; an unreachable gateway yields an empty list. */
    async buildDiscoveredDevices(gladys, config) {
      await registry.discover(config);
      return boilers.map((boiler) => buildDevice(gladys, boiler));
    },

    /**
     * Read one boiler, publish its states and fire the triggers. Resolves the
     * interpreted values. Throws when the gateway cannot be read.
     */
    async refresh(gladys, config, externalId) {
      const c = getClient(config);
      if (boilers.length === 0) await registry.discover(config);
      const boiler = registry.findBoiler(gladys, externalId);
      if (!boiler) throw new Error(`Unknown boiler ${externalId}`);
      const values = interpretReadings(await c.readBoiler(boiler));
      await publishReadings(gladys, boiler, values, lastValues.get(externalId));
      lastValues.set(externalId, values);
      return values;
    },

    /**
     * The `onPoll` dispatcher: reads at the interval the user chose
     * (`poll_frequency`). Resolves true when read, false when skipped.
     */
    async poll(gladys, config, device) {
      if (!isConfigured(config)) return false;
      const now = Date.now();
      const lastRead = lastReads.get(device.external_id);
      if (
        lastRead !== undefined &&
        now - lastRead < config.poll_frequency * 1000 - POLL_TOLERANCE_MS
      ) {
        return false;
      }
      await registry.refresh(gladys, config, device.external_id);
      lastReads.set(device.external_id, now);
      return true;
    },

    /** Manifest action: check the gateway answers and count the boilers. */
    async testConnection(config) {
      if (!isConfigured(config)) {
        return {
          en: 'Fill in the gateway address, user name and password first.',
          fr: "Renseignez d'abord l'adresse de la passerelle, l'identifiant et le mot de passe.",
          de: 'Tragen Sie zuerst Gateway-Adresse, Benutzername und Passwort ein.',
          es: 'Indique primero la dirección de la pasarela, el usuario y la contraseña.',
        };
      }
      const found = await registry.discover(config);
      return {
        en: `Gateway reachable: ${found.length} boiler(s) found.`,
        fr: `Passerelle joignable : ${found.length} chaudière(s) trouvée(s).`,
        de: `Gateway erreichbar: ${found.length} Kessel gefunden.`,
        es: `Pasarela accesible: ${found.length} caldera(s) encontrada(s).`,
      };
    },
  };
  return registry;
}
