// Tavily real-time search — used to name a real eco-certified stay for the
// destination. Falls back to a plausible mock when no key is configured.

export async function searchEcoStay(destination: string): Promise<string | null> {
  const key = process.env.TAVILY_API_KEY;
  const city = destination.replace(/,.*$/, "").trim();
  if (!key) {
    return `a certified Green Key eco-hotel in ${city}`;
  }
  try {
    const res = await fetch("https://api.tavily.com/search", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        api_key: key,
        query: `best sustainable eco-certified (LEED or Green Key) hotel in ${city}`,
        max_results: 3,
        search_depth: "basic",
      }),
      // keep the demo snappy
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) return `a certified eco-hotel in ${city}`;
    const data = (await res.json()) as {
      answer?: string;
      results?: { title?: string }[];
    };
    const title = data.results?.[0]?.title?.trim();
    if (title) return title.replace(/\s*[-|].*$/, "").slice(0, 80);
    if (data.answer) return data.answer.slice(0, 120);
    return `a certified eco-hotel in ${city}`;
  } catch {
    return `a certified eco-hotel in ${city}`;
  }
}
