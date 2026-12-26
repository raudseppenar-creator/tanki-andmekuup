import type { TankStats } from './types';
import type { Wn8Exp } from './api';
import { computeTankWn8 } from './wn8';

export interface BattleLogEntry {
  id: string;
  timestamp: number;
  tank_id: number;
  tank_name: string;
  tier: number;
  battles: number; // tavaliselt 1 (kui 2 lahingut lõppes korraga, siis 2)
  wins: number;
  damage: number;
  assist: number;
  frags: number;
  wn8: number | null;
}

const STORAGE_KEY = 'wot_battle_log_v1';

export function loadBattleLog(accountId: number): BattleLogEntry[] {
  try {
    const raw = localStorage.getItem(`${STORAGE_KEY}_${accountId}`);
    if (!raw) return [];
    return JSON.parse(raw) as BattleLogEntry[];
  } catch {
    return [];
  }
}

export function clearBattleLog(accountId?: number): void {
  if (accountId !== undefined) {
    localStorage.removeItem(`${STORAGE_KEY}_${accountId}`);
  }
  for (const k of Object.keys(localStorage)) {
    if (k.startsWith(STORAGE_KEY)) localStorage.removeItem(k);
  }
}

export function detectAndSaveNewBattles(params: {
  accountId: number;
  prevStats: TankStats[];
  nextStats: TankStats[];
  tankNames: Map<number, { name: string; tier: number }>;
  wn8Exp: Map<number, Wn8Exp>;
}): BattleLogEntry[] {
  const { accountId, prevStats, nextStats, tankNames, wn8Exp } = params;
  const existing = loadBattleLog(accountId);

  if (prevStats.length === 0) return existing;

  const prevMap = new Map<number, TankStats>();
  for (const s of prevStats) prevMap.set(s.tank_id, s);

  const newEntries: BattleLogEntry[] = [];
  const now = Date.now();

  for (const curr of nextStats) {
    const prev = prevMap.get(curr.tank_id);
    if (!prev) continue;

    const dBattles = curr.battles - prev.battles;
    if (dBattles <= 0 || dBattles > 25) continue;

    const dWins = Math.max(0, curr.wins - prev.wins);
    const dDamage = Math.max(0, curr.damage_dealt - prev.damage_dealt);
    const dSpotting = Math.max(0, curr.damage_assisted_radio - prev.damage_assisted_radio);
    const dTracking = Math.max(0, curr.damage_assisted_track - prev.damage_assisted_track);
    const dFrags = Math.max(0, curr.frags - prev.frags);
    const dSpotted = Math.max(0, curr.spotted - prev.spotted);
    const dDefence = Math.max(0, curr.dropped_capture_points - prev.dropped_capture_points);

    const deltaStats: TankStats = {
      tank_id: curr.tank_id,
      battles: dBattles,
      wins: dWins,
      damage_dealt: dDamage,
      frags: dFrags,
      spotted: dSpotted,
      dropped_capture_points: dDefence,
      damage_assisted_radio: dSpotting,
      damage_assisted_track: dTracking,
      marksOnGun: 0,
    };

    const info = tankNames.get(curr.tank_id);
    const wn8 = computeTankWn8(deltaStats, wn8Exp.get(curr.tank_id));

    newEntries.push({
      id: `${now}_${curr.tank_id}_${curr.battles}`,
      timestamp: now,
      tank_id: curr.tank_id,
      tank_name: info?.name ?? `Tank ${curr.tank_id}`,
      tier: info?.tier ?? 0,
      battles: dBattles,
      wins: dWins,
      damage: dDamage,
      assist: Math.max(dSpotting, dTracking),
      frags: dFrags,
      wn8,
    });
  }

  if (newEntries.length === 0) return existing;

  const updated = [...newEntries, ...existing].slice(0, 50); // Hoiame viimased 50 lahingut
  try {
    localStorage.setItem(`${STORAGE_KEY}_${accountId}`, JSON.stringify(updated));
  } catch {
    // eira mälu täitumist
  }
  return updated;
}
const SNAPSHOT_KEY = 'wot_prev_snapshot_v1';

export function saveLastSnapshot(id: number, list: TankStats[]): void {
  try {
    localStorage.setItem(`${SNAPSHOT_KEY}_${id}`, JSON.stringify(list));
  } catch {
    // eira mälu täitumist
  }
}

export function getLastSnapshot(id: number): TankStats[] {
  try {
    const data = localStorage.getItem(`${SNAPSHOT_KEY}_${id}`);
    return data ? (JSON.parse(data) as TankStats[]) : [];
  } catch {
    return [];
  }
}
