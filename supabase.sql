-- ============================================================================
-- A TABELA DA AGENDA PARTILHADA — colar no SQL Editor do Supabase e correr.
-- Uma linha por item (barbeiro, cliente, serviço, marcação, produto...):
-- a app trata do resto. Só quem entrou com email e password lê e escreve.
-- ============================================================================
create table if not exists public.itens (
  espaco         text        not null default 'barbearia',   -- a agenda a que o item pertence
  colecao        text        not null,
  id             text        not null,
  dados          jsonb       not null,
  atualizado_em  timestamptz not null default now(),
  primary key (espaco, colecao, id)
);
alter table public.itens replica identity full;

-- a data de atualização renova-se sozinha
create or replace function public.itens_tocar() returns trigger language plpgsql as $$
begin new.atualizado_em = now(); return new; end $$;
drop trigger if exists itens_tocar on public.itens;
create trigger itens_tocar before update on public.itens for each row execute function public.itens_tocar();

-- segurança: só a equipa (utilizadores com sessão) pode ler e escrever
alter table public.itens enable row level security;
drop policy if exists "equipa le" on public.itens;
drop policy if exists "equipa cria" on public.itens;
drop policy if exists "equipa altera" on public.itens;
drop policy if exists "equipa apaga" on public.itens;
-- espaços: um login sem linha em membros pertence à barbearia; ver supabase-espacos.sql
create table if not exists public.membros (user_id uuid not null references auth.users (id) on delete cascade, espaco text not null, nome text, primary key (user_id, espaco));
alter table public.membros enable row level security;
drop policy if exists "vejo os meus espacos" on public.membros;
create policy "vejo os meus espacos" on public.membros for select to authenticated using (user_id = auth.uid());
create or replace function public.pode_usar(e text) returns boolean language sql stable security definer set search_path = public as $$
  select case when exists (select 1 from public.membros m where m.user_id = auth.uid())
    then exists (select 1 from public.membros m where m.user_id = auth.uid() and m.espaco = e) else e = 'barbearia' end $$;
create policy "equipa le"     on public.itens for select to authenticated using (public.pode_usar(espaco));
create policy "equipa cria"   on public.itens for insert to authenticated with check (public.pode_usar(espaco));
create policy "equipa altera" on public.itens for update to authenticated using (public.pode_usar(espaco)) with check (public.pode_usar(espaco));
create policy "equipa apaga"  on public.itens for delete to authenticated using (public.pode_usar(espaco));

-- tempo real: os telemóveis ficam à escuta desta tabela
alter publication supabase_realtime add table public.itens;
