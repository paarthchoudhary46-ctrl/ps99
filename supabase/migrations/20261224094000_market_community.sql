-- Exact BIG Games collection configName, variant and category matches. Links only.
insert into public.item_images(variant_id,source_id,source_key,asset_id,image_url,permission_status,permission_evidence,is_published,reviewed_at,published_at)
select v.id,s.id,s.source_key,x.asset,'https://ps99.biggamesapi.io/image/'||x.asset,'approved','BIG Games collection '||x.cat||', exact configName and variant icon, direct noncommercial link, 24 Dec 2026',true,now(),now()
from (values
(1615,'16039331991','Normal Shovel','MiscItems','base'),
(3942,'18972217122','Lucky Dice III V2','MiscItems','base'),
(894,'16756918013','Quest Medal','MiscItems','base'),
(6895,'16028878380','Sapphire Fishing Rod','MiscItems','base'),
(1386,'18123783587','Angel Feather','MiscItems','base'),
(2877,'17296979284','Epic Glitch Core','MiscItems','base'),
(1166,'136459497125622','Helium-3 Gem','MiscItems','base'),
(7499,'133678056932154','Valentines Bee','Pets','golden'),
(2235,'136715267522591','Valentines Bee','Pets','normal'),
(6357,'16028879272','Amethyst Fishing Rod','MiscItems','base'),
(12486,'112145437809738','ChristmasRng Ingredient Z4','MiscItems','base'),
(12487,'140157225682946','ChristmasRng Ingredient Z5','MiscItems','base'),
(12661,'104790531635237','Huge Chroma Doodle Axolotl','Pets','normal'),
(191,'18313092388','Mr Krabs','Pets','normal'),
(5471,'14968242511','Frost Dragon','Pets','golden'),
(1114,'14968242615','Frost Dragon','Pets','normal'),
(7596,'17296978675','Legendary Glitch Core','MiscItems','base'),
(474,'72336666116568','Gifts Cape','MiscItems','base'),
(11536,'110049505150118','Huge Pinata Monkey','Pets','golden'),
(4749,'76635968525988','Huge Pinata Monkey','Pets','normal'),
(8432,'16471602555','Tech Cowboy Dog','Pets','golden'),
(2770,'16471602487','Tech Cowboy Dog','Pets','normal'),
(7290,'14968242686','Astral Axolotl','Pets','golden'),
(1787,'14968242856','Astral Axolotl','Pets','normal'),
(4659,'133728363090753','Hatch War Lollipop','MiscItems','base'),
(640,'131990094481938','Sturdy Axe','MiscItems','base'),
(3827,'14976381547','Huge Chroma Lucki','Pets','normal'),
(3543,'82974224216690','Spring Egg Token','MiscItems','base'),
(456,'122289419887478','Doodle Pad','MiscItems','base'),
(1099,'18972217224','Fire Dice V2','MiscItems','base'),
(1594,'76636478428123','Lucky Dice V3','MiscItems','base'),
(2627,'16039332265','Sapphire Shovel','MiscItems','base'),
(8511,'96668834913455','Medium Fantasy Present','Lootboxes','base'),
(11635,'91527484060267','MysteryStore Decor Epic 1','MiscItems','base'),
(1248,'117114420699088','Pixel Burger','MiscItems','base'),
(18051,'111005961420330','ChristmasRng Festive Dragon Ornament','MiscItems','base'),
(3934,'134782006786438','Locked Hype Egg 3','Lootboxes','base'),
(1091,'134564960334253','Essence Fuel','MiscItems','base'),
(3238,'18883667147','Lucky Dice II V2','MiscItems','base'),
(1853,'16039332703','Emerald Shovel','MiscItems','base'),
(5353,'76082507412985','Valentines Angelus','Pets','normal'),
(7606,'70866516542916','Mega Lucky Dice II V3','MiscItems','base'),
(6548,'99732074426475','Shadow Dragon','Pets','golden'),
(1691,'76560882581258','Shadow Dragon','Pets','normal'),
(358,'100774712258156','Santa Hat','MiscItems','base'),
(15787,'103926492701156','Huge Valentines Axolotl','Pets','golden'),
(9552,'92646115385136','Huge Valentines Axolotl','Pets','normal'),
(4810,'96113380411000','MysteryStore Box 2','Lootboxes','base'),
(2266,'78678040876122','Breakables Cape','MiscItems','base'),
(3760,'14968301773','Pinata Cat','Pets','golden'),
(575,'14968301921','Pinata Cat','Pets','normal'),
(883,'127952814319100','Present Bow','MiscItems','base'),
(6660,'73082427464546','Lucky Gargantuan Key','MiscItems','base'),
(1370,'15555104581','Watering Can','MiscItems','base'),
(959,'77542469799258','Slime Token','MiscItems','base'),
(370,'15278596130','Slingshot','MiscItems','base'),
(4804,'18883666982','Mega Lucky Dice V2','MiscItems','base'),
(2857,'80678728840926','Deep Chest Token','MiscItems','base'),
(2822,'16039333077','Bluesteel Shovel','MiscItems','base'),
(15131,'95803208273817','MysteryStore Decor Mythical 1','MiscItems','base'),
(2523,'99408821135785','Hunt Easter Egg','MiscItems','base'),
(7500,'70385382173968','Valentines Owl','Pets','golden'),
(2237,'122568617432041','Valentines Owl','Pets','normal'),
(1372,'114538997212090','Weight Plate','MiscItems','base'),
(9551,'74709418271997','Huge Valentines Angelus','Pets','normal'),
(6358,'128459619034531','Backrooms Crayon Key','MiscItems','base'),
(8349,'14976516168','Huge Pinata Cat','Pets','golden'),
(2481,'14976516399','Huge Pinata Cat','Pets','normal'),
(11601,'120014102595729','Titanic Cowboy Dog','Pets','golden'),
(5321,'119836021501017','Titanic Cowboy Dog','Pets','normal'),
(4817,'110248203105951','MysteryStore Box 9','Lootboxes','base'),
(401,'128262661130871','Witch Hat','MiscItems','base'),
(2027,'18972217122','Lucky Dice III','MiscItems','base'),
(15042,'137438942175142','ChristmasRng Rudolph Ornament','MiscItems','base'),
(5395,'99804275060791','Farming Sprinkler 3','MiscItems','base'),
(2262,'122581243194494','Blood Moon Gift','Lootboxes','base'),
(560,'99110456640321','Marble Key','MiscItems','base'),
(359,'83040683228474','Santa Key','MiscItems','base'),
(1105,'82555415028498','Flannel Gift','Lootboxes','base'),
(11437,'126994914192092','Deep Backrooms Crayon Key','MiscItems','base'),
(2545,'18883666982','Mega Lucky Dice','MiscItems','base'),
(6356,'16028879358','Advanced Fishing Rod','MiscItems','base'),
(3580,'80016575197859','Valentines Heart','MiscItems','base'),
(2230,'74134752681253','Turkey Feather','MiscItems','base'),
(812,'16047269848','Index Token','MiscItems','base'),
(7508,'105807127077254','Haunted Backrooms Key','MiscItems','base'),
(1098,'129519397114052','Fiesta Candy','MiscItems','base'),
(2309,'80008894740757','Dark Matter Gem','MiscItems','base'),
(9553,'79026289241532','Huge Valentines Dominus','Pets','normal'),
(429,'15000809142','Castle Key','MiscItems','base'),
(6674,'16028878591','Platinum Fishing Rod','MiscItems','base'),
(553,'18883667411','Lucky Dice','MiscItems','base'),
(11496,'14976479062','Huge Dominus Lucki','Pets','golden'),
(4690,'14976479237','Huge Dominus Lucki','Pets','normal'),
(142,'15246142163','Snorkel','MiscItems','base'),
(4816,'140423242301918','MysteryStore Box 8','Lootboxes','base'),
(10334,'104261672235988','X-Large Fantasy Present','Lootboxes','base'),
(1100,'73812207733180','Fire Dice V3','MiscItems','base'),
(8431,'16471602758','Tech Cowboy Cat','Pets','golden'),
(2769,'16471602645','Tech Cowboy Cat','Pets','normal'),
(1065,'94175128426596','Digging Cape','MiscItems','base'),
(70,'76011406806769','Boat 2','MiscItems','base'),
(1468,'16039332097','Flimsy Shovel','MiscItems','base'),
(12485,'97845072917942','ChristmasRng Ingredient Z3','MiscItems','base'),
(2569,'81952190742325','Pet Games Token','MiscItems','base'),
(6343,'82298514528405','Tower Rebirth Token','MiscItems','base'),
(3240,'125215562870875','Lucky Easter Egg','MiscItems','base'),
(1075,'96668323174200','Doodle Token','MiscItems','base'),
(3954,'114415394611739','Master Skill Cape','MiscItems','base'),
(1083,'115046183678435','Economy Cape','MiscItems','base'),
(471,'94409019683767','Fruit Cape','MiscItems','base'),
(13535,'115215514834976','MysteryStore Decor Exotic 1','MiscItems','base'),
(15132,'94270661386117','MysteryStore Decor Superior 1','MiscItems','base'),
(545,'107232990524074','Locker Key','MiscItems','base'),
(1230,'110195103686100','Muscle Helix','MiscItems','base'),
(1625,'98658891834395','Pet Game Card','MiscItems','base'),
(3947,'91922498915899','Lucky Titanic Key','MiscItems','base'),
(4814,'79462253014289','MysteryStore Box 6','Lootboxes','base'),
(5355,'130758694104529','Valentines Dominus','Pets','normal'),
(8350,'103050845257538','Huge Pinata Dog','Pets','golden'),
(2482,'110623016971212','Huge Pinata Dog','Pets','normal'),
(2830,'118636593663204','Chest Hunt Token','MiscItems','base'),
(2256,'16039332930','Amethyst Shovel','MiscItems','base'),
(1459,'136323422523839','Enchants Cape','MiscItems','base'),
(450,'18123783467','Demon Horn','MiscItems','base'),
(1249,'120094087159199','Pixel Carrot','MiscItems','base'),
(10332,'76493272243692','Ultra Lucky Gingerbread','MiscItems','base'),
(157,'76123751036732','Dumbbell','MiscItems','base'),
(6278,'131125982375199','Snow Globe Ornament','MiscItems','base'),
(72,'101858146467837','Boat 4','MiscItems','base'),
(4812,'131429495740345','MysteryStore Box 4','Lootboxes','base'),
(276,'94868981819101','Eggs Cape','MiscItems','base'),
(1250,'88711965728566','Pixel Cookie','MiscItems','base'),
(1305,'16039332182','Sharp Shovel','MiscItems','base'),
(2868,'98626019108063','Eclipse Onyx Gem','MiscItems','base'),
(69,'117656406529067','Boat 1','MiscItems','base'),
(3674,'14968361944','Cowboy Dog','Pets','golden'),
(442,'14968362070','Cowboy Dog','Pets','normal'),
(1263,'94807953344008','Potions Cape','MiscItems','base'),
(15822,'130729535333655','MysteryStore Decor Legendary 1','MiscItems','base'),
(345,'122726992963192','Pets Cape','MiscItems','base'),
(2236,'14968357373','Valentines Cat','Pets','normal'),
(1610,'14968240950','Nature Dragon','Pets','normal'),
(1626,'15000808506','Pet Signature','MiscItems','base'),
(1557,'18313092725','Huge Mr Krabs','Pets','normal'),
(591,'16039332500','Pro Shovel','MiscItems','base'),
(6576,'71573157117326','HalloweenGamesShard2','MiscItems','base'),
(1395,'17372987603','Backrooms Key','MiscItems','base'),
(1763,'100825931688001','Ultra Pet Net','MiscItems','base'),
(11618,'129518008885595','Valentines Axolotl','Pets','golden'),
(5354,'82287408719437','Valentines Axolotl','Pets','normal'),
(4809,'117963938011955','MysteryStore Box 1','Lootboxes','base'),
(2750,'88428852023164','Space Mine Gift','Lootboxes','base'),
(5360,'16028878115','Wooden Fishing Rod','MiscItems','base'),
(6665,'17296978562','Mythical Glitch Core','MiscItems','base'),
(5765,'96732862229830','Pixel Upgrade Token','MiscItems','base'),
(9502,'86400756511805','Valentines Sloth','Pets','golden'),
(3581,'126268185920724','Valentines Sloth','Pets','normal'),
(374,'82444457148431','Stone Axe','MiscItems','base'),
(1605,'104533819637564','Midnight Gift','Lootboxes','base'),
(326,'134446493475392','Keys Cape','MiscItems','base'),
(3945,'107058871267889','Lucky Raid Orb V2','MiscItems','base'),
(1366,'103039910052534','Upgrade Card','MiscItems','base'),
(2268,'98102744263092','Bucket O'' Paint','MiscItems','base'),
(373,'139595350898385','Snowflake','MiscItems','base'),
(257,'121838700496664','Clover V2','MiscItems','base'),
(2436,'94114179725773','Huge Cowboy Dog','Pets','normal'),
(7213,'133459577246192','Superior Chests Cape','MiscItems','base'),
(11548,'14976531847','Huge Rainbow Slime','Pets','golden'),
(4762,'14976531943','Huge Rainbow Slime','Pets','normal'),
(1232,'86378816828132','Nebulite Gem','MiscItems','base'),
(18196,'78912490096414','ChristmasRng Frosted Axolotl Ornament','MiscItems','base'),
(3590,'17296978822','Basic Glitch Core','MiscItems','base'),
(6342,'103699563240148','Tower Raffle Ticket','MiscItems','base'),
(7259,'125880111020475','2026 Anniversary Gift','Lootboxes','base'),
(1410,'120760084851780','Card Shop Key','MiscItems','base'),
(9267,'111005961420330','Festive Dragon Ornament','MiscItems','base'),
(7207,'121059260676046','Starlight Quartz Gem','MiscItems','base'),
(4811,'112590440211642','MysteryStore Box 3','Lootboxes','base'),
(8441,'14968356962','Valentines Bear','Pets','golden'),
(2790,'14968357106','Valentines Bear','Pets','normal'),
(13534,'97100658078700','MysteryStore Decor Divine 1','MiscItems','base'),
(5623,'79819458470257','Huge Chroma Phoenix','Pets','normal'),
(5596,'71573157117326','HalloweenGamesShard','MiscItems','base'),
(15128,'15282013087','Huge Chroma Lucky Block Mimic','Pets','normal'),
(286,'18972217224','Fire Dice','MiscItems','base'),
(12484,'125573084456847','ChristmasRng Ingredient Z2','MiscItems','base'),
(2030,'107058871267889','Lucky Raid Orb','MiscItems','base'),
(4369,'16028878295','Super Fishing Rod','MiscItems','base'),
(3943,'82130590127992','Lucky Dice III V3','MiscItems','base'),
(4803,'18883666783','Mega Lucky Dice II','MiscItems','base'),
(185,'88653140383342','Iron Axe','MiscItems','base'),
(12672,'77649923904008','MysteryStore Decor Basic 1','MiscItems','base'),
(4107,'105083879250284','Secret Easter Egg','MiscItems','base'),
(13497,'77123412302383','Huge Valentines Bear','Pets','golden'),
(6650,'140051319290107','Huge Valentines Bear','Pets','normal'),
(5731,'16290990548','Huge Valentines Cat','Pets','normal'),
(5393,'117619087117505','Farming Sprinkler 1','MiscItems','base'),
(5338,'77166999720521','Titanic Pinata Cat','Pets','normal'),
(5304,'16028878219','Sturdy Fishing Rod','MiscItems','base'),
(8514,'97209544403492','Mystery Lucky Raid Key','MiscItems','base'),
(3641,'135856815241766','Giant Candy Chest','MiscItems','base'),
(15821,'108993369198498','MysteryStore Decor Celestial 1','MiscItems','base'),
(1593,'18883667411','Lucky Dice V2','MiscItems','base'),
(558,'128253516406089','Maple Leaf','MiscItems','base'),
(1741,'115392064704308','Star Ruby Gem','MiscItems','base'),
(1103,'74451097864801','Fishing Cape','MiscItems','base'),
(10289,'113679482005178','Super Lucky Gingerbread','MiscItems','base'),
(2833,'77433814050482','ChristmasRng Key','MiscItems','base'),
(10342,'78912490096414','Frosted Axolotl Ornament','MiscItems','base'),
(5371,'138147678113813','Boost Exchange Cape','MiscItems','base'),
(74,'105592631081706','Boat 6','MiscItems','base'),
(659,'127504061331887','Wooden Axe','MiscItems','base'),
(5420,'111890672303206','Chroma Tiger','Pets','golden'),
(1042,'134096226963252','Chroma Tiger','Pets','normal'),
(1780,'107092190022246','Adoption Token','MiscItems','base'),
(5394,'139811459269601','Farming Sprinkler 2','MiscItems','base'),
(7242,'14976657520','Titanic Pink Balloon','Pets','normal'),
(7605,'18883666783','Mega Lucky Dice II V2','MiscItems','base'),
(7595,'134076816804742','Large Fantasy Present','Lootboxes','base'),
(4815,'87644183515118','MysteryStore Box 7','Lootboxes','base'),
(1252,'76512518216985','Pixel Potato','MiscItems','base'),
(3761,'14968302075','Pinata Dog','Pets','golden'),
(576,'14968302180','Pinata Dog','Pets','normal'),
(73,'138561265608995','Boat 5','MiscItems','base'),
(3352,'137438942175142','Rudolph Ornament','MiscItems','base'),
(9249,'16234782048','Titanic Valentines Cat','Pets','normal'),
(7301,'86607954856885','Chroma Phoenix','Pets','golden'),
(1810,'124413442059322','Chroma Phoenix','Pets','normal'),
(18197,'129823962780815','ChristmasRng Gingerbread Cat Ornament','MiscItems','base'),
(1082,'103859738720586','Easter Token','MiscItems','base'),
(6289,'129682687691555','Supercomputer Radio','MiscItems','base'),
(4433,'17440887836','Deep Backrooms Key','MiscItems','base'),
(7467,'78776351852605','Shadow Panther','Pets','golden'),
(2123,'83125750718076','Shadow Panther','Pets','normal'),
(579,'97208731808454','Pixel Corn','MiscItems','base'),
(17320,'14976432733','Huge Firefighter Dalmation','Pets','golden'),
(12665,'14976432950','Huge Firefighter Dalmation','Pets','normal'),
(11636,'121135841821488','MysteryStore Decor Rare 1','MiscItems','base'),
(6527,'14968302270','Pinata Monkey','Pets','golden'),
(1629,'14968302449','Pinata Monkey','Pets','normal'),
(2533,'137783546011560','Locked Hype Egg','Lootboxes','base'),
(2576,'16028878776','Pro Fishing Rod','MiscItems','base'),
(8167,'72303448407582','Small Fantasy Present','Lootboxes','base'),
(1926,'117401032890547','Hatch War Wand','MiscItems','base'),
(1607,'72751011008358','Moonstone Gem','MiscItems','base'),
(2572,'16039332375','Platinum Shovel','MiscItems','base'),
(16870,'131125982375199','ChristmasRng Snow Globe Ornament','MiscItems','base'),
(1007,'94326920206595','Advanced Axe','MiscItems','base'),
(1349,'139249160527957','Sunstone Gem','MiscItems','base'),
(1341,'130211874742757','Squishy Gift','Lootboxes','base'),
(11619,'100856494247409','Valentines Unicorn','Pets','golden'),
(5357,'71712994105333','Valentines Unicorn','Pets','normal'),
(77,'121838700496664','Clover','MiscItems','base'),
(5392,'16028879073','Emerald Fishing Rod','MiscItems','base'),
(134,'125353906643743','Pet Net','MiscItems','base'),
(3078,'82320386530923','Hellfire Crystal','MiscItems','base'),
(71,'129105245106525','Boat 3','MiscItems','base'),
(17339,'113009280752079','Titanic Valentines Axolotl','Pets','golden'),
(13421,'123399141850216','Titanic Valentines Axolotl','Pets','normal'),
(1592,'18883667147','Lucky Dice II','MiscItems','base'),
(3656,'14968175100','Arctic Fox','Pets','golden'),
(414,'14968175223','Arctic Fox','Pets','normal'),
(1113,'18638998463','Fossil Token','MiscItems','base'),
(4813,'79496497119984','MysteryStore Box 5','Lootboxes','base'),
(3239,'140711769692366','Lucky Dice II V3','MiscItems','base'),
(10352,'129823962780815','Gingerbread Cat Ornament','MiscItems','base'),
(4805,'118273107497156','Mega Lucky Dice V3','MiscItems','base'),
(15788,'102569440945030','Huge Valentines Unicorn','Pets','golden'),
(9554,'87559926254835','Huge Valentines Unicorn','Pets','normal'),
(3101,'109938539345401','Huge Chroma Swan','Pets','normal'),
(290,'139314016282209','Fuse Cape','MiscItems','base'),
(2210,'104367665527068','Sunflower Gift','Lootboxes','base'),
(3944,'79656981154011','Lucky Gingerbread','MiscItems','base'),
(3348,'17296979040','Rare Glitch Core','MiscItems','base'),
(77232,'124930670783005','Huge Jolly Husky','Pets','normal')
) x(id,asset,n,cat,k) join public.item_variants v on v.id=x.id and v.variant_key=x.k join public.items i on i.id=v.item_id and i.display_name=x.n and i.game_category=x.cat
join public.data_sources s on s.source_key='biggames_artwork' and s.permission_status='approved' and 'images'=any(s.allowed_capabilities)
where v.is_published and i.is_published and not exists(select from public.item_images where variant_id=v.id);
create table ps99_internal.pulse_cache(id boolean primary key default true check(id),body jsonb);
alter table ps99_internal.pulse_cache enable row level security;
revoke all on ps99_internal.pulse_cache from public,anon,authenticated,service_role;
create function ps99_internal.update_pulse() returns void language plpgsql security definer set search_path='' as $$
declare last_at timestamptz; prev_at timestamptz;
begin
select max(fetched_at) into last_at from public.market_latest where metric='rap' and source_key='ps99rap' and is_published;
select max(observed_at) into prev_at from public.rap_history where source_key='ps99rap' and is_published and observed_at<date_trunc('day',last_at,'UTC');
with matches as materialized (
 select v.id,i.slug,i.display_name as name,v.variant_key as variant,m.value::text price,h.value::text base,(m.value-h.value)/h.value delta
 from public.market_latest m join public.rap_history h on h.variant_id=m.variant_id and h.source_id=m.source_id and h.observed_at=prev_at
 join public.item_variants v on v.id=m.variant_id join public.items i on i.id=v.item_id
 join public.import_runs a on a.id=m.import_run_id and a.status='succeeded' join public.import_runs b on b.id=h.import_run_id and b.status='succeeded'
 where m.source_key='ps99rap' and m.metric='rap' and m.fetched_at=last_at and m.value>0 and h.value>0 and h.is_published and m.is_published and v.is_active and i.is_active and v.is_published and i.is_published
), leaders as ((select * from matches where delta>0 order by delta desc,id limit 12) union all (select * from matches where delta<0 order by delta,id limit 12))
insert into ps99_internal.pulse_cache(body) select jsonb_build_object('latest',last_at,'prior',prev_at,'total',count(*),'up',count(*) filter(where delta>0),'down',count(*) filter(where delta<0),'rows',coalesce((select jsonb_agg(to_jsonb(l)-'delta' order by delta desc,id) from leaders l),'[]')) from matches
on conflict(id) do update set body=excluded.body;
end$$;
create function public.live_market_pulse() returns jsonb language sql stable security definer set search_path='' as $$
 select body from ps99_internal.pulse_cache where exists(select from public.data_sources where source_key='ps99rap' and permission_status='approved' and allowed_capabilities @> array['rap','history'])
