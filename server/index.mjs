// Production server for Render/Fly/VM: serves dist/ plus the FleetPulse REST API and WebSocket.
// Usage: node server/index.mjs   (PORT env is respected; Render provides it automatically)
import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomBytes } from 'node:crypto';
import { WebSocketServer, WebSocket } from 'ws';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.resolve(__dirname, '..', 'dist');
const port = Number(process.env.PORT || 3000);

const today = () => new Date().toISOString().slice(0, 10);
const monthPrefix = () => new Date().toISOString().slice(0, 7);
const uid = (prefix) => `${prefix}_${randomBytes(5).toString('hex')}`;
const now = () => new Date().toISOString();

const users = [
  { id: 'u_owner', name: 'Ravi Sharma', role: 'owner', hasBiometric: false },
  { id: 'u_driver', name: 'Sanjay Kumar', role: 'driver', hasBiometric: false, vehicleId: 'v1' },
];
const vehicles = [
  { id: 'v1', number: 'DL-01-AB-1234', model: 'Swift Dzire', driverName: 'Sanjay Kumar', driverId: 'u_driver', lat: 28.6139, lng: 77.209, status: 'moving', lastSeen: now() },
  { id: 'v2', number: 'DL-02-CD-5678', model: 'Toyota Etios', driverName: 'Manoj Yadav', driverId: 'u_driver2', lat: 28.6241, lng: 77.2205, status: 'idle', lastSeen: now() },
  { id: 'v3', number: 'DL-03-EF-9012', model: 'Maruti Ertiga', driverName: 'Imran Ali', driverId: 'u_driver3', lat: 28.5988, lng: 77.1873, status: 'maintenance', lastSeen: now() },
];
const entries = [
  { id: 'e1', vehicleId: 'v1', date: today(), amount: 1850, fuelExpense: 400, driverShare: 725, ownerGrossShare: 725, createdAt: now() },
  { id: 'e2', vehicleId: 'v2', date: today(), amount: 2400, fuelExpense: 500, driverShare: 950, ownerGrossShare: 950, createdAt: now() },
  { id: 'e3', vehicleId: 'v1', date: today(), amount: 1320, fuelExpense: 300, driverShare: 510, ownerGrossShare: 510, createdAt: now() },
];
const expenses = [
  { id: 'x1', vehicleId: 'v3', category: 'Service', amount: 4200, date: today(), note: 'Engine oil + filter', createdAt: now() },
  { id: 'x2', vehicleId: 'v1', category: 'Fuel', amount: 400, date: today(), note: 'Tank full', createdAt: now() },
];
const schedules = [
  { id: 's1', vehicleId: 'v3', titleEn: 'Engine service', titleHi: 'इंजन सर्विस', dueDate: today(), status: 'pending', createdAt: now() },
  { id: 's2', vehicleId: 'v1', titleEn: 'Tyre replacement', titleHi: 'टायर बदलाव', dueDate: '2026-12-20', status: 'pending', createdAt: now() },
];
const notifications = [{
  id: 'n1', titleEn: 'FleetPulse is live', titleHi: 'फ्लीटपल्स लाइव है',
  messageEn: 'Live tracking and expense alerts are active.',
  messageHi: 'लाइव ट्रैकिंग और खर्च अलर्ट सक्रिय हैं।',
  createdAt: now(), read: false,
}];

const tokens = new Map();
const sockets = new Set();

