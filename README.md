# India’s Two-Hour Sun-Time Drift: Single IST vs. Two Zones

Astronomical longitude audit across **12 Indian cities (Dwarka 68.97°E → Dong/Tezu 97.02°E)** joined with **2015–2024 IMD temperature grids**, comparing single IST (`+5:30`), `+6:00` shift, a Two-Zone Split, and Chai Bagaan (`+6:30`).

**Live app:** https://sanh2o.github.io/india-solar-noon-timezone-audit/

## Run Locally
```bash
python3 scripts/build_data.py
node --test tests/model.test.mjs
node scripts/results.mjs
python3 scripts/qa_domain.py
```

## License
MIT (see `LICENSE`).
