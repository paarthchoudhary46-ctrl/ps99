// Resolve the uploader by video ID. Display names need not match YouTube handles.
export async function onRequestGet({ request, waitUntil }) {
  const url = new URL(request.url);
  const id = url.searchParams.get("video");
  if (!id || !/^[\w-]{11}$/.test(id)) return new Response(null, {status:400});
  url.search = "?video=" + id;
  const cache = caches.default;
  const cached = await cache.match(url.href);
  if (cached) return cached;

  const unavailable = () => new Response(null, {status:404, headers:{"Cache-Control":"max-age=120"}});
  const signal = AbortSignal.timeout(9000);
  try {
    const params = new URLSearchParams({url:"https://www.youtube.com/watch?v="+id, format:"json"});
    const info = await fetch("https://www.youtube.com/oembed?" + params, {signal});
    if (!info.ok) return unavailable();
    const author = new URL((await info.json()).author_url);
    if (!["www.youtube.com","youtube.com"].includes(author.hostname) ||
        !/^\/(?:@[^/]+|(?:channel|user|c)\/[^/]+)\/?$/.test(author.pathname)) return unavailable();
    const channel = await fetch("https://www.youtube.com" + author.pathname, {signal});
    if (!channel.ok) return unavailable();

    let photo;
    const handler = {
      element(tag) {
        const src = tag.getAttribute("content") || tag.getAttribute("href");
        if (src && /^https:\/\/(?:yt3\.(?:ggpht|googleusercontent)\.com|lh\d+\.googleusercontent\.com)\//.test(src)) photo = src;
      }
    };
    const page = new HTMLRewriter().on('meta[property="og:image"]', handler).on('link[rel="image_src"]', handler).transform(channel);
    await page.arrayBuffer();
    if (!photo) return unavailable();
    const result = new Response(null, {status:302, headers:{Location:photo,"Cache-Control":"public, max-age=21600"}});
    waitUntil(cache.put(url.href, result.clone()));
    return result;
  } catch {
    return unavailable();
  }
}
