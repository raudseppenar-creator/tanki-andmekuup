import { Fragment, useEffect, useState } from 'react';
import { supabase } from '../supabase';
import { computeTankWn8, wn8Color } from '../wn8';
import type { TankStats } from '../types';
import type { Wn8Exp } from '../api';
import { TRANSLATIONS, type Lang } from '../i18n';

type Row = {
  tankId: number;
  name?: string;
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
    wtr?: number | null;
  winPct: string;
  avgDmg: string;
  avgAssist: string;
  avgComb: string;
  frags: string;
  tanks?: { id: number; name: string; tier: number; battles: number; wn8: number | null; winPct: string; avgDmg: number; avgAst: number; frags: string }[];
};

const PERIODS: { key: string; labelKey: keyof typeof TRANSLATIONS.et; days: number }[] = [
  { key: 'overall', labelKey: 'overall', days: 0 },
  { key: '1d', labelKey: 'd1', days: 1 },
  { key: '3d', labelKey: 'd3', days: 3 },
  { key: '7d', labelKey: 'd7', days: 7 },
  { key: '30d', labelKey: 'd30', days: 30 },
  { key: '60d', labelKey: 'd60', days: 60 },
];
function getTallinnResetDateKey(daysAgo = 0): string {
  const tallinnNow = new Date(
    new Date().toLocaleString('en-US', { timeZone: 'Europe/Tallinn' })
  );
  tallinnNow.setHours(tallinnNow.getHours() - 2);
  tallinnNow.setDate(tallinnNow.getDate() - daysAgo);
  return `${tallinnNow.getFullYear()}-${String(tallinnNow.getMonth() + 1).padStart(2, '0')}-${String(tallinnNow.getDate()).padStart(2, '0')}`;
}
function readSnapshotWtr(tanksArr: unknown): number | null {
  if (!Array.isArray(tanksArr)) return null;
  const meta = tanksArr.find((x: any) => Number(x?.id) === -1);
  return typeof meta?.wtr === 'number' && meta.wtr > 0 ? meta.wtr : null;
}
export default function StatsOverview({
  rows,
  accountId,
  rawStats = [],
  wn8Exp = new Map(),
    wtr = null,
  lang = 'et',
}: {
  rows: Row[];
  accountId?: number | null;
  rawStats?: TankStats[];
  wn8Exp?: Map<number, Wn8Exp>;
    wtr?: number | null;
  lang?: Lang;
}) {
  const t = TRANSLATIONS[lang];
    const [historyList, setHistoryList] = useState<{ snap_date: string; tanks: any[] }[]>([]);
  const [openPeriod, setOpenPeriod] = useState<string | null>(null);
  const [openMetric, setOpenMetric] = useState<string | null>(null);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  useEffect(() => {
    if (!supabase || !accountId || rows.length < 0) return;
const todayKey = getTallinnResetDateKey(0);
          const rawMap = new Map<number, TankStats>(rawStats.map((rs) => [rs.tank_id, rs]));
    const payload = rows
      .map((item: any) => {
        const tid = Number(item.tankId ?? item.tank_id ?? item.id ?? 0);
        const rs = rawMap.get(tid);
        return {
          id: tid,
          b: item.battles,
          w: item.wins,
          d: Math.round(item.avgDirectDamage * item.battles),
          a: Math.round((item.avgSpottingAssist + item.avgTrackAssist) * item.battles),
          f: Math.round((item.avgFrags ?? item.fragsPerBattle ?? 0) * item.battles),
          s: rs?.spotted ?? 0,
        };
      })
      .filter((t) => t.id > 0);

        (async () => {
      const { data } = await supabase
        .from('daily_snapshots')
        .select('snap_date, tanks')
        .eq('account_id', accountId)
        .order('snap_date', { ascending: true });

      const validHistory = (data ?? []).filter((entry, idx, arr) => {
        if (!Array.isArray(entry.tanks) || entry.tanks.length === 0) return false;
        if (idx === 0) return true;
        const prevBattles = arr[idx - 1].tanks.reduce((s: number, t: any) => s + (t.b ?? 0), 0);
        const currBattles = entry.tanks.reduce((s: number, t: any) => s + (t.b ?? 0), 0);
        return currBattles >= prevBattles * 0.9;
      });

      setHistoryList(validHistory);

      const lastValid = validHistory[validHistory.length - 1];
      const lastBattles = lastValid?.tanks?.reduce((s: number, t: any) => s + (t.b ?? 0), 0) ?? 0;
      const currentBattles = payload.reduce((s, t) => s + t.b, 0);
      const existingToday = (data ?? []).find((d) => d.snap_date === todayKey);

           const fullPayload = wtr !== null ? [...payload, { id: -1, wtr }] : payload;
      if (!existingToday && payload.length > 0 && currentBattles >= lastBattles) {
        await supabase.from('daily_snapshots').insert({
          account_id: accountId,
          snap_date: todayKey,
          tanks: fullPayload,
        });
      } else if (existingToday && wtr !== null && readSnapshotWtr(existingToday.tanks) !== wtr) {
        const cleaned = (existingToday.tanks ?? []).filter((x: any) => Number(x?.id) !== -1);
        await supabase
          .from('daily_snapshots')
          .update({ tanks: [...cleaned, { id: -1, wtr }] })
          .eq('account_id', accountId)
          .eq('snap_date', todayKey);
      }
    })();
  }, [accountId, rows, wtr]);

  const calcOverall = (): PeriodStats => {
    const b = rows.reduce((a, r) => a + r.battles, 0);
       if (!b) return { battles: 0, avgTier: '-', wn8: null, wtr, winPct: '-', avgDmg: '-', avgAssist: '-', avgComb: '-', frags: '-' };
    const wins = rows.reduce((a, r) => a + r.wins, 0);
    const dmg = rows.reduce((a, r) => a + r.avgDirectDamage * r.battles, 0);
    const ast = rows.reduce((a, r) => a + (r.avgSpottingAssist + r.avgTrackAssist) * r.battles, 0);
    const frags = rows.reduce((a, r) => a + ((r as any).avgFrags ?? r.fragsPerBattle ?? 0) * r.battles, 0);
    const tier = rows.reduce((a, r) => a + r.tier * r.battles, 0);
    const wn8Rows = rows.filter((r) => r.wn8 !== null);
    const wn8Battles = wn8Rows.reduce((a, r) => a + r.battles, 0);
    const wn8 = wn8Battles ? Math.round(wn8Rows.reduce((a, r) => a + (r.wn8 ?? 0) * r.battles, 0) / wn8Battles) : null;

    return {
      battles: b,
      avgTier: (tier / b).toFixed(2),
      wn8,
            wtr,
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
    const empty: PeriodStats = { battles: 0, avgTier: '—', wn8: null, winPct: '—', avgDmg: '—', avgAssist: '—', avgComb: '—', frags: '—' };
    if (historyList.length === 0) return empty;

 const minDate = getTallinnResetDateKey(days - 1);
    const inWindow = historyList.filter((entry) => entry.snap_date >= minDate);
    const baseline = inWindow.length > 0 ? inWindow[0] : historyList[0];
       const baseMap = new Map<number, any>(baseline.tanks.map((t: any) => [t.id, t]));
    const rawMap = new Map<number, TankStats>(rawStats.map((rs) => [rs.tank_id, rs]));

    let totB = 0, totW = 0, totD = 0, totA = 0, totF = 0, totTier = 0, wn8Acc = 0, wn8Count = 0;
         const periodTanks: NonNullable<PeriodStats['tanks']> = [];

    for (const item of rows) {
        const tid = Number((item as any).tankId ?? (item as any).tank_id ?? (item as any).id ?? 0);
    const old = baseMap.get(tid) ?? { b: 0, w: 0, d: 0, a: 0, f: 0, s: 0 };
    const diff = item.battles - old.b;
    if (diff <= 0) continue;
      const dWins = Math.max(0, item.wins - (old.w ?? 0));
      const dDmg = Math.max(0, Math.round(item.avgDirectDamage * item.battles) - (old.d ?? 0));
      const dAst = Math.max(0, Math.round((item.avgSpottingAssist + item.avgTrackAssist) * item.battles) - (old.a ?? 0));
      const dFrags = Math.max(0, Math.round(((item as any).avgFrags ?? item.fragsPerBattle ?? 0) * item.battles) - (old.f ?? 0));
      const rs = rawMap.get(tid);
      const dSpot = rs && typeof old.s === 'number' ? Math.max(0, rs.spotted - old.s) : 0;

      totB += diff;
      totW += dWins;
      totD += dDmg;
      totA += dAst;
      totF += dFrags;
      totTier += item.tier * diff;

      const periodTankWn8 = computeTankWn8(
        {
          tank_id: tid,
          battles: diff,
          wins: dWins,
          damage_dealt: dDmg,
          frags: dFrags,
          spotted: dSpot,
          dropped_capture_points: 0,
          damage_assisted_radio: dAst,
          damage_assisted_track: 0,
          marksOnGun: 0,
        },
        wn8Exp.get(tid)
      );
      const w = periodTankWn8 ?? item.wn8;
      if (w !== null) {
        wn8Acc += w * diff;
        wn8Count += diff;
      }
            periodTanks.push({
        id: tid,
        name: item.name ?? `#${tid}`,
        tier: item.tier,
        battles: diff,
        wn8: w,
        winPct: ((dWins / diff) * 100).toFixed(1) + '%',
        avgDmg: Math.round(dDmg / diff),
        avgAst: Math.round(dAst / diff),
        frags: (dFrags / diff).toFixed(2),
      });
    }

    if (!totB) return empty;
         const baseWtr = readSnapshotWtr(baseline.tanks);
    const wtrDelta = wtr !== null && baseWtr !== null ? wtr - baseWtr : null;
    return {
      battles: totB,
      avgTier: (totTier / totB).toFixed(2),
      wn8: wn8Count ? Math.round(wn8Acc / wn8Count) : null,
            wtr: wtrDelta,
      winPct: ((totW / totB) * 100).toFixed(2) + '%',
      avgDmg: Math.round(totD / totB).toString(),
      avgAssist: Math.round(totA / totB).toString(),
      avgComb: Math.round((totD + totA) / totB).toString(),
      frags: (totF / totB).toFixed(2),
            tanks: periodTanks.sort((a, b) => b.battles - a.battles),
    };
  };


  const cols = PERIODS.map((p) => ({ ...p, stats: getPeriod(p.days) }));

    const metricRows: {
    key: string;
    label: string;
    val: (s: PeriodStats) => number | null;
    fmt: (v: number) => string;
        render: (s: PeriodStats) => any;
  }[] = [
    { key: 'battles', label: t.battles, val: (s) => s.battles, fmt: (v) => Math.round(v).toString(), render: (s) => (s.battles ? s.battles.toString() : '0') },
    { key: 'tier', label: t.avgTierRow, val: (s) => (s.avgTier === '—' ? null : parseFloat(s.avgTier)), fmt: (v) => v.toFixed(2), render: (s) => s.avgTier },
    { key: 'wn8', label: 'WN8', val: (s) => s.wn8, fmt: (v) => Math.round(v).toString(), render: (s) => s.wn8 !== null ? <span className={`inline-block rounded px-2 py-0.5 text-xs font-bold ${wn8Color(s.wn8)}`}>{s.wn8}</span> : '—' },
            {
      key: 'wtr',
      label: 'WTR',
      val: (s) => s.wtr ?? null,
      fmt: (v) => Math.round(v).toString(),
      render: (s) => {
        if (s.wtr == null) return '—';
        if (s.battles === overall.battles) return <span className="font-bold text-amber-300">{s.wtr}</span>;
        if (s.wtr > 0) return <span className="font-bold text-emerald-400">+{s.wtr}</span>;
        if (s.wtr < 0) return <span className="font-bold text-rose-400">{s.wtr}</span>;
        return <span className="text-stone-400">0</span>;
      },
    },
    { key: 'wr', label: t.winRate, val: (s) => (s.winPct === '—' ? null : parseFloat(s.winPct)), fmt: (v) => v.toFixed(2) + '%', render: (s) => s.winPct },
    { key: 'dmg', label: t.avgDamage, val: (s) => (s.avgDmg === '—' ? null : parseFloat(s.avgDmg)), fmt: (v) => Math.round(v).toString(), render: (s) => s.avgDmg },
    { key: 'ast', label: t.assistDmg, val: (s) => (s.avgAssist === '—' ? null : parseFloat(s.avgAssist)), fmt: (v) => Math.round(v).toString(), render: (s) => s.avgAssist },
    { key: 'comb', label: t.combinedDmg, val: (s) => (s.avgComb === '—' ? null : parseFloat(s.avgComb)), fmt: (v) => Math.round(v).toString(), render: (s) => s.avgComb },
    { key: 'frags', label: t.fragsPerBattle, val: (s) => (s.frags === '—' ? null : parseFloat(s.frags)), fmt: (v) => v.toFixed(2), render: (s) => s.frags },
  ];
  return (
    <div className="mb-6 overflow-x-auto rounded-xl border border-stone-800 bg-stone-900/80 p-4">
      <div className="mb-3 flex items-center justify-between">
                 <h3 className="text-sm font-semibold uppercase tracking-wider text-amber-400">
            {t.statsOverview}
          </h3>
          <span className="text-xs text-stone-400">{t.compareTime}</span>
        </div>
        <table className="w-full min-w-[640px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-stone-800 text-xs text-stone-400">
              <th className="py-2 pr-4 font-medium"></th>
              {cols.map((c) => (
                <th key={c.key} className="px-3 py-2 text-right font-medium text-stone-300">
                  {t[c.labelKey]}
                                  {c.key === 'overall' && <span className="ml-1 inline-block w-14" />}
                </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-stone-800/60">
                                       {metricRows.map((m) => {
            const isOpen = openMetric === m.key;
            return (
              <Fragment key={m.key}>
                <tr
                  onClick={() => {
                    setOpenMetric(isOpen ? null : m.key);
                    setHoverIdx(null);
                  }}
                  className={`group cursor-pointer transition ${
                    isOpen ? 'bg-amber-500/10' : 'hover:bg-stone-800/60'
                  }`}
                >
                  <td className="py-2.5 pr-4 font-medium text-stone-300 group-hover:text-amber-300">
                    <span className="inline-flex items-center gap-2">
                      <span className="inline-block w-3 text-xs font-bold text-amber-400">
                        {isOpen ? '⌄' : '›'}
                      </span>
                      <span>{m.label}</span>
                    </span>
                  </td>
                                    {cols.map((c) => {
                    let deltaEl: any = null;
                    if (c.key === 'overall') {
                      const todayKeyNow = getTallinnResetDateKey(0);
                      const baseEntry =
                        historyList.find((e) => e.snap_date === todayKeyNow) ??
                        historyList[historyList.length - 1];
                      if (baseEntry) {
                        const tierMap = new Map<number, number>(rows.map((r: any) => [Number(r.tank_id ?? r.tankId ?? r.id ?? 0), r.tier]));
                        let b = 0, w = 0, d = 0, a = 0, f = 0, tierSum = 0, tierB = 0, wn8Acc = 0, wn8B = 0;
                        for (const tk of baseEntry.tanks ?? []) {
                          const tb = Number(tk.b ?? 0);
                          if (tb <= 0) continue;
                          const tid = Number(tk.id ?? 0);
                          const tw = Number(tk.w ?? 0), td = Number(tk.d ?? 0), ta = Number(tk.a ?? 0), tf = Number(tk.f ?? 0), ts = Number(tk.s ?? 0);
                          b += tb; w += tw; d += td; a += ta; f += tf;
                          const tTier = tierMap.get(tid) ?? 0;
                          if (tTier > 0) { tierSum += tTier * tb; tierB += tb; }
                          const twVal = computeTankWn8({ tank_id: tid, battles: tb, wins: tw, damage_dealt: td, frags: tf, spotted: ts, dropped_capture_points: 0, damage_assisted_radio: ta, damage_assisted_track: 0, marksOnGun: 0 }, wn8Exp.get(tid));
                          if (twVal !== null) { wn8Acc += twVal * tb; wn8B += tb; }
                        }
                                   const baseWtr = readSnapshotWtr(baseEntry.tanks);
            const basePs: PeriodStats = b
              ? { battles: b, avgTier: tierB ? (tierSum / tierB).toFixed(2) : '-', wn8: wn8B ? Math.round(wn8Acc / wn8B) : null, wtr: baseWtr, winPct: ((w / b) * 100).toFixed(2) + '%', avgDmg: Math.round(d / b).toString(), avgAssist: Math.round(a / b).toString(), avgComb: Math.round((d + a) / b).toString(), frags: (f / b).toFixed(2) }
              : { battles: 0, avgTier: '-', wn8: null, wtr: baseWtr, winPct: '-', avgDmg: '-', avgAssist: '-', avgComb: '-', frags: '-' };
                        const curV = m.val(c.stats);
                        const oldV = m.val(basePs);
                        if (curV !== null && oldV !== null) {
                          const diff = curV - oldV;
                          const eps = m.key === 'battles' || m.key === 'wn8' || m.key === 'wtr' || m.key === 'dmg' || m.key === 'ast' || m.key === 'comb' ? 0.5 : 0.005;
                          if (Math.abs(diff) >= eps) {
                            const sign = diff > 0 ? '+' : '';
                            const formatted =
                              m.key === 'wr'
                                ? `${sign}${diff.toFixed(2)}%`
                                : m.key === 'tier' || m.key === 'frags'
                                ? `${sign}${diff.toFixed(2)}`
                                : `${sign}${Math.round(diff)}`;
                                                       deltaEl = (
                              <span className={`ml-1 inline-block w-14 text-left text-[11px] font-medium ${diff > 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                                ({formatted})
                              </span>
                            );
                          }
                        }
                      }
                    }
                    return (
                      <td key={c.key} className="px-3 py-2.5 text-right font-semibold text-stone-100">
                        <span className="inline-flex items-center justify-end">
                          {m.render(c.stats)}
                          {c.key === 'overall' && (deltaEl ?? <span className="ml-1 inline-block w-14" />)}
                        </span>
                      </td>
                    );
                  })}
                </tr>
                {isOpen && (() => {
                  const tierMap = new Map<number, number>(rows.map((r: any) => [Number(r.tank_id ?? r.tankId ?? r.id ?? 0), r.tier]));
                   const rawPts = historyList
                    .map((entry) => {
                      let b = 0, w = 0, d = 0, a = 0, f = 0, tierSum = 0, tierB = 0, wn8Acc = 0, wn8B = 0;
                      for (const tk of entry.tanks ?? []) {
                        const tb = Number(tk.b ?? 0);
                        if (tb <= 0) continue;
                        const tid = Number(tk.id ?? 0);
                        const tw = Number(tk.w ?? 0), td = Number(tk.d ?? 0), ta = Number(tk.a ?? 0), tf = Number(tk.f ?? 0), ts = Number(tk.s ?? 0);
                        b += tb; w += tw; d += td; a += ta; f += tf;
                        const tTier = tierMap.get(tid) ?? 0;
                        if (tTier > 0) { tierSum += tTier * tb; tierB += tb; }
                        const twVal = computeTankWn8({ tank_id: tid, battles: tb, wins: tw, damage_dealt: td, frags: tf, spotted: ts, dropped_capture_points: 0, damage_assisted_radio: ta, damage_assisted_track: 0, marksOnGun: 0 }, wn8Exp.get(tid));
                        if (twVal !== null) { wn8Acc += twVal * tb; wn8B += tb; }
                      }
                                   const entryWtr = readSnapshotWtr(entry.tanks);
              const ps: PeriodStats = b ? { battles: b, avgTier: tierB ? (tierSum / tierB).toFixed(2) : '-', wn8: wn8B ? Math.round(wn8Acc / wn8B) : null, wtr: entryWtr, winPct: ((w / b) * 100).toFixed(2) + '%', avgDmg: Math.round(d / b).toString(), avgAssist: Math.round(a / b).toString(), avgComb: Math.round((d + a) / b).toString(), frags: (f / b).toFixed(2) } : { battles: 0, avgTier: '-', wn8: null, wtr: entryWtr, winPct: '-', avgDmg: '-', avgAssist: '-', avgComb: '-', frags: '-' };
              return { date: entry.snap_date, battles: ps.battles, value: m.val(ps) };
            });
            const firstKnownWtr = m.key === 'wtr' ? (rawPts.find((p) => p.value !== null)?.value ?? m.val(overall)) : null;
            const pts = rawPts
              .map((p) => (m.key === 'wtr' && p.value === null && firstKnownWtr !== null ? { ...p, value: firstKnownWtr } : p))
              .filter((p): p is { date: string; battles: number; value: number } => p.value !== null && (m.key !== 'tier' || p.value > 0));

                  const todayKeyNow = getTallinnResetDateKey(0);
                  const curVal = m.val(overall);
                  if (overall.battles > 0 && curVal !== null && (m.key !== 'tier' || curVal > 0)) {
                    if (pts.length > 0 && pts[pts.length - 1].date === todayKeyNow) pts[pts.length - 1] = { date: todayKeyNow, battles: overall.battles, value: curVal };
                    else pts.push({ date: todayKeyNow, battles: overall.battles, value: curVal });
                  }

                                    const pos = hoverIdx !== null && pts.length > 0 ? Math.min(Math.max(hoverIdx, 0), pts.length - 1) : pts.length - 1;
                  const i0 = Math.floor(pos);
                  const i1 = Math.min(i0 + 1, pts.length - 1);
                  const frac = pos - i0;
                  const pt0 = pts[i0];
                  const pt1 = pts[i1];
                  const interpVal = pt0 && pt1 ? pt0.value + (pt1.value - pt0.value) * frac : pt0?.value ?? 0;
                  const interpBattles = pt0 && pt1 ? Math.round(pt0.battles + (pt1.battles - pt0.battles) * frac) : pt0?.battles ?? 0;
                  const nearPt = pts[Math.round(pos)];
                  const pt = pt0 ? { date: nearPt?.date ?? pt0.date, battles: interpBattles, value: interpVal } : undefined;

                  const minV = pts.length ? Math.min(...pts.map((p) => p.value)) : 0;
                  const maxV = pts.length ? Math.max(...pts.map((p) => p.value)) : 1;
                  const span = maxV - minV || Math.max(Math.abs(maxV) * 0.02, 1);
                  const yMin = minV - span * 0.15, yMax = maxV + span * 0.15;
                  const W = 720, H = 175, padL = 54, padR = 20, padT = 16, padB = 26;
                  const getX = (i: number) => (pts.length <= 1 ? padL + (W - padL - padR) / 2 : padL + (i / (pts.length - 1)) * (W - padL - padR));
                  const getY = (v: number) => padT + (H - padT - padB) - ((v - yMin) / (yMax - yMin)) * (H - padT - padB);
                  return (
                    <tr className="bg-stone-950/80">
                      <td colSpan={cols.length + 1} className="p-4">
                        <div className="rounded-xl border border-amber-500/30 bg-stone-900/90 p-4">
                          <div className="mb-3 flex items-start justify-between">
                            <div>
                              <h4 className="text-sm font-bold uppercase text-amber-400">
                                {m.label} — {lang === 'en' ? 'HISTORY' : lang === 'ru' ? 'ИСТОРИЯ' : 'AJALUGU'}
                              </h4>
                              <p className="text-xs text-stone-400">
                                {lang === 'en' ? `Overall ${m.label} change over time` : lang === 'ru' ? `Изменение (${m.label}) со временем` : `Üldise näitaja (${m.label}) muutus ajas`}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={(e) => { e.stopPropagation(); setOpenMetric(null); }}
                              className="rounded-lg px-2 py-1 text-xs text-stone-400 hover:bg-stone-800 hover:text-stone-100"
                            >
                              ✕
                            </button>
                          </div>
                          {pt && (
                            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-stone-800 bg-stone-950/90 px-3.5 py-2 text-xs">
                              <div><span className="text-stone-400">{lang === 'en' ? 'DATE: ' : lang === 'ru' ? 'ДАТА: ' : 'KUUPÄEV: '}</span><span className="font-bold text-stone-100">{pt.date}</span></div>
                              <div><span className="text-stone-400">{m.label}: </span><span className="rounded bg-amber-500/20 px-2 py-0.5 font-bold text-amber-300">{m.fmt(pt.value)}</span></div>
                              <div><span className="text-stone-400">{lang === 'en' ? 'BATTLES: ' : lang === 'ru' ? 'БОЁВ: ' : 'LAHINGUID: '}</span><span className="font-bold text-stone-100">{pt.battles}</span></div>
                            </div>
                          )}
                                                   <svg
                            viewBox={`0 0 ${W} ${H}`}
                            className="w-full cursor-crosshair overflow-visible select-none"
                            onMouseMove={(e) => {
                              if (pts.length <= 1) return;
                              const rect = e.currentTarget.getBoundingClientRect();
                              const relX = ((e.clientX - rect.left) / rect.width) * W;
                              const ratio = Math.max(0, Math.min(1, (relX - padL) / (W - padL - padR)));
                              const rawPos = ratio * (pts.length - 1);
                              const nearest = Math.round(rawPos);
                              setHoverIdx(Math.abs(rawPos - nearest) < 0.06 ? nearest : rawPos);
                            }}
                            onMouseLeave={() => setHoverIdx(null)}
                          >
                            {[0, 0.25, 0.5, 0.75, 1].map((f) => {
                              const val = yMin + (yMax - yMin) * f, y = getY(val);
                              return (
                                <g key={f}>
                                  <line x1={padL} y1={y} x2={W - padR} y2={y} stroke="#292524" strokeDasharray="3 3" />
                                  <text x={padL - 8} y={y + 3} textAnchor="end" fontSize="10" fill="#78716c">{m.fmt(val)}</text>
                                </g>
                              );
                            })}
                            {pts.length > 1 && <polyline fill="none" stroke="#f59e0b" strokeWidth="2.5" strokeLinejoin="round" points={pts.map((p, i) => `${getX(i)},${getY(p.value)}`).join(' ')} />}
                            {pts.map((p, i) => (
                              <g key={p.date}>
                                <circle cx={getX(i)} cy={getY(p.value)} r={3.5} fill="#1c1917" stroke="#f59e0b" strokeWidth="2" />
                                {(pts.length <= 8 || i === 0 || i === pts.length - 1 || i % Math.ceil(pts.length / 6) === 0) && (
                                  <text x={getX(i)} y={H - 6} textAnchor="middle" fontSize="10" fill="#a8a29e">{p.date.slice(8, 10)}.{p.date.slice(5, 7)}</text>
                                )}
                              </g>
                            ))}
                            {pt && (() => {
                              const cx = getX(pos);
                              const cy = getY(pt.value);
                              const tx = Math.min(Math.max(cx, padL + 42), W - padR - 42);
                              const ty = Math.max(cy - 14, 14);
                              return (
                                <g className="pointer-events-none">
                                  <line x1={cx} y1={padT} x2={cx} y2={H - padB} stroke="#f59e0b" strokeOpacity="0.55" strokeDasharray="3 3" />
                                  <circle cx={cx} cy={cy} r={5.5} fill="#f59e0b" stroke="#1c1917" strokeWidth="2" />
                                  <rect x={tx - 42} y={ty - 13} width="84" height="18" rx="4" fill="#1c1917" stroke="#f59e0b" strokeWidth="1" />
                                  <text x={tx} y={ty - 1} textAnchor="middle" fontSize="10" fontWeight="bold" fill="#fbbf24">
                                    {m.fmt(pt.value)}
                                  </text>
                                </g>
                              );
                            })()}
                          </svg>
                        </div>
                      </td>
                    </tr>
                  );
                })()}
              </Fragment>
            );
          })}
                    <tr className="bg-stone-950/40">
            <td className="py-2 pr-4 text-xs font-medium text-stone-400">
              {lang === 'en' ? 'Tanks' : lang === 'ru' ? 'Танки' : 'Tankid'}
            </td>
            {cols.map((c) => {
              const hasTanks = (c.stats.tanks?.length ?? 0) > 0;
              const isOpen = openPeriod === c.key;
              return (
                <td key={c.key} className="px-3 py-2 text-right">
                  {hasTanks ? (
                    <button
                      type="button"
                      onClick={() => setOpenPeriod(isOpen ? null : c.key)}
                      className="text-xs font-semibold text-amber-400 hover:underline"
                    >
                      {isOpen
                        ? lang === 'en' ? 'Hide' : lang === 'ru' ? 'Скрыть' : 'Peida'
                        : lang === 'en' ? 'Show Tanks' : lang === 'ru' ? 'Показать танки' : 'Näita tanke'}
                    </button>
                  ) : (
                    <span className="text-xs text-stone-600">—</span>
                  )}
                </td>
              );
            })}
          </tr>
        </tbody>
      </table>
            {openPeriod && (() => {
        const activeCol = cols.find((c) => c.key === openPeriod);
        const list = activeCol?.stats.tanks ?? [];
        if (list.length === 0) return null;
        return (
          <div className="mt-4 overflow-x-auto rounded-lg border border-stone-800 bg-stone-950/70 p-3">
            <div className="mb-2 flex items-center justify-between text-xs">
              <span className="font-bold uppercase tracking-wider text-amber-400">
                {t[activeCol!.labelKey]} — {list.length}{' '}
                {lang === 'en' ? 'tanks' : lang === 'ru' ? 'танков' : 'tanki'}
              </span>
              <button
                type="button"
                onClick={() => setOpenPeriod(null)}
                className="text-stone-400 hover:text-stone-200"
              >
                ✕
              </button>
            </div>
            <table className="w-full min-w-[560px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-stone-800 text-stone-400">
                  <th className="py-1.5 pr-3">Tier</th>
                  <th className="py-1.5 pr-3">{lang === 'en' ? 'Tank' : lang === 'ru' ? 'Танк' : 'Tank'}</th>
                  <th className="px-2 py-1.5 text-right">{t.battles}</th>
                  <th className="px-2 py-1.5 text-right">WN8</th>
                  <th className="px-2 py-1.5 text-right">WR</th>
                  <th className="px-2 py-1.5 text-right">DPG</th>
                  <th className="px-2 py-1.5 text-right">Ast</th>
                  <th className="px-2 py-1.5 text-right">Frags</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-800/50">
                {list.map((tk) => (
                  <tr key={tk.id} className="hover:bg-stone-800/40">
                    <td className="py-1.5 pr-3 text-stone-400">T{tk.tier}</td>
                    <td className="py-1.5 pr-3 font-semibold text-stone-100">{tk.name}</td>
                    <td className="px-2 py-1.5 text-right text-stone-300">{tk.battles}</td>
                    <td className="px-2 py-1.5 text-right">
                      {tk.wn8 !== null ? (
                        <span className={`rounded px-1.5 py-0.5 font-bold ${wn8Color(tk.wn8)}`}>{tk.wn8}</span>
                      ) : '—'}
                    </td>
                    <td className="px-2 py-1.5 text-right text-emerald-400">{tk.winPct}</td>
                    <td className="px-2 py-1.5 text-right text-stone-200">{tk.avgDmg}</td>
                    <td className="px-2 py-1.5 text-right text-sky-300">{tk.avgAst}</td>
                    <td className="px-2 py-1.5 text-right text-stone-300">{tk.frags}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      })()}
    </div>
  );
}
