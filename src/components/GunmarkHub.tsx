import { useState, useEffect, useMemo } from 'react';
import { Award, Star, Plus, X, Target, CheckCircle2, TrendingUp, ChevronDown, ChevronRight } from 'lucide-react';
import type { TankRow, MoeReq } from '../types';
import type { Lang } from '../i18n';

export type HubAchievement = {
  tank_id: number;
  mark_level: number;
  battles_at_mark: number | null;
  achieved_at: string;
  auto_detected?: boolean;
};

type Props = {
  rows: TankRow[];
  moeReqs: Map<number, MoeReq>;
  achievements: HubAchievement[];
  favoriteIds: number[];
  onToggleFavorite: (tankId: number) => void;
  lang: Lang;
  onSelectTank?: (row: TankRow) => void;
};
const LABELS = {
  et: {
    hubTitle: 'Gunmarki Keskus (3. Mark)',
    inProgress: 'Hetkel käsil (★ Lemmikud)',
    hallOfFame: '3. Margi Saavutuste Sein',
    addTankPlaceholder: '+ Lisa tank jälgimisse…',
    noFavorites: 'Vali rippmenüüst tankid, mida parasjagu 3-margid — näed kohe, kui palju on 95% nõudest puudu.',
    currentAvg: 'Praegu',
    req95: '95% nõue',
    missing: 'Puudu',
    exceeds: 'Ületab',
    noMoeData: '95% nõue puudub',
    total3Marks: '3. marke kokku',
    avgBattles3Mark: 'Keskm. lahinguid 3. margiks',
    battlesShort: 'lahingut',
    atBattle: '{n}. lahingul',
    no3Marks: 'Ühtegi 3. marki pole veel registreeritud.',
    showAll: 'Näita kõiki ({n})',
    showLess: 'Näita vähem',
  },
  en: {
    hubTitle: 'Gunmark Hub (3rd Mark)',
    inProgress: 'In Progress (★ Favorites)',
    hallOfFame: '3rd Mark Hall of Fame',
    addTankPlaceholder: '+ Add tank to track…',
    noFavorites: 'Pick tanks you are currently 3-marking to see the exact gap to the 95% requirement.',
    currentAvg: 'Current',
    req95: '95% req',
    missing: 'Missing',
    exceeds: 'Exceeds',
    noMoeData: 'No 95% req data',
    total3Marks: 'Total 3rd Marks',
    avgBattles3Mark: 'Avg battles for 3rd Mark',
    battlesShort: 'battles',
    atBattle: 'at battle #{n}',
    no3Marks: 'No 3rd Marks recorded yet.',
    showAll: 'Show all ({n})',
    showLess: 'Show less',
  },
  ru: {
    hubTitle: 'Центр Отметок (3-я отметка)',
    inProgress: 'В процессе (★ Избранное)',
    hallOfFame: 'Стена Славы (3 отметки)',
    addTankPlaceholder: '+ Добавить танк…',
    noFavorites: 'Выберите танки, на которых берёте 3 отметки, чтобы видеть разницу до 95%.',
    currentAvg: 'Сейчас',
    req95: 'Норма 95%',
    missing: 'Не хватает',
    exceeds: 'Превышает',
    noMoeData: 'Нет данных 95%',
    total3Marks: 'Всего 3-х отметок',
    avgBattles3Mark: 'Средн. боёв до 3-й отм.',
    battlesShort: 'боёв',
    atBattle: 'на {n}-м бою',
    no3Marks: '3-и отметки пока не записаны.',
    showAll: 'Показать все ({n})',
    showLess: 'Свернуть',
  },
} as const;

