# Security policy

Use [GitHub's private vulnerability reporting form](https://github.com/Nocturnxl/gearfinder/security/advisories/new) for suspected vulnerabilities. Include the version, operating system, impact and minimal reproduction. Remove sensitive build data, cookies, account details and trade URLs. Please keep reports private while they are investigated.

## Security boundaries

- The builder limits downloads to pinned files and checks their hashes before parsing. Lua input is treated as data.
- Gearfinder reads the top frame of pobb.in. It treats page content as untrusted input and limits decompressed data.
- The background worker checks the sender and binds a short-lived action to a tab and document. Trade navigation uses fixed official destinations.
- Search URLs can reveal their filters to anyone with the link. See the [privacy notice](PRIVACY.md).

This is an early release. No independent security assessment has been performed. Include whether the problem also occurs on the latest release.
