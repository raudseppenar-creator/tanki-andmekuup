import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Search, Filter, AlertTriangle, Loader2, Crosshair, Swords, X, History, Play, RefreshCw, RotateCcw, Timer, Trophy } from 'lucide-react';
import { useAutoRefresh } from './hooks/useAutoRefresh';
import {
  findPlayer,
  fetchPlayerStats,
  fetchTankInfos,
  fetchTankMarks,
  fetchWn8Expected,
  fillMissingWn8Expected,
  fetchTankMoERequirements,
  fetchAccountMaxDamage,
  fetchAccountWtr,
  type Wn8Exp,
} from './api';
import { supabase, isSupabaseConfigured } from './supabase';
import {
  fetchAccountGunmarks,
  saveManualThirdMark,
  syncTankSnapshots,
  type GunmarkAchievement,
} from './gunmarks';
import type { AccountSummary, TankMoE, TankRow, TankStats } from './types';
import TankCard from './components/TankCard';
import TankModal from './components/TankModal';
import Wn8Modal from './components/Wn8Modal';
import StatsOverview from './components/StatsOverview';
import GunmarkHub from './components/GunmarkHub';
import TierClassStats from './components/TierClassStats';
import Wn8NormsPanel from './components/Wn8NormsPanel';
import TechTreeView from './components/TechTreeView';
import ThreeMoeTable, { type MoePoint } from './components/ThreeMoeTable';
import { computeTankWn8, wn8Color, wn8Label } from './wn8';
import { LANGS, TRANSLATIONS, type Lang } from './i18n';
import { loadSession, saveSession, clearSession, sessionDeltas, type SessionSnapshot } from './session';
import { clearBattleLog, detectAndSaveNewBattles, saveLastSnapshot, getLastSnapshot, type BattleLogEntry } from './battleLog';
import { ROMAN, TYPE_LABELS, fmtNum } from './utils';

type Status = 'idle' | 'loading' | 'notFound' | 'error' | 'private' | 'ok';

const TYPE_ORDER = ['heavyTank', 'mediumTank', 'lightTank', 'AT-SPG', 'SPG'];
const NATIONS: { key: string; label: string }[] = [
  { key: 'ussr', label: 'NSVL' },
  { key: 'germany', label: 'Saksamaa' },
  { key: 'usa', label: 'USA' },
  { key: 'france', label: 'Prantsusmaa' },
  { key: 'uk', label: 'Suurbritannia' },
  { key: 'czech', label: 'Tšehhi' },
  { key: 'japan', label: 'Jaapan' },
  { key: 'china', label: 'Hiina' },
  { key: 'poland', label: 'Poola' },
  { key: 'sweden', label: 'Rootsi' },
  { key: 'italy', label: 'Itaalia' },
];
const NATION_LABELS: Record<string, string> = Object.fromEntries(NATIONS.map((n) => [n.key, n.label]));
type SortKey = 'battles' | 'combined' | 'damage' | 'tier' | 'wn8' | 'winrate' | 'assist' | 'maxXp' | 'maxFrags' | 'maxDamage' | 'lastMark' | 'moe95';


const SORT_OPTIONS: { key: SortKey; label: string }[] = [
  { key: 'combined', label: 'Kombineeritud kahju' },
  { key: 'battles', label: 'Lahingute arv' },
  { key: 'damage', label: 'Otsene kahju' },
  { key: 'tier', label: 'Tieri' },
  { key: 'wn8', label: 'WN8' },
  { key: 'winrate', label: 'Võiduprotsent' },
    { key: 'maxDamage', label: 'Rekord kahju' },
];

