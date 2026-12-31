import { useState, useMemo } from 'react';
import { BarChart3, ChevronDown, ChevronRight, Trophy } from 'lucide-react';
import type { TankRow } from '../types';
import type { Lang } from '../i18n';
import { wn8Color } from '../wn8';
import { ROMAN, TYPE_LABELS, fmtNum } from '../utils';

type Props = {
  rows: TankRow[];
  lang: Lang;
  onSelectTank?: (row: TankRow) => void;
};

const TEXT = {
  et: {
    title: 'Tieri & Klassi Tugevusanalüüs',
    bestTier: 'Parim Tier',
    bestClass: 'Parim klass',
    byTier: 'Tieride kaupa (Tier V–XI)',
    byClass: 'Tankiklasside kaupa',
    topTanks: 'Top 5 tanki WN8 järgi (min 50 lahingut)',
    battles: 'lahingut',
    marks3: '3. marke',
  },
  en: {
    title: 'Tier & Class Strength Analysis',
    bestTier: 'Best Tier',
    bestClass: 'Best Class',
    byTier: 'By Tier (Tier V–XI)',
    byClass: 'By Tank Class',
    topTanks: 'Top 5 Tanks by WN8 (min 50 battles)',
    battles: 'battles',
    marks3: '3rd marks',
  },
  ru: {
    title: 'Анализ силы по уровням и классам',
    bestTier: 'Лучший ур.',
    bestClass: 'Лучший класс',
    byTier: 'По уровням (V–XI)',
    byClass: 'По классам техники',
    topTanks: 'Топ-5 танков по WN8 (мин. 50 боёв)',
    battles: 'боёв',
    marks3: '3 отм.',
  },
} as const;

const CLASS_NAMES: Record<Lang, Record<string, string>> = {
  et: TYPE_LABELS,
  en: { heavyTank: 'Heavy', mediumTank: 'Medium', lightTank: 'Light', 'AT-SPG': 'TD', SPG: 'SPG' },
  ru: { heavyTank: 'ТТ', mediumTank: 'СТ', lightTank: 'ЛТ', 'AT-SPG': 'ПТ-САУ', SPG: 'САУ' },
};

