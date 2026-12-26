# Moroccan postal code data sources

Checked 2026-12-25 by downloading and counting the files.

## Official: Poste Maroc on data.gov.ma

License: ODbL (`odc-odbl`), per the [portal API](https://data.gov.ma/data/api/3/action/package_search?q=codes+postaux&rows=20). Portal metadata was last modified in December 2021. The latest files are labelled 2018; whether codes have changed since is not established.

| Dataset | Columns | Rows | Distinct codes |
| --- | --- | --- | --- |
| [Localités 2018](https://data.gov.ma/data/fr/dataset/c90aaa8f-5ad0-41d3-a9d2-f8f87ec538e0/resource/3aa9c2ce-bd68-4f91-86af-d4eeb3b8e6d1/download/codes-postaux-localites-2018.xlsx) | region, province, locality, code | 1,770 | 1,770 |
| [Quartiers 2018](https://data.gov.ma/data/dataset/codes-postaux-des-quartiers) | city, neighbourhood, code | 10,026 | 279 |
| [Agences 2018](https://data.gov.ma/data/fr/dataset/27428259-f156-4f65-9192-9a569a3fd757/resource/21a8d6a3-c6f6-47a3-a358-5332f427cd05/download/codes-postaux-agences-2018.xlsx) | region, province, post office, code | 2,037 | 2,037 |

- Every code is exactly 5 digits.
- Localités + quartiers give 2,035 distinct codes; adding agences gives 2,899.
- Names are uppercase Latin script. There is no Arabic.
- 12 locality names occur more than once, so a name alone does not identify a locality.
- The quartiers file covers 34 cities and has no region or province column. The "Codes postaux des villes" file maps each of those cities to its province and region.
- The region column means different things: localités uses administrative regions, agences uses Poste Maroc's internal ones.
- The resource URLs returned by the API use the host `datagovma.webhi.net`. The same paths work on `https://data.gov.ma`.

## GeoNames

[MA.zip](https://download.geonames.org/export/zip/MA.zip), CC BY 4.0 per its bundled readme.

- 1,325 rows, 1,325 distinct codes, with latitude/longitude (sometimes estimated, per the readme).
- 1,324 of those codes are in the official files, so it adds coordinates but almost no codes.
