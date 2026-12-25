export default function StatsOverview({ rows }: { rows: { battles: number; tier: number; wins: number; avgDirectDamage: number; avgSpottingAssist: number; avgTrackAssist: number; wn8: number | null }[] }) {
  const totalBattles = rows.reduce((a, r) => a + r.battles, 0);
  const avgTier = totalBattles ? (rows.reduce((a, r) => a + r.tier * r.battles, 0) / totalBattles).toFixed(2) : '—';
  const winPct = totalBattles ? ((rows.reduce((a, r) => a + r.wins, 0) / totalBattles) * 100).toFixed(2) + '%' : '—';
  return <div className="mb-6 rounded-xl border border-stone-800 bg-stone-900/70 p-4 text-sm text-stone-200">Üldine: {totalBattles} lahingut · Keskmine tase: {avgTier} · Võidud: {winPct}</div>;
}
