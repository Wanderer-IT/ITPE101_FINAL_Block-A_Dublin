const PRIMARY_MODEL = process.env.GEMINI_MODEL || "gemini-3.8-flash";
const FALLBACK_MODEL = process.env.GEMINI_FALLBACK_MODEL || "";

class GeminiError extends Error {
  constructor(reason, status, detail) {
    super(detail || reason);
    this.name = "GeminiError";
    this.reason = reason;
    this.status = status;
  }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const retryable = (status) => status === 429 || status >= 500;

class GeminiProvider {
  constructor({ apiKey = process.env.GEMINI_API_KEY } = {}) {
    this.apiKey = (apiKey || "").trim().replace(/^["']|["']$/g, "");
  }

  async callModel(model, { system, user, maxOutputTokens, thinkingLevel, timeoutMs }) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;

    const generationConfig = {
      maxOutputTokens,
      temperature: 0.4,
      responseMimeType: "application/json",
    };

    if (thinkingLevel) {
      generationConfig.thinkingConfig = { thinkingLevel };
    }

    const body = {
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: "user", parts: [{ text: user }] }],
      generationConfig,
    };

    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": this.apiKey },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });

    if (!res.ok) {
      const text = await res.text();
      console.error(`[gemini] HTTP ${res.status} model=${model}: ${text.slice(0, 300)}`);
      throw new GeminiError("http_error", res.status, text.slice(0, 300));
    }

    const data = await res.json();
    const candidate = data?.candidates?.[0];
    const parts = candidate?.content?.parts || [];

    // Exclude internal thought parts if present
    const out = parts
      .filter((p) => !p.thought)
      .map((p) => p.text || "")
      .join("")
      .trim();

    if (!out) {
      const reason =
        candidate?.finishReason ||
        data?.promptFeedback?.blockReason ||
        "no text";
      console.error(
        "[gemini] empty response:",
        JSON.stringify({
          finishReason: candidate?.finishReason,
          usageMetadata: data?.usageMetadata,
          promptFeedback: data?.promptFeedback,
        }).slice(0, 300)
      );
      throw new GeminiError("empty_response", 200, reason);
    }

    return out;
  }

  async generate({
    system,
    user,
    maxOutputTokens = 1024,
    thinkingLevel = "low",
    timeoutMs = 10000,
  }) {
    if (!this.apiKey) {
      throw new GeminiError("missing_api_key", 0, "GEMINI_API_KEY is not set");
    }

    const models = [PRIMARY_MODEL, FALLBACK_MODEL].filter(Boolean);
    const delays = [0, 800, 1800];
    let lastError;

    for (const model of models) {
      for (const delay of delays) {
        if (delay) await sleep(delay);
        try {
          return await this.callModel(model, {
            system,
            user,
            maxOutputTokens,
            thinkingLevel,
            timeoutMs,
          });
        } catch (err) {
          if (err instanceof GeminiError) {
            lastError = err;
            if (!retryable(err.status)) break; // move to fallback model if available
          } else {
            console.error("[gemini] network/timeout:", err.name, err.message);
            lastError = new GeminiError(
              err.name === "TimeoutError" ? "timeout" : "network_error",
              0,
              err.message
            );
          }
        }
      }
    }
    throw lastError;
  }
}

module.exports = GeminiProvider;