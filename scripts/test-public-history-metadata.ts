/** Regression tests using the real SDK and mock HTTP only.
 * Run: node --import tsx scripts/test-public-history-metadata.ts
 */
import assert from 'node:assert/strict';
import {fetchMarketHistory, fetchCurrentCommunityValues, fetchCommunityValueHistory,
  groupCommunityValuesByVariant, parseTimestampMicros} from '../lib/supabase/public-history';
import {fetchPublicItemImages, fetchPublicGameReleases} from '../lib/supabase/public-metadata';
import type {PublicDataResult, PublicDataErrorKind} from '../lib/supabase/public-data';

function ok<T>(result: PublicDataResult<T>): T {
  if (!result.ok) throw new Error(JSON.stringify(result.error));
  return result.data;
}
function bad<T>(result: PublicDataResult<T>, kind: PublicDataErrorKind) {
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.error.kind, kind);
}
const t1 = '2026-01-01T12:00:00.123456+00';
const t2 = '2026-01-01T12:00:00.123455+00';
const t3 = '2026-01-01T12:00:00.123454+00';
const market = (observed_at: string, value_text = '0') => ({
  variant_id: 1, source_key: 'source_a', metric: 'rap', value_text,
  observed_at, observed_at_basis: 'provider_reported', fetched_at: t1,
});
const community = (effective_at: string, source_key = 'source_a', value_text = '99999999999999999999') => ({
  variant_id: 1, source_key, value_text, effective_at, approved_at: t1,
});
const image = (id: number) => ({
  id, variant_id: 1, asset_id: 'rbxassetid://12345', image_url: 'https://example.invalid/image/12345', updated_at: t1,
});
const release = (id: number) => ({
  id, release_key: 'v123', title: 'Synthetic release', official_released_at: null,
  published_at: t1, source_url: null, updated_at: t1,
});

