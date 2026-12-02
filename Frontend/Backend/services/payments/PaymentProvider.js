class PaymentProvider {
  constructor() {
    if (new.target === PaymentProvider) throw new TypeError("PaymentProvider is abstract and cannot be instantiated directly");
  }

  get name() { throw PaymentProvider.notImplemented("name"); }

  async createSession(order, buyer) { throw PaymentProvider.notImplemented("createSession"); }

  async getSession(sessionId) { throw PaymentProvider.notImplemented("getSession"); }

  static notImplemented(member) {
    return new Error(`${this.name}.${member} must be implemented by a subclass`);
  }
}

module.exports = PaymentProvider;
