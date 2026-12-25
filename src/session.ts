import type { TankStats } from './types';

export type SessionTankSnapshot = {
  battles: number;
  wins: number;
  damage_dealt: number;
  frags: number;
  spotted: number;
  dropped_capture_points: number;
  damage_assisted_radio: number;
  damage_assisted_track: number;
};

export type SessionSnapshot = {
  accountId: number;
  nickname: string;
  startedAt: string;
  stats: Record<number, SessionTankSnapshot>;
};

export type SessionDelta = {
  battles: number;
  wins: number;
  damage: number;
  frags: number;
  spotted: number;
  defence: number;
  spotting: number;
  tracking: number;
};

const KEY = 'wot-session-snapshot';

export function loadSession(accountId: number): SessionSnapshot | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const s = JSON.parse(raw) as SessionSnapshot;
    return s.accountId === accountId ? s : null;
  } catch {
    return null;
  }
}

export function saveSession(accountId: number, nickname: string, stats: TankStats[]): SessionSnapshot {
  const snap: SessionSnapshot = {
    accountId,
    nickname,
    startedAt: new Date().toISOString(),
    stats: {},
  };
  for (const s of stats) {
    snap.stats[s.tank_id] = {
      battles: s.battles,
      wins: s.wins,
      damage_dealt: s.damage_dealt,
      frags: s.frags,
      spotted: s.spotted,
      dropped_capture_points: s.dropped_capture_points,
      damage_assisted_radio: s.damage_assisted_radio,
      damage_assisted_track: s.damage_assisted_track,
    };
  }
  localStorage.setItem(KEY, JSON.stringify(snap));
  return snap;
}

export function clearSession() {
  localStorage.removeItem(KEY);
}

export function sessionDeltas(snap: SessionSnapshot, current: TankStats[]): Map<number, SessionDelta> {
  const deltas = new Map<number, SessionDelta>();
  for (const s of current) {
    const base = snap.stats[s.tank_id];
    if (!base) continue;
    const db = s.battles - base.battles;
    if (db <= 0) continue;
    deltas.set(s.tank_id, {
      battles: db,
      wins: s.wins - base.wins,
      damage: s.damage_dealt - base.damage_dealt,
      frags: s.frags - base.frags,
      spotted: s.spotted - base.spotted,
      defence: s.dropped_capture_points - base.dropped_capture_points,
      spotting: s.damage_assisted_radio - base.damage_assisted_radio,
      tracking: s.damage_assisted_track - base.damage_assisted_track,
    });
  }
  return deltas;
}
