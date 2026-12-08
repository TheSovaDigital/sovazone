---
license: cc-by-4.0
language:
- en
- ru
tags:
- digital-identity
- usernames
- asking-prices
- market-research
pretty_name: SovaZone Instagram Catalog Asking Prices
configs:
- config_name: monthly_snapshots
  data_files:
  - split: train
    path: monthly-snapshots.csv
- config_name: price_distribution
  data_files:
  - split: train
    path: instagram-price-distribution-2026-12-08.csv
- config_name: length_groups
  data_files:
  - split: train
    path: instagram-length-groups-2026-12-08.csv
---

# SovaZone Instagram Catalog Asking Prices

Aggregate data derived from the SovaZone Research report dated 2026-12-08. The initial observation contains 31 active Instagram listings, median asking price USD 650 and index value 100.00. It excludes one sold listing with undisclosed transaction price.

This is a descriptive snapshot of one seller's catalog, not a representative market index or completed-sales dataset. The seller operates the source catalog. No individual usernames, customer records or valuation coefficients are supplied. The three configurations describe the same observation; they must not be treated as independent samples. The conventional split name is a storage convention, not a model-training recommendation.

## Source and citation

SovaZone Research. (2026). *Instagram username prices: December 2026*. https://doi.org/10.5281/zenodo.24968467 (source report DOI, not a separate dataset DOI).

- [Index](https://sovazone.com/en/research/username-price-index)
- [Methodology](https://sovazone.com/en/research/methodology)
- [Source repository and CSV documentation](https://github.com/TheSovaDigital/sovazone/tree/main/research/data/price-index)

The dataset contains published aggregate frequency counts, group sizes, medians and a dated summary. The source report discloses AI assistance; the companion exports were prepared with AI assistance and checked against the published aggregates. License: CC BY 4.0. Future observations require a verified dated catalog snapshot; no interpolation or synthetic records.

