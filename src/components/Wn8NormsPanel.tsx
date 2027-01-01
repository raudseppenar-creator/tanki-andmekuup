import { useEffect, useMemo, useState } from 'react';
import { ArrowDownUp, Gauge, Loader2, Search, X } from 'lucide-react';
import { fetchNationTechTree, type TechTreeVehicle, type Wn8Exp } from '../api';
import type { TankRow } from '../types';
import { ROMAN, TYPE_LABELS, fmtNum } from '../utils';
import type { Lang } from '../i18n';

const ALL_NATIONS = [
  'ussr',
  'germany',
  'usa',
  'france',
  'uk',
  'czech',
  'japan',
  'china',
  'poland',
  'sweden',
  'italy',
];

const TIERS = Array.from({ length: 7 }, (_, i) => i + 5);
const TYPES = ['heavyTank', 'mediumTank', 'lightTank', 'AT-SPG', 'SPG'];
const PAGE_SIZE = 10;

type Props = {
  wn8Exp: Map<number, Wn8Exp>;
  ownedRows: TankRow[];
  onSelectTank: (row: TankRow) => void;
  lang: Lang;
};

type NormItem = TechTreeVehicle & {
  exp: Wn8Exp;
  ownedRow?: TankRow;
};

export default function Wn8NormsPanel({ wn8Exp, ownedRows, onSelectTank, lang }: Props) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [allVehicles, setAllVehicles] = useState<TechTreeVehicle[]>([]);
  const [selectedTier, setSelectedTier] = useState<number | 'all'>(8);
  const [selectedType, setSelectedType] = useState<string>('all');
  const [onlyOwned, setOnlyOwned] = useState(false);
  const [query, setQuery] = useState('');
  const [sortBy, setSortBy] = useState<'expDamage' | 'expFrag' | 'expWinRate'>('expDamage');
  const [sortAsc, setSortAsc] = useState(true);
  const [page, setPage] = useState(1);

  useEffect(() => {
    if (!open || allVehicles.length > 0 || loading) return;
    setLoading(true);
    Promise.all(ALL_NATIONS.map((n) => fetchNationTechTree(n).catch(() => [])))
      .then((lists) => {
        const flat = lists.flat().filter((v) => v.tier >= 5 && v.tier <= 11);
        setAllVehicles(flat);
      })
      .finally(() => setLoading(false));
  }, [open, allVehicles.length, loading]);

  const ownedMap = useMemo(() => {
    const m = new Map<number, TankRow>();
    for (const r of ownedRows) m.set(r.tank_id, r);
    return m;
  }, [ownedRows]);

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list: NormItem[] = [];

    for (const v of allVehicles) {
      const exp = wn8Exp.get(v.tank_id);
      if (!exp || exp.expDamage <= 0) continue;
      if (selectedTier !== 'all' && v.tier !== selectedTier) continue;
      if (selectedType !== 'all' && v.type !== selectedType) continue;
      const ownedRow = ownedMap.get(v.tank_id);
      if (onlyOwned && !ownedRow) continue;
      if (q && !v.name.toLowerCase().includes(q)) continue;

      list.push({ ...v, exp, ownedRow });
    }

    const dir = sortAsc ? 1 : -1;
    list.sort((a, b) => (a.exp[sortBy] - b.exp[sortBy]) * dir);
    return list;
  }, [allVehicles, wn8Exp, selectedTier, selectedType, onlyOwned, ownedMap, query, sortBy, sortAsc]);

  useEffect(() => {
    setPage(1);
  }, [selectedTier, selectedType, onlyOwned, query, sortBy, sortAsc]);

  const totalPages = Math.max(1, Math.ceil(items.length / PAGE_SIZE));
  const paginatedItems = useMemo(
    () => items.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    [items, page]
  );

  const handleRowClick = (item: NormItem) => {
    if (item.ownedRow) {
      onSelectTank(item.ownedRow);
      return;
    }
    onSelectTank({
      tank_id: item.tank_id,
      name: item.name,
      tier: item.tier,
      type: item.type,
      nation: item.nation,
      image: item.image,
      battles: 0,
      marksOnGun: 0,
      avgDirectDamage: 0,
      avgSpottingAssist: 0,
      avgTrackAssist: 0,
      combinedDamage: 0,
      wins: 0,
      winRate: 0,
      avgFrags: 0,
      wn8: null,
      maxXp: 0,
      maxFrags: 0,
      maxDamage: 0,
      markOfMastery: 0,
    });
  };
  return (
    <div className="mb-4 rounded-xl border border-stone-800 bg-stone-900/70">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between px-4 py-3 text-left transition-colors hover:bg-stone-800/40"
      >
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold text-amber-400">{open ? 'v' : '>'}</span>
          <Gauge className="h-4 w-4 text-amber-400" />
          <span className="font-cinzel text-sm font-bold tracking-wide text-stone-100">
            {lang === 'en'
              ? 'WN8 Expected Values (Tier V–XI)'
              : lang === 'ru'
              ? 'Нормы WN8 (Уровни V–XI)'
              : 'WN8 Normid (Kergemad & raskemad tankid V–XI)'}
          </span>
        </div>
        <div className="text-xs text-stone-400">
          {sortAsc
            ? lang === 'en'
              ? 'Easiest first ↑'
              : lang === 'ru'
              ? 'Сначала лёгкие ↑'
              : 'Kõige kergem ees ↑'
            : lang === 'en'
            ? 'Hardest first ↓'
            : lang === 'ru'
            ? 'Сначала сложные ↓'
            : 'Kõige raskem ees ↓'}
        </div>
      </button>

      {open && (
        <div className="border-t border-stone-800/80 p-4">
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <div className="flex flex-wrap items-center gap-1">
              <button
                type="button"
                onClick={() => setSelectedTier('all')}
                className={`rounded-md px-2 py-1 text-xs font-bold ${
                  selectedTier === 'all' ? 'bg-amber-500 text-stone-950' : 'bg-stone-800 text-stone-400 hover:bg-stone-700'
                }`}
              >
                {lang === 'en' ? 'All' : lang === 'ru' ? 'Все' : 'Kõik'}
              </button>
              {TIERS.map((tNum) => (
                <button
                  key={tNum}
                  type="button"
                  onClick={() => setSelectedTier(tNum)}
                  className={`rounded-md px-2 py-1 text-xs font-bold ${
                    selectedTier === tNum ? 'bg-amber-500 text-stone-950' : 'bg-stone-800 text-stone-400 hover:bg-stone-700'
                  }`}
                >
                  {ROMAN[tNum - 1]}
                </button>
              ))}
            </div>

            <div className="hidden h-5 w-px bg-stone-700 sm:block" />

            <div className="flex flex-wrap items-center gap-1">
              <button
                type="button"
                onClick={() => setSelectedType('all')}
                className={`rounded-md px-2 py-1 text-xs font-semibold ${
                  selectedType === 'all' ? 'bg-olive-600 text-stone-50' : 'bg-stone-800 text-stone-400 hover:bg-stone-700'
                }`}
              >
                {lang === 'en' ? 'All types' : lang === 'ru' ? 'Все типы' : 'Kõik tüübid'}
              </button>
              {TYPES.map((tp) => (
                <button
                  key={tp}
                  type="button"
                  onClick={() => setSelectedType(tp)}
                  className={`rounded-md px-2 py-1 text-xs font-semibold ${
                    selectedType === tp ? 'bg-olive-600 text-stone-50' : 'bg-stone-800 text-stone-400 hover:bg-stone-700'
                  }`}
                >
                  {TYPE_LABELS[tp]}
                </button>
              ))}
            </div>

            <label className="flex cursor-pointer select-none items-center gap-1.5 rounded-md border border-stone-700 bg-stone-800/80 px-2.5 py-1 text-xs text-stone-300">
              <input
                type="checkbox"
                checked={onlyOwned}
                onChange={(e) => setOnlyOwned(e.target.checked)}
                className="accent-amber-500"
              />
              <span>{lang === 'en' ? 'Only my tanks' : lang === 'ru' ? 'Только мои' : 'Ainult minu tankid'}</span>
            </label>

            <button
              type="button"
              onClick={() => setSortAsc((v) => !v)}
              className={`flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-semibold transition-colors ${
                sortAsc
                  ? 'border-emerald-600/60 bg-emerald-950/50 text-emerald-300 hover:border-emerald-400'
                  : 'border-rose-600/60 bg-rose-950/50 text-rose-300 hover:border-rose-400'
              }`}
            >
              <ArrowDownUp className="h-3.5 w-3.5" />
              <span>
                {sortAsc
                  ? lang === 'en'
                    ? 'Easiest ↑'
                    : lang === 'ru'
                    ? 'Лёгкие ↑'
                    : 'Kõige kergem ↑'
                  : lang === 'en'
                  ? 'Hardest ↓'
                  : lang === 'ru'
                  ? 'Сложные ↓'
                  : 'Kõige raskem ↓'}
              </span>
            </button>

            <div className="relative ml-auto">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-stone-500" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={lang === 'en' ? 'Search tank...' : lang === 'ru' ? 'Поиск танка...' : 'Otsi tanki...'}
                className="w-40 rounded-md border border-stone-700 bg-stone-800/80 py-1 pl-8 pr-7 text-xs text-stone-100 placeholder-stone-500 outline-none focus:border-amber-500/70"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-stone-500 hover:text-stone-300"
                >
                                   <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>
          {loading ? (
            <div className="flex items-center justify-center gap-2 py-8 text-sm text-stone-400">
              <Loader2 className="h-5 w-5 animate-spin text-amber-400" />
              <span>Laen tankide andmeid...</span>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto rounded-lg border border-stone-800 bg-stone-950/60">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-stone-800 bg-stone-950 text-[11px] uppercase text-stone-400">
                    <tr>
                      <th className="px-3 py-2">#</th>
                      <th className="px-3 py-2">Tank</th>
                      <th className="px-2 py-2">Tier</th>
                      <th className="px-2 py-2">Tüüp</th>
                      <th
                        onClick={() => {
                          if (sortBy === 'expDamage') setSortAsc(!sortAsc);
                          else {
                            setSortBy('expDamage');
                            setSortAsc(true);
                          }
                        }}
                        className={`cursor-pointer select-none px-2 py-2 text-right hover:text-amber-300 ${
                          sortBy === 'expDamage' ? 'text-amber-400' : ''
                        }`}
                      >
                        Oodatav Dmg {sortBy === 'expDamage' ? (sortAsc ? '↑' : '↓') : ''}
                      </th>
                      <th
                        onClick={() => {
                          if (sortBy === 'expFrag') setSortAsc(!sortAsc);
                          else {
                            setSortBy('expFrag');
                            setSortAsc(true);
                          }
                        }}
                        className={`cursor-pointer select-none px-2 py-2 text-right hover:text-amber-300 ${
                          sortBy === 'expFrag' ? 'text-amber-400' : ''
                        }`}
                      >
                        Frags {sortBy === 'expFrag' ? (sortAsc ? '↑' : '↓') : ''}
                      </th>
                      <th className="px-2 py-2 text-right">Spot</th>
                      <th
                        onClick={() => {
                          if (sortBy === 'expWinRate') setSortAsc(!sortAsc);
                          else {
                            setSortBy('expWinRate');
                            setSortAsc(true);
                          }
                        }}
                        className={`cursor-pointer select-none px-3 py-2 text-right hover:text-amber-300 ${
                          sortBy === 'expWinRate' ? 'text-amber-400' : ''
                        }`}
                      >
                        Win% {sortBy === 'expWinRate' ? (sortAsc ? '↑' : '↓') : ''}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-800/70">
                    {paginatedItems.map((item, idx) => {
                      const rank = (page - 1) * PAGE_SIZE + idx + 1;
                      return (
                        <tr
                          key={item.tank_id}
                          onClick={() => handleRowClick(item)}
                          className="cursor-pointer transition-colors hover:bg-stone-800/70"
                        >
                          <td className="px-3 py-2 text-stone-500 tabular-nums">{rank}</td>
                          <td className="flex items-center gap-2 px-3 py-2 font-semibold text-stone-100">
                            {item.image && <img src={item.image} alt="" className="h-6 w-10 object-contain" />}
                            <span>{item.name}</span>
                            {item.ownedRow && (
                              <span className="rounded border border-emerald-700/40 bg-emerald-950/90 px-1.5 py-0.5 text-[10px] font-bold text-emerald-400">
                                Garaažis
                              </span>
                            )}
                          </td>
                          <td className="px-2 py-2 font-bold text-amber-400">{ROMAN[item.tier - 1]}</td>
                          <td className="px-2 py-2 text-stone-400">{TYPE_LABELS[item.type] ?? item.type}</td>
                          <td className="px-2 py-2 text-right font-bold text-amber-300 tabular-nums">
                            {fmtNum(Math.round(item.exp.expDamage))}
                          </td>
                          <td className="px-2 py-2 text-right text-stone-300 tabular-nums">
                            {item.exp.expFrag.toFixed(2)}
                          </td>
                          <td className="px-2 py-2 text-right text-stone-400 tabular-nums">
                            {item.exp.expSpot.toFixed(2)}
                          </td>
                          <td className="px-3 py-2 text-right text-emerald-400 tabular-nums">
                            {item.exp.expWinRate.toFixed(1)}%
                          </td>
                        </tr>
                      );
                    })}
                    {paginatedItems.length === 0 && (
                      <tr>
                        <td colSpan={8} className="px-4 py-6 text-center text-stone-500">
                          Ühtegi tanki ei leitud.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {totalPages > 1 && (
                <div className="mt-3 flex items-center justify-between px-1 text-xs text-stone-400">
                  <button
                    type="button"
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    disabled={page === 1}
                    className="transition-colors hover:text-amber-300 disabled:opacity-30 disabled:hover:text-stone-400"
                  >
                    ← Eelmine
                  </button>
                  <span className="tabular-nums">
                    Lk {page} / {totalPages}
                  </span>
                  <button
                    type="button"
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    disabled={page === totalPages}
                    className="transition-colors hover:text-amber-300 disabled:opacity-30 disabled:hover:text-stone-400"
                  >
                    Järgmine →
                  </button>
                              </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}

