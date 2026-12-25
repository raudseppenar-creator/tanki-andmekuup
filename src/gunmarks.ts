import { supabase } from './supabase';

export type GunmarkAchievement = {
  tank_id: number;
  tank_name: string;
  mark_level: number;
  battles_at_achievement: number;
  achieved_at: string;
  is_manual: boolean;
};

export type TankSnapshot = {
  tank_id: number;
  tank_name: string;
  battles: number;
  marks_on_gun: number;
  damage_dealt: number;
  assisted_damage: number;
};

type HistorySnap = {
  tank_id: number;
  marks_on_gun: number;
};

const ACHIEVEMENT_COLUMNS =
  'tank_id, tank_name, mark_level, battles_at_achievement, achieved_at, is_manual';

export async function fetchAccountGunmarks(accountId: number): Promise<{
  history: HistorySnap[];
  achievements: GunmarkAchievement[];
}> {
  if (!supabase) return { history: [], achievements: [] };

  const [hist, ach] = await Promise.all([
    supabase.from('tank_history').select('tank_id, marks_on_gun').eq('account_id', accountId),
    supabase.from('gunmark_achievements').select(ACHIEVEMENT_COLUMNS).eq('account_id', accountId),
  ]);

  if (hist.error) console.error(hist.error);
  if (ach.error) console.error(ach.error);

  return {
    history: (hist.data ?? []) as HistorySnap[],
    achievements: (ach.data ?? []) as GunmarkAchievement[],
  };
}

/**
 * Salvestab tankide hetkeseisu ja lisab saavutuse iga marki kohta, mis
 * tõusis võrreldes eelmise salvestatud väärtusega.
 * Esimene nägemine on baasjoon — olemasolevaid marke ei märgita uuteks.
 */
export async function syncTankSnapshots(params: {
  accountId: number;
  previous: HistorySnap[];
  tanks: TankSnapshot[];
}): Promise<GunmarkAchievement[]> {
  if (!supabase || params.tanks.length === 0) return [];

  const prevMap = new Map(params.previous.map((p) => [p.tank_id, p.marks_on_gun]));
  const now = new Date().toISOString();
  const fresh: GunmarkAchievement[] = [];

  for (const tank of params.tanks) {
    if (!prevMap.has(tank.tank_id)) continue;
    const prevMarks = prevMap.get(tank.tank_id) ?? 0;
    if (tank.marks_on_gun <= prevMarks) continue;
    for (let level = prevMarks + 1; level <= Math.min(3, tank.marks_on_gun); level++) {
      if (level < 1) continue;
      fresh.push({
        tank_id: tank.tank_id,
        tank_name: tank.tank_name,
        mark_level: level,
        battles_at_achievement: tank.battles,
        achieved_at: now,
        is_manual: false,
      });
    }
  }

  const historyRows = params.tanks.map((tank) => ({
    account_id: params.accountId,
    tank_id: tank.tank_id,
    tank_name: tank.tank_name,
    battles: tank.battles,
    marks_on_gun: tank.marks_on_gun,
    damage_dealt: Math.round(tank.damage_dealt),
    assisted_damage: Math.round(tank.assisted_damage),
    updated_at: now,
  }));

  let recorded = fresh;
  if (fresh.length > 0) {
    const { error } = await supabase.from('gunmark_achievements').upsert(
      fresh.map((row) => ({ ...row, account_id: params.accountId })),
      { onConflict: 'account_id,tank_id,mark_level', ignoreDuplicates: true }
    );
    if (error) {
      console.error(error);
      recorded = [];
    }
  }

  const pending = new Set(recorded.length === fresh.length ? [] : fresh.map((row) => row.tank_id));
  const rowsToStore = historyRows.map((row) =>
    pending.has(row.tank_id)
      ? { ...row, marks_on_gun: prevMap.get(row.tank_id) ?? row.marks_on_gun }
      : row
  );

  const chunkSize = 400;
  for (let i = 0; i < rowsToStore.length; i += chunkSize) {
    const { error } = await supabase
      .from('tank_history')
      .upsert(rowsToStore.slice(i, i + chunkSize), { onConflict: 'account_id,tank_id' });
    if (error) console.error(error);
  }

  return recorded;
}

export async function saveManualThirdMark(params: {
  accountId: number;
  tankId: number;
  tankName: string;
  achievedAt: string;
  battles: number;
  previousBattles: number | null;
  existingSecond: GunmarkAchievement | null;
}): Promise<{ ok: true } | { ok: false; message: string }> {
  if (!supabase) return { ok: false, message: 'Andmebaas pole ühendatud.' };

  const rows: Record<string, unknown>[] = [
    {
      account_id: params.accountId,
      tank_id: params.tankId,
      tank_name: params.tankName,
      mark_level: 3,
      battles_at_achievement: params.battles,
      achieved_at: params.achievedAt,
      is_manual: true,
    },
  ];

  if (
    params.previousBattles !== null &&
    params.previousBattles !== params.existingSecond?.battles_at_achievement
  ) {
    rows.push({
      account_id: params.accountId,
      tank_id: params.tankId,
      tank_name: params.tankName,
      mark_level: 2,
      battles_at_achievement: params.previousBattles,
      achieved_at: params.existingSecond?.achieved_at ?? params.achievedAt,
      is_manual: true,
    });
  }

  const { error } = await supabase
    .from('gunmark_achievements')
    .upsert(rows, { onConflict: 'account_id,tank_id,mark_level' });

  if (error) {
    console.error(error);
    return { ok: false, message: 'Saavutuse salvestamine ebaõnnestus.' };
  }
  return { ok: true };
}

export function battlesAfterPreviousMark(
  list: GunmarkAchievement[],
  level: number
): number | null {
  const current = list.find((a) => a.mark_level === level);
  const prev = list.find((a) => a.mark_level === level - 1);
  if (!current || !prev) return null;
  const delta = current.battles_at_achievement - prev.battles_at_achievement;
  return delta > 0 ? delta : null;
}
