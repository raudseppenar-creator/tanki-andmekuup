import { useEffect, useState } from 'react';
import { fetchVehicleGunInfo, type Wn8Exp } from '../api';
import type { TankMoE, TankRow } from '../types';
import { fmtNum, ROMAN } from '../utils';
import { wn8Color, wn8Label } from '../wn8';

type Props = {
  row: TankRow;
  moe: TankMoE | null;
  exp?: Wn8Exp;
  onClose: () => void;
    lang?: 'et' | 'en' | 'ru';
};
const NATIONS: Record<string, Record<string, string>> = {
  et: { ussr: 'NSVL', germany: 'Saksamaa', usa: 'USA', france: 'Prantsusmaa', uk: 'Suurbritannia', czech: 'Tšehhi', japan: 'Jaapan', china: 'Hiina', poland: 'Poola', sweden: 'Rootsi', italy: 'Itaalia' },
  en: { ussr: 'USSR', germany: 'Germany', usa: 'USA', france: 'France', uk: 'UK', czech: 'Czechia', japan: 'Japan', china: 'China', poland: 'Poland', sweden: 'Sweden', italy: 'Italy' },
  ru: { ussr: 'СССР', germany: 'Германия', usa: 'США', france: 'Франция', uk: 'Великобритания', czech: 'Чехия', japan: 'Япония', china: 'Китай', poland: 'Польша', sweden: 'Швеция', italy: 'Италия' },
};

