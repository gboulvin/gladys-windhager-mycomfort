// -----------------------------------------------------------------------------
// Dashboard widgets, declared in the manifest `widgets` and registered per key
// by index.js. `get` returns the content, `action` handles the button taps.
// -----------------------------------------------------------------------------

import { createLogger, WIDGET_COLORS } from '@gladysassistant/integration-sdk';
import { isConfigured } from './config.js';
import { DEVICE_TYPE, FEATURE, platformIdOf } from './devices/boiler.js';

const logger = createLogger({ name: 'widgets' });

export const BOILER_STATUS_WIDGET = 'boiler_status';
const ACTIONS = { REFRESH: 'refresh' };

const text = (en, fr, de, es) => ({ en, fr, de, es });

const yesNo = (flag, warnWhenYes = false) => ({
  value: flag ? text('Yes', 'Oui', 'Ja', 'Sí') : text('No', 'Non', 'Nein', 'No'),
  color: flag && warnWhenYes ? WIDGET_COLORS.DANGER : WIDGET_COLORS.NEUTRAL,
});

export const WIDGETS = {
  [BOILER_STATUS_WIDGET]: {
    async get(gladys, { config, registry }) {
      logger.debug(`onWidgetGet <- ${BOILER_STATUS_WIDGET}`);
      const boiler = registry.boilers()[0];
      if (!isConfigured(config) || !boiler) {
        return {
          ttl_seconds: 60,
          components: [
            {
              type: 'text',
              text: text(
                'No boiler yet: configure the gateway, then add the boiler from the Discovery tab.',
                "Pas encore de chaudière : configurez la passerelle puis ajoutez-la depuis l'onglet Découverte.",
                'Noch kein Kessel: Gateway konfigurieren und den Kessel im Tab Entdeckung hinzufügen.',
                'Aún no hay caldera: configure la pasarela y añádala desde la pestaña Descubrimiento.',
              ),
            },
          ],
        };
      }
      const ids = gladys.externalIds(DEVICE_TYPE, platformIdOf(boiler));
      const values = registry.lastValues(ids.device);
      const items = [];
      if (values?.burnerActive != null) {
        items.push({
          label: text('Burner running', 'Brûleur en marche', 'Brenner läuft', 'Quemador en marcha'),
          icon: 'flame',
          ...yesNo(values.burnerActive),
          color: values.burnerActive ? WIDGET_COLORS.SUCCESS : WIDGET_COLORS.NEUTRAL,
        });
      }
      if (values?.alarmActive != null) {
        items.push({
          label: text('Alarm', 'Alarme', 'Alarm', 'Alarma'),
          icon: 'alert-triangle',
          ...yesNo(values.alarmActive, true),
          color: values.alarmActive ? WIDGET_COLORS.DANGER : WIDGET_COLORS.SUCCESS,
        });
      }
      const components = [
        {
          type: 'value',
          label: text('Boiler', 'Chaudière', 'Kessel', 'Caldera'),
          icon: 'thermometer',
          device_feature: ids.feature(FEATURE.TEMPERATURE),
        },
        {
          type: 'value',
          label: text('Setpoint', 'Consigne', 'Soll', 'Consigna'),
          icon: 'target',
          device_feature: ids.feature(FEATURE.SETPOINT),
        },
      ];
      if (items.length > 0) components.push({ type: 'status', items });
      components.push({
        type: 'button',
        label: text('Refresh', 'Actualiser', 'Aktualisieren', 'Actualizar'),
        icon: 'refresh-cw',
        style: 'secondary',
        action: { key: ACTIONS.REFRESH, params: { device: ids.device } },
      });
      return { ttl_seconds: 60, components };
    },

    async action(gladys, { actionKey, params, config, registry }) {
      logger.info(`onWidgetAction <- ${BOILER_STATUS_WIDGET}.${actionKey}`);
      if (actionKey === ACTIONS.REFRESH) {
        await registry.refresh(gladys, config, params.device);
        return text('Boiler read.', 'Chaudière lue.', 'Kessel gelesen.', 'Caldera leída.');
      }
      throw new Error(`Unknown widget action: ${actionKey}`);
    },
  },
};

/** Ask the core to re-pull every widget now instead of waiting for the TTL. */
export function refreshWidgets(gladys) {
  for (const key of Object.keys(WIDGETS)) {
    gladys.requestWidgetRefresh(key);
  }
}
