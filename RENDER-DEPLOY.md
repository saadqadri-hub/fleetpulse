# Deploy FleetPulse to Render via GitHub

Everything needed for Render is already in this folder:

| File | Purpose |
|---|---|
| `server/index.mjs` | Production Node server: serves `dist/` + REST API + WebSocket `/ws` |
| `render.yaml` | Render blueprint (free web service, build/start commands, health check) |
| `package.json` | `npm run build` and `npm start` scripts |

## Step 1 — GitHub repo banao

1. https://github.com par login karo (account na ho to signup karo).
2. **New repository** → name `fleetpulse` → **Public** → **Create repository**.
   README/file mat add karo (empty repo chahiye).

## Step 2 — Local code push karo

Is PC par Git installed nahi hai. Pehle Git install karo: https://git-scm.com/download/win
(ya portable Git use karo). Phir is folder me:

```powershell
cd "C:\Users\saad.qadri\Documents\Default Project\fleetpulse-web"
git init
git add .
git commit -m "FleetPulse deploy-ready app"
git remote add origin https://github.com/<YOUR-USERNAME>/fleetpulse.git
git branch -M main
git push -u origin main
```

`<YOUR-USERNAME>` apne GitHub username se replace karo. Push ke liye GitHub browser login
ya Personal Access Token maang sakta hai.

## Step 3 — Render ko GitHub se connect karo

1. https://render.com par jao → **Sign up with GitHub** (yahi GitHub ↔ Render connect hai).
2. Dashboard → **New +** → **Web Service**.
3. GitHub repo `fleetpulse` → **Connect**. (Pehli baar "Install" / "Configure account"
   par click karke repo access dena padega.)
4. Render `render.yaml` apne aap detect karega → **Apply** dabao.
   Ya manually bharo:
   - Runtime: `Node`
   - Build Command: `npm install && npm run build`
   - Start Command: `node server/index.mjs`
   - Plan: `Free`
   - Health Check Path: `/api/auth/status`
5. **Create Web Service** → deploy shuru hoga (~2-5 min).

## Step 4 — Public URL verify karo

Deploy ke baad URL milega, jaise:

```
https://fleetpulse.onrender.com
```

Browser me kholo: `https://fleetpulse.onrender.com/api/auth/status`
→ JSON dikhna chahiye (HTTP 200). Website bhi usi URL par chalegi.

## Step 5 — APK ko us URL se jodo

```powershell
cd "C:\Users\saad.qadri\Documents\Default Project\fleetpulse-android"
$u = 'https://fleetpulse.onrender.com'
powershell -NoProfile -ExecutionPolicy Bypass -File .\build-apk.ps1 -ServerUrl $u -OutputName FleetPulse-WebView-Render.apk
```

Ab ye APK kisi bhi network se chalega — stable URL, koi expiry nahi.

## Important notes

- **Free plan sleep**: 15 min inactivity ke baad service suspend ho jati hai. Pehla request
  30-60 sec le sakta hai (cold start). APK me error screen aaye to **Retry** dabao.
- **Data abhi memory me hai** (mock). Deploy ke baad restart par data reset hoga. Persistent
  "live data" ke liye Render ka free Postgres ya Supabase/Neon jodo — batado to main wiring
  kar deta hoon.
- WebSocket Render free par supported hai, isliye live GPS/notifications chalenge.

## Meri limitation

Mere paas aapka GitHub/Render login nahi hai aur is PC par Git/gh CLI bhi nahi hai.
Isliye actual "Connect to GitHub" click aapko browser me karna padega. Upar ke steps
exact hain — mainne saara code/server/blueprint tayyar kar diya hai.
