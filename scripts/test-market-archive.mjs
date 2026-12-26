// Run with deno test --no-config --allow-env scripts/test-market-archive.mjs
import { archive } from "../supabase/functions/market-archive/index.ts";
for (const mode of ["ok", "missing", "corrupt", "public", "duplicate"]) {
  Deno.test(mode, async () => {
    const original = globalThis.fetch;
    let written, confirmed = false;
    const body = '{"value":12345678901234567890}';
    const digest = Array.from(
      new Uint8Array(
        await crypto.subtle.digest("SHA-256", new TextEncoder().encode(body)),
      ),
      (x) => x.toString(16).padStart(2, "0"),
    ).join("");
    try {
      globalThis.fetch = async (url, opts) => {
        if (url.includes("/rpc/")) {
          const q = JSON.parse(opts.body);
          if (q.proof) {
            confirmed = q.proof === digest;
            return Response.json({ pruned: 1 });
          }
          return Response.json({ records: 1, body, path: "rap/test", digest });
        }
        if (url.includes("/bucket/")) {
          return Response.json({ public: mode === "public" });
        }
        if (opts.method === "POST") {
          written = opts.body;
          return new Response(null, {
            status: mode === "duplicate" ? 409 : 200,
          });
        }
        if (mode === "missing") return new Response(null, { status: 404 });
        return new Response(mode === "corrupt" ? "oops" : written);
      };
      const req = new Request("https://local.invalid", {
        method: "POST",
        headers: { "content-length": "92" },
        body: JSON.stringify({ metric: "rap", secret: "f".repeat(64) }),
      });
      const result = await archive(req);
      if (
        confirmed !== ["ok", "duplicate"].includes(mode) ||
        result.ok !== confirmed
      ) throw Error(mode);
    } finally {
      globalThis.fetch = original;
    }
  });
}
