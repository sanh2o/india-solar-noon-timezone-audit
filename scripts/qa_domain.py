#!/usr/bin/env python3
"""Domain QA invariants for india-solar-noon-timezone-audit."""
import json
import math
from pathlib import Path

DATA = Path(__file__).resolve().parent.parent / "web" / "data" / "cities.json"


def main() -> None:
    d = json.loads(DATA.read_text(encoding="utf-8"))
    cs = d["cities"]
    assert len(cs) == 12
    lons = [c["lon"] for c in cs]
    assert max(lons) - min(lons) > 27.0
    for c in cs:
        assert math.isfinite(c["imd_mean_c"]) and c["imd_days"] >= 1000
    print(f"OK: {len(cs)} cities spanning {min(lons):.2f}E–{max(lons):.2f}E, IMD verified")


if __name__ == "__main__":
    main()