function broadcast(msg) {
  const payload = JSON.stringify(msg);
  for (const ws of sockets) if (ws.readyState === WebSocket.OPEN) ws.send(payload);
}
function notify(titleEn, titleHi, messageEn, messageHi) {
  const notif = { id: uid('n'), titleEn, titleHi, messageEn, messageHi, createdAt: now(), read: false };
  notifications.unshift(notif);
  broadcast({ type: 'notification:new', payload: notif });
}
function send(res, status, body) {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(payload),
  });
  res.end(payload);
}
async function readJson(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 1_000_000) throw new Error('payload too large');
    chunks.push(chunk);
  }
  return size ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {};
}
function authenticated(req) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  return token ? tokens.get(token) || null : null;
}
function dashboardFor(user) {
  const isDriver = user.role === 'driver';
  const monthExpenses = expenses.filter((e) => e.date.startsWith(monthPrefix())).reduce((s, e) => s + e.amount, 0);
  const monthOwnerShare = entries.filter((e) => e.date.startsWith(monthPrefix())).reduce((s, e) => s + e.ownerGrossShare, 0);
  const todayEntries = entries.filter((e) => e.date === today());
  const vehicleOf = (id) => vehicles.find((v) => v.id === id);
  return {
    user,
    vehicles: isDriver ? vehicles.filter((v) => v.driverId === user.id) : vehicles,
    entries: isDriver
      ? entries.filter((e) => vehicleOf(e.vehicleId)?.driverId === user.id).map((e) => ({ ...e, ownerGrossShare: 0 }))
      : entries,
    expenses: isDriver ? [] : expenses,
    schedules: isDriver ? [] : schedules,
    notifications,
    stats: {
      vehicleCount: isDriver ? 1 : vehicles.length,
      todayCollection: isDriver
        ? todayEntries.filter((e) => vehicleOf(e.vehicleId)?.driverId === user.id).reduce((s, e) => s + e.amount, 0)
        : todayEntries.reduce((s, e) => s + e.amount, 0),
      monthOwnerNet: isDriver ? 0 : monthOwnerShare - monthExpenses,
      pendingService: isDriver ? 0 : schedules.filter((s) => s.status !== 'done').length,
    },
  };
}

async function handleApi(req, res, pathname) {
  const method = req.method || 'GET';
  try {
    if (pathname === '/auth/status' && method === 'GET') {
      return send(res, 200, {
        passcodeEnabled: true, biometricSupported: true,
        users: users.map(({ id, name, role, hasBiometric }) => ({ id, name, role, hasBiometric })),
        demoPasscode: '123456',
      });
    }
    if (pathname === '/auth/login' && method === 'POST') {
      const body = await readJson(req);
      const user = users.find((u) => u.role === body.role);
      if (!user || String(body.passcode ?? '') !== '123456') return send(res, 401, { error: 'Invalid passcode' });
      const token = randomBytes(24).toString('hex');
      tokens.set(token, user);
      send(res, 200, { token, user });
      setTimeout(() => notify('Signed in successfully', 'सफलतापूर्वक लॉग इन', `Welcome ${user.name}. Live updates are connected.`, `स्वागत है ${user.name}। लाइव अपडेट जुड़ गए हैं।`), 2500);
      return;
    }
    if (pathname === '/auth/biometric' && method === 'POST') {
      const body = await readJson(req);
      const user = users.find((u) => u.role === body.role);
      if (!user) return send(res, 401, { error: 'Unknown user' });
      user.hasBiometric = true;
      const token = randomBytes(24).toString('hex');
      tokens.set(token, user);
      return send(res, 200, { token, user });
    }

    const user = authenticated(req);
    if (!user) return send(res, 401, { error: 'Unauthorized' });
    if (pathname === '/fleet/dashboard' && method === 'GET') return send(res, 200, dashboardFor(user));
    if (user.role !== 'owner' && pathname !== '/fleet/biometric' && pathname !== '/fleet/entries') {
      return send(res, 403, { error: 'Owner only' });
    }
    if (pathname === '/fleet/biometric' && method === 'POST') {
      user.hasBiometric = true;
      return send(res, 200, { ok: true });
    }
    if (pathname === '/fleet/entries' && method === 'POST') {
      const body = await readJson(req);
      const amount = Number(body.amount);
      const fuel = Number(body.fuelExpense ?? 0);
      const gross = amount - fuel;
      const vehicleId = user.role === 'driver' ? (user.vehicleId || vehicles[0].id) : String(body.vehicleId || vehicles[0].id);
      const entry = { id: uid('e'), vehicleId, date: String(body.date || today()), amount, fuelExpense: fuel, driverShare: gross / 2, ownerGrossShare: gross / 2, createdAt: now() };
      entries.unshift(entry);
      broadcast({ type: 'entry:created', payload: entry });
      notify('New trip recorded', 'नई यात्रा दर्ज', `₹${amount.toLocaleString('en-IN')} trip added.`, `₹${amount.toLocaleString('en-IN')} की यात्रा जोड़ी गई।`);
      return send(res, 201, entry);
    }
    if (pathname === '/fleet/expenses' && method === 'POST') {
      const body = await readJson(req);
      const expense = { id: uid('x'), vehicleId: String(body.vehicleId || vehicles[0].id), category: String(body.category || 'Other'), amount: Number(body.amount), date: String(body.date || today()), note: String(body.note || ''), createdAt: now() };
      expenses.unshift(expense);
      broadcast({ type: 'expense:created', payload: expense });
      notify('Expense added', 'खर्च जोड़ा गया', `${expense.category}: ₹${expense.amount.toLocaleString('en-IN')}`, `${expense.category}: ₹${expense.amount.toLocaleString('en-IN')}`);
      return send(res, 201, expense);
    }
    if (pathname === '/fleet/schedules' && method === 'POST') {
      const body = await readJson(req);
      const sch = { id: uid('s'), vehicleId: String(body.vehicleId || vehicles[0].id), titleEn: String(body.titleEn || 'Service'), titleHi: String(body.titleHi || 'सर्विस'), dueDate: String(body.dueDate || today()), status: 'pending', createdAt: now() };
      schedules.unshift(sch);
      broadcast({ type: 'schedule:updated', payload: sch });
      return send(res, 201, sch);
    }
    if (pathname === '/fleet/vehicles' && method === 'POST') {
      const body = await readJson(req);
      const veh = { id: uid('v'), number: String(body.number || 'NEW-01'), model: String(body.model || 'Vehicle'), driverName: String(body.driverName || '—'), driverId: uid('d'), lat: 28.61 + Math.random() * 0.02, lng: 77.2 + Math.random() * 0.02, status: 'idle', lastSeen: now() };
      vehicles.push(veh);
      broadcast({ type: 'vehicle:updated', payload: veh });
      return send(res, 201, veh);
    }
    return send(res, 404, { error: 'Not found' });
  } catch (err) {
    return send(res, 400, { error: err instanceof Error ? err.message : 'Bad request' });
  }
}

