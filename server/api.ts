import { randomBytes } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Plugin } from 'vite';
import { WebSocket, WebSocketServer } from 'ws';
import type {
  AppNotification,
  AuthUser,
  FleetDashboardPayload,
  MaintenanceSchedule,
  TripEntry,
  Vehicle,
  VehicleExpense,
  WsServerMessage,
} from '../src/shared/types';

const today = () => new Date().toISOString().slice(0, 10);
const monthPrefix = () => new Date().toISOString().slice(0, 7);
const uid = (prefix: string) => `${prefix}_${randomBytes(5).toString('hex')}`;
const now = () => new Date().toISOString();

const users: AuthUser[] = [
  { id: 'u_owner', name: 'Ravi Sharma', role: 'owner', hasBiometric: false },
  { id: 'u_driver', name: 'Sanjay Kumar', role: 'driver', hasBiometric: false, vehicleId: 'v1' },
];

const vehicles: Vehicle[] = [
  {
    id: 'v1', number: 'DL-01-AB-1234', model: 'Swift Dzire', driverName: 'Sanjay Kumar',
    driverId: 'u_driver', lat: 28.6139, lng: 77.209, status: 'moving', lastSeen: now(),
  },
  {
    id: 'v2', number: 'DL-02-CD-5678', model: 'Toyota Etios', driverName: 'Manoj Yadav',
    driverId: 'u_driver2', lat: 28.6241, lng: 77.2205, status: 'idle', lastSeen: now(),
  },
  {
    id: 'v3', number: 'DL-03-EF-9012', model: 'Maruti Ertiga', driverName: 'Imran Ali',
    driverId: 'u_driver3', lat: 28.5988, lng: 77.1873, status: 'maintenance', lastSeen: now(),
  },
];

const entries: TripEntry[] = [
  { id: 'e1', vehicleId: 'v1', date: today(), amount: 1850, fuelExpense: 400, driverShare: 725, ownerGrossShare: 725, createdAt: now() },
  { id: 'e2', vehicleId: 'v2', date: today(), amount: 2400, fuelExpense: 500, driverShare: 950, ownerGrossShare: 950, createdAt: now() },
  { id: 'e3', vehicleId: 'v1', date: today(), amount: 1320, fuelExpense: 300, driverShare: 510, ownerGrossShare: 510, createdAt: now() },
];

const expenses: VehicleExpense[] = [
  { id: 'x1', vehicleId: 'v3', category: 'Service', amount: 4200, date: today(), note: 'Engine oil + filter', createdAt: now() },
  { id: 'x2', vehicleId: 'v1', category: 'Fuel', amount: 400, date: today(), note: 'Tank full', createdAt: now() },
];

const schedules: MaintenanceSchedule[] = [
  { id: 's1', vehicleId: 'v3', titleEn: 'Engine service', titleHi: 'इंजन सर्विस', dueDate: today(), status: 'pending', createdAt: now() },
  { id: 's2', vehicleId: 'v1', titleEn: 'Tyre replacement', titleHi: 'टायर बदलाव', dueDate: '2026-12-20', status: 'pending', createdAt: now() },
];

const notifications: AppNotification[] = [
  {
    id: 'n1', titleEn: 'FleetPulse is live', titleHi: 'फ्लीटपल्स लाइव है',
    messageEn: 'Live tracking and expense alerts are active.',
    messageHi: 'लाइव ट्रैकिंग और खर्च अलर्ट सक्रिय हैं।',
    createdAt: now(), read: false,
  },
];

const tokens = new Map<string, AuthUser>();
const sockets = new Set<WebSocket>();

function broadcast(msg: WsServerMessage) {
  const payload = JSON.stringify(msg);
  for (const ws of sockets) {
    if (ws.readyState === WebSocket.OPEN) ws.send(payload);
  }
}

function notify(titleEn: string, titleHi: string, messageEn: string, messageHi: string) {
  const notif: AppNotification = {
    id: uid('n'), titleEn, titleHi, messageEn, messageHi, createdAt: now(), read: false,
  };
  notifications.unshift(notif);
  broadcast({ type: 'notification:new', payload: notif });
}

function send(res: ServerResponse, status: number, body: unknown) {
  const payload = JSON.stringify(body);
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Content-Length', Buffer.byteLength(payload));
  res.end(payload);
}

