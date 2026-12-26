// Cron authenticates with an internal capability verified by the service-only RPC.
const bucket = "market-history-private";
const url = Deno.env.get("SUPABASE_URL")!;
const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
async function call(path: string, data?: unknown) {
  const binary = data instanceof ArrayBuffer;
  return fetch(url + path, {
    method: data === undefined ? "GET" : "POST",
    headers: {
      apikey: key,
      Authorization: "Bearer " + key,
      "Content-Type": binary ? "application/gzip" : "application/json",
    },
    body: binary ? data : JSON.stringify(data),
    redirect: "error",
  });
}
export async function archive(req: Request) {
  let stage = "auth";
  try {
    if (
      req.method !== "POST" ||
      Number(req.headers.get("content-length") || 999) > 300
    ) throw Error();
    const { metric, secret } = await req.json();
    if (
      !["rap", "supply", "value"].includes(metric) ||
      typeof secret !== "string" || !/^[a-f0-9]{64}$/.test(secret)
    ) throw Error();
    const rpc = "/rest/v1/rpc/ps99_archive_batch";
    const batch = await call(rpc, { metric, secret });
    if (!batch.ok) throw Error();
    const { records, path, body, digest } = await batch.json();
    if (records === 0) return Response.json({ ok: true, records });
    stage = "bucket";
    const base = "/storage/v1/bucket";
    let info = await call(base + "/" + bucket);
    if (!info.ok) {
      await info.body?.cancel();
      const created = await call(base, {
        id: bucket,
        name: bucket,
        public: false,
        allowed_mime_types: ["application/gzip"],
      });
      await created.body?.cancel();
      info = await call(base + "/" + bucket);
    }
    if (!info.ok || (await info.json()).public !== false) throw Error();
    stage = "upload";
    const object = "/storage/v1/object/" + bucket + "/" + path;
    const bytes = await new Response(
      new Blob([body]).stream().pipeThrough(new CompressionStream("gzip")),
    ).arrayBuffer();
    const saved = await call(object, bytes);
    // An immutable object may already exist after a retry. Always read it back.
    await saved.body?.cancel();
    stage = "download";
    const file = await call(object);
    if (!file.ok || !file.body) throw Error();
    stage = "verify";
    const raw = await new Response(
      file.body.pipeThrough(new DecompressionStream("gzip")),
    ).arrayBuffer();
    const hash = Array.from(
      new Uint8Array(await crypto.subtle.digest("SHA-256", raw)),
      (v) => v.toString(16).padStart(2, "0"),
    ).join("");
    if (hash !== digest || new TextDecoder().decode(raw) !== body) {
      throw Error();
    }
    stage = "commit";
    const receipt = await call(rpc, {
      metric,
      secret,
      proof: hash,
      bytes: bytes.byteLength,
    });
    if (!receipt.ok) throw Error();
    return Response.json({ ok: true, ...await receipt.json() });
  } catch {
    return Response.json({ ok: false, stage }, {
      status: stage === "auth" ? 403 : 500,
    });
  }
}
if (import.meta.main) Deno.serve(archive);
