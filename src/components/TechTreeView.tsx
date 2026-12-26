import { useEffect, useMemo, useState } from 'react';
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

  const { researchableByTier, premiumList } = useMemo(() => {
    const res = vehicles.filter((v) => !v.is_premium && !v.is_gift && v.tier >= 1 && v.tier <= 11);
    const prem = vehicles
      .filter((v) => v.is_premium || v.is_gift)
      .sort((a, b) => b.tier - a.tier || a.name.localeCompare(b.name));
    const byTier = new Map<number, TechTreeVehicle[]>();
    for (let tier = 1; tier <= 11; tier++) {
      const list = res
        .filter((v) => v.tier === tier)
        .sort((a, b) => a.type.localeCompare(b.type) || a.name.localeCompare(b.name));
      if (list.length > 0) byTier.set(tier, list);
    }
    return { researchableByTier: byTier, premiumList: prem };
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
            <div className="flex gap-4 overflow-x-auto pb-3">
              {Array.from(researchableByTier.entries()).map(([tier, list]) => (
                <div key={tier} className="flex shrink-0 flex-col gap-2">
                  <div className="rounded bg-stone-800/80 py-1 text-center text-xs font-bold text-amber-300">
                    Tier {ROMAN[tier - 1]}
                  </div>
                  {list.map(renderCard)}
                </div>
              ))}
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
