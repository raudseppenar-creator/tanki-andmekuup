/*
# Gunmarki sihtväärtused ja viimati otsitud mängijad

1. Uued tabelid
- `saved_players`
  - `account_id` (bigint, primaarvõti) — Wargaming'i mängija ID
  - `nickname` (text) — mängija hüüdnimi
  - `last_searched_at` (timestamptz) — millal viimati otsiti
- `tank_targets`
  - `account_id` (bigint) — mängija ID
  - `tank_id` (bigint) — tanki ID
  - `required_combined_damage` (numeric) — kasutaja sisestatud soovitud
    combined damage'i nõue (nt tomato.gg 65/85/95% väärtus)
  - `created_at`, `updated_at` (timestamptz)
  - Primaarvõti (account_id, tank_id)
2. Turvas
- RLS sisse lülitatud mõlemal tabelil.
- Rakendus on ilma sisselogimiseta (ühe kasutaja töövoog), seega
 CRUD õigused rollidele `anon` ja `authenticated`.
- Andmed on olemuselt avalikud mängu statistika tuletised.
3. Märkused
- Pole tsenseeritav ega kasutajakohane — ainult otsingulugu ja sihtarvud.
*/

CREATE TABLE IF NOT EXISTS saved_players (
  account_id bigint PRIMARY KEY,
  nickname text NOT NULL,
  last_searched_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS tank_targets (
  account_id bigint NOT NULL,
  tank_id bigint NOT NULL,
  required_combined_damage numeric NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (account_id, tank_id)
);

ALTER TABLE saved_players ENABLE ROW LEVEL SECURITY;
ALTER TABLE tank_targets ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON saved_players TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON tank_targets TO anon, authenticated;

DROP POLICY IF EXISTS "saved_players_select" ON saved_players;
CREATE POLICY "saved_players_select" ON saved_players
FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "saved_players_insert" ON saved_players;
CREATE POLICY "saved_players_insert" ON saved_players
FOR INSERT TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "saved_players_update" ON saved_players;
CREATE POLICY "saved_players_update" ON saved_players
FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "saved_players_delete" ON saved_players;
CREATE POLICY "saved_players_delete" ON saved_players
FOR DELETE TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "tank_targets_select" ON tank_targets;
CREATE POLICY "tank_targets_select" ON tank_targets
FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "tank_targets_insert" ON tank_targets;
CREATE POLICY "tank_targets_insert" ON tank_targets
FOR INSERT TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "tank_targets_update" ON tank_targets;
CREATE POLICY "tank_targets_update" ON tank_targets
FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "tank_targets_delete" ON tank_targets;
CREATE POLICY "tank_targets_delete" ON tank_targets
FOR DELETE TO anon, authenticated USING (true);
