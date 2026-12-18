-- Level Up Athletics — migration 014: Training skill library (schema + curated drills).
-- Run this in the SQL Editor after 013_passport.sql has been applied.
-- This REPLACES the skills/skill_logs tables created in migration 010 with a richer
-- model: each drill is tagged with one of 17 universal log types (see
-- src/lib/logTypes.ts for the field schema per type) instead of the old 5-category
-- scheme. Safe to run more than once.
-- Dropping skill_logs here is intentional: the old 5-category log shape (reps/
-- timed/rating/binary/notes) is being replaced by the richer per-log-type data
-- shape below, so any rows logged under the old schema cannot carry over as-is.
-- Note: the 195 drills seeded below are a curated starter library written for
-- this app (13 sports x ~15 drills each, including MMA and Boxing). They are not
-- a reconstruction of any external spreadsheet — athletes can add their own
-- drills from the Training tab for anything not covered here.

drop table if exists public.skill_logs cascade;
drop table if exists public.skills cascade;

create table public.skills (
  id uuid primary key default gen_random_uuid(),
  external_id text unique,
  sport text not null,
  name text not null,
  subcategory text not null default '',
  skill_trained text,
  log_type text not null check (
    log_type in ('MA', 'TGT', 'RAT', 'CNT', 'CLK', 'SPR', 'INT', 'DUR', 'HLD', 'VEL', 'MAX', 'SR', 'SRW', 'LDD', 'RND', 'QLT', 'LRN')
  ),
  created_by uuid references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table public.skill_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  skill_id uuid not null references public.skills (id) on delete cascade,
  logged_date date not null default current_date,
  duration_min numeric,
  rpe integer check (rpe is null or (rpe between 1 and 10)),
  data jsonb not null default '{}'::jsonb,
  notes text,
  video_url text,
  created_at timestamptz not null default now()
);

alter table public.skills enable row level security;
alter table public.skill_logs enable row level security;

drop policy if exists "skill library is viewable by authenticated users" on public.skills;
create policy "skill library is viewable by authenticated users"
  on public.skills for select
  to authenticated
  using (true);

drop policy if exists "users can add their own skills" on public.skills;
create policy "users can add their own skills"
  on public.skills for insert
  to authenticated
  with check (created_by = auth.uid());

drop policy if exists "users can delete their own skills" on public.skills;
create policy "users can delete their own skills"
  on public.skills for delete
  to authenticated
  using (created_by = auth.uid());

drop policy if exists "users can view their own skill logs" on public.skill_logs;
create policy "users can view their own skill logs"
  on public.skill_logs for select
  to authenticated
  using (user_id = auth.uid());

drop policy if exists "users can create their own skill logs" on public.skill_logs;
create policy "users can create their own skill logs"
  on public.skill_logs for insert
  to authenticated
  with check (user_id = auth.uid());

drop policy if exists "users can delete their own skill logs" on public.skill_logs;
create policy "users can delete their own skill logs"
  on public.skill_logs for delete
  to authenticated
  using (user_id = auth.uid());

