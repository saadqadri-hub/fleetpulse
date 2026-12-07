import { useState } from 'react';
import {
  Activity, BellRing, CarFront, CircleDollarSign, ClipboardList, Fingerprint,
  Languages, LogOut, Plus, RefreshCw, Wrench,
} from 'lucide-react';
import type {
  AuthUser, FleetDashboardPayload, Language, Vehicle,
} from '../shared/types';
import { apiFetch, money, shortDate, timeOnly } from '../shared/format';

interface Props {
  lang: Language;
  onToggleLang: () => void;
  token: string;
  user: AuthUser;
  data: FleetDashboardPayload;
  wsConnected: boolean;
  pushEnabled: boolean;
  onRequestBrowserPush: () => void;
  onSignOut: () => void;
  onRefresh: () => void;
  onUserBiometricEnabled: () => void;
}

const L = {
  en: {
    owner: 'Owner',
    live: 'Live', offline: 'Offline', refresh: 'Refresh', signOut: 'Sign out',
    push: 'Enable alerts', pushOn: 'Alerts on',
    vehicles: 'Vehicles', today: "Today's collection", ownerNet: 'Owner net (month)',
    service: 'Pending service', trips: 'Trips', expenses: 'Expenses',
    maintenance: 'Maintenance', notifications: 'Notifications',
    newTrip: 'New trip', newExpense: 'New expense', newService: 'New service',
    vehicle: 'Vehicle', date: 'Date', amount: 'Amount', fuel: 'Fuel',
    category: 'Category', note: 'Note', title: 'Title', due: 'Due date',
    save: 'Save', driverShare: 'Driver', ownerShare: 'Owner', noData: 'Nothing here yet.',
    biometric: 'Enable biometrics', enable: 'Enable',
  },
  hi: {
    owner: 'मालिक',
    live: 'लाइव', offline: 'ऑफ़लाइन', refresh: 'रिफ्रेश', signOut: 'लॉग आउट',
    push: 'अलर्ट चालू करें', pushOn: 'अलर्ट चालू',
    vehicles: 'वाहन', today: 'आज की कमाई', ownerNet: 'मालिक नेट (महीना)',
    service: 'लंबित सर्विस', trips: 'यात्राएँ', expenses: 'खर्च',
    maintenance: 'रखरखाव', notifications: 'सूचनाएँ',
    newTrip: 'नई यात्रा', newExpense: 'नया खर्च', newService: 'नई सर्विस',
    vehicle: 'वाहन', date: 'तारीख', amount: 'राशि', fuel: 'ईंधन',
    category: 'श्रेणी', note: 'नोट', title: 'शीर्षक', due: 'अंतिम तारीख',
    save: 'सहेजें', driverShare: 'ड्राइवर', ownerShare: 'मालिक', noData: 'अभी कुछ नहीं है।',
    biometric: 'बायोमेट्रिक चालू करें', enable: 'चालू करें',
  },
};

function statusColor(v: Vehicle['status']) {
  return v === 'moving' ? 'bg-emerald-400' : v === 'idle' ? 'bg-slate-400' : 'bg-red-400';
}

