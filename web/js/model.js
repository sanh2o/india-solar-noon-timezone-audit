// Pure ES module: Astronomical sunrise/noon/sunset & Indian time-zone offset model

export function solarDeclinationDeg(dayOfYear) {
  return 23.44 * Math.sin(((2 * Math.PI) / 365) * (dayOfYear - 81));
}

export function equationOfTimeMin(dayOfYear) {
  const B = ((2 * Math.PI) / 365) * (dayOfYear - 81);
  return 9.87 * Math.sin(2 * B) - 7.53 * Math.cos(B) - 1.5 * Math.sin(B);
}

export function utcOffsetHours(lonDeg, policyId = 'ist', splitBoundaryDeg = 89.5) {
  if (policyId === 'utc6') return 6.0;
  if (policyId === 'chai') return 6.5;
  if (policyId === 'two') return lonDeg >= splitBoundaryDeg ? 6.5 : 5.5;
  return 5.5; // current IST
}

export function evaluateCityDay(city, params = {}) {
  const dayOfYear = Math.max(1, Math.min(365, params.dayOfYear ?? 172)); // default Jun 21
  const policyId = params.policyId ?? 'ist';
  const wakeHr = params.wakeHr ?? 6.5;     // 06:30 morning baseline
  const workStartHr = params.workStartHr ?? 9.0;
  const bedHr = params.bedHr ?? 22.0;      // 22:00 evening lighting cutoff
  const loadWatts = params.loadWatts ?? 180; // avg evening lighting/fan delta per household
  const tariffInrKwh = params.tariffInrKwh ?? 6.5;

  const tzHr = utcOffsetHours(city.lon, policyId);
  const meridianDeg = tzHr * 15;
  const eotMin = equationOfTimeMin(dayOfYear);

  // Solar noon in local clock hours
  const solarNoonHr = 12 + ((meridianDeg - city.lon) * 4 - eotMin) / 60;
  const solarNoonOffsetMin = (solarNoonHr - 12) * 60;

  // Hour angle omega0 (degrees) for sunrise/sunset (incl. -0.833 deg refraction)
  const latRad = (city.lat * Math.PI) / 180;
  const decRad = (solarDeclinationDeg(dayOfYear) * Math.PI) / 180;
  const zenRad = (90.833 * Math.PI) / 180;
  const cosW = Math.max(-1, Math.min(1, (Math.cos(zenRad) - Math.sin(latRad) * Math.sin(decRad)) / (Math.cos(latRad) * Math.cos(decRad))));
  const halfDayHr = (Math.acos(cosW) * 180) / Math.PI / 15;

  const sunriseHr = solarNoonHr - halfDayHr;
  const sunsetHr = solarNoonHr + halfDayHr;
  const daylightHr = 2 * halfDayHr;

  // Morning dark hours after wake (if sunrise > wake) & wasted pre-work daylight (before workStart)
  const wastedPreWakeHr = Math.max(0, wakeHr - sunriseHr);
  const morningDarkHr = Math.max(0, sunriseHr - wakeHr);
  const eveningDarkHr = Math.max(0, bedHr - sunsetHr);
  const totalAwakeDarkHr = morningDarkHr + eveningDarkHr;

  // Annual lighting kWh/household (scaled from day-of-year approx using equinox-like annual mean = exact 365-day sum)
  let annualDarkHr = 0;
  for (let d = 1; d <= 365; d += 5) {
    const dc = (solarDeclinationDeg(d) * Math.PI) / 180;
    const cw = Math.max(-1, Math.min(1, (Math.cos(zenRad) - Math.sin(latRad) * Math.sin(dc)) / (Math.cos(latRad) * Math.cos(dc))));
    const hd = (Math.acos(cw) * 180) / Math.PI / 15;
    const sn = 12 + ((meridianDeg - city.lon) * 4 - equationOfTimeMin(d)) / 60;
    annualDarkHr += (Math.max(0, sn - hd - wakeHr) + Math.max(0, bedHr - (sn + hd))) * 5;
  }
  const annualKwhPerHh = (annualDarkHr * loadWatts) / 1000;
  const annualInrPerHh = annualKwhPerHh * tariffInrKwh;
  const annualMwhPerMillionHh = annualKwhPerHh * 1000;

  return {
    id: city.id,
    name: city.name,
    lon: city.lon,
    lat: city.lat,
    tzHr,
    solarNoonHr,
    solarNoonOffsetMin,
    sunriseHr,
    sunsetHr,
    daylightHr,
    wastedPreWakeHr,
    morningDarkHr,
    eveningDarkHr,
    totalAwakeDarkHr,
    annualDarkHr,
    annualKwhPerHh,
    annualInrPerHh,
    annualMwhPerMillionHh,
    workStartHr,
  };
}

export function westEastSpreadMin(cities, dayOfYear = 172) {
  const ist = cities.map((c) => evaluateCityDay(c, { dayOfYear, policyId: 'ist' }));
  const sorted = [...ist].sort((a, b) => a.sunriseHr - b.sunriseHr);
  return (sorted[sorted.length - 1].sunriseHr - sorted[0].sunriseHr) * 60;
}
