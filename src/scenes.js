// -----------------------------------------------------------------------------
// Scene actions, declared in the manifest `scene_actions` and registered per
// key by index.js. The handler receives the RESOLVED fields and returns the
// declared scalar `outputs`; throwing fails this action only.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';

const logger = createLogger({ name: 'scenes' });

export const SCENE_ACTIONS = {
  // Read a boiler right now instead of waiting for the next poll.
  async refresh_boiler(gladys, { fields, config, registry }) {
    logger.info(`Scene action refresh_boiler <- ${fields.device}`);
    const values = await registry.refresh(gladys, config, fields.device);
    return {
      boiler_temperature: values.boilerTemperature ?? 0,
      burner_active: values.burnerActive === true,
      alarm_active: values.alarmActive === true,
    };
  },
};
