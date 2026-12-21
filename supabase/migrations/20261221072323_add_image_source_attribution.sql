-- Phase 4: expose only the reviewed public source slug for a published image.
-- All existing image/source/parent RLS conditions and private review fields remain unchanged.
alter table public.item_images add column source_key text;
update public.item_images i set source_key = s.source_key
from public.data_sources s where s.id = i.source_id;
alter table public.item_images alter column source_key set not null;
alter table public.item_images add constraint item_images_source_key_matches_id
  foreign key (source_id, source_key) references public.data_sources (id, source_key)
  on delete restrict on update restrict;
grant select (source_key) on public.item_images to anon, authenticated;
comment on column public.item_images.source_key is 'Approved public source key for resolving credit; private source ID remains inaccessible.';
