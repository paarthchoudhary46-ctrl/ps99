-- Historical checkpoint only. The original deployment is retained in private Supabase migration history.
-- New environments must provision the private pricing backend before this checkpoint.
do $$begin
 if to_regprocedure('ps99_internal.reprice()') is null then
   raise exception 'Install the private pricing backend first';
 end if;
end$$;
