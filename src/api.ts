import { WG_APP_ID, WG_BASE, type PlayerSearchResult, type TankInfo, type TankMoE, type TankStats } from './types';

const WN8_EXP_URL = 'https://static.modxvm.com/wn8-data-exp/json/wg/wn8exp.json';

export type Wn8Exp = {
  expDef: number;
  expFrag: number;
  expSpot: number;
  expDamage: number;
  expWinRate: number;
};

async function fetchWg<T>(path: string, params: Record<string, string>): Promise<T> {
  const url = new URL(path, WG_BASE);
  url.searchParams.set('application_id', WG_APP_ID);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  const res = await fetch(url.toString());
  if (!res.ok) throw new Error('NETWORK');
  const json = await res.json();
  if (json.status !== 'ok') throw new Error('API');
  return json.data as T;
}

export async function fetchWn8Expected(): Promise<Map<number, Wn8Exp>> {
  const res = await fetch(WN8_EXP_URL);
  if (!res.ok) throw new Error('NETWORK');
  const json = await res.json();
  const map = new Map<number, Wn8Exp>();
  for (const row of json.data ?? []) {
    map.set(Number(row.IDNum), {
      expDef: row.expDef,
      expFrag: row.expFrag,
      expSpot: row.expSpot,
      expDamage: row.expDamage,
      expWinRate: row.expWinRate,
    });
  }
  return map;
}
export function fillMissingWn8Expected(
  wn8Exp: Map<number, Wn8Exp>,
  tankInfos: Map<number, TankInfo>
): Map<number, Wn8Exp> {
  const result = new Map(wn8Exp);


  const byCleanName = new Map<string, Wn8Exp>();
  const groupSums = new Map<
    string,
    { count: number; expDamage: number; expFrag: number; expSpot: number; expDef: number; expWinRate: number }
  >();

  const cleanName = (name: string) =>
    name
      .replace(
        /\s+(Shadow|B|FL|CL|G|GF|Miel|Mars|Obsidian|Forest Spirit|Alpine Tiger|Schwarzpanzer 58|Patriot|Liberte|Defender|Skorpion G)$/i,
        ''
      )
      .trim()
      .toLowerCase();

  for (const [id, info] of tankInfos.entries()) {
    const exp = result.get(id);
    if (!exp) continue;

    if (cleanName(info.name) === info.name.trim().toLowerCase()) {
      byCleanName.set(cleanName(info.name), exp);
    }

    const key = `${info.tier}_${info.type}`;
    const g = groupSums.get(key) ?? { count: 0, expDamage: 0, expFrag: 0, expSpot: 0, expDef: 0, expWinRate: 0 };
    g.count++;
    g.expDamage += exp.expDamage;
    g.expFrag += exp.expFrag;
    g.expSpot += exp.expSpot;
    g.expDef += exp.expDef;
    g.expWinRate += exp.expWinRate;
    groupSums.set(key, g);
  }

  for (const [id, info] of tankInfos.entries()) {
    const current = result.get(id);
    const cleaned = cleanName(info.name);

    // Kloon-tankide sidumine põhitankiga nime järgi (kui kloonil puudub norm või on ebanormaalselt madal)
    if (cleaned !== info.name.trim().toLowerCase() && byCleanName.has(cleaned)) {
      const baseExp = byCleanName.get(cleaned)!;
      if (!current || current.expDamage < baseExp.expDamage * 0.75) {
        result.set(id, baseExp);
        continue;
      }
    }

    // Kui XVM-is on ametlik väärtus olemas, jäta see alles
    if (result.has(id)) continue;

    // Täiesti uue tanki puhul arvuta sama Tier + Type keskmine
    const g = groupSums.get(`${info.tier}_${info.type}`);
    if (g && g.count > 0) {
      result.set(id, {
        expDamage: g.expDamage / g.count,
        expFrag: g.expFrag / g.count,
        expSpot: g.expSpot / g.count,
        expDef: g.expDef / g.count,
        expWinRate: g.expWinRate / g.count,
      });
    }
  }
  // Universaalsed baasnormid (Tier_Type) juhuks, kui mängijal endal pole garaažis teist sama taseme/klassi tanki
  const DEFAULT_TIER_TYPE_EXP: Record<string, Wn8Exp> = {
    '8_mediumTank': { expDamage: 1580, expFrag: 1.15, expSpot: 1.45, expDef: 0.95, expWinRate: 53.5 },
    '8_heavyTank': { expDamage: 1650, expFrag: 1.1, expSpot: 1.15, expDef: 0.9, expWinRate: 53.0 },
    '8_AT-SPG': { expDamage: 1620, expFrag: 1.15, expSpot: 0.95, expDef: 0.95, expWinRate: 53.0 },
    '8_lightTank': { expDamage: 1150, expFrag: 0.95, expSpot: 2.35, expDef: 0.9, expWinRate: 53.5 },
    '9_mediumTank': { expDamage: 1950, expFrag: 1.2, expSpot: 1.45, expDef: 0.95, expWinRate: 53.5 },
    '9_heavyTank': { expDamage: 2050, expFrag: 1.15, expSpot: 1.15, expDef: 0.9, expWinRate: 53.0 },
    '9_AT-SPG': { expDamage: 2000, expFrag: 1.2, expSpot: 0.95, expDef: 0.95, expWinRate: 53.0 },
    '9_lightTank': { expDamage: 1400, expFrag: 1.0, expSpot: 2.4, expDef: 0.9, expWinRate: 53.5 },
    '10_mediumTank': { expDamage: 2350, expFrag: 1.25, expSpot: 1.5, expDef: 0.95, expWinRate: 53.5 },
    '10_heavyTank': { expDamage: 2450, expFrag: 1.2, expSpot: 1.15, expDef: 0.9, expWinRate: 53.0 },
    '10_AT-SPG': { expDamage: 2400, expFrag: 1.25, expSpot: 0.95, expDef: 0.95, expWinRate: 53.0 },
    '10_lightTank': { expDamage: 1650, expFrag: 1.05, expSpot: 2.5, expDef: 0.9, expWinRate: 53.5 },
  };

  for (const [id, info] of tankInfos.entries()) {
    if (result.has(id)) continue;
    const fallback = DEFAULT_TIER_TYPE_EXP[`${info.tier}_${info.type}`];
    if (fallback) {
      result.set(id, fallback);
    }
  }
  return result;
}
export async function findPlayer(nickname: string): Promise<PlayerSearchResult | null> {
  const data = await fetchWg<PlayerSearchResult[] | null>('/wot/account/list/', {
    search: nickname,
    limit: '10',
  });
  const players = data ?? [];
  const lower = nickname.trim().toLowerCase();
  return players.find((p) => p.nickname.toLowerCase() === lower) ?? players[0] ?? null;
}

 type RawStatsEnvelope = {
  tank_id: number;
  max_xp?: number;
  max_frags?: number;
     max_damage?: number;
     mark_of_mastery?: number;
  all: {
    battles: number;
    wins: number;
    damage_dealt: number;
    frags: number;
    spotted: number;
    dropped_capture_points: number;
    radio_assisted_damage: number;
    track_assisted_damage: number;
max_frags: number;
        max_damage?: number;

  };
};

