import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { utcOffsetHours, evaluateCityDay, westEastSpreadMin } from '../web/js/model.js';

const data = JSON.parse(fs.readFileSync(new URL('../web/data/cities.json', import.meta.url), 'utf8'));
const dwarka = data.cities.find((c) => c.id === 'dwarka');
const dong = data.cities.find((c) => c.id === 'dong');
const prayag = data.cities.find((c) => c.id === 'prayagraj');

test('dataset holds 12 Indian longitudes with real IMD temperature records', () => {
  assert.equal(data.cities.length, 12);
  for (const c of data.cities) assert.ok(c.imd_days >= 1000);
});

test('west-to-east sunrise spread exceeds 100 minutes on equinox/summer', () => {
  const spread = westEastSpreadMin(data.cities, 172);
  assert.ok(spread > 100 && spread < 150, `spread=${spread}`);
});

test('IST meridian (82.5E) has near-zero solar noon offset on equinox', () => {
  const r = evaluateCityDay(prayag, { dayOfYear: 81, policyId: 'ist' });
  assert.ok(Math.abs(r.solarNoonOffsetMin) < 15, `offset=${r.solarNoonOffsetMin}`);
});

test('Dong/Tezu solar noon occurs ~1 hour early under IST', () => {
  const r = evaluateCityDay(dong, { dayOfYear: 172, policyId: 'ist' });
  assert.ok(r.solarNoonHr < 11.2, `solarNoonHr=${r.solarNoonHr}`);
});

test('Two-Zone Split shifts Dong +1 hour and leaves Dwarka unchanged', () => {
  assert.equal(utcOffsetHours(dwarka.lon, 'two'), 5.5);
  assert.equal(utcOffsetHours(dong.lon, 'two'), 6.5);
  const dIst = evaluateCityDay(dong, { policyId: 'ist' });
  const dTwo = evaluateCityDay(dong, { policyId: 'two' });
  assert.ok(Math.abs((dTwo.sunriseHr - dIst.sunriseHr) - 1.0) < 1e-6);
});

test('daylight duration equals sunset minus sunrise identically', () => {
  const r = evaluateCityDay(dwarka, { dayOfYear: 172 });
  assert.ok(Math.abs((r.sunsetHr - r.sunriseHr) - r.daylightHr) < 1e-9);
});

test('June summer daylight strictly exceeds December winter daylight in North India', () => {
  const jun = evaluateCityDay(dong, { dayOfYear: 172 });
  const dec = evaluateCityDay(dong, { dayOfYear: 355 });
  assert.ok(jun.daylightHr > dec.daylightHr + 2.0);
});

test('explicit zero loadWatts yields zero lighting kWh and INR', () => {
  const r = evaluateCityDay(dong, { loadWatts: 0 });
  assert.equal(r.annualKwhPerHh, 0);
  assert.equal(r.annualInrPerHh, 0);
  assert.equal(r.annualMwhPerMillionHh, 0);
});

test('shifting Northeast east (+6:30) reduces evening dark hours in Dibrugarh', () => {
  const dib = data.cities.find((c) => c.id === 'dibrugarh');
  const ist = evaluateCityDay(dib, { policyId: 'ist', dayOfYear: 172 });
  const two = evaluateCityDay(dib, { policyId: 'two', dayOfYear: 172 });
  assert.ok(two.eveningDarkHr < ist.eveningDarkHr);
  assert.ok(two.wastedPreWakeHr < ist.wastedPreWakeHr);
});

test('lighting bill scales linearly with tariff', () => {
  const a = evaluateCityDay(dong, { tariffInrKwh: 5 });
  const b = evaluateCityDay(dong, { tariffInrKwh: 10 });
  assert.ok(Math.abs(b.annualInrPerHh / a.annualInrPerHh - 2.0) < 1e-6);
});

test('all 4 time-zone policies return finite metrics', () => {
  for (const p of data.policies) {
    const r = evaluateCityDay(dong, { policyId: p.id });
    assert.ok(Number.isFinite(r.annualKwhPerHh) && r.annualKwhPerHh > 0);
  }
});

test('totalAwakeDarkHr equals morningDarkHr plus eveningDarkHr', () => {
  const r = evaluateCityDay(dwarka, { dayOfYear: 355, policyId: 'chai' });
  assert.ok(Math.abs(r.totalAwakeDarkHr - (r.morningDarkHr + r.eveningDarkHr)) < 1e-9);
});
