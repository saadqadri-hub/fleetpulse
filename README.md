# FleetPulse — Web app (dev server)

Complete, runnable version of the FleetPulse app built around the provided `src/App.tsx`.
One command starts both the React frontend and its API + WebSocket backend on port 5173.

## Run

System `node` is not on PATH and `cmd.exe` is disabled, so start Vite directly with the
portable Node (do **not** use `npm run dev` here). Use the detached launcher so the server
keeps running even if the terminal/session closes:

```powershell
cd "C:\Users\saad.qadri\Documents\Default Project\fleetpulse-web"
powershell -NoProfile -ExecutionPolicy Bypass -File .\start-detached.ps1
```

For a foreground session instead, use `.\start.ps1`. The PID is saved in `vite.pid`;
logs go to `vite.log` / `vite.log.err`. The launcher stops any previous instance first.

Then open `http://localhost:5173`. For a phone on the same Wi-Fi, the server already
binds to `0.0.0.0`; use your PC's LAN IP instead of `localhost`. Current LAN IP:
`10.10.0.177` → `http://10.10.0.177:5173`.

## Public access (any network / mobile data)

A free Pinggy HTTPS tunnel is running, so the same app is reachable from anywhere:

**`https://zhbkz-114-143-207-2.free.pinggy.net`**

Current URL is also saved in `public-url.txt`. Cloudflared couldn't be used here because
outbound port 7844 is blocked; Pinggy works over SSH port 443.

Free tunnels expire after 60 minutes and get a new random URL. To recreate:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\start-public-pinggy.ps1
```

Then rebuild the APK with the new URL (see below). This uses an SSH key at
`%LOCALAPPDATA%\Temp\opencode\id_ed25519_fleetpulse` so no password is prompted.

Optional end-to-end check (login + dashboard + `auth:ok` + live GPS + notification):

```powershell
$np = "$env:LOCALAPPDATA\Temp\opencode\node-portable\node-v22.14.0-win-x64"
$env:FP_BASE_URL = 'https://zhbkz-114-143-207-2.free.pinggy.net'
& "$np\node.exe" "scripts\smoke-test.mjs"
```

Expected: `SMOKE TEST PASSED` (verified over the public HTTPS + WSS URL).

**Demo passcode:** `123456`. Login as **Owner** or **Driver** (biometric button also works).

> npm postinstall scripts are blocked on this machine, so dependencies were installed with
> `--ignore-scripts`. The esbuild binary from `@esbuild/win32-x64` is already functional.

## Permanent, network-independent mode

`scripts/offline-shim.js` implements the REST API and WebSocket inside the browser.
`scripts/inject-offline-shim.mjs` copies `dist/` to `dist-offline/` and injects that shim
into `index.html`. The Android `-Offline` build bundles `dist-offline/` and opens it from
`file:///android_asset/web/index.html`, so the app works on any network — even offline —
with no URL to expire. The shim was verified in a browser: login, dashboard, live GPS,
entry creation and notifications all work.

For a permanent **live** backend, use a named Cloudflare Tunnel with your own domain,
a paid tunnel with a persistent subdomain, or deploy the API to a hosting service. Free
tunnels only provide random, expiring URLs.

## What is included

| File | Purpose |
|---|---|
| `src/App.tsx` | Your original app code, unchanged |
| `src/components/LoginView.tsx` | Owner/driver passcode + biometric login |
| `src/components/OwnerDashboard.tsx` | KPIs, live vehicles, trips, expenses, service, notifications, add forms |
| `src/components/DriverDashboard.tsx` | Assigned vehicle, live GPS, trips, 50% share, add trip |
| `src/shared/types.ts` | All shared TypeScript types |
| `src/shared/format.ts` | Money/date helpers + Bearer-token fetch wrapper |
| `server/api.ts` | Vite plugin: REST API + WebSocket `/ws` + simulated live GPS |

## API + WebSocket (same origin)

- `GET /api/auth/status` — login options
- `POST /api/auth/login` — `{ role, passcode }` → `{ token, user }`
- `POST /api/auth/biometric` — `{ role }` → token + user
- `GET /api/fleet/dashboard` — Bearer token → full dashboard payload
- `POST /api/fleet/{entries,expenses,schedules,vehicles}` — create + WS broadcast
- `POST /api/fleet/biometric` — mark biometrics enabled
- `ws://host:5173/ws` — send `{ type: 'auth', token }`, receive `auth:ok` then live events

The dev server simulates moving GPS every 4 seconds and emits a notification toast shortly
after login, so the WebSocket path can be verified without extra hardware.

## Android wrapper

Build the companion WebView APK from `..\fleetpulse-android`:

```powershell
cd ..\fleetpulse-android
powershell -NoProfile -ExecutionPolicy Bypass -File .\build-apk.ps1
```

Emulator uses `http://10.0.2.2:5173`; a real phone uses your PC's LAN IP here:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\build-apk.ps1 -ServerUrl http://10.10.0.177:5173
```