const T = {
  et: { tier: 'Tase', gun: 'Suurtükk:', alpha: 'laskekahju', close: 'Sulge', moe: 'MoE (Gunmark) nõuded', comb: 'Sinu combined:', noMoe: 'Selle tanki Gunmarki nõuded puuduvad.', wn8: 'WN8 sihtkahju (Target Damage)', yourWn8: 'Sinu WN8:', noExp: 'Oodatava kahju andmed puuduvad.', battles: 'Lahingud', wr: 'Võiduprotsent', avg: 'Keskm. dmg', assist: 'Keskm. assist', xp: 'Rekord XP', frags: 'Rekord fragid', shots: 'lasku', achieved: 'saavutatud' },
  en: { tier: 'Tier', gun: 'Gun:', alpha: 'alpha dmg', close: 'Close', moe: 'MoE (Gunmark) Requirements', comb: 'Your combined:', noMoe: 'No MoE data for this tank.', wn8: 'WN8 Target Damage', yourWn8: 'Your WN8:', noExp: 'No expected damage data.', battles: 'Battles', wr: 'Win Rate', avg: 'Avg. Dmg', assist: 'Avg. Assist', xp: 'Record XP', frags: 'Record Frags', shots: 'shots', achieved: 'achieved' },
  ru: { tier: 'Уровень', gun: 'Орудие:', alpha: 'альфа-урон', close: 'Закрыть', moe: 'Требования отметки (MoE)', comb: 'Ваш суммарный:', noMoe: 'Нет данных об отметках.', wn8: 'Целевой урон WN8', yourWn8: 'Ваш WN8:', noExp: 'Нет данных ожидаемого урона.', battles: 'Бои', wr: 'Процент побед', avg: 'Средн. урон', assist: 'Средн. ассист', xp: 'Рекорд опыта', frags: 'Рекорд фрагов', shots: 'выстр.', achieved: 'достигнуто' },
};
export default function TankModal({ row, moe, exp, onClose, lang = 'et' }: Props) {
  const [gun, setGun] = useState<{ gunName: string; alphaDamage: number } | null>(null);
  const L = T[lang] ?? T.et;
  const nationMap = NATIONS[lang] ?? NATIONS.et;
  useEffect(() => {
    let alive = true;
    fetchVehicleGunInfo(row.tank_id)
      .then((res) => { if (alive) setGun(res); })
      .catch(() => {});
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => { alive = false; window.removeEventListener('keydown', onKey); };
  }, [row.tank_id, onClose]);

  const alpha = gun?.alphaDamage ?? 0;
   const shots = (dmg: number) => (alpha > 0 && dmg > 0 ? `${Math.ceil(dmg / alpha)} ${L.shots}` : null);
  const m65 = moe?.mark65 ?? 0;
  const m85 = moe?.mark85 ?? 0;
  const m95 = moe?.mark95 ?? 0;
  const m100 = m95 > 0 ? Math.round(m95 * 1.14) : 0;
    const [curPct, setCurPct] = useState('85.0');
  const [goalPct, setGoalPct] = useState<65 | 85 | 95 | 100>(95);
  const pctToDmg = (p: number) => (p <= 65 ? (p / 65) * m65 : p <= 85 ? m65 + ((p - 65) / 20) * (m85 - m65) : p <= 95 ? m85 + ((p - 85) / 10) * (m95 - m85) : m95 + ((p - 95) / 5) * (m100 - m95));
  const curVal = Math.min(100, Math.max(0, Number(curPct) || 0));
  const holdDmg = Math.round(pctToDmg(curVal));
  const stepDmg = Math.round(holdDmg + (pctToDmg(Math.min(100, curVal + 0.5)) - holdDmg) * 50.5);
   const battlesLeft = curVal >= goalPct ? 0 : row.combinedDamage <= pctToDmg(goalPct) ? null : Math.ceil(Math.log((row.combinedDamage - pctToDmg(goalPct)) / Math.max(1, row.combinedDamage - holdDmg)) / Math.log(99 / 101));
  const baseDmg = exp?.expDamage ?? 0;
   const targetDmgForWn8 = (targetWn8: number) => {
    if (baseDmg <= 0) return 0;
    const rDamageC = Math.max(0, (targetWn8 - 375) / 1190);
    const rDamage = rDamageC + 0.22;
    return Math.round(baseDmg * rDamage);
  };

  const wn8Targets = [
    { label: '900', dmg: targetDmgForWn8(900), cls: 'bg-yellow-500 text-stone-950' },
    { label: '1250', dmg: targetDmgForWn8(1250), cls: 'bg-emerald-500 text-stone-950' },
    { label: '1600', dmg: targetDmgForWn8(1600), cls: 'bg-sky-500 text-stone-950' },
    { label: '2450', dmg: targetDmgForWn8(2450), cls: 'bg-fuchsia-500 text-white' },
  ];
    return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl rounded-2xl border border-stone-700/80 bg-stone-900 p-5 text-stone-100 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-4 border-b border-stone-800 pb-4">
          <div className="flex items-center gap-4">
            {row.image && (
              <div className="rounded-xl border border-amber-500/30 bg-stone-950/80 p-2">
                <img src={row.image} alt={row.name} className="h-16 w-24 object-contain" />
              </div>
            )}
            <div>
              <div className="flex flex-wrap items-center gap-2">
                               <span className="rounded bg-amber-500/20 px-2 py-0.5 text-xs font-bold text-amber-300">
                  {L.tier} {ROMAN[row.tier - 1]}
                </span>
                <span className="text-xs text-stone-400">{nationMap[row.nation] ?? row.nation}</span>
                {row.marksOnGun > 0 && (
                  <span className="rounded bg-amber-500/20 px-2 py-0.5 text-xs font-bold text-amber-300">
                    {'★'.repeat(row.marksOnGun)} {row.marksOnGun}/3 GM
                  </span>
                )}
              </div>
              <h2 className="mt-1 font-cinzel text-2xl font-bold text-amber-400">{row.name}</h2>
              {gun && (
                <p className="mt-0.5 text-xs text-stone-400">
                  {L.gun} <span className="font-semibold text-stone-200">{gun.gunName}</span>
                  {alpha > 0 && (
                    <>
                      {' · '}
                      <span className="font-semibold text-amber-300">{alpha}</span> {L.alpha}
                    </>
                  )}
                </p>
              )}
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg border border-stone-700 bg-stone-800 px-3 py-1.5 text-xs font-semibold text-stone-300 hover:bg-stone-700 hover:text-white"
          >
                   ✕ {L.close}
          </button>
        </div>

        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-stone-800 bg-stone-950/60 p-4">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wider text-stone-400">
                {L.moe}
              </p>
              {m95 > 0 && (
                <span className="text-xs text-stone-400">
                  {L.comb} <strong className="text-amber-300">{fmtNum(Math.round(row.combinedDamage))}</strong>
                </span>
              )}
            </div>
            {m95 > 0 ? (
              <div className="mt-3 grid grid-cols-4 gap-2 text-center">
                                {[
                  { stars: '★ (65%)', val: m65 },
                  { stars: '★★ (85%)', val: m85 },
                  { stars: '★★★ (95%)', val: m95 },
                  { stars: '100%', val: m100 },
                ].map((item) => {
                  const pct = item.val > 0 ? Math.min(100, Math.round((row.combinedDamage / item.val) * 100)) : 0;
                  const reached = pct >= 100;
                  return (
                    <div key={item.stars} className={`rounded-lg border p-2.5 ${reached ? 'border-emerald-500/50 bg-emerald-950/30' : 'border-stone-800 bg-stone-900/90'}`}>
                      <p className={`text-[11px] font-semibold ${reached ? 'text-emerald-400' : 'text-amber-400'}`}>{item.stars}</p>
                      <p className="mt-1 text-lg font-bold tabular-nums text-white">{fmtNum(item.val)}</p>
                      {shots(item.val) && <p className="mt-0.5 text-[11px] text-stone-400">{shots(item.val)}</p>}
                      <p className={`mt-1 text-[10px] font-semibold ${reached ? 'text-emerald-400' : 'text-stone-500'}`}>{pct}% {L.achieved}</p>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="mt-4 text-xs text-stone-500">{L.noMoe}</p>
            )}
          </div>

          <div className="rounded-xl border border-stone-800 bg-stone-950/60 p-4">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wider text-stone-400">
                {L.wn8}
              </p>
              <span className={`rounded px-2 py-0.5 text-xs font-bold ${wn8Color(row.wn8)}`}>
                {L.yourWn8} {row.wn8 ?? '—'} ({wn8Label(row.wn8)})
              </span>
            </div>
            {baseDmg > 0 ? (
              <div className="mt-3 grid grid-cols-4 gap-2 text-center">
                {wn8Targets.map((t) => (
                  <div key={t.label} className="rounded-lg border border-stone-800 bg-stone-900/90 p-2.5">
                    <span className={`inline-block rounded px-2 py-0.5 text-xs font-bold ${t.cls}`}>{t.label}</span>
                    <p className="mt-1.5 text-lg font-bold tabular-nums text-white">{fmtNum(t.dmg)}</p>
                    {shots(t.dmg) && <p className="mt-0.5 text-[11px] text-stone-400">{shots(t.dmg)}</p>}
                  </div>
                ))}
              </div>
                        ) : (
              <p className="mt-4 text-xs text-stone-500">{L.noExp}</p>
            )}
          </div>
        </div>

                <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-6">
          <div className="rounded-xl border border-stone-800 bg-stone-950/50 p-3 text-center">
            <p className="text-[11px] uppercase text-stone-400">{L.battles}</p>
            <p className="mt-1 text-base font-bold tabular-nums">{fmtNum(row.battles)}</p>
          </div>
          <div className="rounded-xl border border-stone-800 bg-stone-950/50 p-3 text-center">
            <p className="text-[11px] uppercase text-stone-400">{L.wr}</p>
            <p className="mt-1 text-base font-bold tabular-nums text-emerald-400">{row.winRate.toFixed(1)}%</p>
          </div>
          <div className="rounded-xl border border-stone-800 bg-stone-950/50 p-3 text-center">
            <p className="text-[11px] uppercase text-stone-400">{L.avg}</p>
            <p className="mt-1 text-base font-bold tabular-nums text-amber-300">
              {fmtNum(Math.round(row.avgDirectDamage))}
            </p>
          </div>
          <div className="rounded-xl border border-stone-800 bg-stone-950/50 p-3 text-center">
            <p className="text-[11px] uppercase text-stone-400">{L.assist}</p>
            <p className="mt-1 text-base font-bold tabular-nums text-amber-300">
              {fmtNum(Math.max(0, Math.round(row.combinedDamage - row.avgDirectDamage)))}
            </p>
          </div>
          <div className="rounded-xl border border-stone-800 bg-stone-950/50 p-3 text-center">
            <p className="text-[11px] uppercase text-stone-400">{L.xp}</p>
            <p className="mt-1 text-base font-bold tabular-nums text-amber-300">{fmtNum(row.maxXp)}</p>
          </div>
          <div className="rounded-xl border border-stone-800 bg-stone-950/50 p-3 text-center">
            <p className="text-[11px] uppercase text-stone-400">{L.frags}</p>
            <p className="mt-1 text-base font-bold tabular-nums text-amber-300">{row.maxFrags}</p>
          </div>
        </div>
                     {m95 > 0 && (
          <div className="mt-4 rounded-xl border border-amber-500/30 bg-stone-950/70 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold uppercase text-amber-400">
                {lang === 'en' ? 'MoE Calculator' : lang === 'ru' ? 'Калькулятор отметки' : 'MoE Kalkulaator'}
              </p>
              <div className="flex items-center gap-2 text-xs">
                <input type="number" step="0.1" min="0" max="100" value={curPct} onChange={(e) => setCurPct(e.target.value)} className="w-20 rounded border border-stone-700 bg-stone-900 px-2 py-1 text-right font-bold text-white" />
                <span>% →</span>
                {([65, 85, 95, 100] as const).map((g) => (<button key={g} onClick={() => setGoalPct(g)} className={`rounded px-2 py-1 font-bold ${goalPct === g ? 'bg-amber-500 text-stone-950' : 'bg-stone-800 text-stone-300'}`}>{g}%</button>))}
              </div>
            </div>
                    <div className="mt-3 grid grid-cols-3 gap-2 text-center">
              <div className="rounded-lg bg-stone-900 p-2">
                <p className="text-[11px] text-stone-400">{lang === 'en' ? 'To hold (0%)' : lang === 'ru' ? 'Для удержания (0%)' : 'Hoidmiseks (0%)'}</p>
                <p className="text-base font-bold text-white">{fmtNum(holdDmg)}</p>
                {shots(holdDmg) && <p className="mt-0.5 text-[11px] text-stone-400">{shots(holdDmg)}</p>}
              </div>
              <div className="rounded-lg bg-stone-900 p-2">
                <p className="text-[11px] text-stone-400">{lang === 'en' ? 'To gain (+0.5%)' : lang === 'ru' ? 'Для роста (+0.5%)' : 'Tõusuks (+0.5%)'}</p>
                <p className="text-base font-bold text-amber-300">{fmtNum(stepDmg)}</p>
                {shots(stepDmg) && <p className="mt-0.5 text-[11px] text-stone-400">{shots(stepDmg)}</p>}
              </div>
              <div className="rounded-lg bg-stone-900 p-2">
                <p className="text-[11px] text-stone-400">{lang === 'en' ? `Battles (${goalPct}%)` : lang === 'ru' ? `Боёв (${goalPct}%)` : `Lahinguid (${goalPct}%)`}</p>
                <p className="text-base font-bold text-emerald-400">{battlesLeft === null ? '∞' : `~${battlesLeft}`}</p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