async function main() {
  const base = {variantId: 1, sourceKey: 'source_a', metric: 'rap' as const};
  const cvbase = {variantId: 1, sourceKey: 'source_a'};
  bad(await fetchMarketHistory(base), 'client_unavailable');
  bad(await fetchPublicItemImages(), 'client_unavailable');
  Object.defineProperty(globalThis, 'window', {configurable: true, value: {}});
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://example.invalid';
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_mock_for_tests';
  const queue: {data: unknown; status?: number}[] = [];
  const requests: {url: URL; body: unknown}[] = [];
  const original = globalThis.fetch;
  globalThis.fetch = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : input.toString());
    assert.equal(url.origin, 'https://example.invalid');
    requests.push({url, body: typeof init?.body === 'string' ? JSON.parse(init.body) : null});
    const response = queue.shift();
    assert.ok(response, 'unexpected request');
    return new Response(JSON.stringify(response.data), {status: response.status ?? 200,
      headers: {'content-type':'application/json'}});
  };
  try {
    for (const limit of [0, 501, 1.5]) bad(await fetchMarketHistory({...base, limit}), 'invalid_input');
    for (const before of ['garbage', '2026-01-01T12:00:00', '2026-02-30T00:00:00Z'])
      bad(await fetchMarketHistory({...base,before}), 'invalid_input');
    bad(await fetchCurrentCommunityValues([]), 'invalid_input');
    bad(await fetchCurrentCommunityValues(Array(101).fill(1)), 'invalid_input');
    bad(await fetchPublicItemImages({variantIds: Array(101).fill(1)}), 'invalid_input');
    assert.equal(requests.length,0);
    assert.equal(parseTimestampMicros(t1)! - parseTimestampMicros(t2)!, BigInt(1));
    assert.equal(parseTimestampMicros(t1), parseTimestampMicros('2026-01-01T17:30:00.123456+05:30'));

    queue.push({data: [market(t1), market(t2,'99999999999999999999')]}, {data: [market(t3)]});
    const first = ok(await fetchMarketHistory({...base,limit:2}));
    assert.equal(first.rows[0].value_text,'0');
    assert.equal(first.rows[1].value_text,'99999999999999999999');
    assert.equal(first.nextBefore,t2);
    assert.equal(first.rows[0].observed_at_basis,'provider_reported');
    const second = ok(await fetchMarketHistory({...base,limit:2,before:first.nextBefore!}));
    assert.equal(second.rows[0].observed_at,t3);
    assert.equal(second.nextBefore,null);
    assert.equal((requests.at(-1)?.body as {p_before:string}).p_before,t2);
    assert.ok(requests[0].url.pathname.endsWith('/rpc/get_market_history'));
    queue.push({data: [market(t1), market(t1)]});
    bad(await fetchMarketHistory(base), 'malformed_response');
    queue.push({data: [market(t1)]});
    bad(await fetchMarketHistory({...base,before:t1}), 'malformed_response');
    for (const value_text of ['00', '1.5', '', null, 1, '100000000000000000000']) {
      queue.push({data: [{...market(t1),value_text}]});
      bad(await fetchMarketHistory(base), 'malformed_response');
    }
    for (const extra of [{source_key:'other'}, {variant_id:2}, {metric:'exists'}, {observed_at_basis:'guess'}, {fetched_at:t2},
      {observed_at_basis:'collected_snapshot',observed_at:t2}]) {
      queue.push({data:[{...market(t1),...extra}]});
      bad(await fetchMarketHistory(base), 'malformed_response');
    }

    queue.push({data:[community(t1),community(t1,'source_b','0')]});
    const grouped = groupCommunityValuesByVariant(ok(await fetchCurrentCommunityValues([1,1]))).get(1)!;
    assert.equal(grouped.length,2);
    assert.equal(grouped[1].value_text,'0');
    queue.push({data:Array.from({length:501},(_,i)=>community(t1,'source_'+i))});
    bad(await fetchCurrentCommunityValues([1]),'malformed_response');
    queue.push({data:[community(t1),community(t1)]});
    bad(await fetchCurrentCommunityValues([1]),'malformed_response');
    queue.push({data:[community(t1),community(t2)]},{data:[community(t3)]});
    const history = ok(await fetchCommunityValueHistory({...cvbase,limit:2}));
    assert.equal(history.nextBefore,t2);
    assert.equal(ok(await fetchCommunityValueHistory({...cvbase,limit:2,before:t2})).nextBefore,null);
    queue.push({data:[community(t1), community(t1)]});
    bad(await fetchCommunityValueHistory(cvbase),'malformed_response');
    queue.push({data:[]});
    assert.deepEqual(ok(await fetchMarketHistory(base)),{rows:[],nextBefore:null});
    assert.equal((requests.at(-1)?.body as {p_limit:number}).p_limit,100);
    queue.push({data:{message:'denied',code:'42501'},status:401});
    const err=await fetchCommunityValueHistory(cvbase);bad(err,'request_failed');
    if(!err.ok) assert.equal(err.error.code,'42501');

    queue.push({data:[image(1),image(2),image(3)]},{data:[image(3)]});
    const page=ok(await fetchPublicItemImages({limit:2,variantIds:[1]}));
    assert.equal(page.nextCursor,2);
    assert.equal(page.rows[0].asset_id,'rbxassetid://12345');
    assert.equal(requests.at(-1)?.url.searchParams.get('variant_id'),'in.(1)');
    assert.equal(ok(await fetchPublicItemImages({limit:2,after:2})).nextCursor,null);
    for (const url of ['http://example.invalid/x','https://localhost/x','https://127.0.0.1/x',
      'https://user@example.invalid/x','https://example.invalid/x?token=secret',
      'https://example.invalid/x#fragment','https://example.invalid/../x','https://example.invalid:443/x',
      'https://example.invalid/%2f','javascript:alert(1)','https://example.invalid/','data:image/png;base64,AAAA']) {
      queue.push({data:[{...image(1),image_url:url}]});
      bad(await fetchPublicItemImages(),'malformed_response');
    }
    queue.push({data:[{...image(1),variant_id:2}]});
    bad(await fetchPublicItemImages({variantIds:[1]}),'malformed_response');
    queue.push({data:[release(1),release(2)]});
    const rel=ok(await fetchPublicGameReleases({limit:1}));
    assert.equal(rel.rows[0].source_url,null);
    assert.equal(rel.rows[0].official_released_at,null);
    assert.equal(rel.rows[0].published_at,t1);
    assert.equal(rel.nextCursor,1);
    queue.push({data:[{...release(1),source_url:'https://example.invalid/release/1'}]});
    assert.equal(ok(await fetchPublicGameReleases()).rows[0].source_url,'https://example.invalid/release/1');
    queue.push({data:[{...release(1),source_url:'http://example.invalid/release/1'}]});
    bad(await fetchPublicGameReleases(),'malformed_response');
    queue.push({data:[{...release(1),published_at:'2026-02-30T00:00:00Z'}]});
    bad(await fetchPublicGameReleases(),'malformed_response');

    for (const req of requests) {
      if (req.url.pathname.includes('/rpc/')) {
        assert.ok(/\/rpc\/(get_market_history|get_current_community_values|get_community_value_history)$/.test(req.url.pathname));
      } else {
        assert.ok(/\/(item_images|game_releases)$/.test(req.url.pathname));
        const cols=req.url.searchParams.get('select')!.split(',');
        assert.ok(cols.every(col=>!['*','source_id','import_run_id','permission_evidence','created_at'].includes(col)));
      }
    }
    assert.equal(queue.length,0);
    console.log('PASS: real SDK RPCs, exact microsecond paging, result bounds, source separation, metadata URL policy, projection and errors');
  } finally {
    globalThis.fetch=original;
    Reflect.deleteProperty(globalThis,'window');
  }
}
main().catch(error=>{console.error(error);process.exitCode=1;});
