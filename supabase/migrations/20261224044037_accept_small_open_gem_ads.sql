-- A gem-only open offer can be as short as 1~0.
alter table ps99_internal.trade_offers drop constraint trade_offers_offer_check,
 add constraint trade_offers_offer_check check (length(offer) between 5 and 600 or offer ~ '^[1-9][0-9]?~0$');
