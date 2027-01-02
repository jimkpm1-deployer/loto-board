# loto-board

A private app. Its code and data are locked in `app.enc`; `shell/` is only the password page.

- `LOTO_KEY` (Settings → Secrets and variables → Actions) holds the app's password. The workflow needs it to add new data.
- `LOTO_SYNC` (optional) is a token that lets the app keep its locked `picks.enc` in the `sync` branch, shared by the owner's devices.
- To check for new data at once: **Actions → Update and publish → Run workflow**.