export default function App() {
  const [nickname, setNickname] = useState('');
    const [lang, setLang] = useState<Lang>(() => (localStorage.getItem('lang') as Lang) || 'et');
  const t = TRANSLATIONS[lang];
  const changeLang = (l: Lang) => { setLang(l); localStorage.setItem('lang', l); };
  const [status, setStatus] = useState<Status>('idle');
  const [playerName, setPlayerName] = useState('');
  const [rows, setRows] = useState<TankRow[]>([]);

  const [searchText, setSearchText] = useState('');
 const [tierFilter, setTierFilter] = useState<number[]>([5, 6, 7, 8, 9, 10, 11]);
  const ALL_TIERS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
  const [typeFilter, setTypeFilter] = useState<string[]>(TYPE_ORDER);
   const [markFilter, setMarkFilter] = useState<number | null>(null);
 const [nationFilter, setNationFilter] = useState<string | null>(null);
 const [viewMode, setViewMode] = useState<'cards' | 'table' | 'moe3' | 'techtree'>('cards');
  const PAGE_SIZE = 24;
const [page, setPage] = useState(1);
  const [selectedTank, setSelectedTank] = useState<TankRow | null>(null);
    const [showWn8Modal, setShowWn8Modal] = useState(false);
  const [sortKey, setSortKey] = useState<SortKey>('combined');
  const [sortAsc, setSortAsc] = useState(false);
  const [topResultsOpen, setTopResultsOpen] = useState(false);
  const [targets, setTargets] = useState<Record<number, string>>({});
  const [targetsState, setTargetsState] = useState<'idle' | 'loading' | 'saving' | 'saved' | 'error'>('idle');
  const [recent, setRecent] = useState<{ account_id: number; nickname: string }[]>([]);
  const [summary, setSummary] = useState<AccountSummary | null>(null);
    const [accountWtr, setAccountWtr] = useState<number | null>(null);
  const [moeReqs, setMoeReqs] = useState<Map<number, TankMoE>>(new Map());
  const [moeState, setMoeState] = useState<'ok' | 'unavailable'>('ok');
    const [moeDeltas, setMoeDeltas] = useState<Map<number, number>>(new Map());
  const [moeHistoryMap, setMoeHistoryMap] = useState<Map<number, MoePoint[]>>(new Map());
  useEffect(() => {
    if (!supabase || moeReqs.size === 0) return;
    supabase
      .from('moe_history')
      .select('tank_id, recorded_date, mark95')
      .order('recorded_date', { ascending: false })
      .limit(2000)
      .then(({ data }) => {
        if (!data || data.length === 0) return;
                const hist = new Map<number, MoePoint[]>();
        for (const r of [...data].reverse()) {
          if (!r.mark95) continue;
          const arr = hist.get(r.tank_id) ?? [];
          arr.push({ recorded_date: r.recorded_date, mark95: r.mark95 });
          hist.set(r.tank_id, arr);
        }
        setMoeHistoryMap(hist);
        const dates = [...new Set(data.map((r) => r.recorded_date))].sort().reverse();
        const prevDate = dates[1];
        if (!prevDate) return;
        const map = new Map<number, number>();
        for (const r of data) {
          if (r.recorded_date === prevDate) {
            const cur = moeReqs.get(r.tank_id)?.mark95;
            if (cur && r.mark95) map.set(r.tank_id, Math.round(cur) - r.mark95);
          }
        }
        setMoeDeltas(map);
      });
  }, [moeReqs]);
  const [session, setSession] = useState<SessionSnapshot | null>(null);

  const [refreshing, setRefreshing] = useState(false);
const [autoRefresh, setAutoRefresh] = useState(true);
  const [achievements, setAchievements] = useState<GunmarkAchievement[]>([]);
  const [battleLog, setBattleLog] = useState<BattleLogEntry[]>([]);
    const [favoriteIds, setFavoriteIds] = useState<number[]>([]);
const favKey = `wot_gm_favorites_${playerName.toLowerCase()}`;
  useEffect(() => {
    try { const s = localStorage.getItem(favKey); setFavoriteIds(s ? JSON.parse(s) : []); } catch { setFavoriteIds([]); }
  }, [favKey, status]);
  const toggleFavorite = useCallback((tankId: number) => {
    setFavoriteIds((prev) => {
      const next = prev.includes(tankId) ? prev.filter((id) => id !== tankId) : [...prev, tankId];
      try { localStorage.setItem(favKey, JSON.stringify(next)); } catch {}
      return next;
    });
  }, [favKey]);
  const currentStatsRef = useRef<TankStats[]>([]);
  const wn8ExpRef = useRef<Map<number, Wn8Exp>>(new Map());

  const loadRecent = useCallback(async () => {
    if (!supabase) return;
    const { data } = await supabase
      .from('saved_players')
      .select('account_id, nickname')
      .order('last_searched_at', { ascending: false })
      .limit(5);
    setRecent((data ?? []) as { account_id: number; nickname: string }[]);
  }, []);

  useEffect(() => {
    loadRecent();
  }, [loadRecent]);

  const saveTarget = useCallback(
    async (accountId: number, tankId: number, value: string) => {
      const n = parseFloat(value.replace(',', '.'));
      if (!supabase || !Number.isFinite(n) || n <= 0) return;
      setTargetsState('saving');
      const { error } = await supabase
        .from('tank_targets')
        .upsert(
          { account_id: accountId, tank_id: tankId, required_combined_damage: n },
          { onConflict: 'account_id,tank_id' }
        );
      setTargetsState(error ? 'error' : 'saved');
      if (!error) setTimeout(() => setTargetsState((s) => (s === 'saved' ? 'idle' : s)), 1500);
    },
    []
  );

  const onTargetChange = useCallback(
    (tankId: number, value: string) => {
      setTargets((prev) => ({ ...prev, [tankId]: value }));
      if (!accountIdRef.current) return;
      const n = parseFloat(value.replace(',', '.'));
      if (Number.isFinite(n) && n > 0) void saveTarget(accountIdRef.current, tankId, value);
    },
    [saveTarget]
  );

  const accountIdRef = useRef<number | null>(null);

  const saveThirdMark = useCallback(
    async (input: {
      tankId: number;
      tankName: string;
      achievedAt: string;
      battles: number;
      previousBattles: number | null;
    }) => {
      const accountId = accountIdRef.current;
      if (!accountId) return { ok: false as const, message: 'Mängijat pole valitud.' };
      const existingSecond =
        achievements.find((a) => a.tank_id === input.tankId && a.mark_level === 2) ?? null;
      const result = await saveManualThirdMark({
        accountId,
        tankId: input.tankId,
        tankName: input.tankName,
        achievedAt: input.achievedAt,
        battles: input.battles,
        previousBattles: input.previousBattles,
        existingSecond,
      });
      if (!result.ok) return result;

      const replaceSecond =
        input.previousBattles !== null &&
        input.previousBattles !== existingSecond?.battles_at_achievement;

      setAchievements((prev) => {
        const next = prev.filter((a) => {
          if (a.tank_id !== input.tankId) return true;
          if (a.mark_level === 3) return false;
          if (replaceSecond && a.mark_level === 2) return false;
          return true;
        });
        next.push({
          tank_id: input.tankId,
          tank_name: input.tankName,
          mark_level: 3,
          battles_at_achievement: input.battles,
          achieved_at: input.achievedAt,
          is_manual: true,
        });
        if (replaceSecond && input.previousBattles !== null) {
          next.push({
            tank_id: input.tankId,
            tank_name: input.tankName,
            mark_level: 2,
            battles_at_achievement: input.previousBattles,
            achieved_at: existingSecond?.achieved_at ?? input.achievedAt,
            is_manual: true,
          });
        }
        return next;
      });
      return { ok: true as const };
    },
    [achievements]
  );

  const doSearch = useCallback(
    async (name: string) => {
      const trimmed = name.trim();
      if (!trimmed) return;
            const isSamePlayer = playerName.toLowerCase() === trimmed.toLowerCase() && status === 'ok';
      if (!isSamePlayer) {
        setStatus('loading');
        setRows([]);
        setAchievements([]);
        setSearchText('');
      }

      try {
        const player = await findPlayer(trimmed);
        if (!player) {
          setStatus('notFound');
          return;
        }
         const prevAccountId = accountIdRef.current;
        accountIdRef.current = player.account_id;
        setPlayerName(player.nickname);

                const [stats, marks, accountMaxDmg, wtrVal, savedTargets] = await Promise.all([
          fetchPlayerStats(player.account_id),
          fetchTankMarks(player.account_id),
          fetchAccountMaxDamage(player.account_id).catch(() => null),
                            fetchAccountWtr(player.account_id),
          supabase
            ? supabase
                .from('tank_targets')
                .select('tank_id, required_combined_damage')
                .eq('account_id', player.account_id)
            : Promise.resolve({ data: null, error: null }),
        ]);
                setAccountWtr(wtrVal);

        if (!stats.length) {
          setStatus('private');
          return;
        }

            let [infos, wn8exp] = await Promise.all([
      fetchTankInfos(stats.map((s) => s.tank_id)),
      fetchWn8Expected().catch(() => new Map<number, Wn8Exp>()),
    ]);
    wn8exp = fillMissingWn8Expected(wn8exp, infos);
    wn8ExpRef.current = wn8exp;

        fetchTankMoERequirements()
          .then((m) => {
            setMoeReqs(m);
            setMoeState('ok');
          })
          .catch(() => setMoeState('unavailable'));

        const initialTargets: Record<number, string> = {};
        for (const t of (savedTargets.data ?? []) as { tank_id: number; required_combined_damage: string | number }[]) {
          initialTargets[t.tank_id] = String(t.required_combined_damage);
        }
        setTargets(initialTargets);

        const built: TankRow[] = stats.map((s: TankStats) => {
          const info = infos.get(s.tank_id);
          const b = s.battles || 1;
          const direct = s.damage_dealt / b;
          const spotting = s.damage_assisted_radio / b;
          const tracking = s.damage_assisted_track / b;
          return {
            tank_id: s.tank_id,
            name: info?.name ?? `Tank ${s.tank_id}`,
            tier: info?.tier ?? 0,
            type: info?.type ?? '',
            nation: info?.nation ?? '',
            image: info?.image ?? null,
            battles: s.battles,
            marksOnGun: marks.get(s.tank_id) ?? 0,
            avgDirectDamage: direct,
            avgSpottingAssist: spotting,
            avgTrackAssist: tracking,
            combinedDamage: direct + Math.max(spotting, tracking),
            wins: s.wins,
            winRate: (s.wins / b) * 100,
            avgFrags: s.frags / b,
            wn8: computeTankWn8(s, wn8exp.get(s.tank_id)),
                    maxXp: s.maxXp,
        maxFrags: s.maxFrags,
                            maxDamage: accountMaxDmg && accountMaxDmg.tankId === s.tank_id ? accountMaxDmg.maxDamage : 0,
                        markOfMastery: s.markOfMastery,


          };
        });

        const totalBattles = built.reduce((acc, r) => acc + r.battles, 0);
        const totalWins = built.reduce((acc, r) => acc + r.wins, 0);
        const totalDamage = built.reduce((acc, r) => acc + r.avgDirectDamage * r.battles, 0);
        const wn8Values = built.filter((r) => r.wn8 !== null);
        const accountWn8 =
          wn8Values.length > 0
            ? wn8Values.reduce((acc, r) => acc + (r.wn8 as number) * r.battles, 0) /
              wn8Values.reduce((acc, r) => acc + r.battles, 0)
            : null;
        setSummary({
          battles: totalBattles,
          wins: totalWins,
          winRate: (totalWins / Math.max(1, totalBattles)) * 100,
          avgDamage: totalDamage / Math.max(1, totalBattles),
          wn8: accountWn8 === null ? null : Math.round(accountWn8),
        });

        let storedAchievements: GunmarkAchievement[] = [];
        if (supabase) {
                if (accountWn8 !== null) {
        const todayStr = new Date().toISOString().slice(0, 10);
        void supabase.from('player_history').upsert(
          {
            account_id: player.account_id,
            recorded_date: todayStr,
            wn8: Math.round(accountWn8),
            battles: totalBattles,
          },
          { onConflict: 'account_id,recorded_date' }
        );
      }
          try {
            const existing = await fetchAccountGunmarks(player.account_id);
            const fresh = await syncTankSnapshots({
              accountId: player.account_id,
              previous: existing.history,
              tanks: stats.map((s) => {
                const info = infos.get(s.tank_id);
                return {
                  tank_id: s.tank_id,
                  tank_name: info?.name ?? `Tank ${s.tank_id}`,
                  battles: s.battles,
                  marks_on_gun: marks.get(s.tank_id) ?? 0,
                  damage_dealt: s.damage_dealt,
                  assisted_damage: s.damage_assisted_radio + s.damage_assisted_track,
                };
              }),
            });
            const known = new Set(existing.achievements.map((a) => `${a.tank_id}:${a.mark_level}`));
            storedAchievements = [
              ...existing.achievements,
              ...fresh.filter((a) => !known.has(`${a.tank_id}:${a.mark_level}`)),
            ];
          } catch (err) {
            console.error(err);
          }
        }

        setAchievements(storedAchievements);
        setRows(built);
        setStatus('ok');
            const savedPrev = getLastSnapshot(player.account_id);
      const updatedLog = detectAndSaveNewBattles({
        accountId: player.account_id,
        prevStats: savedPrev,
        nextStats: stats,
        tankNames: infos,
        wn8Exp: wn8exp,
      });
      setBattleLog(updatedLog);
      saveLastSnapshot(player.account_id, stats);

        currentStatsRef.current = stats;
       const now = new Date();
 const tallinnNow = new Date(now.toLocaleString('en-US', { timeZone: 'Europe/Tallinn' }));
 const offsetMs = now.getTime() - tallinnNow.getTime();
 const resetTallinn = new Date(tallinnNow);
 resetTallinn.setHours(2, 0, 0, 0);
 if (tallinnNow < resetTallinn) {
   resetTallinn.setDate(resetTallinn.getDate() - 1);
 }
 const last2AmUtc = new Date(resetTallinn.getTime() + offsetMs);
 const todayKey = `${resetTallinn.getFullYear()}-${String(resetTallinn.getMonth() + 1).padStart(2, '0')}-${String(resetTallinn.getDate()).padStart(2, '0')}`;

 const existingSess = loadSession(player.account_id);
 const isExpired = existingSess ? new Date(existingSess.startedAt).getTime() < last2AmUtc.getTime() : true;

 if (existingSess && !isExpired) {
   setSession(existingSess);
 } else {
   let midnightBase: TankStats[] | null = null;
   if (supabase) {
     const { data: snapRows } = await supabase
       .from('daily_snapshots')
       .select('snap_date, tanks')
       .eq('account_id', player.account_id)
       .lte('snap_date', todayKey)
       .order('snap_date', { ascending: false })
       .limit(1);

     const baseRow = snapRows?.[0] as { snap_date: string; tanks: Record<string, any> } | undefined;
     if (baseRow?.tanks) {
       const entries = Array.isArray(baseRow.tanks)
         ? baseRow.tanks.map((v: any) => [Number(v.id ?? v.t ?? v.tank_id), v] as const)
         : Object.entries(baseRow.tanks).map(([tid, v]: [string, any]) => [Number(tid), v] as const);

       midnightBase = entries
         .filter(([tid]) => Number.isFinite(tid) && tid > 0)
         .map(([tid, v]) => ({
           tank_id: tid,
           battles: Number(v.b ?? 0),
           wins: Number(v.w ?? 0),
           damage_dealt: Number(v.d ?? 0),
           frags: Number(v.f ?? 0),
           spotted: Number(v.s ?? 0),
           dropped_capture_points: 0,
           damage_assisted_radio: Number(v.a ?? 0),
           damage_assisted_track: 0,
           marksOnGun: 0,
         }));
     }
   }

   const created = saveSession(player.account_id, player.nickname, midnightBase ?? stats);
   created.startedAt = last2AmUtc.toISOString();
   localStorage.setItem(`wot-session-snapshot-${player.account_id}`, JSON.stringify(created));
   setSession(created);
 }

        if (supabase) {
          void supabase
            .from('saved_players')
            .upsert(
              { account_id: player.account_id, nickname: player.nickname, last_searched_at: new Date().toISOString() },
              { onConflict: 'account_id' }
            )
            .then(() => loadRecent());
        }
      } catch (e) {
        console.error(e);
        setStatus('error');
      }
    },
    [loadRecent, playerName, status]
  );

  const filtered = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    const list = rows.filter((r) => {
      if (!tierFilter.includes(r.tier)) return false;
      if (!typeFilter.includes(r.type)) return false;
      if (q && !r.name.toLowerCase().includes(q)) return false;
            if (markFilter !== null && r.marksOnGun !== markFilter) return false;
      if (nationFilter !== null && r.nation !== nationFilter) return false;
      return true;
    });
    const dir = sortAsc ? 1 : -1;
    list.sort((a, b) => {
      switch (sortKey) {
        case 'battles':
          return (a.battles - b.battles) * dir;
        case 'combined':
          return (a.combinedDamage - b.combinedDamage) * dir;
        case 'damage':
          return (a.avgDirectDamage - b.avgDirectDamage) * dir;
        case 'tier':
          return (a.tier - b.tier || a.name.localeCompare(b.name)) * dir;
        case 'wn8':
          return ((a.wn8 ?? -1) - (b.wn8 ?? -1)) * dir;
        case 'winrate':
          return (a.winRate - b.winRate) * dir;
                  case 'assist':
          return (Math.max(a.avgSpottingAssist, a.avgTrackAssist) - Math.max(b.avgSpottingAssist, b.avgTrackAssist)) * dir;
        case 'maxXp':
          return (a.maxXp - b.maxXp) * dir;
                          case 'maxFrags':
          return (a.maxFrags - b.maxFrags) * dir;
                  case 'maxDamage':
          return (a.maxDamage - b.maxDamage) * dir;
                case 'lastMark': {
          const aTime = achievements.find((x) => x.tank_id === a.tank_id && x.mark_level === 3)?.achieved_at ?? '';
          const bTime = achievements.find((x) => x.tank_id === b.tank_id && x.mark_level === 3)?.achieved_at ?? '';
          if (!aTime && !bTime) return (a.marksOnGun - b.marksOnGun) * dir;
          if (!aTime) return 1;
          if (!bTime) return -1;
          return aTime.localeCompare(bTime) * dir;
        }
        case 'moe95': {
          const aReq = moeReqs.get(a.tank_id)?.mark95 ?? -1;
          const bReq = moeReqs.get(b.tank_id)?.mark95 ?? -1;
          return (aReq - bReq) * dir;
        }
      }
    });
    return list;
  }, [rows, searchText, tierFilter, typeFilter, markFilter, nationFilter, sortKey, sortAsc, achievements, moeReqs]);
    useEffect(() => {
    setPage(1);
  }, [searchText, tierFilter, typeFilter, markFilter, nationFilter, sortKey, sortAsc, viewMode, playerName]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paginated = useMemo(
    () => filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    [filtered, page]
  );
  const toggleTier = (t: number) =>
    setTierFilter((prev) => (prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t]));
  const toggleType = (t: string) =>
    setTypeFilter((prev) => (prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t]));

  const startSession = useCallback(() => {
    const id = accountIdRef.current;
    if (!id || currentStatsRef.current.length === 0) return;
    setSession(saveSession(id, playerName, currentStatsRef.current));
  }, [playerName]);

    const resetSession = useCallback(() => {
    clearSession(accountIdRef.current ?? undefined);
    setSession(null);
    window.location.reload();
  }, []);

  const refreshData = useCallback(async () => {
    const id = accountIdRef.current;
    if (!id || refreshing) return;
    setRefreshing(true);
    try {
      await doSearch(playerName);
    } finally {
      setRefreshing(false);
    }
  }, [playerName, refreshing, doSearch]);
  useAutoRefresh({
    onRefresh: refreshData,
    intervalMs: 60000,
    enabled: status === 'ok' && autoRefresh,
  });
  const sessionInfo = useMemo(() => {
    if (!session || rows.length === 0 || currentStatsRef.current.length === 0) return null;
    const deltas = sessionDeltas(session, currentStatsRef.current);
    let battles = 0;
    let wins = 0;
    let damage = 0;
    for (const d of deltas.values()) {
      battles += d.battles;
      wins += d.wins;
      damage += d.damage;
    }
    if (battles <= 0)
      return { deltas, battles: 0, wins: 0, winRate: 0, avgDamage: 0, wn8: null as number | null };
    return {
      deltas,
      battles,
      wins,
      winRate: (wins / battles) * 100,
      avgDamage: damage / battles,
      wn8: null as number | null,
    };
  }, [session, rows]);

  const sessionCombinedByTank = useMemo(() => {
    if (!sessionInfo) return new Map<number, number>();
    const m = new Map<number, number>();
    for (const [tankId, d] of sessionInfo.deltas) {
      m.set(tankId, d.damage / d.battles + Math.max(d.spotting, d.tracking) / d.battles);
    }
    return m;
  }, [sessionInfo]);

  const sessionWn8ByTank = useMemo(() => {
    if (!session || currentStatsRef.current.length === 0) return new Map<number, number>();
    const deltas = sessionDeltas(session, currentStatsRef.current);
    const m = new Map<number, number>();
    for (const [tankId, d] of deltas) {
      const sOnly: TankStats = {
        tank_id: tankId,
        battles: d.battles,
        wins: d.wins,
        damage_dealt: d.damage,
        frags: d.frags,
        spotted: d.spotted,
        dropped_capture_points: d.defence,
        damage_assisted_radio: d.spotting,
        damage_assisted_track: d.tracking,
        marksOnGun: 0,
      };
      const w = computeTankWn8(sOnly, wn8ExpRef.current.get(tankId));
      if (w !== null) m.set(tankId, w);
    }
    return m;
  }, [session, rows]);

  const sessionWn8Total = useMemo(() => {
    if (!sessionInfo || sessionInfo.battles <= 0) return null;
    let weighted = 0;
    let total = 0;
    for (const [tankId, d] of sessionInfo.deltas) {
      const w = sessionWn8ByTank.get(tankId);
      if (w !== undefined) {
        weighted += w * d.battles;
        total += d.battles;
      }
    }
    return total > 0 ? Math.round(weighted / total) : null;
  }, [sessionInfo, sessionWn8ByTank]);

  return (
    <div className="min-h-screen text-stone-200">
      {/* taust */}
               <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-stone-950">
        <img
          src="/onslaught-legends-series-wallpaper-2560x1080.jpg"
          alt=""
          className={`h-full w-full scale-105 object-cover object-center transition-opacity duration-700 ${
            status === 'ok' ? 'opacity-15' : 'opacity-45'
          }`}
        />
        <div className="absolute inset-0 bg-gradient-to-b from-stone-950/75 via-stone-950/55 to-stone-950/95" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(245,158,11,0.12),transparent_60%)]" />
      </div>
         <div className="relative z-10 mx-auto max-w-7xl px-4 py-10">
               <div className="mb-4 flex justify-end gap-1">
          {LANGS.map((item) => (
            <button key={item.key} onClick={() => changeLang(item.key)} className={`rounded px-2.5 py-1 text-xs font-bold ${lang === item.key ? 'bg-amber-500 text-stone-950' : 'bg-stone-900 text-stone-400'}`}>
              {item.label}
            </button>
          ))}
        </div>
        <header className="mb-8 text-center">
          <div className="mb-2 flex items-center justify-center gap-3">
            <Crosshair className="h-8 w-8 text-amber-400" />
            <h1 className="font-cinzel text-4xl font-bold tracking-wide text-amber-300">{t.title}</h1>
          </div>
          <p className="text-sm text-stone-400">{t.subtitle}</p>
        </header>

        {/* otsing */}
        <form
          className="mx-auto mb-4 flex max-w-xl items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void doSearch(nickname);
          }}
        >
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-stone-500" />
                     <input
            value={nickname}
            onChange={(e) => setNickname(e.target.value)}
            placeholder={t.searchPlaceholder}
            className="w-full rounded-lg border border-stone-700 bg-stone-900/80 py-3 pl-11 pr-4 text-stone-100 placeholder-stone-500 outline-none transition-colors focus:border-amber-500/70 focus:ring-1 focus:ring-amber-500/40"
          />
        </div>
        <button
          type="submit"
          disabled={status === 'loading' || !nickname.trim()}
          className="flex items-center gap-2 rounded-lg bg-gradient-to-r from-amber-600 to-amber-500 px-6 py-3 font-semibold text-stone-950 transition-all hover:brightness-110 disabled:opacity-50"
        >
          {status === 'loading' ? <Loader2 className="h-5 w-5 animate-spin" /> : <Swords className="h-5 w-5" />}
          {t.searchBtn}
        </button>
      </form>

        {/* sessiooni juhtnupud */}
        {status === 'ok' && (
          <div className="mx-auto mb-6 flex max-w-3xl flex-wrap items-center justify-center gap-3">
            {!session ? (
              <button
                onClick={startSession}
                className="flex items-center gap-2 rounded-lg border border-emerald-600/60 bg-emerald-950/40 px-4 py-2 text-sm font-semibold text-emerald-300 transition-all hover:border-emerald-400 hover:bg-emerald-900/40"
              >
                              <Play className="h-4 w-4" />
                {t.startSession}
              </button>
            ) : (
              <>
                <span className="flex items-center gap-2 rounded-lg border border-amber-500/40 bg-amber-950/30 px-4 py-2 text-sm text-amber-200">
                  <Timer className="h-4 w-4" />
                  {t.sessionSince}{' '}
                  {new Date(session.startedAt).toLocaleTimeString('et-EE', { hour: '2-digit', minute: '2-digit' })}
                </span>
                <button
                  onClick={resetSession}
                  className="flex items-center gap-2 rounded-lg border border-stone-600/60 bg-stone-800/70 px-4 py-2 text-sm font-semibold text-stone-300 transition-all hover:border-rose-500/60 hover:text-rose-300"
                >
                  <RotateCcw className="h-4 w-4" />
                  {t.resetSession}
                </button>
              </>
            )}
            <button
              onClick={() => void refreshData()}
              disabled={refreshing}
              className="flex items-center gap-2 rounded-lg border border-stone-600/60 bg-stone-800/70 px-4 py-2 text-sm font-semibold text-stone-300 transition-all hover:border-amber-500/60 hover:text-amber-300 disabled:opacity-50"
            >
              <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
              {t.refreshData}
            </button>
                        <label className="flex cursor-pointer select-none items-center gap-2 rounded-lg border border-stone-600/60 bg-stone-800/70 px-4 py-2 text-sm font-semibold text-stone-300 transition-all hover:border-amber-500/60 hover:text-amber-300">
            <input
              type="checkbox"
              checked={autoRefresh}
              onChange={(e) => setAutoRefresh(e.target.checked)}
              className="accent-amber-500"
            />
            <span>Auto (1 min)</span>
          </label>

          </div>
        )}

        {/* sessiooni üldstatistika */}
        {status === 'ok' && sessionInfo && sessionInfo.battles > 0 && (() => {
          const sessionTanks = rows
            .map((r) => ({ row: r, delta: sessionInfo.deltas.get(r.tank_id) }))
            .filter((item): item is { row: typeof rows[0]; delta: NonNullable<typeof item.delta> } =>
              Boolean(item.delta && item.delta.battles > 0)
            );

          const totalTierBattles = sessionTanks.reduce((acc, t) => acc + t.row.tier * t.delta.battles, 0);
          const avgSessionTier = sessionInfo.battles > 0 ? (totalTierBattles / sessionInfo.battles).toFixed(1) : '—';

          return (
            <div className="mx-auto mb-6 max-w-3xl rounded-xl border border-amber-500/30 bg-amber-950/10 p-4">
                          <p className="mb-3 text-center text-xs font-semibold uppercase tracking-wider text-amber-300">
              {t.todaySession}
            </p>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
              <div className="rounded-lg bg-stone-900/70 p-3 text-center">
                <p className="text-[11px] uppercase tracking-wider text-stone-400">{t.battles}</p>
                <p className="font-cinzel text-xl font-bold text-stone-100">+{sessionInfo.battles}</p>
              </div>
              <div className="rounded-lg bg-stone-900/70 p-3 text-center">
                <p className="text-[11px] uppercase tracking-wider text-stone-400">{t.avgTier}</p>
                <p className="font-cinzel text-xl font-bold text-sky-300">{avgSessionTier}</p>
              </div>
              <div className="rounded-lg bg-stone-900/70 p-3 text-center">
                <p className="text-[11px] uppercase tracking-wider text-stone-400">{t.winRate}</p>
                <p className="font-cinzel text-xl font-bold text-emerald-400">{sessionInfo.winRate.toFixed(0)}%</p>
              </div>
              <div className="rounded-lg bg-stone-900/70 p-3 text-center">
                <p className="text-[11px] uppercase tracking-wider text-stone-400">{t.avgDamage}</p>
                <p className="font-cinzel text-xl font-bold text-amber-300">{fmtNum(sessionInfo.avgDamage)}</p>
              </div>
              <div className="col-span-2 rounded-lg bg-stone-900/70 p-3 text-center sm:col-span-1">
                <p className="text-[11px] uppercase tracking-wider text-stone-400">WN8</p>
                <p className={`inline-block rounded px-2 font-cinzel text-xl font-bold ${wn8Color(sessionWn8Total)}`}>
                  {sessionWn8Total ?? '-'}
                </p>
              </div>
            </div>

            {sessionTanks.length > 0 && (
              <div className="mt-3 flex flex-wrap items-center justify-center gap-2 border-t border-amber-500/20 pt-3 text-xs">
                <span className="text-stone-400">{t.playedTanks}</span>
                                {sessionTanks.map(({ row: r, delta: d }) => {
                    const tankWn8 = sessionWn8ByTank.get(r.tank_id);
                    const avgDmg = Math.round(d.damage / d.battles);
                    return (
                      <button
                        key={r.tank_id}
                        onClick={() => setSearchText(r.name)}
                        className="flex items-center gap-1.5 rounded-md border border-stone-700 bg-stone-900/90 px-2.5 py-1 text-stone-200 transition-colors hover:border-amber-400 hover:text-amber-300"
                      >
                        <span className="text-amber-400/80">T{r.tier}</span>
                        <span className="font-semibold">{r.name}</span>
                        <span className="text-stone-400">({d.battles}x · {fmtNum(avgDmg)} dmg)</span>
                        {tankWn8 !== undefined && (
                          <span className={`rounded px-1 font-bold ${wn8Color(tankWn8)}`}>
                            {tankWn8}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
                            {/* Üksikute lahingute logi */}
              {battleLog.length > 0 && (
                <div className="mt-3 border-t border-amber-500/20 pt-3">
                 <div className="mb-2 flex items-center justify-between">
                   <span className="text-[11px] font-semibold uppercase tracking-wider text-stone-400">
                    {t.recentBattles} ({battleLog.length})
                  </span>
                  <button
                    onClick={() => { clearBattleLog(); setBattleLog([]); }}
                    className="text-[11px] text-rose-400 hover:underline"
                  >
                    {t.clear}
                  </button>
                </div>

                  <div className="max-h-48 space-y-1.5 overflow-y-auto pr-1 text-xs">
                    {battleLog.map((b) => {
                      const isWin = b.battles === 1 ? b.wins === 1 : b.wins > b.battles / 2;
                      const avgDmg = Math.round(b.damage / b.battles);
                      const avgAssist = Math.round(b.assist / b.battles);
                      return (
                        <div
                          key={b.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-stone-800 bg-stone-900/80 px-3 py-1.5"
                        >
                          <div className="flex items-center gap-2">
                            <span className="text-[11px] text-stone-500">
                              {new Date(b.timestamp).toLocaleTimeString('et-EE', { hour: '2-digit', minute: '2-digit' })}
                            </span>
                            <span
                              className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                                b.battles > 1
                                  ? 'bg-stone-700 text-stone-200'
                                  : isWin
                                  ? 'bg-emerald-950 text-emerald-400 border border-emerald-700/50'
                                  : 'bg-rose-950 text-rose-400 border border-rose-700/50'
                              }`}
                            >
                                                       {b.battles > 1 ? `${b.battles} ${t.battles.toLowerCase()}` : isWin ? t.win : t.loss}
                            </span>
                            <span className="text-amber-400/80">T{b.tier}</span>
                            <span className="font-semibold text-stone-200">{b.tank_name}</span>
                          </div>

                          <div className="flex items-center gap-3">
                            <span className="text-stone-300">
                              <strong className="text-amber-300">{fmtNum(avgDmg)}</strong> dmg
                            </span>
                            {avgAssist > 0 && (
                              <span className="text-stone-400">+{fmtNum(avgAssist)} assist</span>
                            )}
                            <span className="text-stone-400">{b.frags} frag</span>
                            {b.wn8 !== null && (
                              <span className={`rounded px-1.5 py-0.5 font-bold ${wn8Color(b.wn8)}`}>
                                {b.wn8}
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

            </div>
          );
        })()}


        {/* viimased */}
        {recent.length > 0 && status === 'idle' && (
          <div className="mx-auto mb-6 flex max-w-xl flex-wrap items-center justify-center gap-2 text-sm">
            <History className="h-4 w-4 text-stone-500" />
            <span className="text-xs text-stone-500">{t.recentSearched}</span>
            {recent.map((p) => (
              <button
                key={p.account_id}
                onClick={() => {
                  setNickname(p.nickname);
                  void doSearch(p.nickname);
                }}
                className="rounded-full border border-stone-700 bg-stone-900/70 px-3 py-1 text-stone-300 transition-colors hover:border-amber-500/60 hover:text-amber-300"
              >
                {p.nickname}
              </button>
            ))}
          </div>
        )}

        {/* veateated */}
        {status === 'notFound' && (
          <div className="mx-auto mb-6 max-w-xl rounded-lg border border-amber-500/40 bg-amber-950/40 p-4 text-center text-amber-200">
            Mängijat nimega "{nickname}" ei leitud. Kontrolli õigekirja ja proovi uuesti.
          </div>
        )}
        {status === 'private' && (
          <div className="mx-auto mb-6 max-w-xl rounded-lg border border-stone-600/60 bg-stone-800/60 p-4 text-center text-stone-300">
            Selle mängija statistika on privaatne (peidetud Wargaming'i portaalis).
          </div>
        )}
        {status === 'error' && (
          <div className="mx-auto mb-6 max-w-xl rounded-lg border border-rose-500/40 bg-rose-950/40 p-4 text-center text-rose-200">
            Andmete laadimine ebaõnnestus. Palun proovi mõne hetke pärast uuesti.
          </div>
        )}

        {/* tulemused */}
        {status === 'ok' && (
          <>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-cinzel text-2xl font-bold text-stone-100">
                {playerName}
                               <span className="ml-2 text-sm font-normal text-stone-400">
                  {filtered.length} / {rows.length} {t.tanksCount}
                </span>
                           </h2>
            </div>

            {/* üldstatistika kaardid */}
             <StatsOverview rows={rows} accountId={accountIdRef.current} rawStats={currentStatsRef.current} wn8Exp={wn8ExpRef.current} wtr={accountWtr} lang={lang} />
            {summary && (
              <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
               <div
          onClick={() => setShowWn8Modal(true)}
          title="Kliki, et avada WN8 ajaloo graafik"
          className="cursor-pointer rounded-xl border border-stone-800 bg-stone-900/70 p-4 text-center transition-all hover:border-amber-500/60 hover:bg-stone-900"
        >
                <p className="text-xs font-medium uppercase tracking-wider text-stone-400">{t.overallWn8}</p>
  <p className={`mt-1 inline-block rounded-lg px-3 py-1 font-cinzel text-2xl font-bold ${wn8Color(summary.wn8)}`}>
    {summary.wn8 ?? '—'}
  </p>
  <p className="mt-1 text-xs text-stone-400">{wn8Label(summary.wn8)}</p>
  {summary.wn8 !== null && (() => {
    const w = summary.wn8;
    const steps = [
      { min: 0, max: 300, color: 'bg-red-500', nextLabel: 'Alla keskmise' },
      { min: 300, max: 600, color: 'bg-orange-500', nextLabel: 'Keskmine' },
      { min: 600, max: 900, color: 'bg-yellow-400', nextLabel: 'Üle keskmise' },
      { min: 900, max: 1250, color: 'bg-lime-400', nextLabel: 'Hea' },
      { min: 1250, max: 1600, color: 'bg-emerald-400', nextLabel: 'Väga hea' },
      { min: 1600, max: 2450, color: 'bg-sky-400', nextLabel: 'Unicum' },
      { min: 2450, max: 2900, color: 'bg-fuchsia-500', nextLabel: 'Super Unicum' },
    ];
    const topMax = w >= 2900 ? Math.ceil((w + 300) / 500) * 500 : 3200;
    const allZones = [...steps, { min: 2900, max: topMax, color: 'bg-purple-500', nextLabel: `${topMax} WN8` }];
    const pct = Math.min(99, Math.max(1, (w / topMax) * 100));
    const currentZone = allZones.find((z) => w < z.max) ?? allZones[allZones.length - 1];
    const diff = currentZone.max - w;

    return (
      <div className="mt-3 text-left">
        <div className="relative flex h-2 w-full overflow-visible rounded-full bg-stone-800">
          {allZones.map((z) => (
            <div
              key={z.min}
              style={{ width: `${((z.max - z.min) / topMax) * 100}%` }}
                                          title={`${z.nextLabel}: ${fmtNum(z.min)}–${fmtNum(z.max - 1)} WN8`}
              className={`h-full opacity-80 first:rounded-l-full last:rounded-r-full ${z.color}`}
            />
          ))}
          <div
            style={{ left: `${pct}%` }}
            className="absolute -top-1 h-4 w-1 -translate-x-1/2 rounded-full bg-white shadow-[0_0_8px_#fff]"
          />
        </div>
        <div className="mt-1.5 flex items-center justify-between text-[10px] text-stone-400">
          <span>0</span>
          <span className="font-medium text-amber-300/90">
            +{fmtNum(diff)} → {currentZone.nextLabel} ({fmtNum(currentZone.max)})
          </span>
          <span>{fmtNum(topMax)}</span>
        </div>
      </div>
    );
  })()}
</div>

                            <div className="rounded-xl border border-stone-800 bg-stone-900/70 p-4 text-center">
              <p className="text-xs font-medium uppercase tracking-wider text-stone-400">{t.winRate}</p>
              <p className="mt-1 font-cinzel text-2xl font-bold text-emerald-400">
                {summary.winRate.toFixed(1)}%
              </p>
              <p className="mt-1 text-xs text-stone-500">{fmtNum(summary.wins)} {t.winsSuffix}</p>
            </div>
            <div className="rounded-xl border border-stone-800 bg-stone-900/70 p-4 text-center">
              <p className="text-xs font-medium uppercase tracking-wider text-stone-400">{t.battlesLabel}</p>
              <p className="mt-1 font-cinzel text-2xl font-bold text-stone-100">{fmtNum(summary.battles)}</p>
              <p className="mt-1 text-xs text-stone-500">{t.allTanks}</p>
            </div>
            <div className="rounded-xl border border-stone-800 bg-stone-900/70 p-4 text-center">
              <p className="text-xs font-medium uppercase tracking-wider text-stone-400">{t.avgDamage}</p>
              <p className="mt-1 font-cinzel text-2xl font-bold text-amber-300">
                {fmtNum(summary.avgDamage)}
              </p>
              <p className="mt-1 text-xs text-stone-500">{t.directDmgSub}</p>
            </div>

              </div>
            )}
{(() => {
  const eligible = rows.filter((r) => r.tier >= 5);
  const c1 = eligible.filter((r) => r.marksOnGun === 1).length;
  const c2 = eligible.filter((r) => r.marksOnGun === 2).length;
  const c3 = eligible.filter((r) => r.marksOnGun === 3).length;
  const items = [
    { level: 1, label: '1 Gunmark', count: c1 },
    { level: 2, label: '2 Gunmarki', count: c2 },
    { level: 3, label: '3 Gunmarki', count: c3 },
  ];
  return (
    <div className="mb-4 grid grid-cols-3 gap-3">
      {items.map((it) => {
        const active = markFilter === it.level;
        return (
          <button
            key={it.level}
            onClick={() => setMarkFilter(active ? null : it.level)}
            className={`rounded-xl border p-3 text-center transition-all ${
              active
                ? 'border-amber-400 bg-amber-950/40 ring-1 ring-amber-400/50'
                : 'border-stone-800 bg-stone-900/70 hover:border-amber-500/50'
            }`}
          >
            <p className="text-xs font-semibold uppercase tracking-wider text-stone-400">
              {it.label}
            </p>
            <p className="mt-1 font-cinzel text-xl font-bold text-amber-300">
              {it.count} <span className="text-sm font-normal text-stone-500">/ {eligible.length}</span>
            </p>
          </button>
        );
      })}
    </div>
  );
})()}
                       <GunmarkHub
              rows={rows}
              moeReqs={moeReqs}
              achievements={achievements}
              favoriteIds={favoriteIds}
              onToggleFavorite={toggleFavorite}
              lang={lang}
              onSelectTank={setSelectedTank}
            />
                        <TierClassStats rows={rows} lang={lang} onSelectTank={setSelectedTank} />
            <Wn8NormsPanel wn8Exp={wn8ExpRef.current} ownedRows={rows} onSelectTank={setSelectedTank} lang={lang} />
                        {/* Tipptulemused */}
            <div className="mb-4 rounded-xl border border-stone-800 bg-stone-900/70">
              <button
                type="button"
                onClick={() => setTopResultsOpen((v) => !v)}
                className="flex w-full items-center justify-between px-4 py-3 text-left transition-colors hover:bg-stone-800/40"
              >
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-amber-400">{topResultsOpen ? 'v' : '>'}</span>
                  <Trophy className="h-4 w-4 text-amber-400" />
                  <span className="font-cinzel text-sm font-bold tracking-wide text-stone-100">
                    {t.topResults}
                  </span>
                </div>
                <div className="flex items-center gap-3 text-xs text-stone-400">
                  <span>
                    {t.bestWn8}:{' '}
                    <strong className="text-amber-300">
                      {fmtNum(Math.max(0, ...filtered.map((r) => r.wn8 ?? 0)))}
                    </strong>
                  </span>
                  <span>
                    {lang === 'en' ? 'Record dmg' : lang === 'ru' ? 'Рекорд. урон' : 'Rekord dmg'}:{' '}
                    <strong className="text-amber-300">
                      {fmtNum(Math.max(0, ...filtered.map((r) => r.maxDamage)))}
                    </strong>
                  </span>
                </div>
              </button>

              {topResultsOpen && (
                <div className="border-t border-stone-800/80 p-4">
                  <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                    {[
                      { key: 'wn8' as SortKey, label: t.bestWn8 },
                      { key: 'maxDamage' as SortKey, label: lang === 'en' ? 'Record dmg' : lang === 'ru' ? 'Рекорд. урон' : 'Rekord dmg' },
                      { key: 'damage' as SortKey, label: t.avgDmgShort },
                      { key: 'assist' as SortKey, label: t.bestSpot },
                      { key: 'battles' as SortKey, label: t.mostBattles },
                      { key: 'maxXp' as SortKey, label: t.recordXp },
                      { key: 'maxFrags' as SortKey, label: t.recordFrags },
                    ].map((cat) => {
                      const topList = [...filtered]
                        .filter((item) => (cat.key === 'maxDamage' ? item.maxDamage > 0 : true))
                        .sort((a, b) => {
                          if (cat.key === 'wn8') return (b.wn8 ?? -1) - (a.wn8 ?? -1);
                          if (cat.key === 'maxDamage') return b.maxDamage - a.maxDamage;
                          if (cat.key === 'damage') return b.avgDirectDamage - a.avgDirectDamage;
                          if (cat.key === 'assist')
                            return Math.max(b.avgSpottingAssist, b.avgTrackAssist) - Math.max(a.avgSpottingAssist, a.avgTrackAssist);
                          if (cat.key === 'battles') return b.battles - a.battles;
                          if (cat.key === 'maxXp') return b.maxXp - a.maxXp;
                          if (cat.key === 'maxFrags') return b.maxFrags - a.maxFrags;
                          return b.combinedDamage - a.combinedDamage;
                        })
                        .slice(0, cat.key === 'maxDamage' ? 1 : 5);

                      return (
                        <div key={cat.key} className="rounded-xl border border-stone-800 bg-stone-950/60 p-3">
                          <div className="mb-2 flex items-center justify-between">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
                              {cat.label}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setSortKey(cat.key);
                                setSortAsc(false);
                              }}
                              className="text-[10px] text-stone-400 hover:text-amber-300"
                            >
                              Sorteeri ↓
                            </button>
                          </div>
                          <div className="space-y-1.5">
                            {topList.map((item, idx) => {
                              const val =
                                cat.key === 'wn8' ? (item.wn8 ?? '—') :
                                cat.key === 'maxDamage' ? fmtNum(item.maxDamage) :
                                cat.key === 'damage' ? fmtNum(Math.round(item.avgDirectDamage)) :
                                cat.key === 'assist' ? fmtNum(Math.round(Math.max(item.avgSpottingAssist, item.avgTrackAssist))) :
                                cat.key === 'battles' ? fmtNum(item.battles) :
                                cat.key === 'maxXp' ? fmtNum(item.maxXp) :
                                item.maxFrags;

                              return (
                                <button
                                  key={item.tank_id}
                                  type="button"
                                  onClick={() => setSelectedTank(item)}
                                  className="flex w-full items-center justify-between rounded-lg border border-stone-800/80 bg-stone-900/90 px-2.5 py-1.5 text-left text-xs transition-colors hover:border-amber-500/50"
                                >
                                  <span className="truncate font-medium text-stone-200">
                                    <span className="mr-1.5 text-stone-500">{idx + 1}.</span>
                                    <span className="mr-1 text-amber-400/80">T{item.tier}</span>
                                    {item.name}
                                  </span>
                                  <span className="ml-2 shrink-0 font-bold text-amber-300 tabular-nums">{val}</span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
            {/* filtririba */}
            <div className="mb-6 rounded-xl border border-stone-800 bg-stone-900/60 p-3">
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <div className="flex items-center gap-2">
              <Filter className="h-4 w-4 text-amber-400" />
              <span className="text-xs font-semibold uppercase tracking-wider text-stone-400">{t.tier}</span>
              {ALL_TIERS.map((tierNum) => (
                <button
                  key={tierNum}
                  onClick={() => toggleTier(tierNum)}
                  className={`rounded-md px-2 py-1 text-xs font-bold transition-all ${
                    tierFilter.includes(tierNum)
                      ? 'bg-amber-500/90 text-stone-950'
                      : 'bg-stone-800 text-stone-400 hover:bg-stone-700'
                  }`}
                >
                  {ROMAN[tierNum - 1]}
                </button>
              ))}
              <button
                onClick={() => setTierFilter([...ALL_TIERS])}
                className="rounded-md bg-stone-800 px-2 py-1 text-xs text-stone-400 transition-colors hover:bg-stone-700"
              >
                {t.all}
              </button>
            </div>

            <div className="hidden h-5 w-px bg-stone-700 sm:block" />

            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-stone-400">{t.type}</span>
              {TYPE_ORDER.map((typeKey) => (
                <button
                  key={typeKey}
                  onClick={() => toggleType(typeKey)}
                  className={`rounded-md px-2 py-1 text-xs font-semibold transition-all ${
                    typeFilter.includes(typeKey)
                      ? 'bg-olive-600 text-stone-50'
                      : 'bg-stone-800 text-stone-400 hover:bg-stone-700'
                  }`}
                >
                  {TYPE_LABELS[typeKey]}
                </button>
              ))}
            </div>

            <div className="relative ml-auto">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-500" />
              <input
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder={t.searchTank}
                    className="w-40 rounded-md border border-stone-700 bg-stone-800/80 py-1.5 pl-8 pr-8 text-sm text-stone-100 placeholder-stone-500 outline-none focus:border-amber-500/70"
                  />
                  {searchText && (
                    <button
                      onClick={() => setSearchText('')}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-stone-500 hover:text-stone-300"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
              
          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-stone-800/80 pt-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-semibold uppercase tracking-wider text-stone-400">{t.nation}</span>
              {NATIONS.map((n) => (
                <button
                  key={n.key}
                  onClick={() => setNationFilter(nationFilter === n.key ? null : n.key)}
                  className={`rounded-md px-2 py-1 text-xs font-semibold transition-all ${
                    nationFilter === n.key
                      ? 'bg-amber-500 text-stone-950'
                      : 'bg-stone-800 text-stone-300 hover:bg-stone-700'
                  }`}
                >
                  {t.nations[n.key] ?? n.label}
                </button>
              ))}
            </div>
                        <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1.5 text-xs">
                <label htmlFor="sort" className="font-semibold uppercase tracking-wider text-stone-400">
                  {t.sortBy}
                </label>
                <select
                  id="sort"
                  value={sortKey}
                  onChange={(e) => setSortKey(e.target.value as SortKey)}
                  className="rounded-md border border-stone-700 bg-stone-800 px-2 py-1 text-stone-200 outline-none focus:border-amber-500/70"
                >
                  {[
                    { key: 'combined', label: t.sortCombined },
                    { key: 'battles', label: t.sortBattles },
                    { key: 'damage', label: t.sortDamage },
                    { key: 'tier', label: t.sortTier },
                    { key: 'wn8', label: 'WN8' },
                    { key: 'winrate', label: t.sortWinrate },
                                      { key: 'maxDamage', label: lang === 'en' ? 'Record Damage' : lang === 'ru' ? 'Рекорд. урон' : 'Rekord kahju' },
                    { key: 'lastMark', label: lang === 'en' ? '3rd Mark time' : lang === 'ru' ? 'Время 3-й отметки' : '3. margi aeg' },
                                      { key: 'moe95', label: lang === 'en' ? '3rd Mark req (95%)' : lang === 'ru' ? 'Требование 3-й отм. (95%)' : '3. GM nõue (95%)' },
                  ].map((o) => (
                    <option key={o.key} value={o.key}>
                      {o.label}
                    </option>
                  ))}
                </select>
                <button
                  onClick={() => setSortAsc((v) => !v)}
                  className="rounded-md border border-stone-700 bg-stone-800 px-2 py-1 text-stone-300 transition-colors hover:border-amber-500/60 hover:text-amber-300"
                >
                  {sortAsc ? t.asc : t.desc}
                </button>
              </div>
              <div className="flex items-center gap-1 rounded-lg border border-stone-700 bg-stone-800/90 p-0.5">
                <button
                  onClick={() => setViewMode('cards')}
                  className={`rounded-md px-2.5 py-1 text-xs font-semibold ${
                    viewMode === 'cards' ? 'bg-amber-500 text-stone-950' : 'text-stone-300 hover:text-white'
                  }`}
                >
                  {t.cardsView}
                </button>
                <button
                  onClick={() => setViewMode('table')}
                  className={`rounded-md px-2.5 py-1 text-xs font-semibold ${
                    viewMode === 'table' ? 'bg-amber-500 text-stone-950' : 'text-stone-300 hover:text-white'
                  }`}
                >
                  {t.tableView}
                </button>
                                <button
                  onClick={() => setViewMode('moe3')}
                  className={`rounded-md px-2.5 py-1 text-xs font-semibold ${
                    viewMode === 'moe3' ? 'bg-amber-500 text-stone-950' : 'text-stone-300 hover:text-white'
                  }`}
                >
                  {lang === 'en' ? '3MoE Table' : lang === 'ru' ? '3MoE Таблица' : '3MoE Tabel'}
                </button>
                                <button
                  onClick={() => setViewMode('techtree')}
                  className={`rounded-md px-2.5 py-1 text-xs font-semibold ${
                    viewMode === 'techtree' ? 'bg-amber-500 text-stone-950' : 'text-stone-300 hover:text-white'
                  }`}
                >
                  Tech Tree
                </button>
              </div>
            </div>

            </div>
</div>
            {/* tankide kaardid */}
                   {viewMode === 'techtree' ? (
            <TechTreeView
              nation={nationFilter ?? 'ussr'}
              onNationChange={(n) => setNationFilter(n)}
              nations={NATIONS.map((n) => ({ key: n.key, label: t.nations[n.key] ?? n.label }))}
              rows={rows}
              moeReqs={moeReqs}
              lang={lang}
              onSelectTank={setSelectedTank}
            />
          ) : filtered.length === 0 ? (
              <div className="rounded-xl border border-stone-800 bg-stone-900/60 p-10 text-center text-stone-400">
                     {t.noTanksMatch}
                  </div>
                ) : viewMode === 'table' ? (
                  <div className="overflow-x-auto rounded-xl border border-stone-800 bg-stone-900/70">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b border-stone-800 bg-stone-950/60 text-xs uppercase text-stone-400">
                        <tr>
                          <th className="px-3 py-2.5">{t.colTank}</th>
                          <th className="px-2 py-2.5">{t.colNation}</th>
                          {[
                            { key: 'tier', label: t.colTier, align: 'text-left' },
                            { key: 'combined', label: 'GM', align: 'text-left' },
                           { key: 'moe95', label: lang === 'en' ? '3rd GM (95%)' : lang === 'ru' ? '3-я отм. (95%)' : '3. GM (95%)', align: 'text-right' },
                            { key: 'battles', label: t.colBattles, align: 'text-right' },
                            { key: 'winrate', label: t.colWins, align: 'text-right' },
                            { key: 'damage', label: t.colAvgDmg, align: 'text-right' },
                            { key: 'maxXp', label: t.colRecordXp, align: 'text-right' },
                            { key: 'wn8', label: 'WN8', align: 'text-right' },
                          ].map((col) => {
      const active = sortKey === col.key;
      return (
        <th
          key={col.key}
          onClick={() => {
            if (active) setSortAsc(!sortAsc);
            else {
              setSortKey(col.key as typeof sortKey);
              setSortAsc(false);
            }
          }}
          className={`cursor-pointer select-none px-2 py-2.5 transition-colors hover:text-amber-300 ${col.align} ${
            active ? 'text-amber-400' : ''
          }`}
        >
          {col.label} {active ? (sortAsc ? '↑' : '↓') : ''}
        </th>
      );
    })}
  </tr>
</thead>
      <tbody className="divide-y divide-stone-800/70">
      {paginated.map((row) => (
         <tr
  key={row.tank_id}
  onClick={() => setSelectedTank(row)}
  className="cursor-pointer hover:bg-stone-800/60"
>
            <td className="flex items-center gap-2 px-3 py-2 font-semibold text-stone-100">
                                <button
                    type="button"
                    onClick={(e) => { e.stopPropagation(); toggleFavorite(row.tank_id); }}
                    className={`text-base leading-none transition ${favoriteIds.includes(row.tank_id) ? 'text-amber-400' : 'text-stone-600 hover:text-amber-300'}`}
                    title={lang === 'en' ? 'Toggle favorite' : lang === 'ru' ? 'В избранное' : 'Lisa/eemalda lemmik'}
                  >
                    ★
                  </button>
              {row.image && <img src={row.image} alt="" className="h-7 w-11 object-contain" />}
              <span>{row.name}</span>
            </td>
            <td className="px-2 py-2 text-xs text-stone-400">{NATION_LABELS[row.nation] ?? row.nation}</td>
            <td className="px-2 py-2 font-bold text-amber-400">{ROMAN[row.tier - 1]}</td>
            <td className="px-2 py-2 text-amber-300">{row.marksOnGun > 0 ? `${row.marksOnGun}/3` : '—'}</td>
            <td className="px-2 py-2 text-right tabular-nums text-amber-300/90">{moeReqs.get(row.tank_id)?.mark95 ? fmtNum(Math.round(moeReqs.get(row.tank_id)!.mark95!)) : '—'}</td>
            <td className="px-2 py-2 text-right tabular-nums">{fmtNum(row.battles)}</td>
            <td className="px-2 py-2 text-right tabular-nums text-emerald-400">{row.winRate.toFixed(1)}%</td>
            <td className="px-2 py-2 text-right tabular-nums text-amber-300">{fmtNum(Math.round(row.avgDirectDamage))}</td>
            <td className="px-2 py-2 text-right tabular-nums text-stone-300">{fmtNum(row.maxXp)}</td>
            <td className="px-3 py-2 text-right">
              <span className={`rounded px-2 py-0.5 text-xs font-bold ${wn8Color(row.wn8)}`}>{row.wn8 ?? '—'}</span>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  </div>
                ) : viewMode === 'moe3' ? (
                  <ThreeMoeTable
                                        rows={filtered}
                    moeReqs={moeReqs}
                    moeHistory={moeHistoryMap}
                    achievements={achievements}
                    onSelectTank={setSelectedTank}
                    lang={lang}
                  />
                ) : (

              <div className="grid gap-4 lg:grid-cols-2">
             {paginated.map((row) => {
                  const sessBattles = sessionInfo?.deltas.get(row.tank_id)?.battles ?? 0;
                  const sessCombined = sessionCombinedByTank.get(row.tank_id) ?? null;
                  const sessWn8 = sessionWn8ByTank.get(row.tank_id) ?? null;
                  const targetNum = parseFloat((targets[row.tank_id] ?? '').replace(',', '.'));
                  const targetVal = Number.isFinite(targetNum) && targetNum > 0 ? targetNum : null;
                                   return (
                    <div
                      key={row.tank_id}
                      onClick={(e) => {
                        if ((e.target as HTMLElement).closest('input, button')) return;
                        setSelectedTank(row);
                      }}
                      className="cursor-pointer transition hover:brightness-110"
                    >
                      <TankCard
                        row={row}
                        target={targets[row.tank_id] ?? ''}
                        onTargetChange={onTargetChange}
                        targetsState={targetsState}
                        moe={moeReqs.get(row.tank_id) ?? null}
                        moeState={moeState}
                                                moeDelta={moeDeltas.get(row.tank_id) ?? null}
                        sessionBattles={sessBattles > 0 ? sessBattles : null}
                       sessionCombined={sessCombined}
                       sessionWn8={sessWn8}
                        sessionTarget={targetVal}
                        achievements={achievements.filter((a) => a.tank_id === row.tank_id)}
                        onSaveThirdMark={saveThirdMark}
                        lang={lang}
                      />
                    </div>
                  );
                })}
              </div>
            )}
                                       {viewMode !== 'techtree' && viewMode !== 'moe3' && totalPages > 1 && (
              <div className="mt-6 flex items-center justify-center gap-3">
                <button
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page === 1}
                  className="rounded-lg border border-stone-700 bg-stone-900 px-4 py-2 text-sm text-stone-200 disabled:opacity-40"
                >
                  {t.prevPage}
                </button>
                <span className="text-sm text-stone-400">
                  {t.pageOf.replace('{page}', String(page)).replace('{total}', String(totalPages))}
                </span>
                <button
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={page === totalPages}
                  className="rounded-lg border border-stone-700 bg-stone-900 px-4 py-2 text-sm text-stone-200 disabled:opacity-40"
                >
                  {t.nextPage}
                </button>
              </div>
            )}
          </>
        )}

          {status === 'idle' && (
        <div className="mx-auto mt-10 max-w-xl text-center text-sm text-stone-500">
          <p>
            {t.idleIntro1}
          </p>
          {isSupabaseConfigured ? (
            <p className="mt-2 text-xs">
              {t.idleIntro2}
            </p>
          ) : (
            <>
              <p className="mt-2 text-xs">
                Andmebaas pole ühendatud – sihtarvud kestvad ainult sessiooni jooksul.
              </p>
              <AlertTriangle className="mx-auto mt-3 h-6 w-6 text-amber-500/60" />
            </>
          )}
        </div>
      )}
                {selectedTank && (
        <TankModal
          row={selectedTank}
          moe={moeReqs.get(selectedTank.tank_id) ?? null}
          exp={wn8ExpRef.current.get(selectedTank.tank_id)}
          onClose={() => setSelectedTank(null)}
                    lang={lang}
        />
      )}
                  {showWn8Modal && summary && (
        <Wn8Modal
          accountId={accountIdRef.current}
          playerName={playerName}
          currentWn8={summary.wn8}
          currentBattles={summary.battles}
          onClose={() => setShowWn8Modal(false)}
        />
      )}
      </div>
    </div>
  );
}
