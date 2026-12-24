-- Novo visual: programação do dia e forma de presentear (loja ou Pix).

-- Lista de { time, title, text, photo }. `photo` é uma chave de fotos do próprio site
-- (vista, cerimonia, salao, gramado ou vazio), nunca um endereço.
alter table public.weddings add column if not exists schedule jsonb not null default '[]'::jsonb;

update public.weddings set schedule = '[
  {"time": "15h", "title": "Chegada", "text": "Cheguem com calma. Há estacionamento no local.", "photo": "vista"},
  {"time": "16h", "title": "Cerimônia", "text": "No gramado, de frente para o lago.", "photo": "cerimonia"},
  {"time": "17h43", "title": "Pôr do sol", "text": "Boa hora para a foto da família.", "photo": ""},
  {"time": "Noite", "title": "Festa", "text": "No mesmo lugar, sem precisar pegar estrada.", "photo": "salao"}
]'::jsonb
where schedule = '[]'::jsonb;

-- Diz aos noivos se devem esperar uma entrega ou um Pix. Cotas sempre foram pagas por Pix.
alter table public.gift_reservations
  add column if not exists method text not null default 'store' check (method in ('store', 'pix'));
update public.gift_reservations r set method = 'pix'
from public.gifts g where g.id = r.gift_id and g.kind = 'quota';

-- O parâmetro novo muda a assinatura. A versão antiga sai para a API não encontrar duas.
-- p_method tem valor padrão, então quem chama com quatro parâmetros continua funcionando.
drop function if exists public.reserve_gift(text, uuid, integer, text);

create function public.reserve_gift(
  p_token text,
  p_gift uuid,
  p_quantity integer default 1,
  p_message text default '',
  p_method text default 'store')
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  fam families;
  g gifts;
  v_qty integer;
  v_limit integer;
  v_method text;
  v_id uuid;
begin
  select * into fam from families where length(p_token) >= 16 and access_token = p_token;
  if not found then
    raise exception 'Use o link do seu convite para escolher um presente.';
  end if;

  -- Trava o presente para dois convidados não escolherem a mesma coisa ao mesmo tempo.
  select * into g from gifts where id = p_gift and wedding_id = fam.wedding_id for update;
  if not found then
    raise exception 'Presente não encontrado.';
  end if;

  v_qty := case when g.kind = 'item' then 1 else greatest(1, coalesce(p_quantity, 1)) end;
  v_limit := case when g.kind = 'item' then 1 else g.quota_total end;
  v_method := case when g.kind = 'quota' or p_method = 'pix' then 'pix' else 'store' end;
  if g.taken + v_qty > v_limit then
    if g.kind = 'item' then
      raise exception 'Este presente já foi escolhido por outro convidado.';
    end if;
    raise exception 'Restam apenas % cota(s) deste presente.', greatest(v_limit - g.taken, 0);
  end if;

  insert into gift_reservations (gift_id, family_id, quantity, message, method)
  values (g.id, fam.id, v_qty, left(coalesce(p_message, ''), 500), v_method)
  returning id into v_id;

  insert into activity_log (wedding_id, kind, message) values (
    fam.wedding_id, 'gift',
    case when g.kind = 'quota' then fam.name || ' reservou ' || v_qty || ' cota(s) de ' || g.name || '.'
         when v_method = 'pix' then fam.name || ' escolheu o presente ' || g.name || ', por Pix.'
         else fam.name || ' escolheu o presente ' || g.name || '.' end);

  return jsonb_build_object('id', v_id, 'quantity', v_qty, 'method', v_method);
end
$$;

revoke execute on function public.reserve_gift(text, uuid, integer, text, text) from public;
grant execute on function public.reserve_gift(text, uuid, integer, text, text) to anon, authenticated;

-- O convite passa a dizer como cada presente foi escolhido.
create or replace function public.guest_invite(p_token text)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'family', jsonb_build_object(
      'name', f.name,
      'head_name', f.head_name,
      'is_wedding_party', f.is_wedding_party,
      'rsvp_note', f.rsvp_note,
      'responded_at', f.responded_at),
    'guests', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', g.id, 'name', g.name, 'age_group', g.age_group, 'rsvp_status', g.rsvp_status)
        order by g.position, g.created_at)
      from guests g where g.family_id = f.id), '[]'::jsonb),
    'party', case when f.is_wedding_party then (
      select jsonb_build_object(
        'message', p.message, 'dress_code', p.dress_code, 'arrival', p.arrival, 'rehearsal', p.rehearsal)
      from wedding_party_info p where p.wedding_id = f.wedding_id) end,
    'reservations', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', r.id, 'gift_id', r.gift_id, 'quantity', r.quantity, 'method', r.method)
        order by r.created_at)
      from gift_reservations r where r.family_id = f.id), '[]'::jsonb),
    'rsvp_deadline', w.rsvp_deadline)
  from families f join weddings w on w.id = f.wedding_id
  where length(p_token) >= 16 and f.access_token = p_token
$$;

-- A API do Supabase guarda a lista de funções; isto a faz reler agora.
notify pgrst, 'reload schema';
