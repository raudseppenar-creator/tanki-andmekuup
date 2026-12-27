import type { TankMoE, TankRow } from '../types';
import { fmtNum, ROMAN } from '../utils';

export type MoePoint = { recorded_date: string; mark95: number };
export type MarkAchieved = { tank_id: number; mark_level: number; achieved_at: string; battles_at_achievement?: number | null };

type Props = {
  rows: TankRow[];
  moeReqs: Map<number, TankMoE>;
  moeHistory: Map<number, MoePoint[]>;
  achievements: MarkAchieved[];
  onSelectTank: (row: TankRow) => void;
  lang: 'et' | 'en' | 'ru';
};

const L = {
  et: { nation: 'Riik', type: 'Tüüp', tier: 'Tase', name: 'Tank', trend: '30p Trend', yourMoe: 'Sinu MoE', mastery: 'Mastery', date3: '3. Mark aeg', battles: 'lah.' },
  en: { nation: 'Nation', type: 'Type', tier: 'Tier', name: 'Name', trend: '30d Trend', yourMoe: 'Your MoE', mastery: 'Mastery', date3: '3rd Mark Date', battles: 'battles' },
  ru: { nation: 'Нация', type: 'Тип', tier: 'Ур.', name: 'Танк', trend: '30д Тренд', yourMoe: 'Отметки', mastery: 'Мастерство', date3: 'Дата 3 отм.', battles: 'боёв' },
};

const FLAG_STYLE: Record<string, string> = {
  ussr: 'bg-red-700 border-amber-400',
  germany: 'bg-gradient-to-b from-black via-red-600 to-amber-400',
  usa: 'bg-gradient-to-r from-blue-800 via-red-600 to-white',
  france: 'bg-gradient-to-r from-blue-700 via-white to-red-600',
  uk: 'bg-gradient-to-br from-blue-900 via-white to-red-600',
  czech: 'bg-gradient-to-b from-white to-red-600 border-l-4 border-l-blue-800',
  japan: 'bg-white border-red-600',
  china: 'bg-red-600 border-amber-400',
  poland: 'bg-gradient-to-b from-white to-red-600',
  sweden: 'bg-blue-600 border-amber-400',
  italy: 'bg-gradient-to-r from-emerald-600 via-white to-red-600',
};

const TYPE_ICON: Record<string, { icon: string; cls: string }> = {
  lightTank: { icon: '◆', cls: 'text-emerald-400' },
  mediumTank: { icon: '◆', cls: 'text-amber-400' },
  heavyTank: { icon: '☰', cls: 'text-stone-300' },
  'AT-SPG': { icon: '▼', cls: 'text-sky-400' },
  SPG: { icon: '■', cls: 'text-rose-400' },
};