export default function TierClassStats({ rows, lang, onSelectTank }: Props) {
  const [open, setOpen] = useState(false);
    const [openTier, setOpenTier] = useState<number | null>(null);
  const [tierPage, setTierPage] = useState(1);
  const [openClass, setOpenClass] = useState<string | null>(null);
  const [classPage, setClassPage] = useState(1);
  const t = TEXT[lang];
  const classLabels = CLASS_NAMES[lang];

  const { tierStats, classStats, topTanks, bestTier, bestClass } = useMemo(() => {
    const calcGroup = (items: TankRow[]) => {
      const battles = items.reduce((s, r) => s + r.battles, 0);
      const wins = items.reduce((s, r) => s + r.wins, 0);
      const marks3 = items.filter((r) => r.marksOnGun === 3).length;
      const wn8Items = items.filter((r) => r.wn8 !== null);
      const wn8Battles = wn8Items.reduce((s, r) => s + r.battles, 0);
      const wn8 =
        wn8Battles > 0
          ? Math.round(wn8Items.reduce((s, r) => s + (r.wn8 as number) * r.battles, 0) / wn8Battles)
          : null;
      return { battles, winRate: battles > 0 ? (wins / battles) * 100 : 0, wn8, marks3 };
    };

    const tiers = [11, 10, 9, 8, 7, 6, 5]
      .map((tier) => ({ tier, ...calcGroup(rows.filter((r) => r.tier === tier)) }))
      .filter((g) => g.battles > 0);

    const classes = ['heavyTank', 'mediumTank', 'lightTank', 'AT-SPG', 'SPG']
      .map((type) => ({ type, ...calcGroup(rows.filter((r) => r.type === type)) }))
      .filter((g) => g.battles > 0);

    const top = rows
      .filter((r) => r.battles >= 50 && r.wn8 !== null)
      .sort((a, b) => (b.wn8 ?? 0) - (a.wn8 ?? 0))
      .slice(0, 10);

    const bTier = [...tiers].filter((x) => x.battles >= 50 && x.wn8 !== null).sort((a, b) => (b.wn8 ?? 0) - (a.wn8 ?? 0))[0] ?? tiers[0] ?? null;
    const bClass = [...classes].filter((x) => x.battles >= 50 && x.wn8 !== null).sort((a, b) => (b.wn8 ?? 0) - (a.wn8 ?? 0))[0] ?? classes[0] ?? null;

    return { tierStats: tiers, classStats: classes, topTanks: top, bestTier: bTier, bestClass: bClass };
  }, [rows]);
  if (rows.length === 0) return null;

  return (
    <section className="mb-6 rounded-xl border border-stone-800 bg-stone-900/80 shadow-lg">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full flex-wrap items-center justify-between gap-2 px-4 py-3 text-left transition hover:bg-stone-800/40"
      >
        <div className="flex items-center gap-2">
          {open ? <ChevronDown className="h-4 w-4 text-amber-400" /> : <ChevronRight className="h-4 w-4 text-amber-400" />}
          <BarChart3 className="h-4 w-4 text-amber-400" />
          <span className="text-sm font-bold text-stone-100">{t.title}</span>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-xs text-stone-300">
          {bestTier && (
            <span>
              {t.bestTier}: <strong className="text-amber-300">Tier {ROMAN[bestTier.tier - 1]}</strong>{' '}
              {bestTier.wn8 !== null && <span className={`rounded px-1.5 py-0.5 font-bold ${wn8Color(bestTier.wn8)}`}>{bestTier.wn8}</span>}
            </span>
          )}
          {bestClass && (
            <span>
              {t.bestClass}: <strong className="text-emerald-300">{classLabels[bestClass.type] ?? bestClass.type}</strong>{' '}
              {bestClass.wn8 !== null && <span className={`rounded px-1.5 py-0.5 font-bold ${wn8Color(bestClass.wn8)}`}>{bestClass.wn8}</span>}
            </span>
          )}
        </div>
      </button>

      {open && (
        <div className="grid gap-4 border-t border-stone-800 p-4 lg:grid-cols-3">
                  <div>
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-amber-300">{t.byTier}</h3>
            <div className="space-y-1.5 text-xs">
              {tierStats.map((g) => {
                const isOpen = openTier === g.tier;
                               const allTierTanks = isOpen
                  ? rows.filter((r) => r.tier === g.tier).sort((a, b) => (b.wn8 ?? -1) - (a.wn8 ?? -1))
                  : [];
                const tierPages = Math.max(1, Math.ceil(allTierTanks.length / 10));
                const safeTierPage = Math.min(tierPage, tierPages);
                const tierTanks = allTierTanks.slice((safeTierPage - 1) * 10, safeTierPage * 10);
                return (
                  <div key={g.tier} className="overflow-hidden rounded-lg bg-stone-950/60">
                    <button
                      type="button"
                                          onClick={() => { setOpenTier(isOpen ? null : g.tier); setTierPage(1); }}
                      className="flex w-full items-center justify-between px-2.5 py-1.5 text-left transition hover:bg-stone-800/60"
                    >
                      <span className="flex items-center gap-1.5 font-bold text-stone-200">
                        {isOpen ? <ChevronDown className="h-3.5 w-3.5 text-amber-400" /> : <ChevronRight className="h-3.5 w-3.5 text-stone-500" />}
                        Tier {ROMAN[g.tier - 1]}
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="text-stone-400">{fmtNum(g.battles)}</span>
                        <span className="text-emerald-400">{g.winRate.toFixed(1)}%</span>
                        {g.marks3 > 0 && <span className="text-amber-400">★{g.marks3}</span>}
                        <span className={`rounded px-1.5 py-0.5 font-bold ${wn8Color(g.wn8)}`}>{g.wn8 ?? '—'}</span>
                      </div>
                    </button>
                    {isOpen && (
                                        <div className="space-y-1 border-t border-stone-800/80 bg-stone-950/90 p-2">
                        {tierTanks.map((r) => (
                          <div
                            key={r.tank_id}
                            onClick={() => onSelectTank?.(r)}
                            className="flex cursor-pointer items-center justify-between rounded px-2 py-1 text-[11px] hover:bg-stone-800/70"
                          >
                            <span className="truncate font-medium text-stone-200">{r.name}</span>
                            <div className="ml-2 flex shrink-0 items-center gap-2">
                              <span className="text-stone-400">{r.battles}</span>
                              <span className="text-emerald-400">{r.winRate.toFixed(0)}%</span>
                              <span className="text-amber-200/80">{fmtNum(Math.round(r.combinedDamage))}</span>
                              {r.marksOnGun > 0 && <span className="text-amber-400">{'★'.repeat(r.marksOnGun)}</span>}
                              <span className={`rounded px-1 font-bold ${wn8Color(r.wn8)}`}>{r.wn8 ?? '—'}</span>
                            </div>
                          </div>
                        ))}
                                          {tierPages > 1 && (
                        <div className="mt-1.5 flex items-center justify-between border-t border-stone-800 pt-1 text-[11px] text-stone-400">
                          <button type="button" disabled={safeTierPage <= 1} onClick={() => setTierPage((p) => p - 1)} className="px-1.5 py-0.5 hover:text-white disabled:opacity-30">← Eelmine</button>
                          <span>Lk {safeTierPage} / {tierPages}</span>
                          <button type="button" disabled={safeTierPage >= tierPages} onClick={() => setTierPage((p) => p + 1)} className="px-1.5 py-0.5 hover:text-white disabled:opacity-30">Järgmine →</button>
                        </div>
                      )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
                   <div>
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-emerald-300">{t.byClass}</h3>
            <div className="space-y-1.5 text-xs">
              {classStats.map((g) => {
                const isOpen = openClass === g.type;
                                              const allClassTanks = isOpen
                  ? rows.filter((r) => r.type === g.type).sort((a, b) => (b.wn8 ?? -1) - (a.wn8 ?? -1))
                  : [];
                const classPages = Math.max(1, Math.ceil(allClassTanks.length / 10));
                const safeClassPage = Math.min(classPage, classPages);
                const classTanks = allClassTanks.slice((safeClassPage - 1) * 10, safeClassPage * 10);
                return (
                  <div key={g.type} className="overflow-hidden rounded-lg bg-stone-950/60">
                    <button
                      type="button"
                  onClick={() => { setOpenClass(isOpen ? null : g.type); setClassPage(1); }}
                      className="flex w-full items-center justify-between px-2.5 py-1.5 text-left transition hover:bg-stone-800/60"
                    >
                      <span className="flex items-center gap-1.5 font-bold text-stone-200">
                        {isOpen ? <ChevronDown className="h-3.5 w-3.5 text-emerald-400" /> : <ChevronRight className="h-3.5 w-3.5 text-stone-500" />}
                        {classLabels[g.type] ?? g.type}
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="text-stone-400">{fmtNum(g.battles)}</span>
                        <span className="text-emerald-400">{g.winRate.toFixed(1)}%</span>
                        {g.marks3 > 0 && <span className="text-amber-400">★{g.marks3}</span>}
                        <span className={`rounded px-1.5 py-0.5 font-bold ${wn8Color(g.wn8)}`}>{g.wn8 ?? '—'}</span>
                      </div>
                                        </button>
                    {isOpen && (
                      <div className="space-y-1 border-t border-stone-800/80 bg-stone-950/90 p-2">
                        {classTanks.map((r) => (
                          <div
                            key={r.tank_id}
                            onClick={() => onSelectTank?.(r)}
                            className="flex cursor-pointer items-center justify-between rounded px-2 py-1 text-[11px] hover:bg-stone-800/70"
                          >
                            <span className="truncate font-medium text-stone-200">
                              T{r.tier} {r.name}
                            </span>
                            <div className="ml-2 flex shrink-0 items-center gap-2">
                              <span className="text-stone-400">{r.battles}</span>
                              <span className="text-emerald-400">{r.winRate.toFixed(0)}%</span>
                              <span className="text-amber-200/80">{fmtNum(Math.round(r.combinedDamage))}</span>
                              {r.marksOnGun > 0 && <span className="text-amber-400">{'★'.repeat(r.marksOnGun)}</span>}
                              <span className={`rounded px-1 font-bold ${wn8Color(r.wn8)}`}>{r.wn8 ?? '—'}</span>
                            </div>
                          </div>
                        ))}
                                          {classPages > 1 && (
                        <div className="mt-1.5 flex items-center justify-between border-t border-stone-800 pt-1 text-[11px] text-stone-400">
                          <button type="button" disabled={safeClassPage <= 1} onClick={() => setClassPage((p) => p - 1)} className="px-1.5 py-0.5 hover:text-white disabled:opacity-30">← Eelmine</button>
                          <span>Lk {safeClassPage} / {classPages}</span>
                          <button type="button" disabled={safeClassPage >= classPages} onClick={() => setClassPage((p) => p + 1)} className="px-1.5 py-0.5 hover:text-white disabled:opacity-30">Järgmine →</button>
                        </div>
                      )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div>
            <h3 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-sky-300">
              <Trophy className="h-3.5 w-3.5" />
              {t.topTanks}
            </h3>
            <div className="space-y-1.5 text-xs">
              {topTanks.map((r) => (
                <div
                  key={r.tank_id}
                  onClick={() => onSelectTank?.(r)}
                  className="flex cursor-pointer items-center justify-between rounded-lg bg-stone-950/60 px-2.5 py-1.5 hover:bg-stone-800/70"
                >
                  <span className="truncate font-semibold text-stone-100">
                    T{r.tier} {r.name}
                  </span>
                  <div className="ml-2 flex shrink-0 items-center gap-2">
                    <span className="text-stone-400">{r.battles}</span>
                    <span className={`rounded px-1.5 py-0.5 font-bold ${wn8Color(r.wn8)}`}>{r.wn8}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
