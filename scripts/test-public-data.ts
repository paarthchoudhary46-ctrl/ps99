/** Deterministic public-data regression tests with the real SDK and mocked HTTP.
 * Run: node --import tsx scripts/test-public-data.ts
 * No credentials, network requests, or database writes.
 */
import assert from 'node:assert/strict';
import { usableMarket, loadCatalogue, loadCatalogueByVariantIds, exactValue, compareExact } from '../lib/supabase/catalogue-view';
import {
  fetchPublicItems, fetchPublicItemVariants, fetchMarketLatest,
  fetchSourceAttribution, groupMarketLatestByVariant,
  type PublicDataResult, type PublicDataErrorKind,
} from '../lib/supabase/public-data';

function success<T>(result: PublicDataResult<T>): T {
  if (!result.ok) throw new Error(JSON.stringify(result.error));
  return result.data;
}
function failure<T>(result: PublicDataResult<T>, kind: PublicDataErrorKind) {
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.error.kind, kind);
}

const ts = '2026-01-01T00:00:00Z';
const item = (id: number) => ({
  id, canonical_key: 'synthetic_' + id, slug: 'synthetic-' + id,
  display_name: 'Synthetic', game_category: 'pet', rarity: null,
  kind: null, tier: null, tradeable: null, description: null,
  first_seen_at: ts, last_seen_at: ts,
});
const variant = {
  id: 1, item_id: 1, variant_key: 'normal', pet_type: 'normal',
  shiny: false, tier: null, modifiers: {}, first_seen_at: ts, last_seen_at: ts,
};
const market = (id: number, source_key: string, metric: 'rap' | 'exists', value_text: string | null) => ({
  id, variant_id: 1, source_key, metric, value_text,
  provider_observed_at: null, fetched_at: ts, updated_at: ts,
});
const attribution = (key: string, required = false) => ({
  source_key: key, display_name: 'Synthetic', attribution_required: required,
  attribution_text: required ? 'Synthetic credit' : null,
});

