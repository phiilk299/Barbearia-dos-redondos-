-- ============================================================================
-- A TABELA DA AGENDA PARTILHADA — colar no SQL Editor do Supabase e correr.
-- Uma linha por item (barbeiro, cliente, serviço, marcação, produto...):
-- a app trata do resto. Só quem entrou com email e password lê e escreve.
-- ============================================================================
create table if not exists public.itens (
  colecao        text        not null,
  id             text        not null,
  dados          jsonb       not null,
  atualizado_em  timestamptz not null default now(),
  primary key (colecao, id)
);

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
create policy "equipa le"     on public.itens for select to authenticated using (true);
create policy "equipa cria"   on public.itens for insert to authenticated with check (true);
create policy "equipa altera" on public.itens for update to authenticated using (true) with check (true);
create policy "equipa apaga"  on public.itens for delete to authenticated using (true);

-- tempo real: os telemóveis ficam à escuta desta tabela
alter publication supabase_realtime add table public.itens;
