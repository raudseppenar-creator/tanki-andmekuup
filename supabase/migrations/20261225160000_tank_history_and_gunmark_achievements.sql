/*
# Tankide hetkeseis ja Gunmarkide ajalugu

1. Uued tabelid
- `tank_history` — ühe mängija tanki viimane teadaolev seis (üks rida konto + tanki kohta).
  Uuendamisel võrreldakse uut `marks_on_gun` väärtust selle reaga.
- `gunmark_achievements` — markide saavutused (1–3), sh automaatselt tuvastatud
  ja käsitsi tagantjärele sisestatud 3. mark.
2. Turvalisus
- Sama mudel mis `saved_players` / `tank_targets`: RLS sees, anon ja authenticated
  saavad lugeda ja kirjutada, sest rakendusel pole sisselogimist.
3. `account_id` seob read Wargamingi mängijaga, et eri kontode andmed ei seguneks.
*/

CREATE TABLE IF NOT EXISTS tank_history (
  account_id bigint NOT NULL,
  tank_id bigint NOT NULL,
  tank_name text NOT NULL,
  battles integer NOT NULL,
  marks_on_gun integer NOT NULL,
  damage_dealt bigint NOT NULL,
  assisted_damage bigint NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (account_id, tank_id),
  CONSTRAINT tank_history_marks_check CHECK (marks_on_gun BETWEEN 0 AND 3),
  CONSTRAINT tank_history_battles_check CHECK (battles >= 0)
);

CREATE TABLE IF NOT EXISTS gunmark_achievements (
  account_id bigint NOT NULL,
  tank_id bigint NOT NULL,
  tank_name text NOT NULL,
  mark_level integer NOT NULL,
  battles_at_achievement integer NOT NULL,
  achieved_at timestamptz NOT NULL,
  is_manual boolean NOT NULL DEFAULT false,
  PRIMARY KEY (account_id, tank_id, mark_level),
  CONSTRAINT gunmark_achievements_level_check CHECK (mark_level BETWEEN 1 AND 3),
  CONSTRAINT gunmark_achievements_battles_check CHECK (battles_at_achievement >= 0)
);

CREATE INDEX IF NOT EXISTS tank_history_account_idx ON tank_history (account_id);
CREATE INDEX IF NOT EXISTS gunmark_achievements_account_idx ON gunmark_achievements (account_id);

ALTER TABLE tank_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE gunmark_achievements ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON tank_history TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON gunmark_achievements TO anon, authenticated;

DROP POLICY IF EXISTS "tank_history_select" ON tank_history;
CREATE POLICY "tank_history_select" ON tank_history
FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "tank_history_insert" ON tank_history;
CREATE POLICY "tank_history_insert" ON tank_history
FOR INSERT TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "tank_history_update" ON tank_history;
CREATE POLICY "tank_history_update" ON tank_history
FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "tank_history_delete" ON tank_history;
CREATE POLICY "tank_history_delete" ON tank_history
FOR DELETE TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "gunmark_achievements_select" ON gunmark_achievements;
CREATE POLICY "gunmark_achievements_select" ON gunmark_achievements
FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "gunmark_achievements_insert" ON gunmark_achievements;
CREATE POLICY "gunmark_achievements_insert" ON gunmark_achievements
FOR INSERT TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "gunmark_achievements_update" ON gunmark_achievements;
CREATE POLICY "gunmark_achievements_update" ON gunmark_achievements
FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "gunmark_achievements_delete" ON gunmark_achievements;
CREATE POLICY "gunmark_achievements_delete" ON gunmark_achievements
FOR DELETE TO anon, authenticated USING (true);