async function readJson(req: IncomingMessage): Promise<any> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    const buf = chunk as Buffer;
    size += buf.length;
    if (size > 1_000_000) throw new Error('payload too large');
    chunks.push(buf);
  }
  if (size === 0) return {};
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

function authenticated(req: IncomingMessage): AuthUser | null {
  const header = req.headers.authorization ?? '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  return token ? tokens.get(token) ?? null : null;
}

function dashboardFor(user: AuthUser): FleetDashboardPayload {
  const isDriver = user.role === 'driver';
  const monthExpenses = expenses
    .filter((e) => e.date.startsWith(monthPrefix()))
    .reduce((sum, e) => sum + e.amount, 0);
  const monthOwnerShare = entries
    .filter((e) => e.date.startsWith(monthPrefix()))
    .reduce((sum, e) => sum + e.ownerGrossShare, 0);
  const todayCollection = entries
    .filter((e) => e.date === today())
    .reduce((sum, e) => sum + e.amount, 0);

  return {
    user,
    vehicles: isDriver ? vehicles.filter((v) => v.driverId === user.id) : vehicles,
    entries: isDriver
      ? entries.filter((e) => vehicles.find((v) => v.id === e.vehicleId)?.driverId === user.id)
          .map((e) => ({ ...e, ownerGrossShare: 0 }))
      : entries,
    expenses: isDriver ? [] : expenses,
    schedules: isDriver ? [] : schedules,
    notifications,
    stats: {
      vehicleCount: isDriver ? 1 : vehicles.length,
      todayCollection: isDriver
        ? entries.filter((e) => e.date === today() && vehicles.find((v) => v.id === e.vehicleId)?.driverId === user.id)
            .reduce((sum, e) => sum + e.amount, 0)
        : todayCollection,
      monthOwnerNet: isDriver ? 0 : monthOwnerShare - monthExpenses,
      pendingService: isDriver ? 0 : schedules.filter((s) => s.status !== 'done').length,
    },
  };
}