$$;
revoke all on function ps99_internal.update_pulse(),public.live_market_pulse() from public,anon,authenticated,service_role;
grant execute on function public.live_market_pulse() to anon,authenticated;
select ps99_internal.update_pulse();
select cron.schedule('ps99-dev-pulse','20 */4 * * *','select ps99_internal.update_pulse()');
create table ps99_internal.public_traders(member uuid primary key references auth.users on delete cascade,token uuid unique not null default gen_random_uuid());
create table ps99_internal.draw_entries(event bigint references ps99_internal.events on delete cascade,member uuid references auth.users on delete cascade,entered timestamptz default now(),primary key(event,member));
alter table ps99_internal.public_traders enable row level security;
alter table ps99_internal.draw_entries enable row level security;
revoke all on ps99_internal.public_traders,ps99_internal.draw_entries from public,anon,authenticated,service_role;
alter table ps99_internal.events add column automatic boolean not null default false,add column drawn timestamptz,add column winner uuid references auth.users on delete set null;
create function public.my_trader_page(enabled boolean default null) returns uuid language plpgsql security definer set search_path='' as $$
declare u uuid:=ps99_internal.trader();
begin
 if u is null then raise insufficient_privilege;end if;
 if enabled then insert into ps99_internal.public_traders(member) values(u) on conflict do nothing;
 elsif not enabled then delete from ps99_internal.public_traders where member=u;end if;
 return (select token from ps99_internal.public_traders where member=u);
