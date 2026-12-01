class AiProviderError extends Error {
  constructor(reason, message) { super(message || reason); this.reason = reason; }
}

class AiProvider {
  constructor() {
    if (new.target === AiProvider) throw new TypeError("AiProvider is abstract and cannot be instantiated directly");
  }

  get name() { throw new Error("AiProvider.name must be implemented by a subclass"); }

  async generate({ system, user, maxOutputTokens, timeoutMs }) { throw new Error("AiProvider.generate must be implemented by a subclass"); }

  async postJson(url, { headers, body, timeoutMs }) {
    let res;
    try {
      res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json", ...headers }, body: JSON.stringify(body), signal: AbortSignal.timeout(timeoutMs) });
    } catch (error) {
      throw new AiProviderError(error.name === "TimeoutError" || error.name === "AbortError" ? "timeout" : "network", `${this.name} request failed: ${error.name}`);
    }
    if (res.status === 429) throw new AiProviderError("rate_limited", `${this.name} rate limit`);
    if (!res.ok) throw new AiProviderError("http_error", `${this.name} returned HTTP ${res.status}`);
    try { return await res.json(); } catch { throw new AiProviderError("bad_response", `${this.name} returned a non-JSON body`); }
  }
}

module.exports = { AiProvider, AiProviderError };
