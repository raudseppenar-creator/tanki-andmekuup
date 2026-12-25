import type { TankStats } from './types';
import type { Wn8Exp } from './api';

export type { Wn8Exp };

// Ametlik WN8 valem: iga tanki suhtarvud oodatavatest väärtustest
export function computeTankWn8(s: TankStats, exp: Wn8Exp | undefined): number | null {
  if (!exp || s.battles <= 0) return null;

  const avgDmg = s.damage_dealt / s.battles;
  const avgFrag = s.frags / s.battles;
  const avgSpot = s.spotted / s.battles;
  const avgWinRate = (s.wins / s.battles) * 100;

  const rDAMAGE = avgDmg / exp.expDamage;
  const rSPOT = avgSpot / exp.expSpot;
  const rFRAG = avgFrag / exp.expFrag;
  const rWIN = avgWinRate / exp.expWinRate;

  const rWINc = Math.max(0, (rWIN - 0.71) / (1 - 0.71));
  const rDAMAGEc = Math.max(0, (rDAMAGE - 0.22) / (1 - 0.22));
  const cap = rDAMAGEc + 0.1;
  const rFRAGc = Math.max(0, Math.min(cap, (rFRAG - 0.12) / (1 - 0.12)));
  const rSPOTc = Math.max(0, Math.min(cap, (rSPOT - 0.38) / (1 - 0.38)));

  return Math.round(
    980 * rDAMAGEc +
      210 * rDAMAGEc * rWINc +
      155 * rFRAGc * rWINc +
      75 * rSPOTc * rWINc +
      145 * Math.min(1.8, rWINc)
  );
}

// XVM-i WN8 värviskaala
// Ametlik XVM / Tomato.gg WN8 värviskaala
export function wn8Color(wn8: number | null): string {
  if (wn8 === null) return 'text-stone-400 bg-stone-700/60';
  if (wn8 < 300) return 'text-red-400 bg-red-950/60';
  if (wn8 < 600) return 'text-orange-400 bg-orange-950/60';
  if (wn8 < 900) return 'text-yellow-400 bg-yellow-950/60';
  if (wn8 < 1250) return 'text-lime-400 bg-lime-950/60';
  if (wn8 < 1600) return 'text-emerald-400 bg-emerald-950/60';
  if (wn8 < 2450) return 'text-sky-400 bg-sky-950/60';
  if (wn8 < 2900) return 'text-fuchsia-400 bg-fuchsia-950/60';
  return 'text-purple-300 bg-purple-900/70';
}

export function wn8Label(wn8: number | null): string {
  if (wn8 === null) return 'puudub';
  if (wn8 < 300) return 'algaja';
  if (wn8 < 600) return 'alla keskmise';
  if (wn8 < 900) return 'keskmine';
  if (wn8 < 1250) return 'üle keskmise';
  if (wn8 < 1600) return 'hea';
  if (wn8 < 2450) return 'väga hea';
  if (wn8 < 2900) return 'unicum';
  return 'super unicum';
}
