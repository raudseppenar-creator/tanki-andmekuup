import { useMemo, useState } from 'react';
import { Crosshair, ImageOff, Trophy, Flag, Swords, TrendingUp, TrendingDown, Pencil } from 'lucide-react';
import type { TankMoE, TankRow } from '../types';
import type { GunmarkAchievement } from '../gunmarks';
import { battlesAfterPreviousMark } from '../gunmarks';
import Stars from './Stars';
import { ROMAN, TYPE_LABELS, fmtNum, typeAccent } from '../utils';
import { wn8Color, wn8Label } from '../wn8';
import { TRANSLATIONS, type Lang } from '../i18n';
type Props = {
  row: TankRow;
  target: string;
  onTargetChange: (tankId: number, value: string) => void;
  targetsState: 'idle' | 'loading' | 'saving' | 'saved' | 'error';
  moe: TankMoE | null;
  moeState: 'ok' | 'unavailable';
  sessionBattles: number | null;
  sessionCombined: number | null;
  sessionWn8: number | null;
  sessionTarget: number | null;
    lang?: Lang;
  achievements: GunmarkAchievement[];
  onSaveThirdMark: (input: {
    tankId: number;
    tankName: string;
    achievedAt: string;
    battles: number;
    previousBattles: number | null;
  }) => Promise<{ ok: true } | { ok: false; message: string }>;
};

