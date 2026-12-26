import { useEffect, useMemo, useRef, useState } from 'react';
import { Loader2, ArrowRight, Sparkles } from 'lucide-react';
import { fetchNationTechTree, type TechTreeVehicle } from '../api';
import type { TankMoE, TankRow } from '../types';
import type { Lang } from '../i18n';
import { wn8Color } from '../wn8';
import { ROMAN, fmtNum } from '../utils';

type Props = {
  nation: string;
  onNationChange: (nation: string) => void;
  nations: { key: string; label: string }[];
  rows: TankRow[];
  moeReqs: Map<number, TankMoE>;
  lang: Lang;
  onSelectTank: (row: TankRow) => void;
};

const T = {
  et: {
    researchable: 'Uuritavad tankid (Tier I – XI)',
    premium: 'Preemia- & eritehnika',
    unresearched: 'Arendamata / mängimata',
    next: 'Järgmine',
    battles: 'lah.',
    req95: '95% GM',
  },
  en: {
    researchable: 'Researchable Tanks (Tier I – XI)',
    premium: 'Premium & Special Vehicles',
    unresearched: 'Unresearched / Unplayed',
    next: 'Next',
    battles: 'b.',
    req95: '95% MoE',
  },
  ru: {
    researchable: 'Исследуемая техника (I – XI)',
    premium: 'Премиум и особая техника',
    unresearched: 'Не исследовано / не сыграно',
    next: 'Далее',
    battles: 'боёв',
    req95: '95% отм.',
  },
} as const;