export default function GunmarkHub({ rows, moeReqs, achievements, favoriteIds = [], onToggleFavorite, lang, onSelectTank }: Props) {
  const t = LABELS[lang];
    const [open, setOpen] = useState(false);
  const [selectedToAdd, setSelectedToAdd] = useState<string>('');
  const [showAllHof, setShowAllHof] = useState(false);

  const addFavorite = (tankId: number) => {
    if (!tankId || favoriteIds.includes(tankId)) return;
    onToggleFavorite(tankId);
    setSelectedToAdd('');
  };

  const removeFavorite = (tankId: number) => {
    onToggleFavorite(tankId);
  };

  const favoriteRows = useMemo(
    () => favoriteIds.map((id) => rows.find((r) => r.tank_id === id)).filter((r): r is TankRow => Boolean(r)),
    [favoriteIds, rows]
  );

  const availableCandidates = useMemo(
    () =>
      rows
        .filter((r) => r.tier >= 5 && r.marksOnGun < 3 && !favoriteIds.includes(r.tank_id))
        .sort((a, b) => b.battles - a.battles),
    [rows, favoriteIds]
  );

  const hallOfFame = useMemo(() => {
    const thirdMap = new Map<number, HubAchievement>();
    for (const a of achievements) {
      if (a.mark_level === 3) thirdMap.set(a.tank_id, a);
    }
    return rows
      .filter((r) => r.marksOnGun === 3)
      .map((r) => ({ row: r, ach: thirdMap.get(r.tank_id) ?? null }))
      .sort((a, b) => {
        const at = a.ach?.achieved_at ?? '';
        const bt = b.ach?.achieved_at ?? '';
        if (at && bt) return bt.localeCompare(at);
        if (at) return -1;
        if (bt) return 1;
        return b.row.battles - a.row.battles;
      });
  }, [rows, achievements]);

  const avgBattlesFor3Mark = useMemo(() => {
    const counts = hallOfFame
      .map((item) => item.ach?.battles_at_mark)
      .filter((n): n is number => typeof n === 'number' && n > 0);
    if (counts.length === 0) return null;
    return Math.round(counts.reduce((s, v) => s + v, 0) / counts.length);
  }, [hallOfFame]);

  const visibleHof = showAllHof ? hallOfFame : hallOfFame.slice(0, 8);
  return (
    <section className="mt-6 rounded-xl border border-amber-500/20 bg-stone-900/80 shadow-lg">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full flex-wrap items-center justify-between gap-2 px-4 py-3 text-left transition hover:bg-stone-800/40"
      >
        <div className="flex items-center gap-2">
          {open ? <ChevronDown className="h-4 w-4 text-amber-400" /> : <ChevronRight className="h-4 w-4 text-amber-400" />}
          <Award className="h-5 w-5 text-amber-400" />
          <h2 className="text-base font-bold text-stone-100">{t.hubTitle}</h2>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-xs text-stone-300">
          {favoriteRows.length > 0 && (
            <span>
              ★ <strong className="text-amber-300">{favoriteRows.length}</strong>
            </span>
          )}
          <span>
            {t.total3Marks}: <strong className="text-amber-400">{hallOfFame.length}</strong>
          </span>
          {avgBattlesFor3Mark !== null && (
            <span>
              {t.avgBattles3Mark}: <strong className="text-emerald-400">{avgBattlesFor3Mark}</strong>
            </span>
          )}
        </div>
      </button>

      {open && (
        <div className="grid gap-5 border-t border-stone-800 p-4 lg:grid-cols-2">
        <div>
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <h3 className="flex items-center gap-1.5 text-sm font-semibold text-amber-300">
              <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
              {t.inProgress}
            </h3>
            <div className="flex items-center gap-1">
              <select
                value={selectedToAdd}
                onChange={(e) => setSelectedToAdd(e.target.value)}
                className="max-w-[185px] rounded-md border border-stone-700 bg-stone-800 px-2 py-1 text-xs text-stone-200"
              >
                <option value="">{t.addTankPlaceholder}</option>
                {availableCandidates.map((r) => (
                  <option key={r.tank_id} value={r.tank_id}>
                    T{r.tier} {r.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => addFavorite(Number(selectedToAdd))}
                disabled={!selectedToAdd}
                className="rounded-md bg-amber-500 p-1 text-stone-950 disabled:opacity-40"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
          {favoriteRows.length === 0 ? (
            <p className="rounded-lg border border-dashed border-stone-700/80 bg-stone-950/40 p-3 text-xs text-stone-400">
              {t.noFavorites}
            </p>
          ) : (
            <div className="space-y-2">
              {favoriteRows.map((r) => {
                const req = moeReqs.get(r.tank_id)?.mark95 ?? null;
                const diff = req !== null ? Math.round(r.combinedDamage - req) : null;
                return (
                  <div
                    key={r.tank_id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-stone-800 bg-stone-950/60 px-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => onSelectTank?.(r)}
                        className="truncate font-semibold text-stone-100 hover:text-amber-300"
                      >
                        T{r.tier} {r.name}
                      </button>
                      <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-stone-400">
                        <span>
                          {t.currentAvg}: <strong className="text-stone-200">{Math.round(r.combinedDamage)}</strong>
                        </span>
                        {req !== null ? (
                          <span>
                            {t.req95}: <strong className="text-amber-300">{Math.round(req)}</strong>
                          </span>
                        ) : (
                          <span>{t.noMoeData}</span>
                        )}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      {diff !== null && (
                        <span
                          className={`inline-flex items-center gap-1 rounded px-2 py-0.5 font-semibold ${
                            diff >= 0
                              ? 'bg-emerald-500/15 text-emerald-300'
                              : 'bg-rose-500/15 text-rose-300'
                          }`}
                        >
                          {diff >= 0 ? (
                            <>
                              <TrendingUp className="h-3 w-3" />
                              {t.exceeds} +{diff}
                            </>
                          ) : (
                            <>
                              <Target className="h-3 w-3" />
                              {t.missing} {Math.abs(diff)}
                            </>
                          )}
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => removeFavorite(r.tank_id)}
                        className="rounded p-1 text-stone-500 hover:bg-stone-800 hover:text-stone-300"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
        <div>
          <div className="mb-2.5 flex items-center justify-between">
            <h3 className="flex items-center gap-1.5 text-sm font-semibold text-emerald-300">
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
              {t.hallOfFame}
            </h3>
            {hallOfFame.length > 8 && (
              <button
                type="button"
                onClick={() => setShowAllHof((v) => !v)}
                className="text-xs text-amber-400 hover:underline"
              >
                {showAllHof ? t.showLess : t.showAll.replace('{n}', String(hallOfFame.length))}
              </button>
            )}
          </div>

          {hallOfFame.length === 0 ? (
            <p className="rounded-lg border border-dashed border-stone-700/80 bg-stone-950/40 p-3 text-xs text-stone-400">
              {t.no3Marks}
            </p>
          ) : (
            <div className="space-y-1.5">
              {visibleHof.map(({ row, ach }) => (
                <div
                  key={row.tank_id}
                  onClick={() => onSelectTank?.(row)}
                  className="flex cursor-pointer items-center justify-between gap-2 rounded-lg border border-stone-800/90 bg-stone-950/60 px-3 py-1.5 text-xs transition hover:border-amber-500/40"
                >
                  <div className="min-w-0 truncate">
                    <span className="font-semibold text-stone-100">
                      T{row.tier} {row.name}
                    </span>
                    {ach?.battles_at_mark && (
                      <span className="ml-2 text-[11px] text-emerald-400">
                        {t.atBattle.replace('{n}', String(ach.battles_at_mark))}
                      </span>
                    )}
                  </div>
                  <span className="shrink-0 text-[11px] text-stone-400">
                    {ach?.achieved_at
                      ? new Date(ach.achieved_at).toLocaleDateString(lang === 'ru' ? 'ru-RU' : lang === 'en' ? 'en-GB' : 'et-EE')
                      : `${row.battles} ${t.battlesShort}`}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
          )}
  );
}