const mime = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
};

async function serveStatic(req, res, pathname) {
  const rel = pathname === '/' ? 'index.html' : decodeURIComponent(pathname).replace(/^\/+/, '');
  let file = path.join(distDir, rel);
  if (!file.startsWith(distDir)) {
    res.writeHead(403).end('Forbidden');
    return;
  }
  try {
    const info = await stat(file);
    if (info.isDirectory()) file = path.join(file, 'index.html');
    const data = await readFile(file);
    res.writeHead(200, { 'Content-Type': mime[path.extname(file)] || 'application/octet-stream' });
    res.end(data);
  } catch {
    // SPA fallback so client-side routes work after a refresh.
    try {
      const data = await readFile(path.join(distDir, 'index.html'));
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(data);
    } catch {
      res.writeHead(404).end('Build the web app first: npm run build');
    }
  }
}

const server = http.createServer(async (req, res) => {
  const pathname = new URL(req.url || '/', 'http://localhost').pathname;
  if (pathname.startsWith('/api/')) return handleApi(req, res, pathname.slice(4));
  return serveStatic(req, res, pathname);
});

const wss = new WebSocketServer({ noServer: true });
server.on('upgrade', (req, socket, head) => {
  if (new URL(req.url || '/', 'http://localhost').pathname !== '/ws') return;
  wss.handleUpgrade(req, socket, head, (ws) => wss.emit('connection', ws, req));
});
wss.on('connection', (ws) => {
  ws.on('message', (raw) => {
    try {
      const msg = JSON.parse(raw.toString());
      if (msg.type !== 'auth') return;
      const user = msg.token ? tokens.get(msg.token) : null;
      if (!user) return ws.close();
      sockets.add(ws);
      ws.send(JSON.stringify({ type: 'auth:ok' }));
      ws.on('close', () => sockets.delete(ws));
    } catch { /* ignore malformed frames */ }
  });
});

setInterval(() => {
  for (const v of vehicles) {
    if (v.status !== 'moving') continue;
    v.lat += (Math.random() - 0.5) * 0.0006;
    v.lng += (Math.random() - 0.5) * 0.0006;
    v.lastSeen = now();
    broadcast({ type: 'vehicle:location', payload: { ...v } });
  }
}, 4000);

server.listen(port, '0.0.0.0', () => {
  console.log(`FleetPulse running on port ${port}`);
});
