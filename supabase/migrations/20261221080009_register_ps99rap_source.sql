-- Current API data only; project owner reports they asked the PS99RAP operator
-- and confirmed no concern about use. Public API docs request credit.
-- Do not interpret this as a license to copy images, resell data, backfill history
-- or redistribute other providers' data.
insert into public.data_sources(source_key,display_name,base_url,docs_url,terms_url,
  attribution_required,attribution_text,permission_status,commercial_use_status,allowed_capabilities,reviewed_at,permission_notes)
values('ps99rap','PS99RAP','https://ps99rap.com','https://dev.ps99rap.com/api','https://ps99rap.com/about',
  true,'RAP and supply data: PS99RAP (ps99rap.com)','approved','not_allowed',array['metadata','rap','supply'],now(),
  'Project owner reported asking the PS99RAP operator and stated they were comfortable using the API (2026-12-21). This review relies on that representation and the public API attribution requirement. Development-only current item metadata, RAP and pet supply; no commercial use, artwork, or history backfill.');
