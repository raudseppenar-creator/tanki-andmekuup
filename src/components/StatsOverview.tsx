import { useEffect, useState } from 'react';
import { supabase } from '../supabase';
import { wn8Color } from '../wn8';

type Row = {
  tankId: number;
  battles: number;
  tier: number;
  wins: number;
  avgDirectDamage: number;
  avgSpottingAssist: number;
  avgTrackAssist: number;
  fragsPerBattle: number;
  wn8: number | null;
};

type PeriodStats = {
  battles: number;
  avgTier: string;
  wn8: number | null;
  winPct: string;
  avgDmg: string;
  avgAssist: string;
  avgComb: string;
  frags: string;
};

const PERIODS = [
  { key: 'overall', label: 'Üldine', days: 0 },
  { key: '1d', label: '1 päev', days: 1 },
  { key: '3d', label: '3 päeva', days: 3 },
  { key: '7d', label: '7 päeva', days: 7 },
  { key: '30d', label: '30 päeva', days: 30 },
  { key: '60d', label: '60 päeva', days: 60 },
];

export default function StatsOverview({ rows, accountId }: { rows: Row[]; accountId?: number | null }) {
  const [snapshots, setSnapshots] = useState<any[]>([]);

  useEffect(() => {
    if (!supabase || !accountId) return;
    supabase
      .from('tank_history')
      .select('tank_id, battles, damage_dealt, assisted_damage, updated_at')
      .eq('account_id', accountId)
      .then(({ data }) => {
        if (data) setSnapshots(data);
      });
  }, [accountId, rows]);

  const calcOverall = (): PeriodStats => {
    const b = rows.reduce((a, r) => a + r.battles, 0);
    if (!b) return { battles: 0, avgTier: '—', wn8: null, winPct: '—', avgDmg: '—', avgAssist: '—', avgComb: '—', frags: '—' };
    const wins = rows.reduce((a, r) => a + r.wins, 0);
    const dmg = rows.reduce((a, r) => a + r.avgDirectDamage * r.battles, 0);
    const ast = rows.reduce((a, r) => a + (r.avgSpottingAssist + r.avgTrackAssist) * r.battles, 0);
    const frags = rows.reduce((a, r) => a + r.fragsPerBattle * r.battles, 0);
    const tier = rows.reduce((a, r) => a + r.tier * r.battles, 0);
    const wn8Rows = rows.filter((r) => r.wn8 !== null);
    const wn8Battles = wn8Rows.reduce((a, r) => a + r.battles, 0);
    const wn8 = wn8Battles ? Math.round(wn8Rows.reduce((a, r) => a + (r.wn8 ?? 0) * r.battles, 0) / wn8Battles) : null;

    return {
      battles: b,
      avgTier: (tier / b).toFixed(2),
      wn8,
      winPct: ((wins / b) * 100).toFixed(2) + '%',
      avgDmg: Math.round(dmg / b).toString(),
      avgAssist: Math.round(ast / b).toString(),
      avgComb: Math.round((dmg + ast) / b).toString(),
      frags: (frags / b).toFixed(2),
    };
  };

  const overall = calcOverall();

  const getPeriod = (days: number): PeriodStats => {
    if (days === 0) return overall;
    const cutoff = Date.now() - days * 86400 * 1000;
    let deltaB = 0;
    let deltaDmg = 0;
    let deltaAst = 0;
    let tierSum = 0;
    let wn8Sum = 0;
    let wn8B = 0;

    for (const r of rows) {
      const snap = snapshots.find((s) => s.tank_id === r.tankId);
      if (!snap) continue;
      const snapTime = new Date(snap.updated_at).getTime();
      if (snapTime < cutoff) continue;
      const diffB = Math.max(0, r.battles - (snap.battles ?? r.battles));
      if (diffB > 0) {
        deltaB += diffB;
        deltaDmg += Math.max(0, Math.round(r.avgDirectDamage * r.battles) - (snap.damage_dealt ?? 0));
        deltaAst += Math.max(0, Math.round((r.avgSpottingAssist + r.avgTrackAssist) * r.battles) - (snap.assisted_damage ?? 0));
        tierSum += r.tier * diffB;
        if (r.wn8 !== null) {
          wn8Sum += r.wn8 * diffB;
          wn8B += diffB;
        }
      }
    }

    if (!deltaB) {
      return { battles: 0, avgTier: '—', wn8: null, winPct: '—', avgDmg: '—', avgAssist: '—', avgComb: '—', frags: '—' };
    }

    return {
      battles: deltaB,
      avgTier: (tierSum / deltaB).toFixed(2),
      wn8: wn8B ? Math.round(wn8Sum / wn8B) : null,
      winPct: '—',
      avgDmg: Math.round(deltaDmg / deltaB).toString(),
      avgAssist: Math.round(deltaAst / deltaB).toString(),
      avgComb: Math.round((deltaDmg + deltaAst) / deltaB).toString(),
      frags: '—',
    };
  };

  const cols = PERIODS.map((p) => ({ ...p, stats: getPeriod(p.days) }));

  const metricRows: { label: string; render: (s: PeriodStats) => JSX.Element | string }[] = [
    { label: 'Lahingud', render: (s) => (s.battles ? s.battles.toString() : '0') },
    { label: 'Keskmine tase', render: (s) => s.avgTier },
    {
      label: 'WN8',
      render: (s) =>
        s.wn8 !== null ? (
          <span
            className="inline-block rounded px-2 py-0.5 text-xs font-bold text-white"
            style={{ backgroundColor: wn8Color(s.wn8) }}
          >
            {s.wn8}
          </span>
        ) : (
          '—'
        ),
    },
    { label: 'Võiduprotsent', render: (s) => s.winPct },
    { label: 'Keskmine kahju', render: (s) => s.avgDmg },
    { label: 'Abikahju', render: (s) => s.avgAssist },
    { label: 'Kombineeritud kahju', render: (s) => s.avgComb },
    { label: 'Frags / lahing', render: (s) => s.frags },
  ];

  return (
    <div className="mb-6 overflow-x-auto rounded-xl border border-stone-800 bg-stone-900/80 p-4">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-sm font-semibold uppercase tracking-wider text-amber-400">
          Statistika ülevaade (Perioodid)
        </h3>
        <span className="text-xs text-stone-400">Võrdlus ajas</span>
      </div>
      <table className="w-full min-w-[640px] border-collapse text-left text-sm">
        <thead>
          <tr className="border-b border-stone-800 text-xs text-stone-400">
            <th className="py-2 pr-4 font-medium">Näitaja</th>
            {cols.map((c) => (
              <th key={c.key} className="px-3 py-2 text-right font-medium text-stone-300">
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-stone-800/60">
          {metricRows.map((m) => (
            <tr key={m.label} className="hover:bg-stone-800/40">
              <td className="py-2.5 pr-4 font-medium text-stone-300">{m.label}</td>
              {cols.map((c) => (
                <td key={c.key} className="px-3 py-2.5 text-right font-semibold text-stone-100">
                  {m.render(c.stats)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
