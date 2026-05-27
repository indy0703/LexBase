-- ============================================================
-- LexBase schema
-- Run this in the Supabase SQL editor (Dashboard → SQL Editor)
-- ============================================================

-- ── Tables ───────────────────────────────────────────────────

create table if not exists public.articles (
  id          uuid primary key default gen_random_uuid(),
  title       text not null,
  authors     text not null,
  journal     text,
  year        integer,
  abstract    text,
  topic       text,
  star_rating integer check (star_rating between 1 and 5),
  case_ref    text,
  added_by    uuid references auth.users(id) on delete set null,
  created_at  timestamptz not null default now()
);

create table if not exists public.notes (
  id          uuid primary key default gen_random_uuid(),
  article_id  uuid not null references public.articles(id) on delete cascade,
  content     text not null,
  created_by  uuid references auth.users(id) on delete cascade,
  created_at  timestamptz not null default now()
);

create table if not exists public.highlights (
  id          uuid primary key default gen_random_uuid(),
  article_id  uuid not null references public.articles(id) on delete cascade,
  text        text not null,
  created_by  uuid references auth.users(id) on delete cascade,
  created_at  timestamptz not null default now()
);

-- ── Row-Level Security ────────────────────────────────────────

alter table public.articles   enable row level security;
alter table public.notes      enable row level security;
alter table public.highlights enable row level security;

-- articles: all authenticated users can read; only owner can write
create policy "articles_select" on public.articles
  for select to authenticated using (true);

create policy "articles_insert" on public.articles
  for insert to authenticated with check (added_by = auth.uid());

create policy "articles_update" on public.articles
  for update to authenticated using (added_by = auth.uid());

create policy "articles_delete" on public.articles
  for delete to authenticated using (added_by = auth.uid());

-- notes: private to creator
create policy "notes_select" on public.notes
  for select to authenticated using (created_by = auth.uid());

create policy "notes_insert" on public.notes
  for insert to authenticated with check (created_by = auth.uid());

create policy "notes_update" on public.notes
  for update to authenticated using (created_by = auth.uid());

create policy "notes_delete" on public.notes
  for delete to authenticated using (created_by = auth.uid());

-- highlights: private to creator
create policy "highlights_select" on public.highlights
  for select to authenticated using (created_by = auth.uid());

create policy "highlights_insert" on public.highlights
  for insert to authenticated with check (created_by = auth.uid());

create policy "highlights_update" on public.highlights
  for update to authenticated using (created_by = auth.uid());

create policy "highlights_delete" on public.highlights
  for delete to authenticated using (created_by = auth.uid());

-- ── Seed data ─────────────────────────────────────────────────
-- added_by is NULL for seeded library articles (shared content)
-- Temporarily allow inserts without added_by for seeding:
create policy "articles_seed" on public.articles
  for insert to anon using (true) with check (true);

insert into public.articles (title, authors, journal, year, abstract, topic, star_rating, case_ref) values

(
  'Sequential versus Simultaneous Lineup Administration: A Meta-Analytic Review of Eyewitness Identification Accuracy',
  'Wells, G. L., Steblay, N. M., & Dysart, J. E.',
  'Law and Human Behavior',
  2015,
  'This meta-analysis of 72 independent studies compares the diagnostic accuracy of sequential and simultaneous lineup procedures across laboratory and field settings. Sequential presentation reduced false identifications by 22% relative to simultaneous arrays, with only a modest reduction in correct identifications, with direct implications for suspect identification protocols used by the Dutch National Police.',
  'Eyewitness Testimony',
  5,
  'Zaak 2019-14'
),
(
  'Verbal and Non-Verbal Cues to Deception in Investigative Interviews: A Systematic Review of the Empirical Literature',
  'Vrij, A., Fisher, R. P., & Blank, H.',
  'Psychology, Crime & Law',
  2017,
  'A systematic review of 150 experimental studies examines whether CBCA criteria and behavioural cues reliably discriminate truthful from deceptive accounts in investigative interview settings. Average classification accuracy of 58% across studies raises significant concerns about the admissibility of SVA-based expert testimony in Dutch rechtbank proceedings.',
  'Statement Validity',
  4,
  'Zaak 2021-07'
),
(
  'The Cognitive Interview: Empirical Foundations, Implementation Fidelity, and Field Recommendations for Law Enforcement',
  'Fisher, R. P., Geiselman, R. E., & Milne, R.',
  'Journal of Investigative Psychology and Offender Profiling',
  2019,
  'This meta-analysis evaluates 65 field and controlled laboratory studies of the Cognitive Interview protocol. Results confirm a 47% increase in correct recall relative to standard structured formats. Implementation fidelity analysis revealed significant variance in technique adherence among Dutch Politie interviewers, indicating a need for structured and supervised refresher training programmes.',
  'Interrogation Methods',
  5,
  'Zaak 2022-11'
),
(
  'Predictive Validity of the HCR-20V3 for Violent Recidivism: A Five-Year Follow-Up Across Dutch TBS Clinics',
  'de Ruiter, C., Hildebrand, M., & Nijman, H. L. I.',
  'Legal and Criminological Psychology',
  2020,
  'A prospective longitudinal study tracked 289 patients discharged from forensic psychiatric institutions across six Dutch TBS clinics over 60 months. The HCR-20V3 showed acceptable predictive validity (AUC = .74) for violent reoffending. The Clinical and Risk Management subscales demonstrated superior accuracy relative to the Historical subscale over long follow-up intervals.',
  'Risk Assessment',
  4,
  'Zaak 2020-05'
),
(
  'Contextual Bias and Confirmation Effects in Forensic DNA and Fingerprint Analysis: Three Experimental Studies',
  'Dror, I. E., Kassin, S. M., & Kukucka, J.',
  'Law and Human Behavior',
  2013,
  'Three experiments demonstrate that extraneous case information about suspect guilt significantly biases forensic analysts'' interpretation of DNA mixture profiles and latent fingerprint evidence. Findings directly challenge objectivity assumptions underlying expert testimony and raise questions about blind verification practices in Dutch NFI casework and courtroom disclosure standards.',
  'Cognitive Bias',
  3,
  'Zaak 2023-02'
),
(
  'The NICHD Investigative Interview Protocol: Forensic Practice and Empirical Validity in Child Sexual Abuse Allegations',
  'Lamb, M. E., Orbach, Y., Hershkowitz, I., & Esplin, P. W.',
  'Psychology, Crime & Law',
  2018,
  'This study describes the empirical foundations and Dutch field implementation of the NICHD Investigative Interview Protocol. Analysis of 1,200 investigative child interviews conducted by Dutch Kinderpolitie officers found NICHD-trained interviewers elicited 63% more forensically relevant episodic detail than unstructured comparisons, with substantially fewer leading or suggestive prompts observed.',
  'Statement Validity',
  4,
  'Zaak 2021-09'
);

-- Remove the temporary anon seed policy after seeding
drop policy if exists "articles_seed" on public.articles;
