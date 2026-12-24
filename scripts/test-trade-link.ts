import assert from "node:assert/strict";
import { parseOffer, encodeOffer } from "../lib/trade-link";
for (const code of ["0,7.1~120", "100,2.1~99999999999999999999,1.1000000"]) {
  const sides = parseOffer(code);
  assert(sides);
  assert.equal(encodeOffer(...sides), code);
}
for (const code of [
  "0~0",
  "10~5",
  "5,1.1~0",
  "0,1.2~4,1.1",
  "5,1.0~10",
  "5,0.1~3",
  "0,1.1000001~1",
  "0,1.2~1~2",
  "5,1.1~111111111111111111111",
  "0,1.1,2.1,3.1,4.1,5.1,6.1,7.1,8.1,9.1~10",
  "5,1.1~bad",
]) {
  assert.equal(parseOffer(code), null);
}
console.log("Trade links passed");
import { parseAd } from "../lib/trade-link";
assert.deepEqual(parseAd("0,12889.1~0")?.[1], { gems: "0", items: [] });
assert.equal(parseAd("123~0")?.[0].gems, "123");
for (const s of ["0~0", "00~0", "0~10", "0,1.1~0,1.1", "3~10"])
  assert.equal(parseAd(s), null);
console.log("PASS open ads and invalid sides");