export function fleetApiPlugin(): Plugin {
  return {
    name: 'fleetpulse-dev-api',
    configureServer(server) {
      server.middlewares.use('/api', async (req, res, next) => {
        try {
          const url = new URL(req.url ?? '/', 'http://localhost');
          const path = url.pathname;
          const method = req.method ?? 'GET';

          if (path === '/auth/status' && method === 'GET') {
            send(res, 200, {
              passcodeEnabled: true,
              biometricSupported: true,
              users: users.map(({ id, name, role, hasBiometric }) => ({ id, name, role, hasBiometric })),
              demoPasscode: '123456',
            });
            return;
          }

          if (path === '/auth/login' && method === 'POST') {
            const body = await readJson(req);
            const user = users.find((u) => u.role === body.role);
            if (!user || String(body.passcode ?? '') !== '123456') {
              send(res, 401, { error: 'Invalid passcode' });
              return;
            }
            const token = randomBytes(24).toString('hex');
            tokens.set(token, user);
            send(res, 200, { token, user });
            setTimeout(() => notify(
              'Signed in successfully', 'सफलतापूर्वक लॉग इन',
              `Welcome ${user.name}. Live updates are connected.`,
              `स्वागत है ${user.name}। लाइव अपडेट जुड़ गए हैं।`
            ), 2500);
            return;
          }

          if (path === '/auth/biometric' && method === 'POST') {
            const body = await readJson(req);
            const user = users.find((u) => u.role === body.role);
            if (!user) {
              send(res, 401, { error: 'Unknown user' });
              return;
            }
            user.hasBiometric = true;
            const token = randomBytes(24).toString('hex');
            tokens.set(token, user);
            send(res, 200, { token, user });
            return;
          }

          const user = authenticated(req);
          if (!user) {
            send(res, 401, { error: 'Unauthorized' });
            return;
          }

          if (path === '/fleet/dashboard' && method === 'GET') {
            send(res, 200, dashboardFor(user));
            return;
          }

          if (user.role !== 'owner' && path !== '/fleet/biometric' && path !== '/fleet/entries') {
            send(res, 403, { error: 'Owner only' });
            return;
          }

          if (path === '/fleet/biometric' && method === 'POST') {
            user.hasBiometric = true;
            send(res, 200, { ok: true });
            return;
          }

          if (path === '/fleet/entries' && method === 'POST') {
            const body = await readJson(req);
            const amount = Number(body.amount);
            const fuel = Number(body.fuelExpense ?? 0);
            const gross = amount - fuel;
            const vehicleId = user.role === 'driver'
              ? (user.vehicleId ?? vehicles[0].id)
              : String(body.vehicleId ?? vehicles[0].id);
            const entry: TripEntry = {
              id: uid('e'), vehicleId,
              date: String(body.date ?? today()), amount, fuelExpense: fuel,
              driverShare: gross / 2, ownerGrossShare: gross / 2, createdAt: now(),
            };
            entries.unshift(entry);
            broadcast({ type: 'entry:created', payload: entry });
            notify('New trip recorded', 'नई यात्रा दर्ज',
              `₹${amount.toLocaleString('en-IN')} trip added.`,
              `₹${amount.toLocaleString('en-IN')} की यात्रा जोड़ी गई।`);
            send(res, 201, entry);
            return;
          }

          if (path === '/fleet/expenses' && method === 'POST') {
            const body = await readJson(req);
            const expense: VehicleExpense = {
              id: uid('x'), vehicleId: String(body.vehicleId ?? vehicles[0].id),
              category: String(body.category ?? 'Other'), amount: Number(body.amount),
              date: String(body.date ?? today()), note: String(body.note ?? ''), createdAt: now(),
            };
            expenses.unshift(expense);
            broadcast({ type: 'expense:created', payload: expense });
            notify('Expense added', 'खर्च जोड़ा गया',
              `${expense.category}: ₹${expense.amount.toLocaleString('en-IN')}`,
              `${expense.category}: ₹${expense.amount.toLocaleString('en-IN')}`);
            send(res, 201, expense);
            return;
          }

          if (path === '/fleet/schedules' && method === 'POST') {
            const body = await readJson(req);
            const sch: MaintenanceSchedule = {
              id: uid('s'), vehicleId: String(body.vehicleId ?? vehicles[0].id),
              titleEn: String(body.titleEn ?? 'Service'), titleHi: String(body.titleHi ?? 'सर्विस'),
              dueDate: String(body.dueDate ?? today()), status: 'pending', createdAt: now(),
            };
            schedules.unshift(sch);
            broadcast({ type: 'schedule:updated', payload: sch });
            send(res, 201, sch);
            return;
          }

          if (path === '/fleet/vehicles' && method === 'POST') {
            const body = await readJson(req);
            const veh: Vehicle = {
              id: uid('v'), number: String(body.number ?? 'NEW-01'),
              model: String(body.model ?? 'Vehicle'), driverName: String(body.driverName ?? '—'),
              driverId: uid('d'), lat: 28.61 + Math.random() * 0.02,
              lng: 77.20 + Math.random() * 0.02, status: 'idle', lastSeen: now(),
            };
            vehicles.push(veh);
            broadcast({ type: 'vehicle:updated', payload: veh });
            send(res, 201, veh);
            return;
          }

          next();
        } catch (err) {
          send(res, 400, { error: err instanceof Error ? err.message : 'Bad request' });
        }
      });

      const httpServer = server.httpServer;
      if (!httpServer) return;

      const wss = new WebSocketServer({ noServer: true });
      httpServer.on('upgrade', (req, socket, head) => {
        const url = new URL(req.url ?? '/', 'http://localhost');
        if (url.pathname !== '/ws') return;
        wss.handleUpgrade(req, socket, head, (ws) => wss.emit('connection', ws, req));
      });

      wss.on('connection', (ws) => {
        ws.on('message', (raw) => {
          try {
            const msg = JSON.parse(raw.toString()) as { type?: string; token?: string };
            if (msg.type !== 'auth') return;
            const user = msg.token ? tokens.get(msg.token) : null;
            if (!user) {
              ws.close();
              return;
            }
            sockets.add(ws);
            ws.send(JSON.stringify({ type: 'auth:ok' }));
            ws.on('close', () => sockets.delete(ws));
          } catch {
            // ignore malformed frames
          }
        });
      });

      const gpsTimer = setInterval(() => {
        for (const veh of vehicles) {
          if (veh.status !== 'moving') continue;
          veh.lat += (Math.random() - 0.5) * 0.0006;
          veh.lng += (Math.random() - 0.5) * 0.0006;
          veh.lastSeen = now();
          broadcast({ type: 'vehicle:location', payload: { ...veh } });
        }
      }, 4000);

      httpServer.on('close', () => {
        clearInterval(gpsTimer);
        wss.close();
      });
    },
  };
}
