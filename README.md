<div align="center">

<img src="assets/branding/gearfinder-mark.png" alt="Gearfinder's golden loupe with an emerald lens" width="112">

# GEARFINDER

**Right-click the gear. Choose your league. Find your upgrade.**

A Chrome extension that turns equipped items on [pobb.in](https://pobb.in/) into official Path of Exile and Path of Exile 2 trade searches.<br>
Your build stays open. You decide which rolls matter.

<a href="https://github.com/Nocturnxl/gearfinder/releases/latest"><img src="https://img.shields.io/badge/Download-latest_release-087765?style=for-the-badge" alt="Download the latest release"></a>

[![Release](https://img.shields.io/github/v/release/Nocturnxl/gearfinder?label=release&color=087765)](https://github.com/Nocturnxl/gearfinder/releases/latest)
[![CI](https://github.com/Nocturnxl/gearfinder/actions/workflows/ci.yml/badge.svg)](https://github.com/Nocturnxl/gearfinder/actions/workflows/ci.yml)
[![License](https://img.shields.io/badge/license-All_rights_reserved-087765)](LICENSE)
![Platform](https://img.shields.io/badge/desktop-Chrome-5a6072)

[Download](#download-and-installation) · [Quick start](#quick-start) · [Capabilities](#game-support) · [Privacy](#privacy-and-data-handling) · [Documentation](#documentation)

</div>

<br>

<img src="assets/screenshots/right-click.png" alt="Right-clicking Victory Whorl on a Deadeye build opens both trade destinations, the saved league and four selected modifiers" width="100%">

<table>
  <tr>
    <td width="50%">
      <img src="assets/screenshots/omitted.png" alt="The expanded menu explains why the implicit fire resistance and added lightning damage are optional">
      <p align="center"><sub>See which rolls Similar left out and why</sub></p>
    </td>
    <td width="50%">
      <img src="assets/screenshots/filters.png" alt="The filter editor lets you unlock the Ruby Ring base or pin it">
      <p align="center"><sub>Keep the exact base or broaden to any ring</sub></p>
    </td>
  </tr>
  <tr>
    <td width="50%">
      <img src="assets/screenshots/bounds.png" alt="Fire, cold and lightning resistances with separate minimums, maximums and pin controls">
      <p align="center"><sub>Set a range and pin the resistance you need</sub></p>
    </td>
    <td width="50%">
      <img src="assets/screenshots/cross-game.png" alt="A PoE2 crossbow sent to PoE has no matching base and prompts for review">
      <p align="center"><sub>Review a different game’s matches before searching</sub></p>
    </td>
  </tr>
</table>

<sub>The first screenshot shows a public pobb.in build. The close-ups show the extension running against a local copy of the example gear.</sub>

## Overview

Say the ring in a build has 108 life, three resistances and a little lightning damage. You need the life and resistances, but the damage can go. Right-click the ring and choose **Search PoE2 Trade**. Gearfinder opens a new tab with the base and four minimums already in place.

- **Choose the game every time.** Both trade sites are available on either game's builds. Each one remembers its own league.
- **Search the item you clicked.** Gearfinder follows the selected gear set, even when two rings use the same image.
- **Decide what matters.** Pin the rolls your build needs, change the bounds or remove the base requirement.
- **Keep the build open.** Come back and choose **Adjust last search** to try a different set of filters.

> [!NOTE]
> Gearfinder 1.0.0 supports English item text and PC trade. Setup needs Node.js 24 or later once to build the local catalogs. Everyday use only needs Chrome.

## Core capabilities

| Feature | What it does |
| --- | --- |
| **Similar** | Picks up to four priority modifiers on ordinary rare or magic gear. A roll of 108 maximum life becomes a minimum of 97. |
| **Strict** | Keeps the verified rolls at their original bounds, including applicable crafts and implicits. |
| **Custom** | Change a minimum or maximum, include an optional effect, choose a match or leave a modifier out. |
| **Unique items** | Starts with the verified name and base. Check special variants and randomized effects in review. |
| **Broaden** | Removes the base lock while keeping the item category. Pinned filters carry over when changing presets. |
| **Keyboard controls** | Focus gear and press Shift + F10. Use arrows, Enter and Escape. Shift + right-click opens Chrome's regular menu. |

### Game support

| Capability | Path of Exile | Path of Exile 2 |
| --- | --- | --- |
| Official PC trade | [PoE Trade](https://www.pathofexile.com/trade/search/Standard) | [PoE2 Trade](https://pathofexile2.com/trade/search/poe2/Standard) |
| Weapons, armour, jewellery and belts | Yes | Yes |
| Flask row | Five flask positions | Two flasks and three charms |
| Exact custom league | Yes | Yes |
| Search across games | Review required | Review required |
| Generic socket and passive jewels | Unsupported | Unsupported |
| Verified on the live site | Amethyst Ring and Doedre's Tenure | Ruby Ring and Ingenuity |

## Download and installation

Download [**Gearfinder-Setup.zip**](https://github.com/Nocturnxl/gearfinder/releases/latest/download/Gearfinder-Setup.zip) from [Releases](https://github.com/Nocturnxl/gearfinder/releases/latest). GitHub's automatic source archives are for developers.

1. Extract the whole ZIP to a folder you can keep. Install [Node.js 24 or later](https://nodejs.org/) if needed.
2. Open a terminal in the folder containing `setup.mjs` and run `node setup.mjs`.
3. Wait for **Ready**. In Chrome, open `chrome://extensions` and turn on **Developer mode**.
4. Click **Load unpacked** and select the **Extension** folder shown by setup. Leave it in place and refresh existing build tabs.

Setup retrieves pinned Path of Building files from GitHub and checks their hashes before building the catalogs on your computer. The ZIP contains the compiled extension code and builder. No npm install is required.

See the [installation guide](docs/installation.md) for checksums, updates and removal.

## Quick start

1. Open the [Deadeye example](https://pobb.in/i6_VfoeQxLV0) or [Hierophant example](https://pobb.in/GF9pJlYProUH).
2. Right-click the first equipped ring and choose **Search PoE Trade** or **Search PoE2 Trade**.
3. Choose your league. Review the selected modifiers and open Trade.
4. If the search is too narrow, return to the build, select **Adjust last search** and try **Broaden**.

<img src="assets/screenshots/preferences.png" alt="Gearfinder preferences showing independent leagues and the default Similar preset" width="100%">

Change both leagues and the default preset under **Extension options**. The official site handles sign-in, results and buying. Gearfinder never clicks Search for you.

## Technical overview

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/branding/architecture-dark.svg">
  <img src="assets/branding/architecture-light.svg" alt="The build stays in the tab. The selected item goes to a local worker. Only a confirmed search opens the official site." width="100%">
</picture>

Gearfinder is a Manifest V3 extension built with TypeScript. An isolated script reads the export already on the page. A service worker resolves the selected item against local data and builds a compressed search URL for the chosen game.

### Privacy and data handling

| Question | Answer |
| --- | --- |
| **Where does the build go?** | It stays in the build tab. Only the selected item goes to the extension worker. |
| **What leaves my computer?** | Opening Trade sends the league and chosen filters to the official site. A compressed link can be decoded and may appear in history or sync. |
| **What is saved?** | League choices and default preset in local storage. A temporary fingerprint guards against duplicate opens. |
| **Can it see listings?** | No. The content script runs only on pobb.in. |
| **Account or telemetry?** | Neither. Gearfinder has no server. |

Read the [privacy notice](PRIVACY.md) for setup downloads and details. The [architecture guide](docs/architecture.md) follows an item from the selected slot to the trade URL.

## Documentation

| Guide | What it covers |
| --- | --- |
| [Installation](docs/installation.md) | Setup, checksums, updates and removal |
| [Quick start](docs/quick-start.md) | Reproduce the example ring searches |
| [User guide](docs/user-guide.md) | Presets, review, pinning and broadening |
| [Configuration](docs/configuration.md) | Destinations, leagues, settings and storage |
| [Troubleshooting](docs/troubleshooting.md) | Setup failures, missing menus and narrow searches |
| [Architecture](docs/architecture.md) | How a gear slot becomes a trade link |

## Developer resources

```bash
git clone https://github.com/Nocturnxl/gearfinder.git
cd gearfinder
npm ci --ignore-scripts
npm run setup
```

Load `dist/` in Chrome. The [development guide](docs/development.md) covers tests, catalog inputs and packaging. See [measurements](docs/measurements.md) for coverage and live checks.

## Project information

### Project status

| Status | Coverage |
| --- | --- |
| **Verified** | Live rare and unique searches for each game on Windows. Offline tests cover item binding, modifier choices, URL encoding and browser interaction. |
| **Needs review** | Special variants, legacy ranges, conditional effects, ambiguous modifiers and cross-game matches. |
| **Unavailable** | Automatic updates, generic jewel selection, localized exports, price filters, socket links and automated trading. |

### More

- [Release history](CHANGELOG.md) · [Contributing](CONTRIBUTING.md) · [Report a problem](https://github.com/Nocturnxl/gearfinder/issues/new/choose)
- [Security policy](SECURITY.md) · [Third-party notices](THIRD-PARTY-NOTICES.md) · [All rights reserved](LICENSE)

This product isn't affiliated with or endorsed by Grinding Gear Games in any way.
