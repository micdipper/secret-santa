-- Il parametro di una domanda (impegno / esigenza) non deve mai arrivare a chi risponde.
-- Prima i membri potevano leggerlo con una select su quiz_questions: ora la colonna non è più leggibile dal browser.
revoke select on public.quiz_questions from authenticated;
grant select (id, group_id, ordine, testo) on public.quiz_questions to authenticated;

-- Per l'editor dell'organizzatore: domande complete (parametro e testi delle 4 risposte), solo per lui.
create function public.get_quiz_editor(p_group_id uuid)
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not exists (select 1 from public.groups where id = p_group_id and organizer_id = (select auth.uid())) then
    raise exception 'Solo l''organizzatore può vedere il sondaggio completo.';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
             'parametro', q.parametro,
             'testo', q.testo,
             'risposte', (select jsonb_object_agg(a.punti::text, a.testo) from public.quiz_answers a where a.question_id = q.id)
           ) order by q.ordine)
    from public.quiz_questions q where q.group_id = p_group_id
  ), '[]'::jsonb);
end;
$$;
revoke execute on function public.get_quiz_editor(uuid) from public, anon;
grant execute on function public.get_quiz_editor(uuid) to authenticated;
