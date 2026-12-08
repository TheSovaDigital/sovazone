# SovaZone Username Price Index — catalog asking prices

Version 1.0; first observation 2026-12-08. Creator: SovaZone Research. [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) for these aggregate tables. Cite the original report: SovaZone Research (2026), Instagram username prices: December 2026, https://doi.org/10.5281/zenodo.24968467. The DOI identifies that report, not this companion dataset.

## Files
- monthly-snapshots.csv: one row per dated catalog snapshot; no extrapolation between observations. Index = 100 × median asking price / 650 USD (base 2026-12-08). Mean is rounded to two decimals. Sum is a sum of offers, not transaction volume.
- instagram-price-distribution-2026-12-08.csv: exact asking-price frequency counts transcribed from the source report; weighted count, median, mean and range can be reproduced from this file.
- instagram-length-groups-2026-12-08.csv: group sizes and medians from the same sample, length excluding @; the source does not establish individual length-price pairs. No synthetic records are supplied.

## Scope and update protocol
Each observation is an independently dated snapshot of public active Instagram asking prices in SovaZone's own catalog in USD. Deduplicate RU/EN listings, exclude sold or inactive records, preserve a dated source report and aggregate tables. Use the ordinary unweighted median (average middle two for even N). Record N, exclusion count, range, mean and date; retain older observations and date any corrections. If no valid observation exists, leave the month missing; no interpolation. Future snapshots must use the same inclusion rules or explicitly record a methodology break. Changes in the composition of listed usernames can move the median without a price change for any individual name. This is NOT a market-wide transaction-price index, not a matched-item index, and not a Valuation AI performance measure. SovaZone operates the catalog. No private customer records, usernames or valuation coefficients are included. No confirmed transaction amount is available.

Source: https://sovazone.com/en/research/instagram-username-prices-2026-12. [Methodology](https://sovazone.com/en/research/methodology). [Index](https://sovazone.com/en/research/username-price-index).

## Preparing the next observation

On a dated, verified catalog revision run `node scripts/prepare-price-index-snapshot.mjs YYYY-MM-DD` from the repository root. The command produces aggregate JSON only, compares both language catalogs and refuses inconsistent or unrecognized entries. It does not modify the catalog or publish a new observation. Verify the source revision and date, review the output against the public catalog, append a new dated row and corresponding distribution/group CSVs, update both index pages and consistency tests, and retain previous files. Do not create a second December observation merely by rerunning the script.