-- 195 curated drills across 13 sports (Basketball, Soccer, Football, Baseball,
-- Volleyball, Tennis, Track & Field, Swimming, Wrestling, Hockey, MMA, Boxing,
-- General), ~15 each, spanning all 17 log types.
insert into public.skills (external_id, sport, name, subcategory, skill_trained, log_type) values
  ('BB-001', 'Basketball', 'Free throws (sets of 10)', 'Shooting', 'Free-throw consistency', 'MA'),
  ('BB-002', 'Basketball', 'Spot-up 3-pointers', 'Shooting', 'Catch-and-shoot range', 'MA'),
  ('BB-003', 'Basketball', 'Catch-and-shoot off a screen', 'Shooting', 'Footwork into the catch', 'MA'),
  ('BB-004', 'Basketball', 'Mikan drill', 'Finishing', 'Reps in a fixed window', 'CNT'),
  ('BB-005', 'Basketball', 'Full-court sprint (suicides)', 'Conditioning', 'Court-length speed', 'CLK'),
  ('BB-006', 'Basketball', 'Ball-handling combo series', 'Ball Handling', 'Hand speed and control', 'QLT'),
  ('BB-007', 'Basketball', '1-on-0 finishing package', 'Finishing', 'Reps and layup packages', 'SR'),
  ('BB-008', 'Basketball', 'Defensive slide shuttle', 'Defense', 'Lateral quickness', 'CLK'),
  ('BB-009', 'Basketball', 'Vertical jump test', 'Athleticism', 'Explosive power', 'MAX'),
  ('BB-010', 'Basketball', 'Free throws under fatigue', 'Shooting', 'Composure late in games', 'MA'),
  ('BB-011', 'Basketball', 'Pick-and-roll reads', 'IQ', 'Decision making', 'QLT'),
  ('BB-012', 'Basketball', '5-on-5 scrimmage', 'Team Play', 'Live reps', 'RND'),
  ('BB-013', 'Basketball', 'Game film breakdown', 'Film Study', 'Self and opponent tendencies', 'LRN'),
  ('BB-014', 'Basketball', 'Conditioning circuit', 'Conditioning', 'Game-speed endurance', 'DUR'),
  ('BB-015', 'Basketball', 'Resistance band lateral walks', 'Defense', 'Hip strength', 'SR'),
  ('SC-001', 'Soccer', 'Juggling', 'Ball Control', 'First touch and control', 'CNT'),
  ('SC-002', 'Soccer', 'Shooting accuracy (target zones)', 'Shooting', 'Placement under pressure', 'TGT'),
  ('SC-003', 'Soccer', 'First touch under pressure', 'Ball Control', 'Receiving skill', 'QLT'),
  ('SC-004', 'Soccer', 'Passing accuracy (wall passes)', 'Passing', 'Short passing precision', 'TGT'),
  ('SC-005', 'Soccer', '40m sprint', 'Speed', 'Straight-line speed', 'SPR'),
  ('SC-006', 'Soccer', 'Small-sided game', 'Team Play', 'Live decision making', 'RND'),
  ('SC-007', 'Soccer', 'Dribbling slalom course', 'Ball Control', 'Close control at speed', 'CLK'),
  ('SC-008', 'Soccer', 'Free kicks on target', 'Set Pieces', 'Dead-ball accuracy', 'TGT'),
  ('SC-009', 'Soccer', 'Heading accuracy', 'Aerial', 'Timing and placement', 'TGT'),
  ('SC-010', 'Soccer', 'Shuttle interval runs', 'Conditioning', 'Repeat-sprint ability', 'INT'),
  ('SC-011', 'Soccer', '1v1 defending reps', 'Defense', 'Containing an attacker', 'SR'),
  ('SC-012', 'Soccer', 'Crossing and finishing', 'Attacking', 'Service and conversion', 'MA'),
  ('SC-013', 'Soccer', 'Match film review', 'Film Study', 'Tactical awareness', 'LRN'),
  ('SC-014', 'Soccer', 'Core stability circuit', 'Conditioning', 'Injury-resistance base', 'DUR'),
  ('SC-015', 'Soccer', 'Box jumps', 'Athleticism', 'Explosive power', 'SR'),
  ('FB-001', 'Football', '40-yard dash', 'Speed', 'Straight-line speed', 'SPR'),
  ('FB-002', 'Football', 'Route running (catches)', 'Receiving', 'Hands and separation', 'MA'),
  ('FB-003', 'Football', 'Agility ladder', 'Agility', 'Foot quickness', 'CLK'),
  ('FB-004', 'Football', 'Pro agility shuttle (5-10-5)', 'Agility', 'Change-of-direction speed', 'CLK'),
  ('FB-005', 'Football', 'Vertical jump', 'Athleticism', 'Explosive power', 'MAX'),
  ('FB-006', 'Football', 'Broad jump', 'Athleticism', 'Horizontal power', 'MAX'),
  ('FB-007', 'Football', 'Tackling technique reps', 'Defense', 'Form and leverage', 'SR'),
  ('FB-008', 'Football', '7-on-7 drills', 'Team Play', 'Live passing-game reps', 'RND'),
  ('FB-009', 'Football', 'Game film study', 'Film Study', 'Scheme recognition', 'LRN'),
  ('FB-010', 'Football', 'Position-specific footwork', 'Technique', 'Footwork fundamentals', 'QLT'),
  ('FB-011', 'Football', 'Sled push', 'Strength', 'Drive and leg power', 'LDD'),
  ('FB-012', 'Football', 'Gasser interval sprints', 'Conditioning', '4th-quarter conditioning', 'INT'),
  ('FB-013', 'Football', 'Jugs-net catch reps', 'Receiving', 'Hand-eye consistency', 'MA'),
  ('FB-014', 'Football', 'Blocking technique', 'Line Play', 'Hand placement and leverage', 'SR'),
  ('FB-015', 'Football', 'Conditioning circuit', 'Conditioning', 'Game-speed endurance', 'DUR'),
  ('BA-001', 'Baseball', 'Batting practice (hits per 10)', 'Hitting', 'Contact consistency', 'MA'),
  ('BA-002', 'Baseball', 'Bunting accuracy', 'Hitting', 'Bat control', 'TGT'),
  ('BA-003', 'Baseball', '60-yard dash', 'Speed', 'Baserunning speed', 'SPR'),
  ('BA-004', 'Baseball', 'Long toss distance/velocity', 'Throwing', 'Arm strength', 'VEL'),
  ('BA-005', 'Baseball', 'Bullpen session', 'Pitching', 'Pitch count and command', 'DUR'),
  ('BA-006', 'Baseball', 'Fielding ground balls', 'Fielding', 'Hands and footwork', 'SR'),
  ('BA-007', 'Baseball', 'Double-play turns', 'Fielding', 'Transfer speed', 'QLT'),
  ('BA-008', 'Baseball', 'Exit velocity readings', 'Hitting', 'Bat speed/power', 'VEL'),
  ('BA-009', 'Baseball', 'Batting cage reps', 'Hitting', 'Swing mechanics', 'SR'),
  ('BA-010', 'Baseball', 'Pickoff move reps', 'Pitching', 'Hold on baserunners', 'SR'),
  ('BA-011', 'Baseball', 'Game film review', 'Film Study', 'Pitch recognition/scouting', 'LRN'),
  ('BA-012', 'Baseball', 'Base-running sprints', 'Speed', 'First-step quickness', 'SPR'),
  ('BA-013', 'Baseball', 'Catching and blocking reps', 'Catching', 'Receiving fundamentals', 'SR'),
  ('BA-014', 'Baseball', 'Weighted-ball throws', 'Throwing', 'Arm strength (supervised)', 'LDD'),
  ('BA-015', 'Baseball', 'Rotational power circuit', 'Strength', 'Core/hip power', 'DUR'),
  ('VB-001', 'Volleyball', 'Serve accuracy (zones)', 'Serving', 'Placement under pressure', 'TGT'),
  ('VB-002', 'Volleyball', 'Passing rating', 'Passing', 'Serve-receive quality', 'RAT'),
  ('VB-003', 'Volleyball', 'Approach jump height', 'Attacking', 'Vertical explosiveness', 'MAX'),
  ('VB-004', 'Volleyball', 'Hitting kill rate', 'Attacking', 'Finishing ability', 'MA'),
  ('VB-005', 'Volleyball', 'Blocking reps', 'Blocking', 'Timing and hand positioning', 'SR'),
  ('VB-006', 'Volleyball', 'Setting accuracy', 'Setting', 'Consistency to target zones', 'TGT'),
  ('VB-007', 'Volleyball', 'Digging drill', 'Defense', 'Reps in a fixed window', 'CNT'),
  ('VB-008', 'Volleyball', 'Small-sided scrimmage', 'Team Play', 'Live reps', 'RND'),
  ('VB-009', 'Volleyball', 'Serve-receive under pressure', 'Passing', 'Composure in-system', 'RAT'),
  ('VB-010', 'Volleyball', 'Match film review', 'Film Study', 'Tendencies and tactics', 'LRN'),
  ('VB-011', 'Volleyball', 'Plyometric jump circuit', 'Athleticism', 'Explosive power', 'SR'),
  ('VB-012', 'Volleyball', 'Core and shoulder stability', 'Conditioning', 'Injury resistance', 'DUR'),
  ('VB-013', 'Volleyball', 'Footwork ladder', 'Movement', 'Court speed', 'CLK'),
  ('VB-014', 'Volleyball', 'Overhead throw velocity', 'Attacking', 'Arm swing power', 'VEL'),
  ('VB-015', 'Volleyball', 'Transition defense drill', 'Defense', 'Reading the attack', 'QLT'),
  ('TN-001', 'Tennis', 'Serve accuracy (box targets)', 'Serving', 'Placement consistency', 'TGT'),
  ('TN-002', 'Tennis', 'Serve speed', 'Serving', 'Power', 'VEL'),
  ('TN-003', 'Tennis', 'Rally consistency', 'Groundstrokes', 'Shots in a row without an error', 'CNT'),
  ('TN-004', 'Tennis', 'Groundstroke accuracy', 'Groundstrokes', 'Depth and placement', 'TGT'),
  ('TN-005', 'Tennis', 'Footwork ladder', 'Movement', 'Court speed', 'CLK'),
  ('TN-006', 'Tennis', 'Baseline sprint shuttle', 'Conditioning', 'Lateral recovery speed', 'CLK'),
  ('TN-007', 'Tennis', 'Match play sets', 'Team Play', 'Live competitive reps', 'RND'),
  ('TN-008', 'Tennis', 'Return-of-serve reps', 'Returning', 'Reaction and placement', 'QLT'),
  ('TN-009', 'Tennis', 'Volley accuracy', 'Net Play', 'Touch and placement', 'TGT'),
  ('TN-010', 'Tennis', 'Serve-and-volley pattern', 'Net Play', 'Transition to net', 'QLT'),
  ('TN-011', 'Tennis', 'Match film review', 'Film Study', 'Opponent patterns', 'LRN'),
  ('TN-012', 'Tennis', 'Core and rotational strength', 'Conditioning', 'Power base', 'SR'),
  ('TN-013', 'Tennis', 'Endurance baseline rally', 'Conditioning', 'Rally endurance', 'DUR'),
  ('TN-014', 'Tennis', 'Court-sprint intervals', 'Conditioning', 'Repeat-sprint ability', 'INT'),
  ('TN-015', 'Tennis', 'Overhead smash reps', 'Groundstrokes', 'Put-away shot', 'MA'),
  ('TF-001', 'Track & Field', '100m sprint time', 'Sprints', 'Top-end speed', 'SPR'),
  ('TF-002', 'Track & Field', '400m time', 'Sprints', 'Speed endurance', 'SPR'),
  ('TF-003', 'Track & Field', 'Long jump distance', 'Jumps', 'Horizontal power', 'MAX'),
  ('TF-004', 'Track & Field', 'High jump height', 'Jumps', 'Vertical technique and power', 'MAX'),
  ('TF-005', 'Track & Field', 'Shot put distance', 'Throws', 'Rotational/linear power', 'MAX'),
  ('TF-006', 'Track & Field', 'Hurdle technique reps', 'Hurdles', 'Stride pattern and clearance', 'QLT'),
  ('TF-007', 'Track & Field', 'Block starts', 'Sprints', 'Reaction and acceleration', 'CLK'),
  ('TF-008', 'Track & Field', '200m interval repeats', 'Sprints', 'Speed endurance', 'INT'),
  ('TF-009', 'Track & Field', 'Relay baton exchange', 'Relays', 'Exchange zone timing', 'QLT'),
  ('TF-010', 'Track & Field', 'Distance tempo run', 'Distance', 'Aerobic base', 'DUR'),
  ('TF-011', 'Track & Field', 'Plyometric bounding', 'Jumps', 'Elastic power', 'SR'),
  ('TF-012', 'Track & Field', 'Weight-room power lifts', 'Strength', 'Posterior-chain power', 'SRW'),
  ('TF-013', 'Track & Field', 'Technique film review', 'Film Study', 'Form breakdown', 'LRN'),
  ('TF-014', 'Track & Field', 'Pole vault approach runs', 'Jumps', 'Approach consistency', 'QLT'),
  ('TF-015', 'Track & Field', 'Javelin throw distance', 'Throws', 'Throwing power/technique', 'MAX'),
  ('SW-001', 'Swimming', '50m freestyle time', 'Sprints', 'Top-end speed', 'SPR'),
  ('SW-002', 'Swimming', '100m time', 'Sprints', 'Speed endurance', 'SPR'),
  ('SW-003', 'Swimming', 'Interval sets (e.g. 10x100)', 'Intervals', 'Repeat-swim capacity', 'INT'),
  ('SW-004', 'Swimming', 'Turn and technique reps', 'Technique', 'Wall efficiency', 'QLT'),
  ('SW-005', 'Swimming', 'Dryland strength circuit', 'Strength', 'Pulling/kicking power', 'SRW'),
  ('SW-006', 'Swimming', 'Starts off the block', 'Starts', 'Reaction and entry', 'CLK'),
  ('SW-007', 'Swimming', 'Endurance distance swim', 'Distance', 'Aerobic base', 'DUR'),
  ('SW-008', 'Swimming', 'Stroke-count per lap', 'Technique', 'Efficiency per lap', 'CNT'),
  ('SW-009', 'Swimming', 'Isolated kick set', 'Intervals', 'Leg-specific conditioning', 'INT'),
  ('SW-010', 'Swimming', 'Race-pace simulation', 'Sprints', 'Competition readiness', 'SPR'),
  ('SW-011', 'Swimming', 'Stroke film analysis', 'Film Study', 'Technique breakdown', 'LRN'),
  ('SW-012', 'Swimming', 'Core stability circuit', 'Conditioning', 'Body-line strength', 'DUR'),
  ('SW-013', 'Swimming', 'Pull set (paddles)', 'Intervals', 'Upper-body pulling power', 'INT'),
  ('SW-014', 'Swimming', 'Breathing pattern drill', 'Technique', 'Bilateral breathing control', 'QLT'),
  ('SW-015', 'Swimming', 'Relay exchange timing', 'Relays', 'Exchange-zone reaction', 'CLK'),
  ('WR-001', 'Wrestling', 'Live takedown reps', 'Takedowns', 'Setup and finish', 'SR'),
  ('WR-002', 'Wrestling', 'Sprawl drill', 'Defense', 'Reaction to a shot', 'CLK'),
  ('WR-003', 'Wrestling', 'Live wrestling rounds', 'Live Go', 'Competitive reps', 'RND'),
  ('WR-004', 'Wrestling', 'Escape/reversal reps', 'Bottom Position', 'Getting back to neutral', 'SR'),
  ('WR-005', 'Wrestling', 'Mat conditioning circuit', 'Conditioning', 'Match-pace endurance', 'DUR'),
  ('WR-006', 'Wrestling', 'Pummeling drill', 'Hand Fighting', 'Reps in a time window', 'CNT'),
  ('WR-007', 'Wrestling', 'Shot entry technique', 'Takedowns', 'Level change and penetration', 'QLT'),
  ('WR-008', 'Wrestling', 'Bridge and neck strength', 'Strength', 'Neck/bridge resilience', 'SRW'),
  ('WR-009', 'Wrestling', 'Sprint intervals', 'Conditioning', 'Weight-class conditioning', 'INT'),
  ('WR-010', 'Wrestling', 'Opponent film breakdown', 'Film Study', 'Tendency scouting', 'LRN'),
  ('WR-011', 'Wrestling', 'Grip-strength hold', 'Strength', 'Hand-fighting endurance', 'HLD'),
  ('WR-012', 'Wrestling', 'Situational live wrestling', 'Live Go', 'Scoreboard situations', 'RND'),
  ('WR-013', 'Wrestling', 'Stance and motion drill', 'Fundamentals', 'Base and movement', 'QLT'),
  ('WR-014', 'Wrestling', 'Sled drags', 'Strength', 'Leg drive and power', 'LDD'),
  ('WR-015', 'Wrestling', 'Top-position riding reps', 'Top Position', 'Control and turns', 'SR'),
  ('HK-001', 'Hockey', 'Shooting accuracy (targets)', 'Shooting', 'Placement precision', 'TGT'),
  ('HK-002', 'Hockey', 'Shots on net', 'Shooting', 'Finishing rate', 'MA'),
  ('HK-003', 'Hockey', 'Skating sprint', 'Skating', 'Top-end speed', 'SPR'),
  ('HK-004', 'Hockey', 'Agility edgework drill', 'Skating', 'Edge control', 'CLK'),
  ('HK-005', 'Hockey', 'Passing accuracy', 'Passing', 'Tape-to-tape precision', 'TGT'),
  ('HK-006', 'Hockey', 'Small-area games', 'Team Play', 'Puck battles in tight space', 'RND'),
  ('HK-007', 'Hockey', 'Stickhandling reps', 'Puck Skills', 'Hands and control at speed', 'QLT'),
  ('HK-008', 'Hockey', 'Shot velocity readings', 'Shooting', 'Shot power', 'VEL'),
  ('HK-009', 'Hockey', 'Conditioning skate intervals', 'Conditioning', 'Shift-length power', 'INT'),
  ('HK-010', 'Hockey', 'Faceoff reps', 'Faceoffs', 'Win percentage technique', 'SR'),
  ('HK-011', 'Hockey', 'Game film review', 'Film Study', 'Positioning and systems', 'LRN'),
  ('HK-012', 'Hockey', 'Core and balance circuit', 'Conditioning', 'On-ice stability', 'DUR'),
  ('HK-013', 'Hockey', 'Off-ice sprint test', 'Speed', 'Dryland speed baseline', 'SPR'),
  ('HK-014', 'Hockey', 'Defensive positioning drill', 'Defense', 'Gap control', 'QLT'),
  ('HK-015', 'Hockey', 'Off-ice sled push', 'Strength', 'Leg drive for skating', 'LDD'),
  ('MMA-001', 'MMA', 'Shadowboxing rounds', 'Striking', 'Footwork and combinations', 'RND'),
  ('MMA-002', 'MMA', 'Heavy bag combinations', 'Striking', 'Power and combo fluency', 'SR'),
  ('MMA-003', 'MMA', 'Live takedown reps', 'Wrestling', 'Setup and finish', 'SR'),
  ('MMA-004', 'MMA', 'Sparring rounds', 'Striking', 'Live striking exchanges', 'RND'),
  ('MMA-005', 'MMA', 'Grappling live rounds', 'Grappling', 'Live scrambles', 'RND'),
  ('MMA-006', 'MMA', 'Clinch work', 'Clinch', 'Control and knee strikes', 'SR'),
  ('MMA-007', 'MMA', 'Pad work combinations', 'Striking', 'Coach-called combos', 'QLT'),
  ('MMA-008', 'MMA', 'Sprawl drill', 'Wrestling', 'Takedown defense', 'CLK'),
  ('MMA-009', 'MMA', 'Conditioning circuit', 'Conditioning', 'Fight-pace endurance', 'DUR'),
  ('MMA-010', 'MMA', 'Submission chain drilling', 'Submissions', 'Flow between attacks', 'SR'),
  ('MMA-011', 'MMA', 'Fight film study', 'Film Study', 'Opponent tendencies', 'LRN'),
  ('MMA-012', 'MMA', 'Grip-strength hold', 'Grappling', 'Grip endurance', 'HLD'),
  ('MMA-013', 'MMA', 'Round-interval training (3 on/1 off)', 'Conditioning', 'Fight-pace intervals', 'INT'),
  ('MMA-014', 'MMA', 'Weighted carries', 'Strength', 'Functional strength', 'LDD'),
  ('MMA-015', 'MMA', 'Reaction drill', 'Striking', 'Visual reaction speed', 'CLK'),
  ('BX-001', 'Boxing', 'Shadowboxing rounds', 'Fundamentals', 'Footwork and combinations', 'RND'),
  ('BX-002', 'Boxing', 'Heavy bag rounds', 'Power', 'Power output and stamina', 'RND'),
  ('BX-003', 'Boxing', 'Mitt work combinations', 'Technique', 'Coach-called combos', 'QLT'),
  ('BX-004', 'Boxing', 'Jump rope intervals', 'Conditioning', 'Footwork and conditioning', 'INT'),
  ('BX-005', 'Boxing', 'Sparring rounds', 'Live Go', 'Live exchanges', 'RND'),
  ('BX-006', 'Boxing', 'Footwork ladder', 'Movement', 'Foot speed', 'CLK'),
  ('BX-007', 'Boxing', 'Slip-and-roll defense drill', 'Defense', 'Head movement', 'QLT'),
  ('BX-008', 'Boxing', 'Conditioning circuit', 'Conditioning', 'Fight-pace endurance', 'DUR'),
  ('BX-009', 'Boxing', 'Punch-output count', 'Power', 'Output in a fixed round', 'CNT'),
  ('BX-010', 'Boxing', 'Fight film study', 'Film Study', 'Opponent tendencies', 'LRN'),
  ('BX-011', 'Boxing', 'Core and rotational power', 'Strength', 'Punch-power base', 'SRW'),
  ('BX-012', 'Boxing', 'Reaction-bag drill', 'Defense', 'Timing and reflexes', 'CLK'),
  ('BX-013', 'Boxing', 'Roadwork run', 'Conditioning', 'Aerobic base', 'DUR'),
  ('BX-014', 'Boxing', 'Isometric guard hold', 'Fundamentals', 'Guard endurance', 'HLD'),
  ('BX-015', 'Boxing', 'Weighted bag carries', 'Strength', 'Functional conditioning', 'LDD'),
  ('GN-001', 'General', '40-yard sprint', 'Speed', 'Straight-line speed', 'SPR'),
  ('GN-002', 'General', 'Vertical jump', 'Athleticism', 'Explosive power', 'MAX'),
  ('GN-003', 'General', 'Broad jump', 'Athleticism', 'Horizontal power', 'MAX'),
  ('GN-004', 'General', 'Agility ladder', 'Agility', 'Foot quickness', 'CLK'),
  ('GN-005', 'General', 'Plank hold', 'Core', 'Core endurance', 'HLD'),
  ('GN-006', 'General', 'Bodyweight circuit', 'Strength', 'General strength base', 'SR'),
  ('GN-007', 'General', 'Weight-room power lifts', 'Strength', 'Posterior-chain power', 'SRW'),
  ('GN-008', 'General', 'Sled push', 'Strength', 'Leg drive and power', 'LDD'),
  ('GN-009', 'General', 'Interval sprints', 'Conditioning', 'Repeat-sprint ability', 'INT'),
  ('GN-010', 'General', 'Mobility and flexibility session', 'Recovery', 'Range of motion', 'DUR'),
  ('GN-011', 'General', 'Mental focus and visualization', 'Mental', 'Pre-competition prep', 'LRN'),
  ('GN-012', 'General', 'Jump-rope count', 'Conditioning', 'Footwork endurance', 'CNT'),
  ('GN-013', 'General', 'Single-leg balance hold', 'Stability', 'Proprioception and balance', 'HLD'),
  ('GN-014', 'General', 'Reaction drill', 'Agility', 'Visual reaction speed', 'CLK'),
  ('GN-015', 'General', 'Grip-strength hold', 'Strength', 'Grip endurance', 'HLD')
on conflict (external_id) do nothing;
