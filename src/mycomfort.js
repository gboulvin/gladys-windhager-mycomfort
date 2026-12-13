// -----------------------------------------------------------------------------
// Client of the Windhager myComfort gateway REST API (RC7030 / myComfort
// gateway), as used by the community client
// https://github.com/sarabanjina/mycomfortclient:
//   GET  /api/1.0/lookup[/<subnet>]   installation tree (subnets, then nodes)
//   GET  /api/1.0/datapoint<oid>      one datapoint ({ OID, value, timestamp })
//   GET  /res/xml/VarIdentTexte_<lang>.xml   names of the datapoints
// The gateway protects the API with HTTP Digest authentication, which `fetch`
// does not do: it is implemented here (RFC 7616, MD5, qop=auth), with no
// dependency. The integration only READS: no write path is exposed.
// -----------------------------------------------------------------------------

import { createHash, randomBytes } from 'node:crypto';

const md5 = (text) => createHash('md5').update(text).digest('hex');

/** Parse a `WWW-Authenticate: Digest ...` header into its parameters. */
export function parseDigestChallenge(header) {
  const params = {};
  for (const match of header
    .replace(/^Digest\s+/i, '')
    .matchAll(/(\w+)=(?:"([^"]*)"|([^,\s]*))/g)) {
    params[match[1]] = match[2] ?? match[3];
  }
  return params;
}

/** Build the `Authorization` header answering a digest challenge. */
export function digestAuthorization({ username, password, method, uri, challenge, nc, cnonce }) {
  const ha1 = md5(`${username}:${challenge.realm}:${password}`);
  const ha2 = md5(`${method}:${uri}`);
  const qop = challenge.qop
    ?.split(',')
    .map((q) => q.trim())
    .includes('auth')
    ? 'auth'
    : undefined;
  const ncValue = String(nc).padStart(8, '0');
  const response = qop
    ? md5(`${ha1}:${challenge.nonce}:${ncValue}:${cnonce}:${qop}:${ha2}`)
    : md5(`${ha1}:${challenge.nonce}:${ha2}`);
  const parts = [
    `username="${username}"`,
    `realm="${challenge.realm}"`,
    `nonce="${challenge.nonce}"`,
    `uri="${uri}"`,
    `response="${response}"`,
  ];
  if (challenge.opaque) parts.push(`opaque="${challenge.opaque}"`);
  if (qop) parts.push(`qop=${qop}`, `nc=${ncValue}`, `cnonce="${cnonce}"`);
  return `Digest ${parts.join(', ')}`;
}

// Datapoints read on a boiler, by the name the gateway gives them in its
// VarIdentTexte table. `fixed` entries are not in that table (the reference
// client hardcodes them as group/member).
export const BOILER_DATAPOINTS = {
  boilerTemperature: { name: 'Boiler temp. actual value' },
  setpointTemperature: { name: 'Set temperature' },
  modulation: { name: 'Current boiler output' },
  burnerStarts: { name: 'Number of burner starts' },
  operatingHours: { name: 'Operating hours' },
  alarmCode: { fixed: '2/0' },
  operatingMode: { fixed: '2/1' },
};

/** Parse the VarIdentTexte XML into a Map "datapoint name" -> "group/member". */
export function parseVarIdent(xml) {
  const names = new Map();
  for (const group of xml.matchAll(/<gn\s+id="(\d+)"[^>]*>([\s\S]*?)<\/gn>/g)) {
    for (const member of group[2].matchAll(/<mn\s+id="(\d+)"[^>]*>([^<]*)<\/mn>/g)) {
      names.set(member[2].trim(), `${group[1]}/${member[1]}`);
    }
  }
  return names;
}

// Boiler function types of the reference client: 9 and 10.
const BOILER_FCT_TYPES = [9, 10];

export class MyComfortClient {
  /**
   * @param {{host: string, port?: number, username: string, password: string}} options
   * @param {typeof fetch} [fetchImpl] injected by the tests (no network)
   */
  constructor({ host, port = 80, username, password }, fetchImpl = fetch) {
    this.baseUrl = `http://${host}:${port}`;
    this.username = username;
    this.password = password;
    this.fetch = fetchImpl;
    this.challenge = undefined;
    this.nc = 0;
    this.varIdent = undefined;
  }

  async request(path, { timeoutMs = 10_000 } = {}) {
    const send = (authorization) =>
      this.fetch(`${this.baseUrl}${path}`, {
        method: 'GET',
        headers: authorization ? { Authorization: authorization } : {},
        signal: AbortSignal.timeout(timeoutMs),
      });
    const authorize = () => {
      this.nc += 1;
      return digestAuthorization({
        username: this.username,
        password: this.password,
        method: 'GET',
        uri: path,
        challenge: this.challenge,
        nc: this.nc,
        cnonce: randomBytes(8).toString('hex'),
      });
    };
    let response = await send(this.challenge ? authorize() : undefined);
    if (response.status === 401) {
      const header = response.headers.get('www-authenticate');
      if (!header || !/^Digest/i.test(header)) {
        throw new Error('The gateway asks for an unsupported authentication');
      }
      this.challenge = parseDigestChallenge(header);
      this.nc = 0;
      response = await send(authorize());
    }
    if (response.status === 401) {
      throw new Error('Authentication refused: check the user name and the password');
    }
    if (!response.ok) {
      throw new Error(`The gateway answered HTTP ${response.status}`);
    }
    return response;
  }

  async getJson(path) {
    return (await this.request(path)).json();
  }

  /** Discover the boilers of the installation. */
  async lookupBoilers() {
    const subnets = await this.getJson('/api/1.0/lookup');
    const boilers = [];
    let gateway;
    for (const subnet of Array.isArray(subnets) ? subnets : []) {
      const nodes = await this.getJson(`/api/1.0/lookup/${subnet}`);
      for (const node of Array.isArray(nodes) ? nodes : []) {
        if (!node.functions) {
          gateway ??= { name: node.name, nodeId: node.nodeId };
        } else if (BOILER_FCT_TYPES.includes(Number(node.functions[0]?.fctType))) {
          boilers.push({
            subnet,
            nodeId: node.nodeId,
            neuronId: node.neuronId,
            name: node.name,
          });
        }
      }
    }
    return { gateway, boilers };
  }

  /** Names of the datapoints, loaded once (English table of the gateway). */
  async loadVarIdent() {
    if (!this.varIdent) {
      const response = await this.request('/res/xml/VarIdentTexte_en.xml');
      this.varIdent = parseVarIdent(await response.text());
    }
    return this.varIdent;
  }

  /** Read one datapoint, `null` when the gateway has no value for it. */
  async readDatapoint(oid) {
    const data = await this.getJson(`/api/1.0/datapoint${oid}`);
    const entry = Array.isArray(data) ? data[0] : data;
    const value = entry?.value;
    if (value === undefined || value === null || value === 'error') return null;
    return value;
  }

  /** Read the datapoints of a boiler. Missing or unreadable ones are `null`. */
  async readBoiler(boiler) {
    const names = await this.loadVarIdent().catch(() => new Map());
    const readings = {};
    for (const [key, spec] of Object.entries(BOILER_DATAPOINTS)) {
      const address = spec.fixed ?? names.get(spec.name);
      if (!address) {
        readings[key] = null;
        continue;
      }
      try {
        readings[key] = await this.readDatapoint(
          `/${boiler.subnet}/${boiler.nodeId}/0/${address}/0`,
        );
      } catch {
        readings[key] = null;
      }
    }
    return readings;
  }
}