function toLocalInput(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function formatAchievedAt(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString('et-EE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

const TIER_BORDER: Record<number, string> = {
  5: 'border-stone-600/60',
  6: 'border-emerald-700/50',
  7: 'border-sky-700/50',
  8: 'border-amber-600/50',
  9: 'border-orange-600/50',
  10: 'border-rose-600/50',
};

export default function TankCard({
  row,
  target,
  onTargetChange,
  targetsState,
  moe,
  moeState,
  sessionBattles,
  sessionCombined,
  sessionWn8,
  sessionTarget,
    achievements,
  onSaveThirdMark,
  lang = 'et',
}: Props) {
  const t = TRANSLATIONS[lang];
  const secondMark = achievements.find((a) => a.mark_level === 2) ?? null;
  const battlesSinceSecond = battlesAfterPreviousMark(achievements, 3);
  const [editingMark, setEditingMark] = useState(false);
  const [markDate, setMarkDate] = useState('');
  const [markBattles, setMarkBattles] = useState('');
  const [markPrevBattles, setMarkPrevBattles] = useState('');
  const [markSaving, setMarkSaving] = useState(false);
  const [markError, setMarkError] = useState('');
  const targetNum = useMemo(() => {
    const n = parseFloat(target.replace(',', '.'));
    return Number.isFinite(n) && n > 0 ? n : null;
  }, [target]);

  const gap = targetNum !== null ? targetNum - row.combinedDamage : null;
  const progress =
    targetNum !== null && gap !== null
      ? Math.max(0, Math.min(100, (row.combinedDamage / targetNum) * 100))
      : null;
  const achieved = gap !== null && gap <= 0;

  const progressColor = achieved
    ? 'from-emerald-500 to-emerald-400'
    : progress !== null && progress >= 80
      ? 'from-amber-500 to-amber-400'
      : 'from-olive-500 to-olive-400';

  const showMarks = row.tier >= 5 && row.tier <= 11;

  const markButton = (label: string, value: number) => {
    const isActive = targetNum === value;
    const reached = row.combinedDamage >= value;
    return (
      <button
        key={label}
        onClick={() => onTargetChange(row.tank_id, String(value))}
        className={`flex flex-col items-center rounded-lg border px-2.5 py-1.5 text-left transition-all ${
          isActive
            ? 'border-amber-500 bg-amber-500/15 ring-1 ring-amber-500/50'
            : reached
              ? 'border-emerald-600/50 bg-emerald-950/30 hover:border-emerald-500/70'
              : 'border-stone-700 bg-stone-800/60 hover:border-amber-500/60'
        }`}
        title={`Sella kombinereeritud kahju eesmärgiks: ${fmtNum(value)}`}
      >
        <span className={`text-[10px] font-semibold uppercase tracking-wide ${isActive ? 'text-amber-300' : 'text-stone-400'}`}>
          {label}
        </span>
        <span className={`text-xs font-bold tabular-nums ${isActive ? 'text-amber-200' : 'text-stone-200'}`}>
          {fmtNum(value)}
        </span>
        <span className={`text-[10px] tabular-nums ${reached ? 'text-emerald-400' : 'text-stone-500'}`}>
          {Math.min(100, Math.round((row.combinedDamage / value) * 100))}% saavutatud
        </span>
      </button>
    );
  };

  return (
    <div
      className={`group relative rounded-xl border ${
        TIER_BORDER[row.tier] ?? 'border-stone-700/60'
      } bg-stone-900/70 backdrop-blur-sm transition-all duration-300 hover:border-amber-500/50 hover:shadow-[0_0_24px_rgba(217,164,65,0.15)]`}
    >
      <div className="flex gap-3 p-4">
        <div className="relative h-20 w-32 shrink-0 overflow-hidden rounded-lg bg-stone-800 ring-1 ring-white/5">
          {row.image ? (
            <img
              src={row.image}
              alt={row.name}
              loading="lazy"
              className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center">
              <ImageOff className="h-6 w-6 text-stone-600" />
            </div>
          )}
          <span className="absolute left-1.5 top-1.5 rounded bg-black/80 px-1.5 py-0.5 text-[10px] font-bold text-amber-300 ring-1 ring-amber-500/40">
            {ROMAN[row.tier - 1] ?? row.tier}
          </span>
          <span
            className={`absolute right-1.5 top-1.5 rounded bg-black/80 px-1.5 py-0.5 text-[10px] font-bold ${typeAccent(
              row.type
            )}`}
          >
            {TYPE_LABELS[row.type] ?? row.type}
          </span>
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <h3 className="truncate font-cinzel text-base font-semibold text-stone-100" title={row.name}>
              {row.name}
            </h3>
            {showMarks ? (
              <div className="flex items-center gap-1">
                <Stars marks={row.marksOnGun} size="sm" />
                {row.marksOnGun >= 3 && (
                  <button
                    type="button"
                    title="Lisa/muuda saavutuse info"
                    aria-label="Lisa/muuda saavutuse info"
                    onClick={() => {
                      setMarkError('');
                      setMarkDate(thirdMark ? toLocalInput(thirdMark.achieved_at) : toLocalInput(new Date().toISOString()));
                      setMarkBattles(String(thirdMark?.battles_at_achievement ?? row.battles));
                      setMarkPrevBattles(secondMark ? String(secondMark.battles_at_achievement) : '');
                      setEditingMark((open) => !open);
                    }}
                    className="rounded-md border border-amber-500/40 bg-stone-950/70 p-1 text-amber-300 transition-colors hover:border-amber-400 hover:text-amber-200"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            ) : (
              <span className="text-xs font-semibold text-stone-500" title="Gunmark ainult tasemel V ja üle">
                —
              </span>
            )}
          </div>

          <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-xs text-stone-400">
            <div className="flex justify-between">
              <span>Lahinguid</span>
              <span className="font-semibold text-stone-200 tabular-nums">{fmtNum(row.battles)}</span>
            </div>
            <div className="flex justify-between">
              <span>Otsene kahju</span>
              <span className="font-semibold text-stone-200 tabular-nums">
                {fmtNum(row.avgDirectDamage)}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Spotting abikahju</span>
              <span className="font-semibold text-stone-200 tabular-nums">
                {fmtNum(row.avgSpottingAssist)}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Tracking abikahju</span>
              <span className="font-semibold text-stone-200 tabular-nums">
                {fmtNum(row.avgTrackAssist)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="flex items-center gap-1">
                <Trophy className="h-3 w-3 text-emerald-400" />
                Võiduprotsent
              </span>
              <span className="font-semibold text-emerald-300 tabular-nums">{row.winRate.toFixed(1)}%</span>
            </div>
            <div className="flex justify-between">
              <span className="flex items-center gap-1">
                <Swords className="h-3 w-3 text-rose-300" />
                Frags / lahing
              </span>
              <span className="font-semibold text-stone-200 tabular-nums">{row.avgFrags.toFixed(2)}</span>
            </div>
                            <div className="flex justify-between">
                  <span>Rekord XP</span>
                  <span className="font-semibold text-amber-300 tabular-nums">{fmtNum(row.maxXp)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Rekord fragid</span>
                  <span className="font-semibold text-amber-300 tabular-nums">{row.maxFrags}</span>
                </div>
          </div>

          <div className="mt-2 flex items-center justify-between rounded-lg bg-olive-900/40 px-3 py-1.5 ring-1 ring-olive-500/20">
            <span className="text-xs font-medium text-olive-200">Keskmine kombineeritud kahju</span>
            <span className="font-cinzel text-base font-bold text-amber-300 tabular-nums">
              {fmtNum(row.combinedDamage)}
            </span>
          </div>

          <div className="mt-2 flex items-center gap-2">
            <Flag className="h-3.5 w-3.5 text-stone-500" />
            <span
              className={`rounded-md px-2 py-0.5 text-xs font-bold tabular-nums ${wn8Color(row.wn8)}`}
              title={`Tanki WN8 (${wn8Label(row.wn8)})`}
            >
              WN8: {row.wn8 ?? '—'}
            </span>
            <span className="text-xs text-stone-500">{wn8Label(row.wn8)}</span>
          </div>

          {sessionBattles !== null && sessionCombined !== null && (
            <div className="mt-3 rounded-lg border border-sky-700/40 bg-sky-950/30 px-3 py-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-sky-300">Täna: +{sessionBattles} lahingut</span>
                <span className="text-xs tabular-nums text-stone-300">
                  keskmine combined: <span className="font-bold text-sky-200">{fmtNum(sessionCombined)}</span>
                </span>
              </div>
              <div className="mt-1 flex items-center justify-between">
                {sessionWn8 !== null ? (
                  <span className={`rounded px-1.5 text-[11px] font-bold tabular-nums ${wn8Color(sessionWn8)}`}>
                    sessiooni WN8: {sessionWn8}
                  </span>
                ) : (
                  <span />
                )}
                {sessionTarget !== null && (
                  <span
                    className={`flex items-center gap-1 text-[11px] font-semibold ${
                      sessionCombined >= sessionTarget ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    {sessionCombined >= sessionTarget ? (
                      <>
                        <TrendingUp className="h-3.5 w-3.5" />
                        üle sihi ({fmtNum(sessionTarget)})
                      </>
                    ) : (
                      <>
                        <TrendingDown className="h-3.5 w-3.5" />
                        alla sihi ({fmtNum(sessionTarget)})
                      </>
                    )}
                  </span>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="border-t border-white/5 px-4 py-3">
        {/* automaatne MoE sihtnupud ainult tasemel V-X */}
        {showMarks && (
          <div className="mb-3">
            {moeState === 'ok' && moe ? (
              <div className="grid grid-cols-3 gap-2">
                {markButton('1. Mark (65%)', moe.mark65)}
                {markButton('2. Mark (85%)', moe.mark85)}
                {markButton('3. Mark (95%)', moe.mark95)}
              </div>
            ) : moeState === 'unavailable' ? (
              <p className="text-[11px] text-stone-500">
                Automaatsed Gunmarki nõuded pole saadaval – kasuta käsitsi sisestamist allpool.
              </p>
            ) : (
              <p className="text-[11px] text-stone-500">Laadin Gunmarki nõudeid…</p>
            )}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <Crosshair className="h-4 w-4 text-amber-400" />
            <label htmlFor={`target-${row.tank_id}`} className="text-xs font-medium text-stone-400">
              Siht combined damage:
            </label>
            <input
              id={`target-${row.tank_id}`}
              type="text"
              inputMode="decimal"
              value={target}
              onChange={(e) => onTargetChange(row.tank_id, e.target.value)}
              placeholder="nt 2500"
              className="w-24 rounded-md border border-stone-600/60 bg-stone-800/80 px-2 py-1 text-sm text-stone-100 placeholder-stone-500 outline-none transition-colors focus:border-amber-500/70 focus:ring-1 focus:ring-amber-500/40"
            />
          </div>

          {gap !== null && progress !== null && (
            <div className="min-w-[180px] flex-1">
              <div className="flex items-center justify-between text-xs">
                <span className="text-stone-400">
                  {achieved ? (
                    <span className="font-semibold text-emerald-400">Siht saavutatud!</span>
                  ) : (
                    <>
                      Puudu veel{' '}
                      <span className="font-semibold text-rose-300 tabular-nums">
                        {fmtNum(gap)}
                      </span>{' '}
                      punkti
                    </>
                  )}
                </span>
                <span className="tabular-nums text-stone-500">{Math.round(progress)}%</span>
              </div>
              <div className="mt-1 h-2 overflow-hidden rounded-full bg-stone-700/60">
                <div
                  className={`h-full rounded-full bg-gradient-to-r ${progressColor} transition-all duration-700 ease-out`}
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          )}

          {targetsState === 'saving' && (
            <span className="text-[11px] text-stone-500">Salvestan…</span>
          )}
        </div>
        {targetsState === 'error' && (
          <p className="mt-2 text-xs text-rose-400">
            Sihi salvestamine ebaõnnestus – väärtus on alles ainult selles sessioonis.
          </p>
        )}

        {editingMark && (
          <form
            className="mt-3 rounded-lg border border-amber-500/40 bg-stone-950/70 p-3"
            onSubmit={(e) => {
              e.preventDefault();
              const battles = Number.parseInt(markBattles, 10);
              const prevRaw = markPrevBattles.trim();
              const previousBattles = prevRaw === '' ? null : Number.parseInt(prevRaw, 10);
              const achieved = new Date(markDate);
              if (!Number.isFinite(battles) || battles < 1) {
                setMarkError('Sisesta 3. margi lahingute arv.');
                return;
              }
              if (Number.isNaN(achieved.getTime())) {
                setMarkError('Sisesta saavutuse kuupäev ja kellaaeg.');
                return;
              }
              if (previousBattles !== null && (!Number.isFinite(previousBattles) || previousBattles < 1)) {
                setMarkError('2. margi lahingute arv peab olema positiivne täisarv.');
                return;
              }
              if (previousBattles !== null && previousBattles >= battles) {
                setMarkError('2. margi lahingute arv peab olema väiksem kui 3. margil.');
                return;
              }
              setMarkSaving(true);
              setMarkError('');
              void onSaveThirdMark({
                tankId: row.tank_id,
                tankName: row.name,
                achievedAt: achieved.toISOString(),
                battles,
                previousBattles,
              }).then((result) => {
                setMarkSaving(false);
                if (!result.ok) {
                  setMarkError(result.message);
                  return;
                }
                setEditingMark(false);
              });
            }}
          >
            <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-amber-300">
              Lisa/muuda saavutuse info
            </p>
            <div className="flex flex-wrap items-end gap-3">
              <label className="flex flex-col gap-1 text-[11px] text-stone-400">
                Kuupäev ja kellaaeg
                <input
                  type="datetime-local"
                  required
                  value={markDate}
                  onChange={(e) => setMarkDate(e.target.value)}
                  className="rounded-md border border-stone-600/60 bg-stone-800/80 px-2 py-1 text-sm text-stone-100 outline-none [color-scheme:dark] focus:border-amber-500/70"
                />
              </label>
              <label className="flex flex-col gap-1 text-[11px] text-stone-400">
                Lahinguid 3. margil
                <input
                  type="number"
                  min={1}
                  required
                  value={markBattles}
                  onChange={(e) => setMarkBattles(e.target.value)}
                  className="w-28 rounded-md border border-stone-600/60 bg-stone-800/80 px-2 py-1 text-sm text-stone-100 outline-none focus:border-amber-500/70"
                />
              </label>
              <label className="flex flex-col gap-1 text-[11px] text-stone-400">
                Lahinguid 2. margil
                <input
                  type="number"
                  min={1}
                  value={markPrevBattles}
                  onChange={(e) => setMarkPrevBattles(e.target.value)}
                  placeholder="valikuline"
                  className="w-28 rounded-md border border-stone-600/60 bg-stone-800/80 px-2 py-1 text-sm text-stone-100 placeholder-stone-500 outline-none focus:border-amber-500/70"
                />
              </label>
              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={markSaving}
                  className="rounded-md bg-gradient-to-r from-amber-600 to-amber-500 px-3 py-1.5 text-xs font-semibold text-stone-950 disabled:opacity-50"
                >
                  {markSaving ? 'Salvestan…' : 'Salvesta'}
                </button>
                <button
                  type="button"
                  onClick={() => setEditingMark(false)}
                  className="rounded-md border border-stone-600 px-3 py-1.5 text-xs text-stone-300 hover:border-stone-400"
                >
                  Tühista
                </button>
              </div>
            </div>
            {markError && <p className="mt-2 text-xs text-rose-400">{markError}</p>}
          </form>
        )}

        {thirdMark && (
          <div className="mt-3 rounded-lg border border-amber-500/35 bg-gradient-to-r from-stone-950/90 via-stone-950/70 to-amber-950/40 px-3 py-2.5">
            <p className="font-cinzel text-sm font-semibold leading-snug text-amber-300">
              3. mark saavutatud {fmtNum(thirdMark.battles_at_achievement)}. lahingul
              {battlesSinceSecond !== null && (
                <span className="font-sans text-xs font-medium text-amber-100/80">
                  {' '}
                  (+{fmtNum(battlesSinceSecond)} {battlesSinceSecond === 1 ? 'lahing' : 'lahingut'} pärast 2. marki)
                </span>
              )}
            </p>
            <p className="mt-1 text-[11px] tracking-wide text-stone-400">
              {formatAchievedAt(thirdMark.achieved_at)}
              {thirdMark.is_manual ? ' · käsitsi lisatud' : ' · tuvastatud automaatselt'}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
