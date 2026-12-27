import { useMemo, useState } from 'react';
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

type ColKey = 'nation' | 'type' | 'tier' | 'name' | 'm65' | 'm85' | 'm95' | 'm100' | 'trend' | 'yourMoe' | 'mastery' | 'date3';

const L = {
  et: { nation: 'Riik', type: 'Tüüp', tier: 'Tase', name: 'Tank', trend: '30p Trend', yourMoe: 'Sinu MoE', mastery: 'Mastery', date3: '3. Mark aeg', battles: 'lah.', prev: 'Eelmine', next: 'Järgmine' },
  en: { nation: 'Nation', type: 'Type', tier: 'Tier', name: 'Name', trend: '30d Trend', yourMoe: 'Your MoE', mastery: 'Mastery', date3: '3rd Mark Date', battles: 'battles', prev: 'Previous', next: 'Next' },
  ru: { nation: 'Нация', type: 'Тип', tier: 'Ур.', name: 'Танк', trend: '30д Тренд', yourMoe: 'Отметки', mastery: 'Мастерство', date3: 'Дата 3 отм.', battles: 'боёв', prev: 'Назад', next: 'Вперёд' },
};

function NationFlag({ nation }: { nation: string }) {
  const s = 'inline-block h-3.5 w-5 rounded-[2px] border border-stone-600/80 shadow-xs';
  switch (nation) {
    case 'ussr':
      return <svg viewBox="0 0 20 14" className={s}><rect width="20" height="14" fill="#cc0000" /><circle cx="5" cy="4.5" r="2" fill="#ffd700" /></svg>;
    case 'germany':
      return <svg viewBox="0 0 20 14" className={s}><rect width="20" height="4.7" fill="#111" /><rect y="4.7" width="20" height="4.6" fill="#dd0000" /><rect y="9.3" width="20" height="4.7" fill="#ffce00" /></svg>;
    case 'usa':
      return <svg viewBox="0 0 20 14" className={s}><rect width="20" height="14" fill="#fff" /><path d="M0 1h20M0 5h20M0 9h20M0 13h20" stroke="#b22234" strokeWidth="2" /><rect width="9" height="8" fill="#3c3b6e" /></svg>;
    case 'france':
      return <svg viewBox="0 0 20 14" className={s}><rect width="6.7" height="14" fill="#002395" /><rect x="6.7" width="6.6" height="14" fill="#fff" /><rect x="13.3" width="6.7" height="14" fill="#ed2939" /></svg>;
    case 'uk':
      return <svg viewBox="0 0 20 14" className={s}><rect width="20" height="14" fill="#012169" /><path d="M0 0L20 14M20 0L0 14" stroke="#fff" strokeWidth="2.5" /><path d="M10 0v14M0 7h20" stroke="#fff" strokeWidth="4" /><path d="M10 0v14M0 7h20" stroke="#c8102e" strokeWidth="2.2" /></svg>;
    case 'czech':
      return <svg viewBox="0 0 20 14" className={s}><rect width="20" height="7" fill="#fff" /><rect y="7" width="20" height="7" fill="#d7141a" /><polygon points="0,0 10,7 0,14" fill="#11457e" /></svg>;
    case 'japan':
      return <svg viewBox="0 0 20 14" className={s}><rect width="20" height="14" fill="#fff" /><circle cx="10" cy="7" r="3.6" fill="#bc002d" /></svg>;
    case 'china':
      return <svg viewBox="0 0 20 14" className={s}><rect width="20" height="14" fill="#de2910" /><circle cx="4.5" cy="4.5" r="2" fill="#ffde00" /><circle cx="8" cy="2.5" r="0.8" fill="#ffde00" /><circle cx="9" cy="4.5" r="0.8" fill="#ffde00" /><circle cx="8" cy="6.5" r="0.8" fill="#ffde00" /></svg>;
    case 'poland':
      return <svg viewBox="0 0 20 14" className={s}><rect width="20" height="7" fill="#fff" /><rect y="7" width="20" height="7" fill="#dc143c" /></svg>;
    case 'sweden':
      return <svg viewBox="0 0 20 14" className={s}><rect width="20" height="14" fill="#006aa7" /><path d="M7 0v14M0 7h20" stroke="#fecc02" strokeWidth="2.8" /></svg>;
    case 'italy':
      return <svg viewBox="0 0 20 14" className={s}><rect width="6.7" height="14" fill="#009246" /><rect x="6.7" width="6.6" height="14" fill="#fff" /><rect x="13.3" width="6.7" height="14" fill="#ce2b37" /></svg>;
    default:
      return <span className="text-xs text-stone-400">{nation}</span>;
  }
}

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
  const [sortCol, setSortCol] = useState<ColKey | null>(null);
  const [sortAsc, setSortAsc] = useState(false);
    const [page, setPage] = useState(1);
  const PAGE_SIZE = 24;

  const thirdMarkMap = useMemo(() => {
    const m = new Map<number, MarkAchieved>();
    for (const a of achievements) {
      if (a.mark_level === 3) m.set(a.tank_id, a);
    }
    return m;
  }, [achievements]);

  const handleSort = (col: ColKey) => {
    if (sortCol === col) {
      setSortAsc((v) => !v);
    } else {
      setSortCol(col);
      setSortAsc(col === 'nation' || col === 'type' || col === 'name');
    }
        setPage(1);
  };

  const sortedRows = useMemo(() => {
    if (!sortCol) return rows;
    const dir = sortAsc ? 1 : -1;
    const trendPct = (id: number) => {
      const pts = moeHistory.get(id) ?? [];
      if (pts.length < 2 || pts[0].mark95 <= 0) return -999;
      return ((pts[pts.length - 1].mark95 - pts[0].mark95) / pts[0].mark95) * 100;
    };
    return [...rows].sort((a, b) => {
      switch (sortCol) {
        case 'nation':
          return a.nation.localeCompare(b.nation) * dir;
        case 'type':
          return a.type.localeCompare(b.type) * dir;
        case 'tier':
          return (a.tier - b.tier || a.name.localeCompare(b.name)) * dir;
        case 'name':
          return a.name.localeCompare(b.name) * dir;
        case 'm65':
          return ((moeReqs.get(a.tank_id)?.mark65 ?? -1) - (moeReqs.get(b.tank_id)?.mark65 ?? -1)) * dir;
        case 'm85':
          return ((moeReqs.get(a.tank_id)?.mark85 ?? -1) - (moeReqs.get(b.tank_id)?.mark85 ?? -1)) * dir;
        case 'm95':
        case 'm100':
          return ((moeReqs.get(a.tank_id)?.mark95 ?? -1) - (moeReqs.get(b.tank_id)?.mark95 ?? -1)) * dir;
        case 'trend':
          return (trendPct(a.tank_id) - trendPct(b.tank_id)) * dir;
        case 'yourMoe':
          return (a.marksOnGun - b.marksOnGun) * dir;
        case 'mastery':
          return ((a.markOfMastery ?? 0) - (b.markOfMastery ?? 0)) * dir;
        case 'date3': {
          const da = thirdMarkMap.get(a.tank_id)?.achieved_at ?? '';
          const db = thirdMarkMap.get(b.tank_id)?.achieved_at ?? '';
          if (!da && !db) return 0;
          if (!da) return 1;
          if (!db) return -1;
          return da.localeCompare(db) * dir;
        }
      }
    });
  }, [rows, sortCol, sortAsc, moeReqs, moeHistory, thirdMarkMap]);

  const cols: { key: ColKey; label: string; align: string }[] = [
    { key: 'nation', label: T.nation, align: 'text-center' },
    { key: 'type', label: T.type, align: 'text-center' },
    { key: 'tier', label: T.tier, align: 'text-center' },
    { key: 'name', label: T.name, align: 'text-left' },
    { key: 'm65', label: '★ 65%', align: 'text-right' },
    { key: 'm85', label: '★★ 85%', align: 'text-right' },
    { key: 'm95', label: '★★★ 95%', align: 'text-right' },
    { key: 'm100', label: '100%', align: 'text-right' },
    { key: 'trend', label: T.trend, align: 'text-center' },
    { key: 'yourMoe', label: T.yourMoe, align: 'text-center' },
    { key: 'mastery', label: T.mastery, align: 'text-center' },
    { key: 'date3', label: T.date3, align: 'text-right' },
  ];
  const totalPages = Math.max(1, Math.ceil(sortedRows.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const visibleRows = sortedRows.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  return (
    <div className="overflow-x-auto rounded-2xl border border-stone-800 bg-stone-900/70">
      <table className="w-full min-w-[920px] border-collapse text-left text-sm">
        <thead>
          <tr className="border-b border-stone-800 bg-stone-950/60 text-[11px] font-semibold uppercase tracking-wider text-stone-400">
            {cols.map((c) => {
              const active = sortCol === c.key;
              return (
                <th
                  key={c.key}
                  onClick={() => handleSort(c.key)}
                  className={`cursor-pointer select-none px-3 py-3 transition-colors hover:text-amber-300 ${c.align} ${
                    active ? 'text-amber-400' : ''
                  }`}
                >
                  {c.label} {active ? (sortAsc ? '↑' : '↓') : ''}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody className="divide-y divide-stone-800/70">
                  {visibleRows.map((row) => {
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
                  <NationFlag nation={row.nation} />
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
            {totalPages > 1 && (
        <div className="flex items-center justify-center gap-3 border-t border-stone-800 py-4">
          <button
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={safePage === 1}
            className="rounded-lg border border-stone-700 bg-stone-900 px-4 py-2 text-sm text-stone-200 disabled:opacity-40"
          >
            {T.prev}
          </button>
          <span className="text-sm text-stone-400">
            {safePage} / {totalPages}
          </span>
          <button
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={safePage === totalPages}
            className="rounded-lg border border-stone-700 bg-stone-900 px-4 py-2 text-sm text-stone-200 disabled:opacity-40"
          >
            {T.next}
          </button>
        </div>
      )}
    </div>
  );
}
