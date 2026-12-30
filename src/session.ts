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

const keyFor = (accountId: number) => `wot-session-snapshot-${accountId}`;

function getLast2AMTallinn(): Date {
  const now = new Date();
  const tallinnStr = now.toLocaleString('en-US', { timeZone: 'Europe/Tallinn' });
  const tallinnNow = new Date(tallinnStr);
  const offsetMs = now.getTime() - tallinnNow.getTime();

  const resetTallinn = new Date(tallinnNow);
  resetTallinn.setHours(2, 0, 0, 0);
  if (tallinnNow < resetTallinn) {
    resetTallinn.setDate(resetTallinn.getDate() - 1);
  }
  return new Date(resetTallinn.getTime() + offsetMs);
}

export function loadSession(accountId: number): SessionSnapshot | null {
  try {
    const raw = localStorage.getItem(keyFor(accountId));
    if (!raw) return null;
    const s = JSON.parse(raw) as SessionSnapshot;
    if (s.accountId !== accountId) return null;

    if (new Date(s.startedAt) < getLast2AMTallinn()) {
      localStorage.removeItem(keyFor(accountId));
      return null;
    }

    return s;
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
  localStorage.setItem(keyFor(accountId), JSON.stringify(snap));
  return snap;
}

export function clearSession(accountId?: number) {
  if (accountId) localStorage.removeItem(keyFor(accountId));
}

export function sessionDeltas(snap: SessionSnapshot, current: TankStats[]): Map<number, SessionDelta> {
  const deltas = new Map<number, SessionDelta>();
  for (const s of current) {
       const base = snap.stats[s.tank_id] ?? {
      battles: 0,
      wins: 0,
      damage_dealt: 0,
      frags: 0,
      spotted: 0,
      dropped_capture_points: 0,
      damage_assisted_radio: 0,
      damage_assisted_track: 0,
    };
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