export async function fetchPlayerStats(accountId: number): Promise<TankStats[]> {
  const data = await fetchWg<Record<string, RawStatsEnvelope[] | null>>('/wot/tanks/stats/', {
    account_id: String(accountId),
  });
  const rows = data?.[String(accountId)] ?? [];
  return rows.map((r) => ({
    tank_id: r.tank_id,
    battles: r.all.battles,
    wins: r.all.wins,
    damage_dealt: r.all.damage_dealt,
    frags: r.all.frags,
    spotted: r.all.spotted,
    dropped_capture_points: r.all.dropped_capture_points,
    damage_assisted_radio: r.all.radio_assisted_damage,
    damage_assisted_track: r.all.track_assisted_damage,
    marksOnGun: 0,
    maxXp: r.max_xp ?? 0,
maxFrags: r.max_frags ?? 0,
        maxDamage: r.max_damage ?? r.all.max_damage ?? 0,
        markOfMastery: r.mark_of_mastery ?? 0,

  }));
}

export async function fetchTankMarks(accountId: number): Promise<Map<number, number>> {
  const data = await fetchWg<
    Record<string, { tank_id: number; achievements: { marksOnGun?: number } | null }[] | null>
  >('/wot/tanks/achievements/', { account_id: String(accountId) });
  const rows = data?.[String(accountId)] ?? [];
  const map = new Map<number, number>();
  for (const r of rows) {
    map.set(r.tank_id, r.achievements?.marksOnGun ?? 0);
  }
  return map;
}

