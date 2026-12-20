# Gearfinder privacy notice

## While you use the extension

Gearfinder reads the equipment, selected gear set and build code shown on the top-level pobb.in page. It decodes the build in that tab and sends the selected item to its local extension worker. The worker reads its packaged catalogs. There is no Gearfinder server, account, analytics service or crash reporter.

Opening a search sends your chosen league and search criteria to the official Path of Exile or Path of Exile 2 trade website. The compressed link is reversible. Browser history, history sync and anyone you share the link with can expose those filters. Gearfinder leaves the full export, the build URL, your character's name, unrelated equipment and rare item titles out of the link.

Trade controls sign-in, execution, listings and purchases. Gearfinder has no content script on either trade site and cannot see the results.

## Storage

Chrome's storage permission lets the extension keep your league choices and default preset locally, along with a settings revision. The extension uses temporary session storage for a request fingerprint and expiry associated with a tab and document. It uses these to reject repeated opens. The fingerprint contains no raw item text. The build and recent item edits stay in memory on the page.

Select **Reset** under Extension options to clear saved choices. Reload the build to clear temporary adjustments.

## During installation

The setup program downloads files from the Path of Building Community repositories at raw.githubusercontent.com. GitHub receives normal network request information, including the IP address used to connect. The builder checks file hashes and creates the catalogs locally. It has no need for a build code, browser history, trade account or credentials.
