# Third-party notices

## Path of Exile and Path of Exile 2

This product isn't affiliated with or endorsed by Grinding Gear Games in any way.

Game names, game data, item text and game imagery belong to their respective owners. The screenshots illustrate Gearfinder in use on [pobb.in](https://pobb.in/). The example gear records in tests are limited to equipment from the two public builds linked in [measurements](docs/measurements.md). Gearfinder's own mark and code are covered by [LICENSE](LICENSE).

## Path of Building Community

The setup program reads English item bases, literal unique definitions and trade stat tables from the following fixed revisions.

| Project | Revision and license | File hashes |
| --- | --- | --- |
| Path of Building | [cf0ab206](https://github.com/PathOfBuildingCommunity/PathOfBuilding/blob/cf0ab206182edaa900295504079614d497258a1f/LICENSE.md) | [PoE lock](tools/poe1.lock.json) |
| Path of Building for PoE2 | [18719539](https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/blob/18719539359dcfdc7a8121d88dbc6c2ca60ad816/LICENSE.md) | [PoE2 lock](tools/poe2.lock.json) |

The upstream projects distinguish their own software from generated game data. The GitHub setup archive omits both the source tables and compiled catalogs. Keep generated data local. Gearfinder makes no grant of rights to third-party data. The Path of Building software notice is reproduced in [NOTICE.txt](static/NOTICE.txt) and in the installed extension.

## Build and test tools

The extension uses browser APIs at runtime. Setup uses Node.js built-ins. Development uses esbuild, TypeScript, Chrome type definitions, ESLint, typescript-eslint, Prettier, Playwright, happy-dom, pngjs and fflate. [The lockfile](package-lock.json) records versions, integrity and dependency licenses. No npm dependencies are required to run the setup ZIP.
