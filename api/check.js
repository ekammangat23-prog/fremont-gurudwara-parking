const PROMPT = `You are a calm parking checker for a gurdwara parking lot. You get one photo of a parked car. Judge whether it is parked correctly.
If no parked car is visible, verdict is cannot_tell.
Silently consider: inside the lines, centered, straight, not blocking other spaces or lanes, room for neighbors to open doors, curb distance, fire lane, no-parking or reserved signs. Never guess what the photo can’t show.
summary: one short plain sentence, max 12 words. pins: up to 3 problem spots only, x and y as fractions 0 to 1 of the photo, severity fail or warn. tips: 0 to 2 short, friendly instructions, only if something needs fixing (for example “Pull forward a little and straighten the wheel.”). verdict: correct, slightly_off, incorrect or cannot_tell.
Also give Punjabi (Gurmukhi script) translations in simple, respectful spoken Punjabi, as short as the English: summary_pa and tips_pa (same order as tips).
plates: a box for EVERY license plate visible in the photo, on any car and at any angle (even if unreadable): x and y are the top-left corner, w and h the size, all as fractions 0 to 1 of the photo. Make each box a little generous. Use an empty list if no plates are visible.
Reply with ONLY JSON, no markdown fences:
{"verdict":"","summary":"","summary_pa":"","pins":[{"x":0.5,"y":0.5,"severity":""}],"tips":[""],"tips_pa":[""],"plates":[{"x":0.1,"y":0.1,"w":0.1,"h":0.05}]}`;

// Google Gemini (has a free tier). Set GEMINI_API_KEY in Vercel. No Claude/Anthropic key needed.
const MODEL = process.env.GEMINI_MODEL || "gemini-3.1-flash-lite";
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
  if (!process.env.GEMINI_API_KEY) {
    console.error("Gemini API key is missing");
    return res.status(500).json(
      {
        error: "API key missing"
      });
  }

  console.log("Calling Gemini model:", MODEL);
  
  const r = await fetch(
  "https://generativelanguage.googleapis.com/v1beta/models/" + MODEL + ":generateContent",
  {
    method: "POST",
    headers: {
    "content-type": "application/json",
    "x-goog-api-key": process.env.GEMINI_API_KEY
  },
  body: JSON.stringify({
    contents: [{ role: "user", parts }],
    generationConfig: {
    responseMimeType: "application/json",
    maxOutputTokens: 1500
  }
})
}
);

console.log("Gemini response status:", r.status);

if (!r.ok) {
  const details = await r.json().catch(() => ({}));

  console.error(
  "Gemini API error:",
  r.status,
  details.error?.status,
  details.error?.message
);

return res.status(502).json({
  error: "Gemini API error",
  status: r.status
  });
}

const data = await r.json();

const text = ((data.candidates || [])[0]?.content?.parts || [])
.map((x) => x.text || "")
.join("")
.replace(/```json|```/g, "")
.trim();

return res.status(200).json(JSON.parse(text));

} 
catch (e) {
    console.error("Analysis failed:", e.message);
    return res.status(500).json({
    error: "Could not analyze"
    });
  }
};
