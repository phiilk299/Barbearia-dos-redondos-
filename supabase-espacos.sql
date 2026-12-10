-- ============================================================================
-- AGENDAS SEPARADAS ("espaços") — correr uma vez no SQL Editor do Supabase.
-- Cada item passa a pertencer a um espaço. O que já existe fica no espaço
-- 'barbearia'. Um login pode ter acesso a um ou mais espaços (tabela membros);
-- quem não estiver na tabela vê só a barbearia. As regras de segurança
-- garantem que cada login só lê e escreve nos seus espaços.
-- ============================================================================

-- 1) a coluna do espaço (o que já lá está passa a ser da barbearia)
alter table public.itens add column if not exists espaco text not null default 'barbearia';
alter table public.itens drop constraint if exists itens_pkey;
alter table public.itens add primary key (espaco, colecao, id);
alter table public.itens replica identity full;   -- o tempo real precisa de saber o espaço nos apagados

-- 2) quem pode ver o quê
create table if not exists public.membros (
  user_id  uuid not null references auth.users (id) on delete cascade,
  espaco   text not null,
  nome     text,                                   -- o nome que aparece no cabeçalho dessa agenda
  primary key (user_id, espaco)
);
alter table public.membros enable row level security;
drop policy if exists "vejo os meus espacos" on public.membros;
create policy "vejo os meus espacos" on public.membros for select to authenticated using (user_id = auth.uid());

-- um login sem linha em membros pertence à barbearia
create or replace function public.pode_usar(e text) returns boolean
language sql stable security definer set search_path = public as $$
  select case
    when exists (select 1 from public.membros m where m.user_id = auth.uid())
      then exists (select 1 from public.membros m where m.user_id = auth.uid() and m.espaco = e)
    else e = 'barbearia'
  end
$$;

-- 3) regras: só o espaço de cada um
drop policy if exists "equipa le" on public.itens;
drop policy if exists "equipa cria" on public.itens;
drop policy if exists "equipa altera" on public.itens;
drop policy if exists "equipa apaga" on public.itens;
create policy "equipa le"     on public.itens for select to authenticated using (public.pode_usar(espaco));
create policy "equipa cria"   on public.itens for insert to authenticated with check (public.pode_usar(espaco));
create policy "equipa altera" on public.itens for update to authenticated using (public.pode_usar(espaco)) with check (public.pode_usar(espaco));
create policy "equipa apaga"  on public.itens for delete to authenticated using (public.pode_usar(espaco));

-- 4) O BRUNO: acesso à barbearia E à agenda pessoal dele.
--    Antes: criar o utilizador dele em Authentication → Users (Add user, Auto Confirm).
--    Depois: trocar o email abaixo pelo dele e correr.
insert into public.membros (user_id, espaco, nome)
select id, 'barbearia', 'Barbearia dos Redondos' from auth.users where email = 'EMAIL_DO_BRUNO'
on conflict (user_id, espaco) do nothing;
insert into public.membros (user_id, espaco, nome)
select id, 'bruno', 'Agenda do Bruno' from auth.users where email = 'EMAIL_DO_BRUNO'
on conflict (user_id, espaco) do update set nome = excluded.nome;
