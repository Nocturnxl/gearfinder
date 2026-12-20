# Install Gearfinder

[Back to Gearfinder](../README.md) · [First search](quick-start.md) · [Troubleshooting](troubleshooting.md)

You need desktop Chrome, internet access during setup and [Node.js 24 or newer](https://nodejs.org/). The same setup ZIP works across operating systems. Manual testing was on Windows 11.

## Download and verify

1. Get [Gearfinder-Setup.zip](https://github.com/Nocturnxl/gearfinder/releases/latest/download/Gearfinder-Setup.zip) and [SHA256SUMS.txt](https://github.com/Nocturnxl/gearfinder/releases/latest/download/SHA256SUMS.txt) from the same [release](https://github.com/Nocturnxl/gearfinder/releases/latest).
2. Optionally check the ZIP before extracting it. Open a terminal in your download folder and run the command for your system.

| System | Command |
| --- | --- |
| Windows PowerShell | `Get-FileHash .\Gearfinder-Setup.zip -Algorithm SHA256` |
| macOS | `shasum -a 256 -c SHA256SUMS.txt` |
| Linux | `sha256sum -c SHA256SUMS.txt` |

On Windows, compare the 64 characters under Hash with the first value in SHA256SUMS.txt. Upper and lower case are equivalent. Stop if the values differ.

## Build the catalogs

1. Extract the ZIP into a folder you own, such as Documents/Gearfinder. Keep the directory structure intact.
2. In Windows Explorer, open the folder containing `setup.mjs`, right-click an empty area and choose **Open in Terminal**. On macOS or Linux, open a terminal in the same directory.
3. Run `node --version` to check for version 24 or newer. Then run the setup command.

```sh
node setup.mjs
```

The script fetches 115 pinned files from the Path of Building Community repositories on GitHub. It verifies every file, builds the two English game catalogs, then checks the resulting data against the release hashes. It writes the Chrome manifest after both catalogs pass. No admin rights, npm dependencies, account or build export are required.

## Load in Chrome

1. Wait for **Ready**. Copy the displayed path if helpful.
2. Open `chrome://extensions`. Turn on **Developer mode** and click **Load unpacked**.
3. Choose the **Extension** directory printed by setup. It contains `manifest.json`.
4. Check that **Gearfinder for pobb.in** is enabled. Refresh any existing build pages.

Keep the Extension folder in place. You can close the terminal. [Try a first search](quick-start.md).

## Update or remove

Unpacked extensions update manually. Extract the new ZIP separately, run setup and check for **Ready**. After closing old build tabs, replace the contents of the original Extension folder with the newly generated files. Keep the original folder path, then click **Reload** on the Gearfinder card. Recheck league choices after catalog updates.

To uninstall, choose **Remove** on that card. You can then delete your local setup folder. Removing an extension does not clear trade URLs from your browser history.
