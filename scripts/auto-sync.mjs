import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = process.env.VITE_SUPABASE_URL;
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_ANON_KEY;
const WG_APP_ID = process.env.VITE_WG_APP_ID || 'demo';

if (!SUPABASE_URL || !SUPABASE_KEY) {
  console.error('Puuduvad Supabase keskkonnamuutujad!');
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

async function fetchJson(endpoint, query) {
  const host = 'api.' + 'worldoftanks.eu';
  const url = `https://${host}/wot/${endpoint}/?application_id=${WG_APP_ID}&${query}`;
  const res = await fetch(url);
  const data = await res.json();
  if (data.status !== 'ok') {
    throw new Error(`WG API viga: ${JSON.stringify(data.error)}`);
  }
  return data.data;
}
async function loadWn8Exp() {
const res = await fetch(['https://static', 'modxvm', 'com/wn8-data-exp/json/wg/wn8exp.json'].join('.'));
  const json = await res.json();
  return new Map((json.data ?? []).map((r) => [Number(r.IDNum), r]));
}

function calcOverallWn8(tanks, expMap) {
  let wn8Sum = 0;
  let totalBattles = 0;
  for (const t of tanks) {
    const exp = expMap.get(Number(t.id));
    if (!exp || t.b <= 0) continue;
    const rDAMAGE = (t.d / t.b) / exp.expDamage;
    const rSPOT = (t.s / t.b) / exp.expSpot;
    const rFRAG = (t.f / t.b) / exp.expFrag;
    const rWIN = ((t.w / t.b) * 100) / exp.expWinRate;

    const rWINc = Math.max(0, (rWIN - 0.71) / 0.29);
    const rDAMAGEc = Math.max(0, (rDAMAGE - 0.22) / 0.78);
    const cap = rDAMAGEc + 0.1;
    const rFRAGc = Math.max(0, Math.min(cap, (rFRAG - 0.12) / 0.88));
    const rSPOTc = Math.max(0, Math.min(cap, (rSPOT - 0.38) / 0.62));

    const wn8 = Math.round(
      980 * rDAMAGEc + 210 * rDAMAGEc * rWINc + 155 * rFRAGc * rWINc + 75 * rSPOTc * rWINc + 145 * Math.min(1.8, rWINc)
    );
    wn8Sum += wn8 * t.b;
    totalBattles += t.b;
  }
  return totalBattles > 0 ? Math.round(wn8Sum / totalBattles) : null;
}
async function syncPlayer(accountId, expMap) {
    const [statsData, marksData, tanksInfo, wtrData] = await Promise.all([
        fetchJson('tanks/stats', `account_id=${accountId}&fields=tank_id,all.battles,all.wins,all.damage_dealt,all.damage_assisted_radio,all.damage_assisted_track,all.frags,all.spotted`),
    fetchJson('tanks/achievements', `account_id=${accountId}&fields=tank_id,achievements`),
    fetchJson('encyclopedia/vehicles', `fields=name`),
          fetchJson('account/wtr', `account_id=${accountId}`).catch(() => null),
  ]);
    const wtrRating = typeof wtrData?.[String(accountId)]?.rating === 'number' && wtrData[String(accountId)].rating > 0 ? Math.round(wtrData[String(accountId)].rating) : null;

  const playerTanks = statsData[accountId] || [];
  const playerMarks = marksData[accountId] || [];
  if (playerTanks.length === 0) return;

  const marksMap = new Map(
    playerMarks.map((m) => [m.tank_id, Number(m.achievements?.marksOnGun ?? 0)])
  );

  const { data: prevHistory } = await supabase
    .from('tank_history')
    .select('tank_id, marks_on_gun, battles')
    .eq('account_id', accountId);

  const prevMap = new Map((prevHistory || []).map((p) => [p.tank_id, p]));
  const isTracked = prevMap.size > 0;
  const now = new Date().toISOString();

  const freshAchievements = [];
  const historyRows = [];

  for (const t of playerTanks) {
    const battles = t.all?.battles ?? 0;
    if (battles === 0) continue;

    const marks = marksMap.get(t.tank_id) ?? 0;
    const tankName = tanksInfo[t.tank_id]?.name ?? `Tank ${t.tank_id}`;
    const prev = prevMap.get(t.tank_id);

    if (isTracked) {
      const prevMarks = prev?.marks_on_gun ?? 0;
      if (marks > prevMarks) {
        for (let level = prevMarks + 1; level <= Math.min(3, marks); level++) {
          freshAchievements.push({
            account_id: accountId,
            tank_id: t.tank_id,
            tank_name: tankName,
            mark_level: level,
            battles_at_achievement: battles,
            achieved_at: now,
            is_manual: false,
          });
        }
      }
    }

    const assisted = (t.all?.damage_assisted_radio ?? 0) + (t.all?.damage_assisted_track ?? 0);

    historyRows.push({
      account_id: accountId,
      tank_id: t.tank_id,
      tank_name: tankName,
      battles,
      marks_on_gun: marks,
      damage_dealt: Math.round(t.all?.damage_dealt ?? 0),
      assisted_damage: Math.round(assisted),
      updated_at: now,
    });
  }

  if (freshAchievements.length > 0) {
    await supabase
      .from('gunmark_achievements')
      .upsert(freshAchievements, { onConflict: 'account_id,tank_id,mark_level', ignoreDuplicates: true });
    console.log(`Mängija ${accountId}: salvestati ${freshAchievements.length} uut relvamärki!`);
  }

  const chunkSize = 400;
  for (let i = 0; i < historyRows.length; i += chunkSize) {
    await supabase
      .from('tank_history')
      .upsert(historyRows.slice(i, i + chunkSize), { onConflict: 'account_id,tank_id' });
  }
  const todayKey = new Date().toISOString().slice(0, 10);
  const { data: existingSnapshots } = await supabase
    .from('daily_snapshots')
    .select('snap_date, tanks')
    .eq('account_id', accountId)
    .order('snap_date', { ascending: true });

  const alreadyHasToday = (existingSnapshots ?? []).some((s) => s.snap_date === todayKey);

  if (!alreadyHasToday && playerTanks.length >= 10) {
    const snapPayload = playerTanks
      .filter((t) => (t.all?.battles ?? 0) > 0)
      .map((t) => ({
        id: Number(t.tank_id),
        b: t.all?.battles ?? 0,
        w: t.all?.wins ?? 0,
        d: Math.round(t.all?.damage_dealt ?? 0),
        a: Math.round((t.all?.damage_assisted_radio ?? 0) + (t.all?.damage_assisted_track ?? 0)),
        f: t.all?.frags ?? 0,
        s: t.all?.spotted ?? 0,
      }));
        if (wtrRating !== null) snapPayload.push({ id: -1, wtr: wtrRating });

    const lastSnap = existingSnapshots?.[existingSnapshots.length - 1];
    const lastBattles = lastSnap?.tanks?.reduce((sum, t) => sum + (t.b ?? 0), 0) ?? 0;
    const currentBattles = snapPayload.reduce((sum, t) => sum + t.b, 0);

    if (snapPayload.length > 0 && currentBattles >= lastBattles) {
      await supabase.from('daily_snapshots').insert({
        account_id: accountId,
        snap_date: todayKey,
        tanks: snapPayload,
      });
          console.log(`Mängija ${accountId}: salvestati päeva snapshot (${todayKey}).`);
  }
}

const allSnaps = [...(existingSnapshots ?? [])];
  if (!alreadyHasToday && playerTanks.length >= 10) {
    const snapPayload = playerTanks
      .filter((t) => (t.all?.battles ?? 0) > 0)
      .map((t) => ({
        id: Number(t.tank_id),
        b: t.all?.battles ?? 0,
        w: t.all?.wins ?? 0,
        d: Math.round(t.all?.damage_dealt ?? 0),
        a: Math.round((t.all?.damage_assisted_radio ?? 0) + (t.all?.damage_assisted_track ?? 0)),
        f: t.all?.frags ?? 0,
        s: t.all?.spotted ?? 0,
      }));
    allSnaps.push({ snap_date: todayKey, tanks: snapPayload });
  }

  for (const snap of allSnaps) {
    const wn8Val = calcOverallWn8(snap.tanks ?? [], expMap);
    const battlesVal = (snap.tanks ?? []).reduce((s, t) => s + (t.b ?? 0), 0);
    if (wn8Val !== null && battlesVal > 0) {
      await supabase.from('player_history').upsert(
        { account_id: accountId, recorded_date: snap.snap_date, wn8: wn8Val, battles: battlesVal },
        { onConflict: 'account_id,recorded_date' }
      );
    }
  }
}

async function syncMoeHistory() {
  try {
       const res = await fetch(['https://poliroid', 'me/gunmarks/api/eu/vehicles/65,85,95'].join('.'));
    if (!res.ok) return;
    const json = await res.json();
    const today = new Date().toISOString().slice(0, 10);
    const rows = (json.data ?? [])
      .filter((r) => r?.marks?.['95'] > 0)
      .map((r) => ({
        tank_id: Number(r.id),
        recorded_date: today,
        mark95: Math.round(Number(r.marks['95'])),
      }));

    for (let i = 0; i < rows.length; i += 400) {
      await supabase
        .from('moe_history')
        .upsert(rows.slice(i, i + 400), { onConflict: 'tank_id,recorded_date' });
    }
    const cutoff = new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10);
    await supabase.from('moe_history').delete().lt('recorded_date', cutoff);
    console.log(`Salvestati ${rows.length} tanki MoE ajalugu (${today}).`);
  } catch (e) {
    console.error('Viga MoE ajaloo salvestamisel:', e.message);
  }
}

async function main() {
  await syncMoeHistory();

  const { data: players, error } = await supabase
    .from('saved_players')
    .select('account_id, nickname');

  if (error) {
    console.error('Viga mängijate lugemisel:', error);
    process.exit(1);
  }

  console.log(`Uuendan ${players.length} mängija andmeid...`);
const expMap = await loadWn8Exp();
  for (const p of players) {
    try {
      await syncPlayer(p.account_id, expMap);
      console.log(`Valmis: ${p.nickname} (${p.account_id})`);
    } catch (e) {
      console.error(`Viga mängijaga ${p.nickname}:`, e.message);
    }
  }
}

main();
