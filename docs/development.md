# Development and release process

[Architecture](architecture.md) · [Measurements](measurements.md) · [Contributing](../CONTRIBUTING.md)

Use Node.js 24 and npm. The project is private in npm metadata to prevent accidental registry publication.

```sh
npm ci --ignore-scripts
npm run setup
npx playwright install chromium --no-shell
npm run check
npm run package:setup
node tools/verify-setup.mjs
```

Linux users may also need Playwright's system dependencies. GitHub Actions installs those on a clean runner. Chrome for Testing uses a temporary profile. The test fixture intercepts the build and trade URLs. Tests never open live trade listings.

| Command | Result |
| --- | --- |
| `npm run fetch` | Fetch any missing or mismatched input files from the locked upstream commits. |
| `npm run catalog` | Build the two indexes from verified local files. Read the reports in inputs for changed and colliding entries. |
| `npm run build` | Bundle TypeScript, resize the master mark, check permissions and write dist plus a local-only ZIP. |
| `npm run check` | Typecheck, lint, build, run the Node tests, then exercise the unpacked extension. |
| `npm run screenshots` | Capture the editor, preferences and menu close-ups in an isolated test profile. The opening screenshot is a separate live example. |
| `npm run package:setup` | Write Gearfinder-Setup.zip and SHA256SUMS.txt using an explicit list of allowed files. |
| `node tools/verify-setup.mjs` | Extract to a new folder, reuse verified inputs and compare the resulting installation with dist. |

## Updating data

Review both pinned revisions and source files. Update the paths and SHA-256 values in the relevant tools lockfile only after checking the upstream changes. Inspect both generated reports, update the league lists and revision in src/prefs.ts, and run the regression suite. Check example links manually on the intended realm. Generated inputs, compiled catalogs and local release folders stay outside Git.

## Release checklist

1. Check versions in package.json, package-lock.json and static/manifest.json. Update the changelog and versioned notes.
2. Run the commands above. Test the setup ZIP in an empty directory without a local inputs cache.
3. Confirm that only the setup ZIP and its checksum are attached to the GitHub release. The local ZIP and generated Extension folder contain game data and stay on the developer's computer.
4. Confirm the release tag matches the tested commit and compare the downloaded asset's SHA-256 against the published file.