export default function TechTreeView({
  nation,
  onNationChange,
  nations,
  rows,
  moeReqs,
  lang,
  onSelectTank,
}: Props) {
  const [vehicles, setVehicles] = useState<TechTreeVehicle[]>([]);
  const [loading, setLoading] = useState(false);
    const dragRef = useRef<{ startX: number; scrollLeft: number } | null>(null);
  const t = T[lang];

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchNationTechTree(nation)
      .then((list) => {
        if (active) setVehicles(list);
      })
      .catch(() => {
        if (active) setVehicles([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [nation]);

  const ownedMap = useMemo(() => new Map(rows.map((r) => [r.tank_id, r])), [rows]);
  const nameMap = useMemo(() => new Map(vehicles.map((v) => [v.tank_id, v.name])), [vehicles]);

   const { treeNodes, treeEdges, totalRows, maxTier, premiumList } = useMemo(() => {
        const hasLink = (v: TechTreeVehicle) =>
      Object.keys(v.next_tanks ?? {}).length > 0 ||
      vehicles.some((other) => Object.keys(other.next_tanks ?? {}).includes(String(v.tank_id)));
    const res = vehicles.filter((v) => !v.is_premium && !v.is_gift && v.tier >= 1 && v.tier <= 11 && (v.tier === 1 || hasLink(v)));
    const prem = vehicles
      .filter((v) => v.is_premium || v.is_gift || (!hasLink(v) && v.tier > 1))
      .sort((a, b) => b.tier - a.tier || a.name.localeCompare(b.name));

    const resMap = new Map(res.map((v) => [v.tank_id, v]));
    const parentOf = new Map<number, number>();
    const childrenOf = new Map<number, TechTreeVehicle[]>();

    for (const v of res) {
      const kids = Object.keys(v.next_tanks ?? {})
        .map((id) => resMap.get(Number(id)))
        .filter((x): x is TechTreeVehicle => Boolean(x && x.tier > v.tier))
        .sort((a, b) => a.type.localeCompare(b.type) || a.name.localeCompare(b.name));
      childrenOf.set(v.tank_id, kids);
      for (const k of kids) {
        if (!parentOf.has(k.tank_id)) parentOf.set(k.tank_id, v.tank_id);
      }
    }

    const roots = res
      .filter((v) => !parentOf.has(v.tank_id))
      .sort((a, b) => a.tier - b.tier || a.type.localeCompare(b.type) || a.name.localeCompare(b.name));

    const nodes: { vehicle: TechTreeVehicle; row: number; col: number }[] = [];
    const posMap = new Map<number, { row: number; col: number }>();
    let nextRow = 0;

    const place = (v: TechTreeVehicle, preferredRow: number): number => {
      if (posMap.has(v.tank_id)) return posMap.get(v.tank_id)!.row;
      const kids = (childrenOf.get(v.tank_id) ?? []).filter((k) => parentOf.get(k.tank_id) === v.tank_id);
      let myRow = preferredRow;
      if (kids.length === 0) {
        myRow = Math.max(preferredRow, nextRow);
        nextRow = myRow + 1;
      } else {
        const firstRow = place(kids[0], preferredRow);
        for (let i = 1; i < kids.length; i++) {
          place(kids[i], nextRow);
        }
        myRow = firstRow;
      }
      const pos = { row: myRow, col: v.tier - 1 };
      posMap.set(v.tank_id, pos);
      nodes.push({ vehicle: v, ...pos });
      return myRow;
    };

    for (const r of roots) place(r, nextRow);

    const edges: { from: { row: number; col: number }; to: { row: number; col: number } }[] = [];
    for (const v of res) {
      const from = posMap.get(v.tank_id);
      if (!from) continue;
      for (const idStr of Object.keys(v.next_tanks ?? {})) {
        const to = posMap.get(Number(idStr));
        if (to && to.col > from.col) edges.push({ from, to });
      }
    }

    const mTier = res.reduce((m, v) => Math.max(m, v.tier), 10);
    return { treeNodes: nodes, treeEdges: edges, totalRows: Math.max(1, nextRow), maxTier: mTier, premiumList: prem };
  }, [vehicles]);
  const renderCard = (v: TechTreeVehicle) => {
    const owned = ownedMap.get(v.tank_id);
    const moe95 = moeReqs.get(v.tank_id)?.mark95 ?? 0;
    const nextNames = Object.keys(v.next_tanks ?? {})
      .map((id) => nameMap.get(Number(id)))
      .filter(Boolean);

    return (
      <div
        key={v.tank_id}
        onClick={() => owned && onSelectTank(owned)}
        className={`flex w-44 shrink-0 flex-col justify-between rounded-lg border p-2 text-xs transition ${
          owned
            ? 'cursor-pointer border-stone-700 bg-stone-900/95 hover:border-amber-400'
            : 'border-stone-800/70 bg-stone-950/50 opacity-60'
        }`}
      >
        <div>
          <div className="flex items-center justify-between gap-1">
            <span className="truncate font-bold text-stone-100" title={v.name}>
              {v.name}
            </span>
            {owned && owned.marksOnGun > 0 && (
              <span className="shrink-0 text-[10px] font-bold text-amber-400">
                {owned.marksOnGun}/3
              </span>
            )}
          </div>
          {v.image && (
            <img src={v.image} alt={v.name} className="mx-auto my-1 h-11 object-contain" />
          )}
        </div>
        {owned ? (
          <div className="space-y-1 border-t border-stone-800 pt-1 text-[11px]">
            <div className="flex items-center justify-between">
              <span className="text-stone-400">{owned.battles} {t.battles}</span>
              <span className="font-semibold text-emerald-400">{owned.winRate.toFixed(0)}%</span>
              <span className={`rounded px-1 font-bold ${wn8Color(owned.wn8)}`}>{owned.wn8 ?? '—'}</span>
            </div>
            {moe95 > 0 && (
              <div className="flex items-center justify-between text-[10px] text-stone-400">
                <span>{t.req95}:</span>
                <span className="text-amber-300">{fmtNum(Math.round(moe95))}</span>
              </div>
            )}
          </div>
        ) : (
          <div className="border-t border-stone-800/70 pt-1 text-[10px] text-stone-500">
            {t.unresearched}
            {moe95 > 0 && <div className="text-amber-400/70">{t.req95}: {fmtNum(Math.round(moe95))}</div>}
          </div>
        )}

        {nextNames.length > 0 && (
          <div className="mt-1 flex items-center gap-1 truncate border-t border-stone-800/50 pt-1 text-[10px] text-sky-300/80" title={nextNames.join(', ')}>
            <ArrowRight className="h-3 w-3 shrink-0" />
            <span className="truncate">{nextNames.join(', ')}</span>
          </div>
        )}
      </div>
    );
  };
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-stone-800 bg-stone-900/70 p-3">
        {nations.map((n) => (
          <button
            key={n.key}
            type="button"
            onClick={() => onNationChange(n.key)}
            className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
              nation === n.key
                ? 'bg-amber-500 text-stone-950'
                : 'bg-stone-800 text-stone-300 hover:bg-stone-700'
            }`}
          >
            {n.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-12 text-amber-400">
          <Loader2 className="h-6 w-6 animate-spin" />
        </div>
      ) : (
        <>
                     <div className="rounded-xl border border-stone-800 bg-stone-900/70 p-4">
              <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-amber-400">{t.researchable}</h3>
              <div className="overflow-x-auto pb-3">
                {(() => {
                  const colW = 216;
                  const rowH = 166;
                  const headerH = 36;
                  const totalW = maxTier * colW;
                  const totalH = headerH + totalRows * rowH;
                  return (
                    <div className="relative" style={{ width: totalW, height: totalH }}>
                      <div className="flex gap-10" style={{ height: headerH }}>
                        {Array.from({ length: maxTier }, (_, idx) => (
                          <div
                            key={idx}
                            style={{ width: 176 }}
                            className="shrink-0 rounded bg-stone-800/80 py-1 text-center text-xs font-bold text-amber-300"
                          >
                            Tier {ROMAN[idx]}
                          </div>
                        ))}
                      </div>
                      <svg className="pointer-events-none absolute inset-0" width={totalW} height={totalH}>
                        {treeEdges.map((e, idx) => {
                          const x1 = e.from.col * colW + 176;
                          const y1 = headerH + e.from.row * rowH + 68;
                          const x2 = e.to.col * colW;
                          const y2 = headerH + e.to.row * rowH + 68;
                          const midX = x1 + 20;
                          return (
                            <path
                              key={idx}
                              d={`M ${x1} ${y1} L ${midX} ${y1} L ${midX} ${y2} L ${x2} ${y2}`}
                              fill="none"
                              stroke="rgba(168, 162, 158, 0.45)"
                              strokeWidth="2"
                            />
                          );
                        })}
                      </svg>
                      {treeNodes.map((n) => (
                        <div
                          key={n.vehicle.tank_id}
                          style={{ position: 'absolute', left: n.col * colW, top: headerH + n.row * rowH }}
                        >
                          {renderCard(n.vehicle)}
                        </div>
                      ))}
                    </div>
                  );
                })()}
              </div>
            </div>
          {premiumList.length > 0 && (
            <div className="rounded-xl border border-stone-800 bg-stone-900/70 p-4">
              <h3 className="mb-3 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-sky-300">
                <Sparkles className="h-3.5 w-3.5" />
                {t.premium} ({premiumList.length})
              </h3>
              <div className="flex flex-wrap gap-2.5">{premiumList.map(renderCard)}</div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
