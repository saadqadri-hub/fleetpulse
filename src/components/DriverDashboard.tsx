import { useState } from 'react';
import {
  CarFront, CircleDollarSign, ClipboardList, Fingerprint, Languages,
  LogOut, MapPin, Plus, RefreshCw, Wallet,
} from 'lucide-react';
import type { AuthUser, FleetDashboardPayload, Language } from '../shared/types';
import { apiFetch, money, shortDate, timeOnly } from '../shared/format';

interface Props {
  lang: Language;
  onToggleLang: () => void;
  token: string;
  user: AuthUser;
  data: FleetDashboardPayload;
  wsConnected: boolean;
  onSignOut: () => void;
  onRefresh: () => void;
  onUserBiometricEnabled: () => void;
}

const L = {
  en: {
    driver: 'Driver', live: 'Live', offline: 'Offline', refresh: 'Refresh', signOut: 'Sign out',
    assigned: 'Assigned vehicle', todayTrips: "Today's trips", todayEarning: "Today's earnings",
    yourShare: 'Your 50% share', newTrip: 'New trip', vehicle: 'Vehicle', date: 'Date',
    amount: 'Amount', fuel: 'Fuel', save: 'Save', trips: 'My trips', noData: 'Nothing here yet.',
    biometric: 'Enable biometrics', enable: 'Enable', location: 'Live location',
  },
  hi: {
    driver: 'ड्राइवर', live: 'लाइव', offline: 'ऑफ़लाइन', refresh: 'रिफ्रेश', signOut: 'लॉग आउट',
    assigned: 'आवंटित वाहन', todayTrips: 'आज की यात्राएँ', todayEarning: 'आज की कमाई',
    yourShare: 'आपका 50% हिस्सा', newTrip: 'नई यात्रा', vehicle: 'वाहन', date: 'तारीख',
    amount: 'राशि', fuel: 'ईंधन', save: 'सहेजें', trips: 'मेरी यात्राएँ', noData: 'अभी कुछ नहीं है।',
    biometric: 'बायोमेट्रिक चालू करें', enable: 'चालू करें', location: 'लाइव लोकेशन',
  },
};