end$$;
create function public.trader_page(profile uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('alias','Trader_'||left(t.token::text,8),
 'positive',(select count(*) from ps99_internal.trader_feedback where peer=t.member and positive),
 'negative',(select count(*) from ps99_internal.trader_feedback where peer=t.member and not positive),
 'ads',coalesce((select jsonb_agg(x) from (select id::text,description,created_at+interval '24 hours' expires from ps99_internal.trade_offers where owner_id=t.member and state='open' and created_at>now()-interval '24 hours' order by id desc limit 3)x),'[]'))
 from ps99_internal.public_traders t where t.token=profile and not ps99_internal.restricted(t.member) and not ps99_internal.blocked(auth.uid(),t.member)
$$;
CREATE OR REPLACE FUNCTION public.trader_cards(p_ids bigint[], p_inbox boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare u uuid:=ps99_internal.trader(); k bigint; v uuid; result jsonb:='{}'; info jsonb;
begin
 if u is null or cardinality(p_ids)>8 or p_ids is null then return result;end if;
 foreach k in array p_ids loop
 v:=ps99_internal.trade_peer(u,k,p_inbox);
 if v is null then continue;end if;
 select ps99_internal.display_card(v,p.show_name,p.show_avatar) into info from ps99_internal.trader_preferences p where member=v;
 result:=result||jsonb_build_object(k,coalesce(info,'{}')||jsonb_build_object(
 'profile',(select token from ps99_internal.public_traders where member=v),'positive',(select count(*) from ps99_internal.trader_feedback where peer=v and positive),
 'negative',(select count(*) from ps99_internal.trader_feedback where peer=v and not positive),
 'rating',(select positive from ps99_internal.trader_feedback where member=u and peer=v),
 'reported',exists(select from ps99_internal.trader_reports where member=u and inbox=p_inbox and item=k)));
 end loop;
 return result;
end $function$
;
create function public.enter_draw(p_event bigint,p_join boolean) returns boolean language plpgsql security definer set search_path='' as $$
declare u uuid:=ps99_internal.trader();
begin
 if u is null or p_join is null then raise insufficient_privilege;end if;
 perform from ps99_internal.events where id=p_event and active and automatic and ends>clock_timestamp() and drawn is null for update;
 if not found then return false;end if;
 if p_join then
 if ps99_internal.restricted(u) or ps99_internal.rank_of(u)<>'user' then return false;end if;
 insert into ps99_internal.draw_entries(event,member) values(p_event,u) on conflict do nothing;
 else delete from ps99_internal.draw_entries where event=p_event and member=u;end if;
 return true;
end$$;
create function ps99_internal.finish_draws() returns void language plpgsql security definer set search_path='' as $$
declare k bigint;w uuid;
begin
 for k in select id from ps99_internal.events where active and automatic and drawn is null and ends<=now() order by ends limit 25 for update skip locked loop
 select e.member into w from ps99_internal.draw_entries e where event=k and not ps99_internal.restricted(e.member) and ps99_internal.rank_of(e.member)='user' and exists(select from auth.identities where user_id=e.member and provider='discord') order by gen_random_uuid() limit 1;
 update ps99_internal.events set winner=w,drawn=now(),active=false where id=k;
 insert into ps99_internal.staff_log(action,subject,detail) values('giveaway draw',k::text,case when w is null then 'No eligible entries' else 'Winner selected' end);
 end loop;
end$$;
create function public.giveaway_list() returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(x),'[]') from (select id::text,title,body,ends,automatic,drawn,active,
 exists(select from ps99_internal.draw_entries e where event=g.id and member=auth.uid()) entered,
 coalesce(winner=auth.uid(),false) won,winner is not null selected,
 (select count(*) from ps99_internal.draw_entries where event=g.id) entries
 from ps99_internal.events g where (active and (ends>now() or automatic)) or drawn>now()-interval '30 days' order by active desc,ends desc limit 50)x
$$;
revoke all on function public.giveaway_list(),public.my_trader_page(boolean),public.trader_page(uuid),public.enter_draw(bigint,boolean),ps99_internal.finish_draws() from public,anon,authenticated,service_role;
grant execute on function public.giveaway_list(),public.trader_page(uuid) to anon,authenticated;
grant execute on function public.enter_draw(bigint,boolean),public.my_trader_page(boolean) to authenticated;
select cron.schedule('ps99-dev-giveaways','* * * * *','select ps99_internal.finish_draws()');
CREATE OR REPLACE FUNCTION public.staff_console(op text, p jsonb DEFAULT '{}'::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare u uuid:=ps99_internal.trader(); lvl text; v uuid; target text; k bigint:=(p->>'id')::bigint; a text:=p->>'action'; msg text:=btrim(coalesce(p->>'text','')); q text:=lower(left(coalesce(p->>'q',''),80)); skip int:=least(10000,greatest(0,(p->>'page')::int))*20; res jsonb; rec ps99_internal.trader_reports; src bigint; z bigint; keyname text; cat text; nm text:=btrim(p->>'name'); link text:=nullif(p->>'video',''); ref bigint:=(p->>'ticket')::bigint;
begin
if u is null or op is null or length(p::text)>8000 then raise insufficient_privilege;end if;
if op not in ('users','staff','overview','ads','history','penalties','tickets','mine','catalogue','settings','events','logs') then perform pg_advisory_xact_lock(8421001);end if;
lvl:=ps99_internal.rank_of(u);
if lvl='user' and op not in ('mine','evidence','appeal','my_penalties') then raise insufficient_privilege;end if;
if op in ('users','staff','role','catalogue','history','value','add','edit','events','event','end','settings','configure','logs','transfer') and lvl not in ('admin','owner') then raise insufficient_privilege;end if;
if op='overview' then
return jsonb_build_object('Users',(select count(*) from auth.users where deleted_at is null),'Active now',(select count(*) from ps99_internal.presence where seen>now()-interval '5 minutes'),'New today',(select count(*) from auth.users where created_at>=date_trunc('day',now() at time zone 'Asia/Kolkata') at time zone 'Asia/Kolkata'),'Open reports',(select count(*) from ps99_internal.trader_reports where outcome='open'),'Live ads',(select count(*) from ps99_internal.trade_offers where state='open' and created_at>now()-interval '24 hours'),'Appeals',(select count(*) from ps99_internal.penalties where appeal is not null and decision is null));
elsif op in ('users','staff') then
select jsonb_agg(x) into res from (select b.id,b.created_at joined,b.last_sign_in_at login,d.provider_id discord,d.identity_data->>'name' username,d.identity_data->>'full_name' display,ps99_internal.display_card(b.id,false,true)->>'avatar' avatar,ps99_internal.rank_of(b.id) role,h.seen,h.seen>now()-interval '5 minutes' online,
(select count(*) from ps99_internal.trade_offers where owner_id=b.id) ads,(select count(*) from ps99_internal.trader_reports where peer=b.id) reports,(select count(*) from ps99_internal.trader_feedback where peer=b.id and positive) positive,(select count(*) from ps99_internal.trader_feedback where peer=b.id and not positive) negative,ps99_internal.restricted(b.id) banned
from auth.users b left join auth.identities d on d.user_id=b.id and d.provider='discord' left join ps99_internal.presence h on h.member=b.id
where b.deleted_at is null and (op='users' or ps99_internal.rank_of(b.id)<>'user') and strpos(lower(concat_ws(' ',d.provider_id,d.identity_data->>'name',d.identity_data->>'full_name',b.id)),q)>0 order by b.created_at desc,b.id limit 21 offset skip)x;
elsif op='logs' then
select jsonb_agg(x) into res from (select l.*,i.identity_data->>'name' staff from ps99_internal.staff_log l left join auth.identities i on l.actor=i.user_id and i.provider='discord' order by l.id desc limit 21 offset skip)x;
elsif op in ('tickets','mine') then
select jsonb_agg(x) into res from (select t.case_id::text id,t.created,t.outcome,t.reason,t.stage,t.revision,t.item::text item,t.inbox,
case when op='tickets' and t.member<>u and t.peer<>u then t.peer end subject,
case when op='tickets' then 'Trader_'||left(t.peer::text,8) end trader,
case when op='tickets' then t.assigned=u end claimed,t.assigned is not null assigned,
case when t.inbox then r.ad else t.item end as ad,
(select jsonb_agg(y order by y.created) from (select kind,body,video,created from ps99_internal.ticket_posts where ticket=t.case_id and (kind<>'note' or op='tickets') order by id desc limit 50)y) posts,
(select jsonb_agg(name) from storage.objects where bucket_id='ticket-proof' and name like t.case_id::text||'/%') files
from ps99_internal.trader_reports t left join ps99_internal.trade_replies r on t.inbox and r.id=t.item where (op='mine' and t.member=u or op='tickets' and t.member<>u and t.peer<>u and t.outcome=coalesce(p->>'filter','open')) and (q='' or t.case_id::text=q) order by t.case_id desc limit 21 offset skip)x;
elsif op in ('penalties','my_penalties') then
select jsonb_agg(x) into res from (select l.id::text id,l.kind,l.reason,l.created,l.ends,l.lifted,l.appeal,l.decision,l.case_ref,case when op='penalties' then l.member end subject,case when op='penalties' then 'Trader_'||left(l.member::text,8) end trader from ps99_internal.penalties l where (op='penalties' and (q='' or l.member::text=q) or op='my_penalties' and l.member=u) order by (l.appeal is not null and l.decision is null) desc,l.id desc limit 21 offset skip)x;
elsif op='ads' then
select jsonb_agg(x) into res from (select id::text,owner_id subject,alias,description,created_at created,offer from ps99_internal.trade_offers where state='open' and created_at>now()-interval '24 hours' and (q='' or id::text=q or strpos(lower(alias),q)>0) order by id desc limit 21 offset skip)x;
elsif op='settings' then return (select to_jsonb(o)||jsonb_build_object('connected',exists(select from vault.secrets where name='ps99_staff_webhook')) from ps99_internal.site_options o);
elsif op='events' then select jsonb_agg(x) into res from (select g.id,g.title,g.body,g.ends,g.active,g.automatic,g.drawn,(select count(*) from ps99_internal.draw_entries where event=g.id) entries,(select provider_id from auth.identities where user_id=g.winner and provider='discord' limit 1) winner_discord from ps99_internal.events g order by g.id desc limit 21 offset skip)x;
elsif op='catalogue' then
select jsonb_agg(x) into res from (select v.id::text id,i.display_name name,i.rarity,i.description,i.game_category category,v.variant_key variant,i.is_published published,c.value::text amount,c.id::text entry,n.demand,n.trend from public.items i join public.item_variants v on v.item_id=i.id left join lateral(select * from public.community_values where variant_id=v.id and source_key='staff_values' and moderation_status='approved' order by id desc limit 1)c on true left join ps99_internal.value_notes n on n.entry=c.id where strpos(lower(i.display_name||' '||v.variant_key),q)>0 order by i.id desc,v.id limit 21 offset skip)x;
elsif op='history' then select jsonb_agg(x) into res from (select c.value::text amount,c.effective_at created,n.demand,n.trend from public.community_values c join ps99_internal.value_notes n on n.entry=c.id where c.variant_id=k and c.source_key='staff_values' order by c.id desc limit 21 offset skip)x;
else
v:=(p->>'subject')::uuid;
if op in ('claim','note','request','evidence','decision','punish') and (op<>'punish' or ref is not null) then
select * into strict rec from ps99_internal.trader_reports where case_id=case when op='punish' then ref else k end for update;
if op<>'evidence' and u in (rec.member,rec.peer) then raise insufficient_privilege;end if;
if op='punish' then v:=rec.peer;end if;
if op='claim' and rec.assigned is not null and rec.assigned<>u and lvl='moderator' then raise insufficient_privilege;end if;
if op<>'decision' and rec.outcome<>'open' then raise exception 'Ticket closed';end if;
if op<>'evidence' and rec.assigned is not null and rec.assigned<>u and lvl='moderator' and rec.outcome='open' then raise exception 'Already assigned';end if;
end if;
if op='evidence' or op='note' or op='request' then
if (op='evidence' and rec.member<>u) or length(msg) not between 1 and 1500 or (link is not null and (length(link)>300 or link !~ '^https://(www[.])?(youtube[.]com/watch[?]v=|youtu[.]be/|medal[.]tv/)[a-zA-Z0-9_?&./=-]+$')) or (select count(*) from ps99_internal.ticket_posts where ticket=rec.case_id and author=u)>=20 then raise exception 'Invalid message or limit';end if;
insert into ps99_internal.ticket_posts(ticket,author,kind,body,video) values(rec.case_id,u,op,msg,link);
if op<>'note' then update ps99_internal.trader_reports set stage=case when op='request' then 'awaiting evidence' else 'evidence received' end,revision=revision+1 where case_id=rec.case_id;end if;
elsif op='claim' then update ps99_internal.trader_reports set assigned=u,stage='under review',revision=revision+1 where case_id=rec.case_id;
elsif op='decision' then
if not public.review_trade_report(rec.case_id,(p->>'revision')::int,a) then raise exception 'Refresh ticket';end if;
update ps99_internal.trader_reports set stage=a,assigned=null where case_id=rec.case_id;
elsif op='appeal' then
update ps99_internal.penalties set appeal=msg where id=k and member=u and appeal is null and length(msg) between 1 and 1000;
if not found then raise exception 'Appeal unavailable';end if;
elsif op in ('punish','remove','lift','deny','role','transfer') then
if op='remove' then select owner_id into strict v from ps99_internal.trade_offers where id=k and state='open';end if;
if op in ('lift','deny') then select member into strict v from ps99_internal.penalties where id=k;end if;
target:=ps99_internal.rank_of(v);
if v is null or v=u or target='owner' or (lvl<>'owner' and target='admin') or (lvl='moderator' and target<>'user') then raise insufficient_privilege;end if;
if op in ('role','transfer') then
if not exists(select from auth.identities where user_id=v and provider='discord') or ps99_internal.restricted(v) then raise exception 'Ineligible account';end if;
if op='transfer' then
if lvl<>'owner' or not exists(select from auth.identities where user_id=v and provider='discord' and provider_id=p->>'confirm') then raise insufficient_privilege;end if;
update ps99_internal.trade_reviewers set level='admin' where member=u;a:='owner';
elsif a is null or a not in ('user','moderator','admin') or (a='admin' and lvl<>'owner') then raise insufficient_privilege;end if;
if a='user' then delete from ps99_internal.trade_reviewers where member=v;update ps99_internal.trader_reports set assigned=null where assigned=v;
else insert into ps99_internal.trade_reviewers(member,level) values(v,a) on conflict(member) do update set level=excluded.level;end if;
else
if length(msg) not between 3 and 500 then raise exception 'Give a reason';end if;
perform pg_advisory_xact_lock(hashtextextended(v::text,8421));
if op in ('lift','deny') then
update ps99_internal.penalties set lifted=case when op='lift' then now() else lifted end,decision=msg where id=k and lifted is null and (op='lift' or appeal is not null and decision is null) and (lvl<>'moderator' or kind<>'permanent');
if not found then raise exception 'Unavailable';end if;
elsif op='remove' then
update ps99_internal.trade_offers set state='cancelled',closed_at=now() where id=k and state='open';a:='ad removed';
insert into ps99_internal.penalties(member,actor,kind,reason) values(v,u,a,msg);
else
if target<>'user' or a is null or a not in ('warning','24 hours','7 days','30 days','permanent') or (a='permanent' and lvl='moderator') or (lvl='moderator' and ref is null) then raise insufficient_privilege;end if;
insert into ps99_internal.penalties(member,actor,kind,reason,case_ref,ends) values(v,u,a,msg,ref,case when a='permanent' then 'infinity'::timestamptz when a<>'warning' then now()+a::interval end);
if a<>'warning' then
update ps99_internal.trade_offers set state='cancelled',closed_at=now() where owner_id=v and state='open';
update ps99_internal.trade_replies set state='withdrawn' where sender=v and state in ('pending','interested');
end if;
end if;
end if;

elsif op='configure' then
if length(msg)>180 or ((p->>'alerts')::boolean and not exists(select from vault.secrets where name='ps99_staff_webhook')) then raise exception 'Invalid settings';end if;
update ps99_internal.site_options set notice=msg,paused=coalesce((p->>'paused')::boolean,false),alerts=coalesce((p->>'alerts')::boolean,false);
elsif op='event' then
if p->>'ends' is null or coalesce(length(nm),0) not between 1 and 100 or length(msg) not between 1 and 600 or (p->>'ends')::timestamptz<=now() then raise exception 'Invalid event';end if;
insert into ps99_internal.events(title,body,ends,automatic) values(nm,msg,(p->>'ends')::timestamptz,coalesce((p->>'automatic')::boolean,false)) returning id into k;
elsif op='end' then update ps99_internal.events set active=false where id=k and (not automatic or ends>now()) and drawn is null;if not found then raise exception 'Draw closed';end if;
elsif op in ('add','edit','value') then
select id into strict src from public.data_sources where source_key='staff_values' and permission_status='approved';
if op='value' then
if p->>'demand' is null or p->>'trend' is null or p->>'amount' is null or p->>'amount' !~ '^(0|[1-9][0-9]{0,19})$' or p->>'demand' not in ('Low','Medium','High','Unknown') or p->>'trend' not in ('Rising','Stable','Falling','Unknown') or (select max(id)::text from public.community_values where variant_id=k and source_key='staff_values' and moderation_status='approved') is distinct from (p->>'entry') then raise exception 'Invalid or outdated value';end if;
insert into public.community_values(variant_id,source_id,source_key,value,effective_at,moderation_status) values(k,src,'staff_values',(p->>'amount')::numeric,now(),'pending') returning id into z;
update public.community_values set moderation_status='approved',approved_at=now(),reviewed_at=now(),approval_evidence='Staff review #'||z where id=z;
insert into ps99_internal.value_notes values(z,p->>'demand',p->>'trend');a:=p->>'amount';
else
if length(msg)>1000 or length(coalesce(p->>'rarity',''))>60 then raise exception 'Too long';end if;
if op='add' then
cat:=p->>'category';keyname:=trim(both '-' from regexp_replace(lower(nm),'[^a-z0-9]+','-','g'));
if coalesce(length(nm),0) not between 1 and 90 or keyname='' or not exists(select from public.items where game_category=cat) or exists(select from public.items where lower(display_name)=lower(nm) and game_category=cat) then raise exception 'Invalid or duplicate item';end if;
insert into public.items(canonical_key,slug,display_name,game_category,source_id,is_active,tradeable) values('staff:'||cat||':'||keyname,'staff-'||lower(cat)||'-'||keyname,nm,cat,src,true,true) returning id into z;
insert into public.item_variants(item_id,variant_key,pet_type,shiny,source_id,is_active)
select z,case when shiny then typ||'-shiny' else typ end,typ,shiny,src,true from unnest(array['normal','golden','rainbow']) typ cross join unnest(array[true,false]) shiny where cat='Pets'
union all select z,'base',null,false,src,true where cat<>'Pets';
k:=z;
else select item_id into strict z from public.item_variants where id=k;end if;
update public.items set rarity=nullif(btrim(p->>'rarity'),''),description=nullif(msg,''),is_published=(p->>'published')::boolean,published_at=case when (p->>'published')::boolean then coalesce(published_at,now()) end where id=z;
update public.item_variants set is_published=(p->>'published')::boolean,published_at=case when (p->>'published')::boolean then coalesce(published_at,now()) end where item_id=z and source_id=src;
end if;
else raise insufficient_privilege;end if;
insert into ps99_internal.staff_log(actor,action,subject,detail) values(u,op,coalesce(v::text,k::text,'site'),concat_ws(' ',a,case when op in ('punish','remove','lift','deny') then msg end,case when ref is not null then 'ticket #'||ref end));
return 'true'::jsonb;
end if;
return coalesce(res,'[]');
end$function$
;