export async function fetchTankMoERequirements(): Promise<Map<number, TankMoE>> {
  const res = await fetch('https://poliroid.me/gunmarks/api/eu/vehicles/65,85,95');
  if (!res.ok) throw new Error('NETWORK');
  const json = await res.json();
  const map = new Map<number, TankMoE>();
  for (const row of json.data ?? []) {
    if (!row?.marks) continue;
    map.set(Number(row.id), {
      mark65: Number(row.marks['65'] ?? 0),
      mark85: Number(row.marks['85'] ?? 0),
      mark95: Number(row.marks['95'] ?? 0),
    });
  }
  return map;
}

export async function fetchTankInfos(tankIds: number[]): Promise<Map<number, TankInfo>> {
  const map = new Map<number, TankInfo>();
  const chunkSize = 100;
  for (let i = 0; i < tankIds.length; i += chunkSize) {
    const chunk = tankIds.slice(i, i + chunkSize);
      const data = await fetchWg<
      Record<string, { name?: string; tier?: number; type?: string; nation?: string; images?: { big_icon?: string } } | null>
    >('/wot/encyclopedia/vehicles/', {
      tank_id: chunk.join(','),
      fields: 'tank_id,name,tier,type,nation,images.big_icon',
    });
    for (const [id, info] of Object.entries(data ?? {})) {
      if (!info) continue;
      map.set(Number(id), {
        tank_id: Number(id),
        name: info.name ?? '',
        tier: info.tier ?? 0,
        type: info.type ?? '',
        nation: info.nation ?? '',
        image: info.images?.big_icon ?? null,
      });
    }
  }
  return map;
}
export async function fetchVehicleGunInfo(tankId: number): Promise<{ gunName: string; alphaDamage: number } | null> {
  const data = await fetchWg<
    Record<
      string,
      {
        default_profile?: {
          gun?: { name?: string };
          ammo?: { damage?: number[] }[];
        };
      } | null
    >
  >('/wot/encyclopedia/vehicles/', {
    tank_id: String(tankId),
    fields: 'default_profile.gun.name,default_profile.ammo',
  });
  const profile = data?.[String(tankId)]?.default_profile;
  if (!profile?.gun) return null;
  const dmgList = profile.ammo?.[0]?.damage ?? [];
  return { gunName: profile.gun.name ?? '', alphaDamage: dmgList[1] ?? dmgList[0] ?? 0 };
}
export type TechTreeVehicle = {
  tank_id: number;
  name: string;
  tier: number;
  type: string;
  nation: string;
  is_premium: boolean;
  is_gift: boolean;
  image: string | null;
  next_tanks: Record<string, number> | null;
};

export async function fetchNationTechTree(nation: string): Promise<TechTreeVehicle[]> {
  const data = await fetchWg<Record<string, any>>('/wot/encyclopedia/vehicles/', {
    nation,
    fields: 'tank_id,name,tier,type,nation,is_premium,is_gift,images.big_icon,next_tanks',
  });
  return Object.values(data ?? {})
    .filter(Boolean)
    .map((v: any) => ({
      tank_id: Number(v.tank_id),
      name: String(v.name ?? ''),
      tier: Number(v.tier ?? 0),
      type: String(v.type ?? ''),
      nation: String(v.nation ?? nation),
      is_premium: Boolean(v.is_premium),
      is_gift: Boolean(v.is_gift),
      image: v.images?.big_icon ?? null,
      next_tanks: v.next_tanks ?? null,
    }));
}
export async function fetchAccountMaxDamage(
  accountId: number
): Promise<{ maxDamage: number; tankId: number } | null> {
  const data = await fetchWg<
    Record<string, { statistics?: { all?: { max_damage?: number; max_damage_tank_id?: number } } } | null>
  >('/wot/account/info/', {
    account_id: String(accountId),
    fields: 'statistics.all.max_damage,statistics.all.max_damage_tank_id',
  });
  const all = data?.[String(accountId)]?.statistics?.all;
  if (!all || !all.max_damage || !all.max_damage_tank_id) return null;
  return {
    maxDamage: Number(all.max_damage),
    tankId: Number(all.max_damage_tank_id),
  };
}
export async function fetchAccountWtr(accountId: number): Promise<number | null> {
  try {
    const data = await fetchWg<Record<string, { rating?: number } | null>>('/wot/account/wtr/', {
      account_id: String(accountId),
    });
    const rating = data?.[String(accountId)]?.rating;
    return typeof rating === 'number' && rating > 0 ? Math.round(rating) : null;
  } catch {
    return null;
  }
}
