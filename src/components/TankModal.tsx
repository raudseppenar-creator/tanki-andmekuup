import { useEffect, useState } from 'react';
import { fetchVehicleGunInfo, type Wn8Exp } from '../api';
import type { TankMoE, TankRow } from '../types';
import { fmtNum, ROMAN } from '../utils';
import { wn8Color, wn8Label } from '../wn8';

type Props = {
  row: TankRow;
  moe: TankMoE | null;
  exp?: Wn8Exp;
  onClose: () => void;
};
const NATION_NAMES: Record<string, string> = {
  ussr: 'NSVL',
  germany: 'Saksamaa',
  usa: 'USA',
  france: 'Prantsusmaa',
  uk: 'Suurbritannia',
  czech: 'Tšehhi',
  japan: 'Jaapan',
  china: 'Hiina',
  poland: 'Poola',
  sweden: 'Rootsi',
  italy: 'Itaalia',
};
export default function TankModal({ row, moe, exp, onClose }: Props) {
  const [gun, setGun] = useState<{ gunName: string; alphaDamage: number } | null>(null);

  useEffect(() => {
    let alive = true;
    fetchVehicleGunInfo(row.tank_id)
      .then((res) => { if (alive) setGun(res); })
      .catch(() => {});
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => { alive = false; window.removeEventListener('keydown', onKey); };
  }, [row.tank_id, onClose]);

  const alpha = gun?.alphaDamage ?? 0;
  const shots = (dmg: number) => (alpha > 0 && dmg > 0 ? `${Math.ceil(dmg / alpha)} lasku` : null);
  const m65 = moe?.mark65 ?? 0;
  const m85 = moe?.mark85 ?? 0;
  const m95 = moe?.mark95 ?? 0;
  const m100 = m95 > 0 ? Math.round(m95 * 1.14) : 0;
  const baseDmg = exp?.expDamage ?? 0;
   const targetDmgForWn8 = (targetWn8: number) => {
    if (baseDmg <= 0) return 0;
    const rDamageC = Math.max(0, (targetWn8 - 375) / 1190);
    const rDamage = rDamageC + 0.22;
    return Math.round(baseDmg * rDamage);
  };

  const wn8Targets = [
    { label: '900', dmg: targetDmgForWn8(900), cls: 'bg-yellow-500 text-stone-950' },
    { label: '1250', dmg: targetDmgForWn8(1250), cls: 'bg-emerald-500 text-stone-950' },
    { label: '1600', dmg: targetDmgForWn8(1600), cls: 'bg-sky-500 text-stone-950' },
    { label: '2450', dmg: targetDmgForWn8(2450), cls: 'bg-fuchsia-500 text-white' },
  ];
    return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl rounded-2xl border border-stone-700/80 bg-stone-900 p-5 text-stone-100 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-4 border-b border-stone-800 pb-4">
          <div className="flex items-center gap-4">
            {row.image && (
              <div className="rounded-xl border border-amber-500/30 bg-stone-950/80 p-2">
                <img src={row.image} alt={row.name} className="h-16 w-24 object-contain" />
              </div>
            )}
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded bg-amber-500/20 px-2 py-0.5 text-xs font-bold text-amber-300">
                  Tase {ROMAN[row.tier - 1]}
                </span>
                <span className="text-xs text-stone-400">{NATION_NAMES[row.nation] ?? row.nation}</span>
                {row.marksOnGun > 0 && (
                  <span className="rounded bg-amber-500/20 px-2 py-0.5 text-xs font-bold text-amber-300">
                    {'★'.repeat(row.marksOnGun)} {row.marksOnGun}/3 GM
                  </span>
                )}
              </div>
              <h2 className="mt-1 font-cinzel text-2xl font-bold text-amber-400">{row.name}</h2>
              {gun && (
                <p className="mt-0.5 text-xs text-stone-400">
                  Suurtükk: <span className="font-semibold text-stone-200">{gun.gunName}</span>
                  {alpha > 0 && (
                    <>
                      {' · '}
                      <span className="font-semibold text-amber-300">{alpha}</span> laskekahju
                    </>
                  )}
                </p>
              )}
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg border border-stone-700 bg-stone-800 px-3 py-1.5 text-xs font-semibold text-stone-300 hover:bg-stone-700 hover:text-white"
          >
            ✕ Sulge
          </button>
        </div>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-stone-800 bg-stone-950/60 p-4">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wider text-stone-400">
                MoE (Gunmark) nõuded
              </p>
              {m95 > 0 && (
                <span className="text-xs text-stone-400">
                  Sinu combined: <strong className="text-amber-300">{fmtNum(Math.round(row.combinedDamage))}</strong>
                </span>
              )}
            </div>
            {m95 > 0 ? (
              <div className="mt-3 grid grid-cols-4 gap-2 text-center">
                {[
                  { stars: '★ (65%)', val: m65 },
                  { stars: '★★ (85%)', val: m85 },
                  { stars: '★★★ (95%)', val: m95 },
                  { stars: '100%', val: m100 },
                ].map((item) => (
                  <div key={item.stars} className="rounded-lg border border-stone-800 bg-stone-900/90 p-2.5">
                    <p className="text-[11px] font-semibold text-amber-400">{item.stars}</p>
                    <p className="mt-1 text-lg font-bold tabular-nums text-white">{fmtNum(item.val)}</p>
                    {shots(item.val) && <p className="mt-0.5 text-[11px] text-stone-400">{shots(item.val)}</p>}
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-4 text-xs text-stone-500">Selle tanki Gunmarki nõuded puuduvad.</p>
            )}
          </div>
          <div className="rounded-xl border border-stone-800 bg-stone-950/60 p-4">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wider text-stone-400">
                WN8 sihtkahju (Target Damage)
              </p>
              <span className={`rounded px-2 py-0.5 text-xs font-bold ${wn8Color(row.wn8)}`}>
                Sinu WN8: {row.wn8 ?? '—'} ({wn8Label(row.wn8)})
              </span>
            </div>
            {baseDmg > 0 ? (
              <div className="mt-3 grid grid-cols-4 gap-2 text-center">
                {wn8Targets.map((t) => (
                  <div key={t.label} className="rounded-lg border border-stone-800 bg-stone-900/90 p-2.5">
                    <span className={`inline-block rounded px-2 py-0.5 text-xs font-bold ${t.cls}`}>{t.label}</span>
                    <p className="mt-1.5 text-lg font-bold tabular-nums text-white">{fmtNum(t.dmg)}</p>
                    {shots(t.dmg) && <p className="mt-0.5 text-[11px] text-stone-400">{shots(t.dmg)}</p>}
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-4 text-xs text-stone-500">Oodatava kahju andmed puuduvad.</p>
            )}
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-5">
          <div className="rounded-xl border border-stone-800 bg-stone-950/50 p-3 text-center">
            <p className="text-[11px] uppercase text-stone-400">Lahingud</p>
            <p className="mt-1 text-base font-bold tabular-nums">{fmtNum(row.battles)}</p>
          </div>
          <div className="rounded-xl border border-stone-800 bg-stone-950/50 p-3 text-center">
            <p className="text-[11px] uppercase text-stone-400">Võiduprotsent</p>
            <p className="mt-1 text-base font-bold tabular-nums text-emerald-400">{row.winRate.toFixed(1)}%</p>
          </div>
          <div className="rounded-xl border border-stone-800 bg-stone-950/50 p-3 text-center">
            <p className="text-[11px] uppercase text-stone-400">Keskm. dmg</p>
            <p className="mt-1 text-base font-bold tabular-nums text-amber-300">
              {fmtNum(Math.round(row.avgDirectDamage))}
            </p>
          </div>
          <div className="rounded-xl border border-stone-800 bg-stone-950/50 p-3 text-center">
            <p className="text-[11px] uppercase text-stone-400">Rekord XP</p>
            <p className="mt-1 text-base font-bold tabular-nums text-amber-300">{fmtNum(row.maxXp)}</p>
          </div>
          <div className="rounded-xl border border-stone-800 bg-stone-950/50 p-3 text-center">
            <p className="text-[11px] uppercase text-stone-400">Rekord fragid</p>
            <p className="mt-1 text-base font-bold tabular-nums text-amber-300">{row.maxFrags}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
