-- ============================================================================
-- supabase-push.sql — NOTIFICAÇÕES (lembretes das despesas)
-- Correr uma vez no SQL Editor do Supabase. Cria a tabela onde cada telemóvel
-- regista a sua "morada" de notificações, uma linha por agenda a que tem acesso.
-- O envio diário (GitHub Actions) lê esta tabela com a chave service_role.
-- Resultado esperado: "Success. No rows returned".
-- ============================================================================
create table if not exists public.push_subs (
  espaco    text        not null,
  endpoint  text        not null,
  sub       jsonb       not null,                 -- a subscrição completa (endpoint + chaves)
  aparelho  text,                                 -- "iPhone · email", só para se perceber de quem é
  user_id   uuid        default auth.uid(),
  criado    timestamptz default now(),
  primary key (espaco, endpoint)
);
alter table public.push_subs enable row level security;

drop policy if exists "push ve"     on public.push_subs;
drop policy if exists "push cria"   on public.push_subs;
drop policy if exists "push muda"   on public.push_subs;
drop policy if exists "push apaga"  on public.push_subs;
create policy "push ve"    on public.push_subs for select to authenticated using (public.pode_usar(espaco));
create policy "push cria"  on public.push_subs for insert to authenticated with check (public.pode_usar(espaco));
create policy "push muda"  on public.push_subs for update to authenticated using (public.pode_usar(espaco)) with check (public.pode_usar(espaco));
create policy "push apaga" on public.push_subs for delete to authenticated using (public.pode_usar(espaco));
