class OrderEvents {
  constructor() { this.listeners = new Map(); }

  subscribe(event, listener) {
    if (!this.listeners.has(event)) this.listeners.set(event, []);
    this.listeners.get(event).push(listener);
    return () => this.listeners.set(event, this.listeners.get(event).filter((l) => l !== listener));
  }

  async publish(event, payload) {
    for (const listener of this.listeners.get(event) || []) {
      try { await listener(payload); } catch (error) { console.error(`[order-events] ${event} listener failed: ${error.message}`); }
    }
  }

  count(event) { return (this.listeners.get(event) || []).length; }
}

module.exports = new OrderEvents();
