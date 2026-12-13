const PROMPT = `You are a calm parking checker for a gurdwara parking lot. You get one photo of a parked car. Judge whether it is parked correctly.
If no parked car is visible, verdict is cannot_tell.
First look carefully. observations: 2 to 4 short facts you can actually SEE: where the painted stall lines or the curb are, whether any wheel or body touches or crosses a line, the car’s angle compared with the lines or the curb, the curb color (red, yellow, blue, green, white), any signs, whether the car is on asphalt, grass, sidewalk or a driveway.
Verdict rules. Be strict and fair; never say correct just because nothing looks wrong.
- correct ONLY when you clearly see the stall lines or the curb AND the whole car is clearly inside them or parallel to the curb, with no problem found.
- incorrect when the car is on a red, yellow, or no-parking curb or in a fire lane; blocks a driveway, crosswalk or lane; sits at a clear angle to the lines or the curb; crosses a line; takes two spaces; or is not inside any marked space.
- slightly_off for small problems (a little off-center, tire close to a line).
- cannot_tell when the lines or the curb are not visible enough to judge; then the summary must say what to retake (for example “Retake with the painted lines in view.”).
summary: one short plain sentence, max 12 words. pins: up to 3 problem spots only, x and y as fractions 0 to 1 of the photo, severity fail or warn. tips: 0 to 2 short, friendly instructions, only if something needs fixing (for example “Pull forward a little and straighten the wheel.”). verdict: correct, slightly_off, incorrect or cannot_tell.
Also give Punjabi (Gurmukhi script) translations in simple, respectful spoken Punjabi, as short as the English: summary_pa and tips_pa (same order as tips).
plates: a box for EVERY license plate visible in the photo, on any car and at any angle (even if unreadable): x and y are the top-left corner, w and h the size, all as fractions 0 to 1 of the photo. Make each box a little generous. Use an empty list if no plates are visible.
Reply with ONLY JSON, no markdown fences:
{"observations":"","verdict":"","summary":"","summary_pa":"","pins":[{"x":0.5,"y":0.5,"severity":""}],"tips":[""],"tips_pa":[""],"plates":[{"x":0.1,"y":0.1,"w":0.1,"h":0.05}]}`;

// Google Gemini (has a free tier). Set GEMINI_API_KEY in Vercel. No Claude/Anthropic key needed.
const MODEL = process.env.GEMINI_MODEL || "gemini-3.5-flash";
const LIMIT_PER_HOUR = 15;      // checks per visitor per hour (best effort)
const hits = new Map();

module.exports = async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });

  const ip = String(req.headers["x-forwarded-for"] || "x").split(",")[0].trim();
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter((t) => now - t < 3600000);
  if (recent.length >= LIMIT_PER_HOUR) return res.status(429).json({ error: "Too many checks" });
  recent.push(now);
  hits.set(ip, recent);

  const imgs = req.body && req.body.images;
  if (!Array.isArray(imgs) || imgs.length < 1 || imgs.length > 3) {
    return res.status(400).json({ error: "Send 1 to 3 photos" });
  }
  const parts = [];
  for (const d of imgs) {
    const m = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(String(d));
    if (!m || m[1].length > 2500000) return res.status(400).json({ error: "Bad photo" });
    parts.push({ inline_data: { mime_type: "image/jpeg", data: m[1] } });
  }
  parts.push({ text: PROMPT });

  try {
    const r = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/" + MODEL + ":generateContent",
      {
        method: "POST",
        headers: { "content-type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY },
        body: JSON.stringify({
          contents: [{ role: "user", parts }],
          generationConfig: { responseMimeType: "application/json", temperature: 0.2, maxOutputTokens: 6000 },
        }),
      }
    );
    if (r.status === 429) return res.status(429).json({ error: "Busy" });
    if (!r.ok) return res.status(502).json({ error: "Upstream error" });
    const data = await r.json();
    const text = ((data.candidates || [])[0]?.content?.parts || [])
      .map((x) => x.text || "").join("").replace(/```json|```/g, "").trim();
    return res.status(200).json(JSON.parse(text));
  } catch (e) {
    return res.status(500).json({ error: "Could not analyze" });
  }
};
