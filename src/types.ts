export const WG_APP_ID = '18fccdfa804ff697aa85bb8d78f8109b';
export const WG_BASE = 'https://api.worldoftanks.eu';

export type PlayerSearchResult = {
  account_id: number;
  nickname: string;
};

export type TankStats = {
  tank_id: number;
  battles: number;
  wins: number;
  damage_dealt: number;
  frags: number;
  spotted: number;
  dropped_capture_points: number;
  damage_assisted_radio: number;
  damage_assisted_track: number;
  marksOnGun: number;
  maxXp: number;
  maxFrags: number;
    maxDamage: number;
    markOfMastery: number;
};

export type TankMoE = {
  mark65: number;
  mark85: number;
  mark95: number;
};

export type TankInfo = {
  tank_id: number;
  name: string;
  tier: number;
  type: string;
  nation: string;
  image: string | null;
};

export type TankRow = {
  tank_id: number;
  name: string;
  tier: number;
  type: string;
  nation: string;
  image: string | null;
  battles: number;
  marksOnGun: number;
  avgDirectDamage: number;
  avgSpottingAssist: number;
  avgTrackAssist: number;
  combinedDamage: number;
  wins: number;
  winRate: number;
  avgFrags: number;
  wn8: number | null;
  maxXp: number;
  maxFrags: number;
    maxDamage: number;
    markOfMastery: number;
};

export type AccountSummary = {
  battles: number;
  wins: number;
  winRate: number;
  avgDamage: number;
  wn8: number | null;
};
