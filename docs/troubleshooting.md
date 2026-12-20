# Troubleshooting

[Installation](installation.md) · [User guide](user-guide.md) · [Report a problem](https://github.com/Nocturnxl/gearfinder/issues/new/choose)

| Symptom | What to check |
| --- | --- |
| The terminal cannot find node | Install Node.js 24 or later, reopen the terminal and run `node --version`. |
| It cannot find setup.mjs | Extract the entire setup ZIP and open the terminal in the folder containing that file. The automatic GitHub source ZIP has a different layout. |
| A file could not be verified | Check access to raw.githubusercontent.com and rerun setup. It reuses verified files. Repeated checksum mismatches should be reported with the filename and release version. |
| Chrome cannot find the manifest | Wait for **Ready** and select the printed Extension directory. Developer builds use dist instead. |
| The normal menu appears | Refresh the page after installation. Check that the extension is enabled and has access to pobb.in. Release Shift. Try an equipped ring on a public sample. Empty slots and generic sockets keep native behaviour. |
| The gear set changed | Let the new loadout finish rendering. Right-click the image again. An old selection expires when its item is replaced. |
| A modifier is unavailable | Look at its source and explanation in Edit filters. Leave it off if its meaning or range is uncertain. |
| The form is empty or opens on the wrong league | Verify the selected game and exact current league. Check the site's sign-in prompt. A populated form with zero matches is a valid search. |
| No listings match | Return to the build, open Adjust last search and try Broaden. Keep the rolls you really need pinned. |

When reporting problems, give the Chrome version, source game, destination game, slot, preset and a minimal example. Omit private build codes, full search URLs, account details and cookies.