async function main() {
  failure(await fetchPublicItems(), 'client_unavailable');
  // Model the browser guard; only the actual SDK's network transport is mocked.
  Object.defineProperty(globalThis, 'window', { configurable: true, value: {} });
  process.env.NEXT_PUBLIC_SUPABASE_URL = '';
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = '';
  failure(await fetchPublicItems(), 'client_unavailable');
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://example.invalid';
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_mock_for_tests';
  type Reply = { data: unknown; status?: number };
  const queue: Reply[] = [];
  const requests: { url: URL; body: unknown }[] = [];
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : input.toString());
    assert.equal(url.origin, 'https://example.invalid');
    const body = typeof init?.body === 'string' ? JSON.parse(init.body) : null;
    requests.push({url, body});
    const next = queue.shift();
    assert.ok(next, 'unexpected network request');
    return new Response(JSON.stringify(next.data), {
      status: next.status ?? 200, headers: { 'content-type': 'application/json' },
    });
  };
  try {
    // Input limits apply before requests and before de-duplication.
    failure(await fetchPublicItems({ limit: 201 }), 'invalid_input');
    failure(await fetchPublicItems({ after: Number.MAX_SAFE_INTEGER + 1 }), 'invalid_input');
    failure(await fetchPublicItemVariants({ itemId: 0 }), 'invalid_input');
    failure(await fetchMarketLatest({ variantIds: [] }), 'invalid_input');
    failure(await fetchMarketLatest({ variantIds: Array(101).fill(1) }), 'invalid_input');
    failure(await fetchMarketLatest({ variantIds: [1], sourceKey: 'BAD' }), 'invalid_input');
    // Simulate malformed runtime inputs from JS code.
    failure(await fetchSourceAttribution(Array(501).fill('source_a')), 'invalid_input');
    failure(await fetchSourceAttribution(['BAD']), 'invalid_input');
    failure(await fetchSourceAttribution(null as unknown as string[]), 'invalid_input');
    assert.deepEqual(success(await fetchSourceAttribution([])), {sources: [], unknownKeys: []});
    assert.equal(requests.length, 0);

    // Lookahead keyset pagination, explicit column lists and projection.
    queue.push({data: [{...item(1), source_id: 37}, item(2), item(3)]}, {data: [item(3)]});
    const first = success(await fetchPublicItems({limit: 2, category: 'pet'}));
    assert.deepEqual(first.rows.map(row => row.id), [1, 2]);
    assert.equal(first.nextCursor, 2);
    assert.equal('source_id' in first.rows[0], false);
    const second = success(await fetchPublicItems({limit: 2, after: first.nextCursor!}));
    assert.deepEqual(second.rows.map(row => row.id), [3]);
    assert.equal(second.nextCursor, null);
    assert.equal(requests[0].url.searchParams.get('limit'), '3');
    assert.equal(requests[0].url.searchParams.get('order'), 'id.asc');
    assert.equal(requests[0].url.searchParams.get('game_category'), 'eq.pet');
    assert.equal(requests[1].url.searchParams.get('id'), 'gt.2');
    for (const request of requests) {
      const columns = request.url.searchParams.get('select');
      assert.ok(columns && !columns.includes('*') && !columns.includes('source_id'));
    }
    queue.push({data: [item(2), item(1)]}, {data: [{...item(1), tier: 'bad'}]});
    failure(await fetchPublicItems(), 'malformed_response');
    failure(await fetchPublicItems(), 'malformed_response');

    queue.push({data: [variant]}, {data: [{...variant, modifiers: []}]});
    assert.equal(success(await fetchPublicItemVariants({itemId: 1})).rows[0].id, 1);
    failure(await fetchPublicItemVariants(), 'malformed_response');

    // Browser catalogue filters use bounded SDK queries and validate exact item identities.
    const beforeFilters = requests.length;
    failure(await fetchPublicItems({search:'*'}), 'invalid_input');
    failure(await fetchPublicItemVariants({itemIds:[1],itemId:1}), 'invalid_input');
    assert.equal(requests.length,beforeFilters);
    queue.push({data:[{...item(1),kind:'Huge'}]}, {data:[variant]}, {data:[item(2)]});
    success(await fetchPublicItems({category:'pet',kind:'Huge',search:'Syn_th%',slug:'synthetic-1'}));
    assert.equal(requests[beforeFilters].url.searchParams.get('display_name'), 'ilike.%Syn\\_th\\%%');
    assert.equal(requests[beforeFilters].url.searchParams.get('slug'),'eq.synthetic-1');
    assert.equal(requests[beforeFilters].url.searchParams.get('kind'),'eq.Huge');
    success(await fetchPublicItemVariants({itemIds:[1,2]}));
    assert.equal(requests[beforeFilters+1].url.searchParams.get('item_id'),'in.(1,2)');
    failure(await fetchPublicItems({slug:'synthetic-1'}),'malformed_response');

    assert.equal(exactValue('99999999999999999999'),'99,999,999,999,999,999,999');
    assert.equal(exactValue('0'),'0');
    assert.equal(exactValue(null),'Unavailable');
    assert.ok(compareExact('99999999999999999999','99999999999999999998') < 0);
    assert.equal(compareExact(null,'0'),1);
    // A synthetic complete catalogue page with no market observations is not a fake price.
    queue.push({data:[item(1)]},{data:[variant]},{data:[]},{data:[]},{data:[]});
    const emptyMarket = await loadCatalogue({limit:1});
    assert.equal(emptyMarket.items[0].variants[0].market.length,0);
    assert.equal(emptyMarket.items[0].variants[0].community.length,0);
    assert.equal(emptyMarket.sources.size,0);
    queue.push({data:[]});
    assert.equal((await loadCatalogue()).items.length,0);

    // Saved lists request only the specified public variants; missing IDs remain absent.
    queue.push({data:[variant]},{data:[item(1)]},{data:[]},{data:[]});
    const byId = await loadCatalogueByVariantIds([1,2]);
    assert.deepEqual(byId.items.flatMap(i=>i.variants.map(v=>v.variant.id)),[1]);
    assert.equal(requests.at(-4)?.url.searchParams.get('id'),'in.(1,2)');
    assert.equal(requests.at(-3)?.url.searchParams.get('id'),'in.(1)');
    assert.equal((await loadCatalogueByVariantIds([])).items.length,0);
    await assert.rejects(()=>loadCatalogueByVariantIds(Array(501).fill(1)));
    failure(await fetchPublicItemVariants({variantIds:[1],itemIds:[1]}),'invalid_input');
    queue.push({data:[item(2)]});
    failure(await fetchPublicItems({ids:[1]}),'malformed_response');

    const raw = groupMarketLatestByVariant([
      market(1, 'ps99rap', 'rap', '0'), market(2, 'ps99rap', 'exists', '0'),
      market(3, 'source_b', 'rap', '0'),
    ]).get(1)!;
    const priced = usableMarket(raw);
    assert.equal(priced.zeroRap, true);
    assert.equal(priced.market[0].rap, null);
    assert.equal(priced.market[0].exists?.value_text, '0');
    assert.equal(priced.market[1].rap?.value_text, '0');
    assert.equal(raw[0].rap?.value_text, '0');
    assert.equal(usableMarket([]).zeroRap, false);
    // Exact 20-digit values, zero, missing and independent sources.
    queue.push({data: [
      market(1, 'source_a', 'rap', '99999999999999999999'),
      market(2, 'source_a', 'exists', '0'),
      market(3, 'source_b', 'rap', '72'),
      market(4, 'source_b', 'exists', null),
    ]});
    const latest = success(await fetchMarketLatest({variantIds: [1, 1]}));
    assert.equal(requests.at(-1)?.url.searchParams.get('variant_id'), 'in.(1)');
    const grouped = groupMarketLatestByVariant(latest.rows).get(1)!;
    assert.equal(grouped[0].rap?.value_text, '99999999999999999999');
    assert.equal(grouped[0].exists?.value_text, '0');
    assert.equal(grouped[1].rap?.value_text, '72');
    assert.equal(grouped[1].exists, null);
    for (const invalid of ['100000000000000000000', '12.5', 'bad', '', '01']) {
      queue.push({data: [market(1, 'source_a', 'rap', invalid)]});
      failure(await fetchMarketLatest({variantIds: [1]}), 'malformed_response');
    }
    queue.push({data: []});
    assert.deepEqual(success(await fetchMarketLatest({variantIds: [1]})), {rows: [], nextCursor: null});

    // Attribution batches, unknown source, and missing required credit fail safely.
    const keys = Array.from({length: 101}, (_, i) => 'source_' + i);
    queue.push({data: [attribution(keys[0], true)]}, {data: [attribution(keys[100])]});
    const attr = success(await fetchSourceAttribution(keys));
    assert.deepEqual(attr.unknownKeys, keys.slice(1, 100));
    assert.equal(attr.sources[0].attribution_text, 'Synthetic credit');
    assert.equal(attr.sources[1].attribution_text, null);
    assert.deepEqual(requests.at(-2)?.body, {p_source_keys: keys.slice(0, 100)});
    assert.deepEqual(requests.at(-1)?.body, {p_source_keys: keys.slice(100)});
    queue.push({data: [{...attribution('source_a', true), attribution_text: null}]});
    failure(await fetchSourceAttribution(['source_a']), 'malformed_response');
    queue.push({data: [attribution('other_source')]});
    failure(await fetchSourceAttribution(['source_a']), 'malformed_response');
    queue.push({data: [attribution(keys[0])]}, {data: {message: 'permission denied', code: '42501'}, status: 401});
    failure(await fetchSourceAttribution(keys), 'request_failed');
    queue.push({data: {message: 'permission denied', code: '42501'}, status: 401});
    const err = await fetchPublicItems();
    failure(err, 'request_failed');
    if (!err.ok) assert.equal(err.error.code, '42501');
    assert.equal(queue.length, 0);
    console.log('PASS: real SDK transport, input bounds, cursor/columns, row validation, exact values, source separation, attribution and errors');
  } finally {
    globalThis.fetch = originalFetch;
    Reflect.deleteProperty(globalThis, 'window');
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
