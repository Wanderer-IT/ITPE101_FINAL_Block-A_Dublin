const DEFAULT_MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash";

class GeminiError extends Error {
  constructor(reason, status, detail) {
    super(detail || reason);
    this.name = "GeminiError";
    this.reason = reason; // shows up in your advisor's log
    this.status = status;
  }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

class GeminiProvider {
  constructor({ apiKey = process.env.GEMINI_API_KEY, model = DEFAULT_MODEL } = {}) {
    this.apiKey = (apiKey || "").trim().replace(/^["']|["']$/g, "");
    this.model = model;
  }

  async generate({ system, user, maxOutputTokens = 512, timeoutMs = 10000 }) {
    if (!this.apiKey) throw new GeminiError("missing_api_key", 0, "GEMINI_API_KEY is not set");

    const url = `https://generativelanguage.googleapis.com/v1beta/models/${this.model}:generateContent`;
    const body = {
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: "user", parts: [{ text: user }] }],
      generationConfig: {
        maxOutputTokens,
        temperature: 0.4,
        responseMimeType: "application/json",
        thinkingConfig: { thinkingBudget: 0 },
      },
    };

    let lastError;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const res = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-goog-api-key": this.apiKey },
          body: JSON.stringify(body),
          signal: AbortSignal.timeout(timeoutMs),
        });

        if (!res.ok) {
          const text = await res.text();
          console.error(`[gemini] HTTP ${res.status} model=${this.model}: ${text.slice(0, 400)}`);
          lastError = new GeminiError("http_error", res.status, text.slice(0, 300));
          if (res.status === 429 || res.status >= 500) { await sleep(700); continue; } // retry once
          throw lastError;
        }

        const data = await res.json();
        const parts = data?.candidates?.[0]?.content?.parts || [];
        const out = parts.map((p) => p.text || "").join("").trim();
        if (!out) {
          console.error("[gemini] empty response:", JSON.stringify(data).slice(0, 400));
          throw new GeminiError("empty_response", 200, data?.promptFeedback?.blockReason || "no text");
        }
        return out;
      } catch (err) {
        if (err instanceof GeminiError) { lastError = err; if (err.status !== 429 && err.status < 500) throw err; }
        else {
          console.error("[gemini] network/timeout:", err.name, err.message);
          lastError = new GeminiError(err.name === "TimeoutError" ? "timeout" : "network_error", 0, err.message);
          await sleep(500);
        }
      }
    }
    throw lastError;
  }
}

module.exports = GeminiProvider;