-- Official provider-hosted thumbnail links only; personal/noncommercial development.
-- No artwork copying, commercial license, other provider capabilities or public writes.
insert into public.data_sources(source_key,display_name,base_url,docs_url,terms_url,
  attribution_required,attribution_text,permission_status,commercial_use_status,allowed_capabilities,reviewed_at,permission_notes)
values('biggames_artwork','BIG Games','https://ps99.biggamesapi.io',
  'https://github.com/BIG-Games-LLC/ps99-public-api-docs/blob/master/legacy/README.md',
  'https://github.com/BIG-Games-LLC/ps99-public-api-docs/blob/master/TERMS.md',
  true,'Pet Simulator 99 artwork: BIG Games','approved','not_allowed',array['images'],now(),
  'Official API terms reviewed 2026-12-21: personal and noncommercial use with attribution. Project owner approved official API use for this noncommercial development preview. Scope limited to direct provider-hosted thumbnail links from documented Pets configuration; no image copying, bulk binary storage, commercial use, or unverified variants.');
