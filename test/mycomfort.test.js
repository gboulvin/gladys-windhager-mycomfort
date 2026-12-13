import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import {
  MyComfortClient,
  digestAuthorization,
  parseDigestChallenge,
  parseVarIdent,
} from '../src/mycomfort.js';

const md5 = (s) => createHash('md5').update(s).digest('hex');

const VAR_IDENT = `<root>
  <gn id="1"><mn id="3">Boiler temp. actual value</mn><mn id="4">Set temperature</mn></gn>
  <gn id="3"><mn id="7">Current boiler output</mn><mn id="9">Operating hours</mn></gn>
</root>`;

/** A fake gateway: Digest auth, then the installation and the datapoints. */
export function fakeGateway({ password = 'secret', datapoints = {} } = {}) {
  const calls = [];
  const fetchImpl = async (url, { headers }) => {
    const path = new URL(url).pathname;
    calls.push(path);
    const auth = headers.Authorization;
    if (!auth) {
      return new Response('', {
        status: 401,
        headers: { 'www-authenticate': 'Digest realm="myComfort", nonce="abc123", qop="auth"' },
      });
    }
    const fields = parseDigestChallenge(auth);
    const ha1 = md5(`${fields.username}:myComfort:${password}`);
    const ha2 = md5(`GET:${fields.uri}`);
    const expected = md5(`${ha1}:abc123:${fields.nc}:${fields.cnonce}:auth:${ha2}`);
    if (fields.response !== expected)
      return new Response('', {
        status: 401,
        headers: { 'www-authenticate': 'Digest realm="myComfort", nonce="abc123", qop="auth"' },
      });
    if (path === '/api/1.0/lookup') return Response.json([1]);
    if (path === '/api/1.0/lookup/1') {
      return Response.json([
        { nodeId: 1, name: 'Gateway', programId: 5 },
        { nodeId: 20, neuronId: 'N-20', name: 'BioWIN', functions: [{ fctType: 9 }] },
        { nodeId: 21, name: 'Module', functions: [{ fctType: 14 }] },
      ]);
    }
    if (path === '/res/xml/VarIdentTexte_en.xml') return new Response(VAR_IDENT);
    if (path.startsWith('/api/1.0/datapoint/')) {
      const oid = path.slice('/api/1.0/datapoint'.length);
      return oid in datapoints
        ? Response.json({ OID: oid, value: datapoints[oid] })
        : new Response('', { status: 404 });
    }
    return new Response('', { status: 404 });
  };
  return { fetchImpl, calls };
}

test('the digest response follows RFC 2617 / 7616', () => {
  // Example of RFC 2617 section 3.5 (qop=auth, MD5).
  const header = digestAuthorization({
    username: 'Mufasa',
    password: 'Circle Of Life',
    method: 'GET',
    uri: '/dir/index.html',
    challenge: {
      realm: 'testrealm@host.com',
      nonce: 'dcd98b7102dd2f0e8b11d0f600bfb0c093',
      qop: 'auth',
      opaque: '5ccc069c403ebaf9f0171e9517f40e41',
    },
    nc: 1,
    cnonce: '0a4f113b',
  });
  assert.match(header, /response="6629fae49393a05397450978507c4ef1"/);
});

test('the varident table maps names to group/member', () => {
  const names = parseVarIdent(VAR_IDENT);
  assert.equal(names.get('Boiler temp. actual value'), '1/3');
  assert.equal(names.get('Operating hours'), '3/9');
});

test('the client authenticates, finds the boilers and reads a boiler', async () => {
  const { fetchImpl } = fakeGateway({
    datapoints: { '/1/20/0/1/3/0': '62.5', '/1/20/0/3/7/0': 40, '/1/20/0/2/0/0': 0 },
  });
  const client = new MyComfortClient(
    { host: 'gw.local', username: 'u', password: 'secret' },
    fetchImpl,
  );
  const { gateway, boilers } = await client.lookupBoilers();
  assert.equal(gateway.name, 'Gateway');
  assert.deepEqual(
    boilers.map((b) => b.nodeId),
    [20],
  );
  const readings = await client.readBoiler(boilers[0]);
  assert.equal(readings.boilerTemperature, '62.5');
  assert.equal(readings.modulation, 40);
  assert.equal(readings.alarmCode, 0);
  assert.equal(readings.burnerStarts, null, 'a datapoint the gateway does not know stays null');
});

test('a wrong password is reported, not retried forever', async () => {
  const { fetchImpl } = fakeGateway();
  const client = new MyComfortClient(
    { host: 'gw.local', username: 'u', password: 'nope' },
    fetchImpl,
  );
  await assert.rejects(client.lookupBoilers(), /Authentication refused/);
});
