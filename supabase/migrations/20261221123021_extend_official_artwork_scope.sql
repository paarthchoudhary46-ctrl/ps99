-- Noncommercial, provider-hosted artwork links from documented public collections.
-- No binary copies, changed grants, additional data capabilities or commercial rights.
update public.data_sources
set permission_notes=permission_notes || ' Scope extended 2026-12-21 at owner request to exact item configuration/category and tier icon links for Eggs, Enchants, Potions, XP Potions, Charms, Booths, Hoverboards, Lootboxes, MiscItems, Fruits, Seeds, Ultimates and Boxes.',
reviewed_at=now()
where source_key='biggames_artwork' and permission_status='approved'
and commercial_use_status='not_allowed' and allowed_capabilities=array['images']::text[];
