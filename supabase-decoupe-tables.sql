-- ══════════════════════════════════════════════════════════════════
-- MODULE DECOUPE — à exécuter dans le SQL Editor de Supabase
-- Crée : decoupe_glossaire, decoupe_reglages, decoupe_chutes, decoupe_runs
-- ══════════════════════════════════════════════════════════════════

-- ── Glossaire de traduction (Nom de l'objet : EN/FR → terme atelier) ──
-- cle = terme source normalisé (minuscules, sans accents, espaces réduits)
create table if not exists decoupe_glossaire (
  id bigserial primary key,
  cle text not null unique,
  terme_source text not null,        -- tel qu'il sort de Palette, pour l'affichage
  terme_fr text not null,            -- ce qui est écrit dans la liste et le bon
  garder_tel_quel boolean not null default false,  -- FILLEUR, PAN FIN, PLINTHE BAS…
  created_at timestamptz not null default now()
);

-- ── Réglages de découpe, par matière (+ une ligne 'DEFAUT') ──
create table if not exists decoupe_reglages (
  id bigserial primary key,
  materiau text not null unique,     -- 'DEFAUT' ou ex. '0H251/W06 18mm'
  veine boolean not null default true,   -- true = sens du fil, rotation interdite
  kerf_mm numeric not null default 5,    -- trait de scie
  rive_mm numeric not null default 0,    -- coupe de rive sur les 4 bords
  panneau_long_mm numeric,               -- panneau neuf, 1er chiffre = sens du fil
  panneau_larg_mm numeric,
  traduire boolean not null default true,
  created_at timestamptz not null default now()
);

insert into decoupe_reglages (materiau, veine, kerf_mm, rive_mm, panneau_long_mm, panneau_larg_mm)
values ('DEFAUT', true, 5, 0, 2800, 2070)
on conflict (materiau) do nothing;

-- ── Chutes d'atelier disponibles (stock pour l'optimiseur) ──
create table if not exists decoupe_chutes (
  id bigserial primary key,
  materiau text not null,
  long_mm numeric not null,          -- 1er chiffre = sens du fil si matière veinée
  larg_mm numeric not null,
  quantite integer not null default 1,
  rive_mm numeric not null default 0,  -- 0 = chute calibrée, 5 = chute ébréchée
  note text,
  disponible boolean not null default true,
  created_at timestamptz not null default now()
);
create index if not exists decoupe_chutes_materiau_idx on decoupe_chutes (materiau);

-- ── Historique des traitements (quel CSV, quels réglages, quel résultat) ──
create table if not exists decoupe_runs (
  id bigserial primary key,
  project_id bigint references projects(id) on delete set null,
  reference text not null,           -- référence portée par le bon de commande
  fichier_source text,
  nb_pieces integer,
  reglages jsonb not null default '{}',
  resultat jsonb not null default '{}',   -- supprimées, arrondies, termes inconnus…
  created_at timestamptz not null default now()
);

-- ── Mêmes règles d'accès que vos autres tables ──
alter table decoupe_glossaire enable row level security;
alter table decoupe_reglages  enable row level security;
alter table decoupe_chutes    enable row level security;
alter table decoupe_runs      enable row level security;
create policy "Allow all" on decoupe_glossaire for all using (true) with check (true);
create policy "Allow all" on decoupe_reglages  for all using (true) with check (true);
create policy "Allow all" on decoupe_chutes    for all using (true) with check (true);
create policy "Allow all" on decoupe_runs      for all using (true) with check (true);

-- ── Références de bandes de chant REHAU, par décor de panneau ──
-- Sert au bouton « Commander les chants » : il produit le CSV
-- « n° article;quantité » attendu par le portail client REHAU.
create table if not exists decoupe_chants (
  id bigserial primary key,
  materiau text not null unique,     -- décor du panneau, ex. '0H397-BST 18mm'
  article text not null default '',  -- n° d'article REHAU
  libelle text,                      -- ex. 'ABS 23 x 1 mm'
  rouleau_m numeric,                 -- longueur d'un rouleau ; vide = commande au mètre
  marge_pct numeric not null default 10,
  created_at timestamptz not null default now()
);

alter table decoupe_chants enable row level security;
create policy "Allow all" on decoupe_chants for all using (true) with check (true);

-- ── Catalogue REHAU : décor de panneau → bande de chant ──
-- Alimenté par Documents\CLAUDE\_Outils\maj_catalogue_chants_rehau.py
-- (moteur de recherche public designguide.rehau.com, Unilin + Egger).
-- Le n° d'article dépend du décor et de l'épaisseur du chant ;
-- « largeurs » liste les largeurs proposées pour cet article.
create table if not exists chants_catalogue (
  id bigserial primary key,
  fabricant text not null,
  ref_panneau text not null,
  cle text not null,                 -- ref_panneau en majuscules sans séparateurs
  decor_rehau text,
  grainage text,
  laque text,
  matiere text,
  ep_chant numeric not null,         -- 0.4 / 0.8 / 1.0 / 2.0 …
  largeurs text not null default '', -- '19,23,25,28,33,35,43,54,64,104'
  article text not null,
  pro_stock boolean not null default false,
  maj date not null default current_date,
  unique (cle, ep_chant, article)
);
create index if not exists chants_catalogue_cle_idx on chants_catalogue (cle);

alter table chants_catalogue enable row level security;
create policy "Allow all" on chants_catalogue for all using (true) with check (true);
