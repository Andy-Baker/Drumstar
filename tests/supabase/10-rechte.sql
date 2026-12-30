-- Prüft Fassungen, Papierkorb-Regel und Zugriffsrechte (#127). Nur lokal ausführen. Erwartet: alles „zu“, Zahlen = Sollwert, „b sieht 0/0“, „anon ping 1/1“
do $$ declare a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); r text:=''; n int; v int;
begin
 insert into auth.users values(a,'a'),(b,'b'); set local role authenticated;
 perform set_config('request.jwt.claims',json_build_object('sub',a)::text,true);
 for i in 0..14 loop insert into public.items(kind,id,name,data,saved_at) values('pattern','p1','X',jsonb_build_object('i',i),i) on conflict(user_id,kind,id) do update set data=excluded.data,saved_at=excluded.saved_at; end loop;
 update public.items set data=data;
 select rev into n from public.items; select count(*) into v from public.item_versions; r:=r||'rev '||n||'/15 versions '||v||'/10; ';
 select min(rev) into n from public.item_versions; r:=r||'oldest '||n||'/5; ';
 begin delete from public.items; r:=r||'DELETE OFFEN; '; exception when insufficient_privilege then r:=r||'delete zu; '; end;
 begin insert into public.items(user_id,kind,id,data) values(b,'pattern','x','{}'); r:=r||'FREMD-INSERT OFFEN; '; exception when insufficient_privilege then r:=r||'fremd-insert zu; '; end;
 begin insert into storage.objects values('samples',b||'/x'); r:=r||'FREMD-UPLOAD OFFEN; '; exception when insufficient_privilege then r:=r||'fremd-upload zu; '; end;
 insert into storage.objects values('samples',a||'/x');
 delete from storage.objects; get diagnostics n=row_count; r:=r||'datei loeschen '||n||'/0; ';
 perform set_config('request.jwt.claims',json_build_object('sub',b)::text,true);
 select count(*) into n from public.items; select count(*) into v from public.item_versions; r:=r||'b sieht '||n||'/'||v||'; ';
 select count(*) into n from storage.objects; r:=r||'b dateien '||n||'; ';
 update public.items set name='h'; get diagnostics n=row_count; r:=r||'b aendert '||n||'; ';
 set local role anon; begin select count(*) into n from public.items; r:=r||'ANON OFFEN'; exception when insufficient_privilege then r:=r||'anon zu'; end;
 begin perform private.trash_purge(); r:=r||'; LEEREN OFFEN'; exception when insufficient_privilege then r:=r||'; leeren zu'; end;
 select public.ping() into n; r:=r||'; anon ping '||n||'/1';
 raise notice '%',r; end $$;
