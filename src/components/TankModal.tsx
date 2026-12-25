import { useEffect, useState } from 'react';
import { fetchVehicleGunInfo, type Wn8Exp } from '../api';
import type { TankMoE, TankRow } from '../types';
import { fmtNum, NATION_LABELS, ROMAN } from '../utils';
import { wn8Color, wn8Label } from '../wn8';

type Props = {
  row: TankRow;
  moe: TankMoE | null;
  exp?: Wn8Exp;
  onClose: () => void;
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
  const wn8Targets = [
    { label: '900', dmg: Math.round(baseDmg * 0.72), cls: 'bg-yellow-500 text-stone-950' },
    { label: '1250', dmg: Math.round(baseDmg * 0.92), cls: 'bg-emerald-500 text-stone-950' },
    { label: '1600', dmg: Math.round(baseDmg * 1.12), cls: 'bg-sky-500 text-stone-950' },
    { label: '2450', dmg: Math.round(baseDmg * 1.55), cls: 'bg-fuchsia-500 text-white' },
  ];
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
