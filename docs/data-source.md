# The data: PVSC open data (Nova Scotia)

Checked 2026-11-27.

## Licence: commercial use allowed, with attribution

"Open Data & Information Government Licence – PVSC & Participating Municipalities",
version 1.0. https://www.pvsc.ca/en/home/datazone/datazone-license.aspx

- "A worldwide, royalty-free, perpetual, non-exclusive licence to use the
  Information, **including for commercial purposes**."
- We must acknowledge the source. The default attribution line is:

  > Contains information licensed under the Open Data & Information Government
  > Licence – PVSC & Participating Municipalities

  Show it on the landing page and in every API answer, with a link to the licence.
- We may not use PVSC's name, logo or crest in a way that suggests PVSC endorses us.
- No personal information is licensed. The assessment file has **no owner names**.
- "As is", no warranty. Our answers must say they're estimates from public data.

## Files (already on disk, downloaded 2026-11-08 from data.novascotia.ca)

Folder: `~/Documents/MonRole/atlantic-data/ns/` (public files, not MonRôle code).

| File | Dataset | Key columns |
|---|---|---|
| `bt58-qu28.csv` (438 MB) | Assessed Value and Taxable Assessed Value History | Assessment Account Number, civic address, Tax Year, Assessed Value, Taxable Assessed Value, coordinates |
| `a859-xvcs.csv` | Residential Dwelling Characteristics | year built, living area, bedrooms, bathrooms, style |
| `6a95-ppg4.csv` | Parcel Sales History | sale price, sale date |
| `wg22-3ric.csv` | Parcel Land Sizes | acres, square feet |

PVSC last refreshed the files 2026-01-12. The new roll comes in January 2027.

## Halifax counts (computed from bt58-qu28.csv, 2026-11-27)

- Tax years 2022–2026 in the file.
- Halifax Regional Municipality, tax year 2026: **172,718 accounts** (all property types).
- Of those, **130,411** have a taxable assessed value below the assessed value, i.e. are capped.

## Meaning of the two values

- **Assessed Value:** PVSC's market-value assessment.
- **Taxable Assessed Value:** what the tax is charged on. For capped homes (the
  Capped Assessment Program) it's lower than the market value.
- **The cap after a sale:** to be checked against PVSC's own CAP page before we quote
  it. Our understanding is that the cap comes off after a change of ownership, with
  some exceptions (family transfers), so a buyer's taxable value moves to market value.

## Tax rates

Municipal residential rates: Nova Scotia open data, data.novascotia.ca dataset
`ure8-3w7m` (Nova Scotia Open Government Licence). Our own estimate =
taxable value × the residential rate. Area rates and the HRM's other charges vary,
so we label it "about".