export function OwnerDashboard({
  lang, onToggleLang, token, user, data, wsConnected, pushEnabled,
  onRequestBrowserPush, onSignOut, onRefresh, onUserBiometricEnabled,
}: Props) {
  const t = L[lang];
  const [entry, setEntry] = useState({ vehicleId: data.vehicles[0]?.id ?? '', date: new Date().toISOString().slice(0, 10), amount: '', fuelExpense: '' });
  const [expense, setExpense] = useState({ vehicleId: data.vehicles[0]?.id ?? '', category: 'Fuel', amount: '', date: new Date().toISOString().slice(0, 10), note: '' });
  const [schedule, setSchedule] = useState({ vehicleId: data.vehicles[0]?.id ?? '', titleEn: '', dueDate: new Date().toISOString().slice(0, 10) });
  const [busy, setBusy] = useState(false);

  const submit = async (path: string, body: unknown) => {
    setBusy(true);
    try {
      await apiFetch(token, path, { method: 'POST', body: JSON.stringify(body) });
      onRefresh();
    } finally {
      setBusy(false);
    }
  };

  const kpis = [
    { label: t.vehicles, value: String(data.stats.vehicleCount), icon: CarFront, color: 'text-sky-400' },
    { label: t.today, value: money(data.stats.todayCollection), icon: CircleDollarSign, color: 'text-emerald-400' },
    { label: t.ownerNet, value: money(data.stats.monthOwnerNet), icon: Activity, color: 'text-amber-400' },
    { label: t.service, value: String(data.stats.pendingService), icon: Wrench, color: 'text-red-400' },
  ];

  return (
    <div className="min-h-screen bg-[#0B0F17] text-slate-100 pb-10">
      <header className="sticky top-0 z-30 bg-[#0B0F17]/95 border-b border-slate-800 backdrop-blur">
        <div className="max-w-6xl mx-auto px-4 py-3 flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-amber-500/10 border border-amber-500/40 flex items-center justify-center">
            <CarFront className="w-5 h-5 text-amber-400" />
          </div>
          <div className="min-w-0 flex-1">
            <h1 className="text-sm font-bold leading-tight">FleetPulse</h1>
            <p className="text-[10px] text-slate-500 truncate">{user.name} · {t.owner}</p>
          </div>
          <div className={`flex items-center gap-1.5 text-[10px] px-2 py-1 rounded-full border ${wsConnected ? 'border-emerald-500/40 text-emerald-400' : 'border-slate-700 text-slate-500'}`}>
            <span className={`w-1.5 h-1.5 rounded-full ${wsConnected ? 'bg-emerald-400 animate-pulse' : 'bg-slate-500'}`} />
            {wsConnected ? t.live : t.offline}
          </div>
          <button type="button" onClick={onToggleLang} className="btn-ghost flex items-center gap-1.5" aria-label="Toggle language">
            <Languages className="w-3.5 h-3.5" /> {lang === 'en' ? 'हिंदी' : 'EN'}
          </button>
          {!pushEnabled && (
            <button type="button" onClick={onRequestBrowserPush} className="btn-ghost flex items-center gap-1.5" aria-label="Enable push">
              <BellRing className="w-3.5 h-3.5 text-amber-400" /> <span className="hidden sm:inline">{t.push}</span>
            </button>
          )}
          <button type="button" onClick={onRefresh} className="btn-ghost" aria-label="Refresh">
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
          <button type="button" onClick={onSignOut} className="btn-ghost flex items-center gap-1.5">
            <LogOut className="w-3.5 h-3.5" /> <span className="hidden sm:inline">{t.signOut}</span>
          </button>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-5 space-y-5">
        {!user.hasBiometric && (
          <div className="card p-3 flex items-center justify-between gap-3 border-amber-500/30">
            <div className="flex items-center gap-2 text-[11px] text-slate-300">
              <Fingerprint className="w-4 h-4 text-amber-400" /> {t.biometric}
            </div>
            <button
              type="button"
              onClick={async () => { await apiFetch(token, '/api/fleet/biometric', { method: 'POST', body: '{}' }); onUserBiometricEnabled(); }}
              className="btn-ghost"
            >
              {t.enable}
            </button>
          </div>
        )}

        <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {kpis.map((k) => (
            <div key={k.label} className="card p-4">
              <div className="flex items-center justify-between">
                <span className="label normal-case tracking-normal">{k.label}</span>
                <k.icon className={`w-4 h-4 ${k.color}`} />
              </div>
              <p className="text-lg font-bold mt-2">{k.value}</p>
            </div>
          ))}
        </section>

        <section className="space-y-2">
          <h2 className="text-xs font-semibold text-slate-300 flex items-center gap-2">
            <CarFront className="w-4 h-4 text-amber-400" /> {t.vehicles}
          </h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {data.vehicles.map((v) => (
              <div key={v.id} className="card p-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold">{v.number}</p>
                    <p className="text-[10px] text-slate-500">{v.model} · {v.driverName}</p>
                  </div>
                  <span className={`w-2 h-2 rounded-full mt-1 ${statusColor(v.status)}`} />
                </div>
                <div className="mt-3 flex items-center justify-between text-[10px] text-slate-400 font-mono">
                  <span>{v.lat.toFixed(5)}, {v.lng.toFixed(5)}</span>
                  <span>{timeOnly(v.lastSeen)}</span>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="card p-4">
          <h2 className="text-xs font-semibold mb-3 flex items-center gap-2">
            <Plus className="w-4 h-4 text-amber-400" /> {t.newTrip}
          </h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
            <div><span className="label">{t.vehicle}</span>
              <select className="field" value={entry.vehicleId} onChange={(e) => setEntry({ ...entry, vehicleId: e.target.value })}>
                {data.vehicles.map((v) => <option key={v.id} value={v.id}>{v.number}</option>)}
              </select>
            </div>
            <div><span className="label">{t.date}</span>
              <input className="field" type="date" value={entry.date} onChange={(e) => setEntry({ ...entry, date: e.target.value })} />
            </div>
            <div><span className="label">{t.amount}</span>
              <input className="field" type="number" value={entry.amount} onChange={(e) => setEntry({ ...entry, amount: e.target.value })} placeholder="0" />
            </div>
            <div><span className="label">{t.fuel}</span>
              <input className="field" type="number" value={entry.fuelExpense} onChange={(e) => setEntry({ ...entry, fuelExpense: e.target.value })} placeholder="0" />
            </div>
            <button
              type="button"
              disabled={busy || !entry.amount}
              onClick={async () => {
                await submit('/api/fleet/entries', { ...entry, amount: Number(entry.amount), fuelExpense: Number(entry.fuelExpense) });
                setEntry({ ...entry, amount: '', fuelExpense: '' });
              }}
              className="btn-primary disabled:opacity-40"
            >
              {t.save}
            </button>
          </div>
        </section>

        <section className="card p-4">
          <h2 className="text-xs font-semibold mb-3 flex items-center gap-2">
            <ClipboardList className="w-4 h-4 text-amber-400" /> {t.trips}
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[11px]">
              <thead className="text-slate-500 border-b border-slate-800">
                <tr><th className="py-2">{t.date}</th><th>{t.vehicle}</th><th>{t.amount}</th><th>{t.fuel}</th><th>{t.driverShare}</th><th>{t.ownerShare}</th></tr>
              </thead>
              <tbody>
                {data.entries.map((e) => (
                  <tr key={e.id} className="border-b border-slate-800/60">
                    <td className="py-2 text-slate-400">{shortDate(e.date)}</td>
                    <td>{data.vehicles.find((v) => v.id === e.vehicleId)?.number ?? '—'}</td>
                    <td className="text-emerald-400">{money(e.amount)}</td>
                    <td className="text-red-400">{money(e.fuelExpense)}</td>
                    <td>{money(e.driverShare)}</td>
                    <td className="text-amber-400">{money(e.ownerGrossShare)}</td>
                  </tr>
                ))}
                {data.entries.length === 0 && <tr><td colSpan={6} className="py-3 text-slate-500">{t.noData}</td></tr>}
              </tbody>
            </table>
          </div>
        </section>

        <div className="grid lg:grid-cols-2 gap-4">
          <section className="card p-4 space-y-3">
            <h2 className="text-xs font-semibold flex items-center gap-2">
              <CircleDollarSign className="w-4 h-4 text-red-400" /> {t.newExpense}
            </h2>
            <div className="grid grid-cols-2 gap-2">
              <select className="field" value={expense.vehicleId} onChange={(e) => setExpense({ ...expense, vehicleId: e.target.value })}>
                {data.vehicles.map((v) => <option key={v.id} value={v.id}>{v.number}</option>)}
              </select>
              <input className="field" value={expense.category} onChange={(e) => setExpense({ ...expense, category: e.target.value })} placeholder={t.category} />
              <input className="field" type="number" value={expense.amount} onChange={(e) => setExpense({ ...expense, amount: e.target.value })} placeholder={t.amount} />
              <input className="field" type="date" value={expense.date} onChange={(e) => setExpense({ ...expense, date: e.target.value })} />
              <input className="field col-span-2" value={expense.note} onChange={(e) => setExpense({ ...expense, note: e.target.value })} placeholder={t.note} />
            </div>
            <button
              type="button" disabled={busy || !expense.amount} className="btn-primary disabled:opacity-40"
              onClick={async () => {
                await submit('/api/fleet/expenses', { ...expense, amount: Number(expense.amount) });
                setExpense({ ...expense, amount: '', note: '' });
              }}
            >
              {t.save}
            </button>
            <div className="space-y-1.5 pt-1 border-t border-slate-800">
              {data.expenses.map((x) => (
                <div key={x.id} className="flex justify-between text-[11px]">
                  <span className="text-slate-400">{shortDate(x.date)} · {x.category}</span>
                  <span className="text-red-400">{money(x.amount)}</span>
                </div>
              ))}
              {data.expenses.length === 0 && <p className="text-[11px] text-slate-500">{t.noData}</p>}
            </div>
          </section>

          <section className="card p-4 space-y-3">
            <h2 className="text-xs font-semibold flex items-center gap-2">
              <Wrench className="w-4 h-4 text-amber-400" /> {t.maintenance}
            </h2>
            <div className="grid grid-cols-2 gap-2">
              <select className="field" value={schedule.vehicleId} onChange={(e) => setSchedule({ ...schedule, vehicleId: e.target.value })}>
                {data.vehicles.map((v) => <option key={v.id} value={v.id}>{v.number}</option>)}
              </select>
              <input className="field" value={schedule.titleEn} onChange={(e) => setSchedule({ ...schedule, titleEn: e.target.value })} placeholder={t.title} />
              <input className="field col-span-2" type="date" value={schedule.dueDate} onChange={(e) => setSchedule({ ...schedule, dueDate: e.target.value })} />
            </div>
            <button
              type="button" disabled={busy || !schedule.titleEn} className="btn-primary disabled:opacity-40"
              onClick={async () => {
                await submit('/api/fleet/schedules', { vehicleId: schedule.vehicleId, titleEn: schedule.titleEn, titleHi: schedule.titleEn, dueDate: schedule.dueDate });
                setSchedule({ ...schedule, titleEn: '' });
              }}
            >
              {t.save}
            </button>
            <div className="space-y-1.5 pt-1 border-t border-slate-800">
              {data.schedules.map((s) => (
                <div key={s.id} className="flex justify-between text-[11px]">
                  <span className="text-slate-400">{lang === 'hi' ? s.titleHi : s.titleEn} · {shortDate(s.dueDate)}</span>
                  <span className={s.status === 'done' ? 'text-emerald-400' : 'text-amber-400'}>{s.status}</span>
                </div>
              ))}
              {data.schedules.length === 0 && <p className="text-[11px] text-slate-500">{t.noData}</p>}
            </div>
          </section>
        </div>

        <section className="card p-4">
          <h2 className="text-xs font-semibold mb-3 flex items-center gap-2">
            <BellRing className="w-4 h-4 text-amber-400" /> {t.notifications}
          </h2>
          <div className="space-y-2">
            {data.notifications.slice(0, 10).map((n) => (
              <div key={n.id} className="flex gap-2 border-b border-slate-800/60 pb-2 last:border-0">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-400 mt-1.5 shrink-0" />
                <div>
                  <p className="text-[11px] font-semibold text-amber-300">{lang === 'hi' ? n.titleHi : n.titleEn}</p>
                  <p className="text-[11px] text-slate-400">{lang === 'hi' ? n.messageHi : n.messageEn}</p>
                </div>
                <span className="ml-auto text-[10px] text-slate-600 shrink-0">{timeOnly(n.createdAt)}</span>
              </div>
            ))}
            {data.notifications.length === 0 && <p className="text-[11px] text-slate-500">{t.noData}</p>}
          </div>
        </section>
      </main>
    </div>
  );
}