const MASTERY_BADGE: Record<number, { label: string; cls: string }> = {
  4: { label: 'M', cls: 'border-amber-400 bg-amber-500/20 text-amber-300' },
  3: { label: '1', cls: 'border-stone-400 bg-stone-500/20 text-stone-200' },
  2: { label: '2', cls: 'border-amber-700 bg-amber-800/20 text-amber-500' },
  1: { label: '3', cls: 'border-stone-600 bg-stone-800 text-stone-400' },
};
function TrendSparkline({ points }: { points: MoePoint[] }) {
  if (points.length < 2) {
    return <span className="text-xs text-stone-500">—</span>;
  }
  const first = points[0].mark95;
  const last = points[points.length - 1].mark95;
  const pct = first > 0 ? ((last - first) / first) * 100 : 0;
  const isDown = pct < -0.01;
  const isUp = pct > 0.01;
  const color = isDown ? '#34d399' : isUp ? '#f87171' : '#a8a29e';

  const vals = points.map((p) => p.mark95);
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const span = Math.max(1, max - min);
  const w = 72;
  const h = 22;

  const coords = vals.map((v, i) => {
    const x = (i / (vals.length - 1)) * (w - 6) + 3;
    const y = h - 3 - ((v - min) / span) * (h - 6);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  const lastPt = coords[coords.length - 1].split(',');

  return (
    <div className="inline-flex items-center gap-2">
      <svg width={w} height={h} className="overflow-visible">
        <polyline fill="none" stroke={color} strokeWidth="1.8" points={coords.join(' ')} />
        <circle cx={lastPt[0]} cy={lastPt[1]} r="2.5" fill={color} />
      </svg>
      <span className={`text-xs font-semibold tabular-nums ${isDown ? 'text-emerald-400' : isUp ? 'text-rose-400' : 'text-stone-400'}`}>
        {pct > 0 ? `+${pct.toFixed(2)}%` : `${pct.toFixed(2)}%`}
      </span>
    </div>
  );
}

export default function ThreeMoeTable({ rows, moeReqs, moeHistory, achievements, onSelectTank, lang }: Props) {
  const T = L[lang] ?? L.et;
  const thirdMarkMap = new Map<number, MarkAchieved>();
  for (const a of achievements) {
    if (a.mark_level === 3) thirdMarkMap.set(a.tank_id, a);
  }

  return (
    <div className="overflow-x-auto rounded-2xl border border-stone-800 bg-stone-900/70">
      <table className="w-full min-w-[920px] border-collapse text-left text-sm">
        <thead>
          <tr className="border-b border-stone-800 bg-stone-950/60 text-[11px] font-semibold uppercase tracking-wider text-stone-400">
            <th className="px-3 py-3 text-center">{T.nation}</th>
            <th className="px-2 py-3 text-center">{T.type}</th>
            <th className="px-2 py-3 text-center">{T.tier}</th>
            <th className="px-3 py-3">{T.name}</th>
            <th className="px-3 py-3 text-right">★ 65%</th>
            <th className="px-3 py-3 text-right">★★ 85%</th>
            <th className="px-3 py-3 text-right">★★★ 95%</th>
            <th className="px-3 py-3 text-right">100%</th>
            <th className="px-4 py-3 text-center">{T.trend}</th>
            <th className="px-3 py-3 text-center">{T.yourMoe}</th>
            <th className="px-3 py-3 text-center">{T.mastery}</th>
            <th className="px-3 py-3 text-right">{T.date3}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-stone-800/70">
          {rows.map((row) => {
            const moe = moeReqs.get(row.tank_id);
            const m65 = moe?.mark65 ?? 0;
            const m85 = moe?.mark85 ?? 0;
            const m95 = moe?.mark95 ?? 0;
            const m100 = m95 > 0 ? Math.round(m95 * 1.14) : 0;
            const tIcon = TYPE_ICON[row.type] ?? { icon: '•', cls: 'text-stone-400' };
            const mastery = MASTERY_BADGE[row.markOfMastery];
            const ach3 = thirdMarkMap.get(row.tank_id);
            const dateStr = ach3?.achieved_at
              ? new Date(ach3.achieved_at).toLocaleDateString(lang === 'en' ? 'en-GB' : lang === 'ru' ? 'ru-RU' : 'et-EE')
              : null;

            return (
              <tr
                key={row.tank_id}
                onClick={() => onSelectTank(row)}
                className="cursor-pointer transition hover:bg-stone-800/60"
              >
                <td className="px-3 py-2.5 text-center">
                  <span
                    title={row.nation}
                    className={`inline-block h-3.5 w-5 rounded-[2px] border border-stone-600 ${FLAG_STYLE[row.nation] ?? 'bg-stone-700'}`}
                  />
                </td>
                <td className={`px-2 py-2.5 text-center text-xs font-bold ${tIcon.cls}`}>{tIcon.icon}</td>
                <td className="px-2 py-2.5 text-center font-bold text-amber-400">{ROMAN[row.tier - 1]}</td>
                <td className="px-3 py-2.5">
                  <div className="flex items-center gap-2.5">
                    {row.image && <img src={row.image} alt={row.name} className="h-8 w-12 object-contain" />}
                    <span className="font-semibold text-amber-200">{row.name}</span>
                  </div>
                </td>
                <td className="px-3 py-2.5 text-right font-semibold tabular-nums text-stone-300">{m65 > 0 ? fmtNum(m65) : '—'}</td>
                <td className="px-3 py-2.5 text-right font-semibold tabular-nums text-stone-200">{m85 > 0 ? fmtNum(m85) : '—'}</td>
                <td className="px-3 py-2.5 text-right font-bold tabular-nums text-amber-300">{m95 > 0 ? fmtNum(m95) : '—'}</td>
                <td className="px-3 py-2.5 text-right font-semibold tabular-nums text-stone-300">{m100 > 0 ? fmtNum(m100) : '—'}</td>
                <td className="px-4 py-2.5 text-center">
                  <TrendSparkline points={moeHistory.get(row.tank_id) ?? []} />
                </td>
                <td className="px-3 py-2.5 text-center">
                  {row.marksOnGun > 0 ? (
                    <span className="font-bold tracking-widest text-amber-400">{'|'.repeat(row.marksOnGun)}</span>
                  ) : (
                    <span className="text-stone-600">—</span>
                  )}
                </td>
                <td className="px-3 py-2.5 text-center">
                  {mastery ? (
                    <span className={`inline-flex h-6 w-6 items-center justify-center rounded-full border text-xs font-extrabold ${mastery.cls}`}>
                      {mastery.label}
                    </span>
                  ) : (
                    <span className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-stone-800 text-xs text-stone-700">
                      M
                    </span>
                  )}
                </td>
                <td className="px-3 py-2.5 text-right text-xs tabular-nums">
                  {dateStr ? (
                    <span className="rounded bg-amber-500/15 px-2 py-0.5 font-semibold text-amber-300">
                      {dateStr}
                      {ach3?.battles_at_achievement ? ` (${ach3.battles_at_achievement} ${T.battles})` : ''}
                    </span>
                  ) : (
                    <span className="text-stone-600">—</span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
