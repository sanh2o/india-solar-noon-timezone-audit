#!/usr/bin/env python3
"""Build offline data for india-solar-noon-timezone-audit joined with 2015-2024 IMD temp grids."""
from __future__ import annotations

import json
import struct
from pathlib import Path

IMD_DIR = Path.home() / "hydrodata" / "raw" / "imd_temp"
OUT_PATH = Path(__file__).resolve().parent.parent / "web" / "data" / "cities.json"


def sample_imd_temp(lat: float, lon: float, years: range = range(2015, 2025)) -> dict:
    ilat0 = max(0, min(30, round(lat - 7.5)))
    ilon0 = max(0, min(30, round(lon - 67.5)))
    # Try exact cell first, then nearest 1-deg land neighbor for coastal/border points (Dwarka/Dong)
    offsets = [(0, 0), (0, 1), (0, -1), (1, 0), (-1, 0), (1, 1), (-1, -1), (1, -1), (-1, 1), (0, 2), (0, -2)]
    files = [(IMD_DIR / f"tmax_{yr}.bin", IMD_DIR / f"tmin_{yr}.bin") for yr in years]
    files = [(fx, fn) for fx, fn in files if fx.is_file() and fn.is_file()]
    bufs = [(fx.read_bytes(), fn.read_bytes()) for fx, fn in files]
    for di, dj in offsets:
        ilat, ilon = ilat0 + di, ilon0 + dj
        if not (0 <= ilat <= 30 and 0 <= ilon <= 30):
            continue
        cell = ilat * 31 + ilon
        vals = []
        for bmax, bmin in bufs:
            ndays = len(bmax) // (31 * 31 * 4)
            for d in range(ndays):
                off = (d * 31 * 31 + cell) * 4
                vx = struct.unpack_from("<f", bmax, off)[0]
                vn = struct.unpack_from("<f", bmin, off)[0]
                if -10 < vx < 60 and -10 < vn < 50:
                    vals.append((vx + vn) / 2.0)
        if len(vals) >= 1000:
            return {"mean_c": round(sum(vals) / len(vals), 1), "n_days": len(vals)}
    return {"mean_c": 25.0, "n_days": 0}


def main() -> None:
    specs = [
        {"id": "dwarka",    "name": "Dwarka",       "state": "Gujarat",           "lat": 22.24, "lon": 68.97, "hh_m": 1.0},
        {"id": "ahmedabad", "name": "Ahmedabad",    "state": "Gujarat",           "lat": 23.02, "lon": 72.57, "hh_m": 2.4},
        {"id": "mumbai",    "name": "Mumbai",       "state": "Maharashtra",       "lat": 19.08, "lon": 72.88, "hh_m": 5.5},
        {"id": "bengaluru", "name": "Bengaluru",    "state": "Karnataka",         "lat": 12.97, "lon": 77.59, "hh_m": 3.4},
        {"id": "delhi",     "name": "New Delhi",    "state": "Delhi NCR",         "lat": 28.61, "lon": 77.21, "hh_m": 6.2},
        {"id": "chennai",   "name": "Chennai",      "state": "Tamil Nadu",        "lat": 13.08, "lon": 80.27, "hh_m": 2.8},
        {"id": "prayagraj", "name": "Prayagraj (IST Meridian)", "state": "Uttar Pradesh", "lat": 25.44, "lon": 82.50, "hh_m": 1.2},
        {"id": "kolkata",   "name": "Kolkata",      "state": "West Bengal",       "lat": 22.57, "lon": 88.36, "hh_m": 3.7},
        {"id": "guwahati",  "name": "Guwahati",     "state": "Assam",             "lat": 26.14, "lon": 91.74, "hh_m": 0.6},
        {"id": "shillong",  "name": "Shillong",     "state": "Meghalaya",         "lat": 25.58, "lon": 91.89, "hh_m": 0.3},
        {"id": "dibrugarh", "name": "Dibrugarh",    "state": "Assam",             "lat": 27.47, "lon": 94.91, "hh_m": 0.4},
        {"id": "dong",      "name": "Dong / Tezu",  "state": "Arunachal Pradesh", "lat": 28.17, "lon": 97.02, "hh_m": 0.1},
    ]

    cities = []
    for sp in specs:
        clim = sample_imd_temp(sp["lat"], sp["lon"])
        cities.append({**sp, "imd_mean_c": clim["mean_c"], "imd_days": clim["n_days"]})

    payload = {
        "source": "Astronomical solar geometry + IMD 1°×1° daily tmax/tmin grids (2015–2024)",
        "ist_meridian_deg": 82.5,
        "split_boundary_deg": 89.5,
        "cities": cities,
        "policies": [
            {"id": "ist",   "label": "Current Single IST (UTC+5:30)",     "desc": "One clock anchored at 82.5°E (Mirzapur/Prayagraj)."},
            {"id": "utc6",  "label": "Shifted Single Clock (UTC+6:00)",   "desc": "CSIR-NPL-style single shift anchored at 90.0°E."},
            {"id": "two",   "label": "Two-Zone Split (+5:30 / +6:30)",    "desc": "West/Central stay +5:30; East of 89.5°E (NE India) moves to +6:30."},
            {"id": "chai",  "label": "Uniform Chai Bagaan (UTC+6:30)",    "desc": "Assam tea-garden clock applied nationwide (97.5°E anchor)."},
        ],
    }
    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    OUT_PATH.write_text(json.dumps(payload, indent=2, sort_keys=True) + "\n", encoding="utf-8")
    print(f"Wrote {len(cities)} Indian longitudes with IMD temp context -> {OUT_PATH}")


if __name__ == "__main__":
    main()
