import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { evaluateCityDay, westEastSpreadMin } from '../web/js/model.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const data = JSON.parse(fs.readFileSync(path.join(root, 'web/data/cities.json'), 'utf8'));

const header = 'id,city,lon_deg,sunrise_jun21_ist,solar_noon_jun21_ist,sunset_jun21_ist,noon_offset_min_ist,annual_kwh_hh_ist,annual_kwh_hh_two';
const lines = [header];
for (const c of data.cities) {
  const ist = evaluateCityDay(c, { dayOfYear: 172, policyId: 'ist' });
  const two = evaluateCityDay(c, { dayOfYear: 172, policyId: 'two' });
  lines.push([
    c.id, `"${c.name}"`, c.lon.toFixed(2),
    ist.sunriseHr.toFixed(2), ist.solarNoonHr.toFixed(2), ist.sunsetHr.toFixed(2),
    ist.solarNoonOffsetMin.toFixed(1), ist.annualKwhPerHh.toFixed(1), two.annualKwhPerHh.toFixed(1),
  ].join(','));
}
fs.writeFileSync(path.join(root, 'results/results.csv'), lines.join('\n') + '\n', 'utf8');

const sp = westEastSpreadMin(data.cities, 172);
const md = [
  '# Results — India’s Two-Hour Sun-Time Drift: Single IST vs. Two Zones',
  '',
  `- Longitudes audited: **12** (Dwarka 68.97°E → Dong/Tezu 97.02°E)`,
  `- June 21 sunrise spread under single IST: **${sp.toFixed(0)} min**`,
  '',
].join('\n');
fs.writeFileSync(path.join(root, 'results/RESULTS.md'), md, 'utf8');
console.log(`Wrote ${data.cities.length} city rows to results/results.csv and results/RESULTS.md`);
