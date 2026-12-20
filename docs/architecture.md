# Architecture

[Development](development.md) · [Measurements](measurements.md) · [Security](../SECURITY.md)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../assets/branding/architecture-dark.svg">
  <img src="../assets/branding/architecture-light.svg" alt="The build stays in the tab. The selected item goes to a local worker. Only a confirmed search opens the official site." width="100%">
</picture>

## Install time

The setup archive contains the compiled extension code and a Node.js builder. The builder reads the two lockfiles, downloads pinned data files, verifies their hashes, then extracts literal entries without executing Lua. Missing or mismatched inputs stop setup. The final uncompressed catalogs are checked against the release's own hashes before the Chrome manifest is copied.

## Search time

| Module | Responsibility |
| --- | --- |
| [content.ts](../src/content.ts) | Identify trusted right-clicks and keyboard actions. Snapshot the image, URL, export and set selection. Own the isolated menu and cancel stale actions. |
| [build.ts](../src/build.ts) | Validate Base64URL and decompress zlib data with a 12 MiB limit. Parse XML, map the displayed set index in document order, then follow a slot's item ID. |
| [items.ts](../src/items.ts) | Read rarity, names, properties, annotation tags, implicit count, variants and original source lines. |
| [catalog.ts](../src/catalog.ts) | Match the target game's bases, names and modifier templates. Preserve namespace, local scope and option identity. |
| [search.ts](../src/search.ts) | Rank candidates, calculate bounds and reasons, apply verified edits and construct the trade URL. |
| [worker.ts](../src/worker.ts) | Load packaged catalogs, check the sender, prepare a plan and consume a one-use ticket before opening a foreground tab. |
| [prefs.ts](../src/prefs.ts) | Define the reviewed PC league lists and the current preference revision. |

The XML root determines how to read the source inventory. The user's choice determines the destination. For example, an image with class `flask2` represents Flask 2 on a PoE build and Charm 1 on a PoE2 build, regardless of which site the player picks.

The worker constructs a bare query, encodes it as UTF-8, compresses with gzip and emits unpadded Base64URL. The incoming build uses zlib and cannot be decoded with the outgoing codec. Test comparisons decode the search token and compare JSON.

## Boundaries

Only the top frame of https://pobb.in/ receives the content script. Extension options and the service worker can access preferences. Item edits remain in the document. The worker rebuilds the plan at open time and checks a short-lived ticket in session storage. It accepts no caller-supplied destination URL. There is no background search, result reader, automatic retry or buyer.
