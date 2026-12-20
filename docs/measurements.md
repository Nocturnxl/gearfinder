# Gearfinder 1.0.0 • measurements and compatibility

20 December 2026 · Windows · English PC trade

The first version supports right-click and keyboard searches, two independent league choices, Similar and Strict presets, editable filters, pinning, broadening, and a document-local adjustment. The public setup ZIP leaves the catalogs out. The Chrome Web Store is outside this release.

## Live verification

Installed unpacked from dist in the existing desktop Chrome profile (installed Chrome 159.0.8154.108). Confirmed Chrome showed enabled and a registered service worker. Used accessibility controls to inspect the forms reached from real equipped images. No Search button was pressed, no listings were contacted and no purchases were made. Standard was selected only for these checks.

| Build and item | Official form observed |
|---|---|
| [Hierophant](https://pobb.in/GF9pJlYProUH) • Victory Knuckle, Min-Max | Amethyst Ring, Any Non-Unique, minimums 88 life, 22 fire resistance, 44 strength, 31 dexterity |
| Hierophant • gloves | Doedre's Tenure Velvet Gloves |
| [Deadeye](https://pobb.in/i6_VfoeQxLV0) • Victory Whorl | Ruby Ring, Any Non-Unique, minimums 97 life, 28 fire resistance, 27 cold resistance, 36 lightning resistance. The site showed no results. |
| Deadeye • belt | Ingenuity Utility Belt |

Verified both official league selectors, then added the remaining listed league names to the bundle. Reset both test preferences, reran automated checks, reloaded in Chrome and verified the final Ruby Ring menu displayed both Choose league prompts and 4/6 active stats. The four live navigations preceded the league-list expansion. No live search on another league was attempted.

## Automated evidence

TypeScript strict checks, ESLint, 15 Node test groups, ZIP file comparison and permission assertions passed. Chrome for Testing 161 ran unpacked with a fresh temporary profile and offline routes. It opened four intercepted trade tabs, checked first use and repeat keyboard activation, review across games, image removal, local preferences, session storage and unexpected page requests. The test harness captures the requested URL in a temporary extension worker and opens a blank tab to avoid network races. It checks the destination and decodes the query independently.

Each game's synthetic ordinary-affix sample covers 25 distinct bases with 90 independently specified expected IDs. Per game, 90/90 selections correct, 90/90 recalled, 0/90 unresolved and 0/25 items requiring review. Only flat life, elemental resistance, strength, dexterity, movement speed and attack speed are in this denominator. It does not measure overall accuracy for the rest of the catalogs. Separate tests cover ranges, variants, option encodings, malformed exports and additional mechanics. Redacted gear sets cover all 15 fixed PoE positions and 14 equipped PoE2 positions. PoE2 weapon 2 is empty in the live example and tested for rejection.

## Compatibility and open checks

- Generic socket images retain native behavior because gear and passive tree jewels can share images. No positional guess. Direct legacy Slot-only exports are unsupported.
- Catalogs are snapshots. Generated uniques, unusual option combinations, conditional effects, inverse wording, special local/global rules, legacy ranges and multi-line modifiers need additional fixtures. The importer does not fully model every class restriction, direction and precision rule. Review uncommon effects carefully.
- Structural controls for socket links, influence, exact defence totals, price and item level are unavailable. Compound PoE2 allocations require review. No live verification of Foulborn, anoints or randomized variants.
- No independent 30-trial Chrome latency benchmark, complete 200% zoom and high-contrast verification, worker suspension/replay stress test or complete all-slot live matrix. Live checks ran in the installed profile. Clean-profile checks used intercepted destinations.
- Redistribution of compiled game data remains on hold. Setup builds it locally.

## Public package check

A clean setup in a fresh directory downloaded and verified 51 PoE files and 64 PoE2 files. The resulting 13 extension files matched the local build byte for byte, including the new icon sizes. The release checks exclude generated catalogs, build exports and test code from the setup ZIP.
