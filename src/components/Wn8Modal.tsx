import { useEffect, useState } from 'react';
import { X, TrendingUp, Loader2 } from 'lucide-react';
import { supabase } from '../supabase';
import { wn8Color, wn8Label } from '../wn8';
import { fetchWn8Expected } from '../api';
import { fmtNum } from '../utils';

export interface Wn8HistoryPoint {
  date: string;
  label: string;
  wn8: number;
  battles: number;
}

interface Wn8ModalProps {
  accountId: number | null;
  playerName: string;
  currentWn8: number | null;
  currentBattles: number;
  onClose: () => void;
}

export default function Wn8Modal({
  accountId,
  playerName,
  currentWn8,
  currentBattles,
  onClose,
}: Wn8ModalProps) {
  const [points, setPoints] = useState<Wn8HistoryPoint[]>([]);
  const [loading, setLoading] = useState(true);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      const collected: Wn8HistoryPoint[] = [];

                if (supabase && accountId) {
        const [expMap, { data }] = await Promise.all([
          fetchWn8Expected(),
          supabase
            .from('daily_snapshots')
            .select('snap_date, tanks')
            .eq('account_id', accountId)
            .order('snap_date', { ascending: true })
            .limit(60),
        ]);

        if (data && data.length > 0) {
          for (const row of data) {
                        const tanks = (row.tanks as Array<{ id: number; b: number; w: number; d: number; f: number; s: number }>) ?? [];
            let wn8Sum = 0;
            let battlesVal = 0;
            for (const t of tanks) {
              const exp = expMap.get(Number(t.id));
              if (!exp || t.b <= 0) continue;
              const rDmg = t.d / t.b / exp.expDamage;
              const rSpot = t.s / t.b / exp.expSpot;
              const rFrag = t.f / t.b / exp.expFrag;
              const rWin = ((t.w / t.b) * 100) / exp.expWinRate;
              const cWin = Math.max(0, (rWin - 0.71) / 0.29);
              const cDmg = Math.max(0, (rDmg - 0.22) / 0.78);
              const cap = cDmg + 0.1;
              const cFrag = Math.max(0, Math.min(cap, (rFrag - 0.12) / 0.88));
              const cSpot = Math.max(0, Math.min(cap, (rSpot - 0.38) / 0.62));
              const r = 980 * cDmg + 210 * cDmg * cWin + 155 * cFrag * cWin + 75 * cSpot * cWin + 145 * Math.min(1.8, cWin);
              wn8Sum += Math.round(r) * t.b;
              battlesVal += t.b;
            }
            const wn8Val = battlesVal > 0 ? Math.round(wn8Sum / battlesVal) : null;
            if (wn8Val !== null && row.snap_date && battlesVal >= currentBattles * 0.85) {
              const d = new Date(`${row.snap_date}T12:00:00Z`);
              collected.push({
                date: d.toLocaleDateString('et-EE', { day: '2-digit', month: 'short', year: 'numeric' }),
                label: d.toLocaleDateString('et-EE', { day: '2-digit', month: '2-digit' }),
                wn8: wn8Val,
                battles: battlesVal || currentBattles,
              });
            }
          }
        }
      }

            if (currentWn8 !== null) {
        const now = new Date();
        const livePt = {
          date: now.toLocaleDateString('et-EE', { day: '2-digit', month: 'short', year: 'numeric' }),
          label: now.toLocaleDateString('et-EE', { day: '2-digit', month: '2-digit' }),
          wn8: currentWn8,
          battles: currentBattles,
        };
        if (collected.at(-1)?.date === livePt.date) collected[collected.length - 1] = livePt;
        else collected.push(livePt);
      }

      if (!cancelled) {
        setPoints(collected);
        setHoverIdx(collected.length > 0 ? collected.length - 1 : null);
        setLoading(false);
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [accountId, currentWn8, currentBattles]);
function wn8Hex(wn8: number): string {
  if (wn8 < 300) return '#ef4444';   // punane
  if (wn8 < 450) return '#f97316';   // oranž
  if (wn8 < 650) return '#eab308';   // kollane
  if (wn8 < 900) return '#84cc16';   // heleroheline
  if (wn8 < 1200) return '#22c55e';  // roheline
  if (wn8 < 1600) return '#10b981';  // tumeroheline
  if (wn8 < 2000) return '#38bdf8';  // sinine (väga hea)
  if (wn8 < 2450) return '#0284c7';  // tumesinine
  if (wn8 < 2900) return '#a855f7';  // lilla (unicum)
  return '#9333ea';                  // tumelilla
}

const WN8_BANDS = [
  { val: 900, label: '900', color: '#84cc16' },
  { val: 1200, label: '1200', color: '#22c55e' },
  { val: 1600, label: '1600 • väga hea', color: '#38bdf8' },
  { val: 2000, label: '2000', color: '#0284c7' },
  { val: 2450, label: '2450 • Unicum', color: '#a855f7' },
];
  const W = 720;
  const H = 260;
  const PAD_L = 52;
  const PAD_R = 24;
  const PAD_T = 24;
  const PAD_B = 36;
  const plotW = W - PAD_L - PAD_R;
  const plotH = H - PAD_T - PAD_B;

  const values = points.map((p) => p.wn8);
  const rawMin = values.length ? Math.min(...values) : 0;
  const rawMax = values.length ? Math.max(...values) : 3000;
  const padVal = Math.max(25, Math.round((rawMax - rawMin) * 0.15));
  const minVal = Math.max(0, rawMin - padVal);
  const maxVal = rawMax + padVal;
  const range = Math.max(1, maxVal - minVal);

  const coords = points.map((p, i) => {
    const x =
      points.length === 1
        ? PAD_L + plotW / 2
        : PAD_L + (i / (points.length - 1)) * plotW;
    const y = PAD_T + plotH - ((p.wn8 - minVal) / range) * plotH;
    return { x, y, point: p };
  });

  const linePath = coords
    .map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(' ');

  const areaPath =
    coords.length > 1
      ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(PAD_T + plotH).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(PAD_T + plotH).toFixed(1)} Z`
      : '';

  const active = hoverIdx !== null && coords[hoverIdx] ? coords[hoverIdx] : null;
  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => Math.round(minVal + t * range));
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-3xl rounded-2xl border border-stone-700 bg-stone-900 p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between border-b border-stone-800 pb-4">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-amber-500/10 p-2 text-amber-400">
              <TrendingUp className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-cinzel text-xl font-bold text-stone-100">
                {playerName} — WN8 Ajalugu
              </h3>
              <p className="text-xs text-stone-400">
                Üldise WN8 reitingu muutus ajas
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-stone-400 transition-colors hover:bg-stone-800 hover:text-stone-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {active && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-stone-800 bg-stone-950/80 px-4 py-3 text-sm">
            <div>
              <span className="text-xs uppercase tracking-wider text-stone-500">Kuupäev: </span>
              <span className="font-semibold text-stone-200">{active.point.date}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs uppercase tracking-wider text-stone-500">WN8: </span>
              <span className={`rounded px-2 py-0.5 font-cinzel font-bold ${wn8Color(active.point.wn8)}`}>
                {active.point.wn8}
              </span>
              <span className="text-xs text-stone-400">({wn8Label(active.point.wn8)})</span>
            </div>
            <div>
              <span className="text-xs uppercase tracking-wider text-stone-500">Lahinguid: </span>
              <span className="font-semibold text-stone-200">{fmtNum(active.point.battles)}</span>
            </div>
          </div>
        )}

        {loading ? (
          <div className="flex h-64 items-center justify-center text-stone-400">
            <Loader2 className="mr-2 h-5 w-5 animate-spin text-amber-400" />
            Laadin graafikut…
          </div>
        ) : points.length === 0 ? (
          <div className="flex h-64 items-center justify-center text-sm text-stone-400">
            WN8 andmed puuduvad.
          </div>
        ) : (
          <div className="rounded-xl border border-stone-800 bg-stone-950/60 p-3">
            <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full overflow-visible">
              <defs>
                <linearGradient id="wn8Area" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#f59e0b" stopOpacity="0.28" />
                  <stop offset="100%" stopColor="#f59e0b" stopOpacity="0.0" />
                </linearGradient>
              </defs>

              {yTicks.map((val) => {
                const y = PAD_T + plotH - ((val - minVal) / range) * plotH;
                return (
                  <g key={val}>
                    <line
                      x1={PAD_L}
                      y1={y}
                      x2={W - PAD_R}
                      y2={y}
                      stroke="#292524"
                      strokeDasharray="3 3"
                    />
                    <text
                      x={PAD_L - 8}
                      y={y + 4}
                      textAnchor="end"
                      className="fill-stone-500 text-[11px]"
                    >
                      {val}
                    </text>
                  </g>
                );
              })}
          {WN8_BANDS.filter((b) => b.val > minVal && b.val < maxVal).map((b) => {
            const y = PAD_T + plotH - ((b.val - minVal) / range) * plotH;
            return (
              <g key={b.val}>
                <line
                  x1={PAD_L}
                  y1={y}
                  x2={W - PAD_R}
                  y2={y}
                  stroke={b.color}
                  strokeOpacity="0.45"
                  strokeWidth="1.2"
                  strokeDasharray="4 4"
                />
                <text
                  x={W - PAD_R}
                  y={y - 5}
                  textAnchor="end"
                  fill={b.color}
                  fillOpacity="0.85"
                  className="text-[10px] font-medium"
                >
                  {b.label}
                </text>
              </g>
            );
          })}
              {areaPath && <path d={areaPath} fill="url(#wn8Area)" />}
              {coords.length > 1 && (
                <path
                  d={linePath}
                  fill="none"
                  stroke="#f59e0b"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}

              {active && (
                <line
                  x1={active.x}
                  y1={PAD_T}
                  x2={active.x}
                  y2={PAD_T + plotH}
                  stroke="#a8a29e"
                  strokeWidth="1"
                  strokeDasharray="3 3"
                />
              )}

              {coords.map((c, i) => {
                const isSelected = hoverIdx === i;
                const showLabel =
                  points.length <= 8 ||
                  i === 0 ||
                  i === points.length - 1 ||
                  i % Math.ceil(points.length / 6) === 0;

                return (
                  <g key={i}>
                    {showLabel && (
                      <text
                        x={c.x}
                        y={H - 10}
                        textAnchor="middle"
                        className="fill-stone-400 text-[11px]"
                      >
                        {c.point.label}
                      </text>
                    )}
                                    <circle
                  cx={c.x}
                  cy={c.y}
                  r={isSelected ? 6 : 4.5}
                  className="cursor-pointer transition-all"
                  fill={isSelected ? wn8Hex(c.point.wn8) : '#1c1917'}
                  stroke={wn8Hex(c.point.wn8)}
                  strokeWidth="2.5"
                  onMouseEnter={() => setHoverIdx(i)}
                  onClick={() => setHoverIdx(i)}
                />
                    <rect
                      x={c.x - 16}
                      y={PAD_T}
                      width={32}
                      height={plotH}
                      fill="transparent"
                      className="cursor-pointer"
                      onMouseEnter={() => setHoverIdx(i)}
                      onClick={() => setHoverIdx(i)}
                    />
                  </g>
                );
              })}
            </svg>

            {points.length === 1 && (
              <p className="mt-2 text-center text-xs text-stone-400">
                Praegu on salvestatud 1 päeva punkt. Uute päevade lisandudes tekib siia pidev arengujoon.
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