export function DriverDashboard({
  lang, onToggleLang, token, user, data, wsConnected, onSignOut, onRefresh, onUserBiometricEnabled,
}: Props) {
  const t = L[lang];
  const vehicle = data.vehicles[0];
  const [entry, setEntry] = useState({
    vehicleId: vehicle?.id ?? '', date: new Date().toISOString().slice(0, 10), amount: '', fuelExpense: '',
  });
  const [busy, setBusy] = useState(false);

  const todayEntries = data.entries.filter((e) => e.date === new Date().toISOString().slice(0, 10));
  const todayAmount = todayEntries.reduce((s, e) => s + e.amount, 0);
  const myShare = todayEntries.reduce((s, e) => s + e.driverShare, 0);

  const saveTrip = async () => {
    setBusy(true);
    try {
      await apiFetch(token, '/api/fleet/entries', {
        method: 'POST',
        body: JSON.stringify({ ...entry, amount: Number(entry.amount), fuelExpense: Number(entry.fuelExpense) }),
      });
      setEntry({ ...entry, amount: '', fuelExpense: '' });
      onRefresh();
    } finally {
      setBusy(false);
    }
  };

  const kpis = [
    { label: t.todayTrips, value: String(todayEntries.length), icon: ClipboardList, color: 'text-sky-400' },
    { label: t.todayEarning, value: money(todayAmount), icon: CircleDollarSign, color: 'text-emerald-400' },
    { label: t.yourShare, value: money(myShare), icon: Wallet, color: 'text-amber-400' },
  ];

  return (
    <div className="min-h-screen bg-[#0B0F17] text-slate-100 pb-10">
      <header className="sticky top-0 z-30 bg-[#0B0F17]/95 border-b border-slate-800 backdrop-blur">
        <div className="max-w-3xl mx-auto px-4 py-3 flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-amber-500/10 border border-amber-500/40 flex items-center justify-center">
            <CarFront className="w-5 h-5 text-amber-400" />
          </div>
          <div className="min-w-0 flex-1">
            <h1 className="text-sm font-bold leading-tight">FleetPulse</h1>
            <p className="text-[10px] text-slate-500 truncate">{user.name} · {t.driver}</p>
          </div>
          <div className={`flex items-center gap-1.5 text-[10px] px-2 py-1 rounded-full border ${wsConnected ? 'border-emerald-500/40 text-emerald-400' : 'border-slate-700 text-slate-500'}`}>
            <span className={`w-1.5 h-1.5 rounded-full ${wsConnected ? 'bg-emerald-400 animate-pulse' : 'bg-slate-500'}`} />
            {wsConnected ? t.live : t.offline}
          </div>
          <button type="button" onClick={onToggleLang} className="btn-ghost flex items-center gap-1.5" aria-label="Toggle language">
            <Languages className="w-3.5 h-3.5" /> {lang === 'en' ? 'हिंदी' : 'EN'}
          </button>
          <button type="button" onClick={onRefresh} className="btn-ghost" aria-label="Refresh">
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
          <button type="button" onClick={onSignOut} className="btn-ghost flex items-center gap-1.5">
            <LogOut className="w-3.5 h-3.5" /> <span className="hidden sm:inline">{t.signOut}</span>
          </button>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 py-5 space-y-5">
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

        <section className="card p-4">
          <div className="flex items-center justify-between">
            <div>
              <span className="label">{t.assigned}</span>
              <p className="text-base font-bold mt-1">{vehicle?.number ?? '—'}</p>
              <p className="text-[11px] text-slate-500">{vehicle?.model}</p>
            </div>
            <div className={`w-2.5 h-2.5 rounded-full ${vehicle?.status === 'moving' ? 'bg-emerald-400 animate-pulse' : 'bg-slate-400'}`} />
          </div>
          {vehicle && (
            <div className="mt-3 pt-3 border-t border-slate-800 flex items-center gap-2 text-[11px] text-slate-400">
              <MapPin className="w-3.5 h-3.5 text-amber-400" />
              <span className="font-mono">{vehicle.lat.toFixed(5)}, {vehicle.lng.toFixed(5)}</span>
              <span className="ml-auto">{t.location} · {timeOnly(vehicle.lastSeen)}</span>
            </div>
          )}
        </section>

        <section className="grid grid-cols-3 gap-3">
          {kpis.map((k) => (
            <div key={k.label} className="card p-3">
              <div className="flex items-center justify-between">
                <span className="label normal-case tracking-normal">{k.label}</span>
                <k.icon className={`w-3.5 h-3.5 ${k.color}`} />
              </div>
              <p className="text-base font-bold mt-2">{k.value}</p>
            </div>
          ))}
        </section>

        <section className="card p-4">
          <h2 className="text-xs font-semibold mb-3 flex items-center gap-2">
            <Plus className="w-4 h-4 text-amber-400" /> {t.newTrip}
          </h2>
          <div className="grid grid-cols-2 gap-3 items-end">
            <div className="col-span-2"><span className="label">{t.vehicle}</span>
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
            <button type="button" disabled={busy || !entry.amount} onClick={() => void saveTrip()} className="btn-primary disabled:opacity-40">
              {t.save}
            </button>
          </div>
        </section>

        <section className="card p-4">
          <h2 className="text-xs font-semibold mb-3 flex items-center gap-2">
            <ClipboardList className="w-4 h-4 text-amber-400" /> {t.trips}
          </h2>
          <div className="space-y-2">
            {data.entries.map((e) => (
              <div key={e.id} className="flex items-center justify-between border-b border-slate-800/60 pb-2 last:border-0 text-[11px]">
                <div>
                  <p className="font-semibold">{shortDate(e.date)} · {money(e.amount)}</p>
                  <p className="text-slate-500">{t.fuel}: {money(e.fuelExpense)}</p>
                </div>
                <div className="text-right">
                  <p className="text-emerald-400">{money(e.driverShare)}</p>
                  <p className="text-slate-500">{t.yourShare}</p>
                </div>
              </div>
            ))}
            {data.entries.length === 0 && <p className="text-[11px] text-slate-500">{t.noData}</p>}
          </div>
        </section>
      </main>
    </div>
  );
}
