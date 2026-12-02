// Creates (or promotes) the staff accounts for the Brew Go admin / barista screens.
//   npm run staff:create                      -> admin@brewgo.ph + barista@brewgo.ph with the demo passwords
//   npm run staff:create -- barista you@x.com "Strong#Pass1" "Your Name" 09171234567
// Safe to run again: an existing email is only updated to the requested role (password is kept).
require("../config");
const { users } = require("../repositories");
const { hashPassword } = require("../utils/password");
const { nowIso } = require("../utils/helpers");

const DEFAULTS = [
  { role: "admin", email: "admin@brewgo.ph", password: "Admin123!", fullName: "Brew Go Admin", phone: "09170000000" },
  { role: "barista", email: "barista@brewgo.ph", password: "Barista123!", fullName: "Brew Go Barista", phone: "09170000001" },
];

async function ensure({ role, email, password, fullName, phone }) {
  const existing = await users.findByEmail(email);
  if (existing) {
    if (existing.role !== role) await users.update(existing.id, { role });
    return `${email}: already existed, role set to ${role}`;
  }
  await users.create({
    role, fullName, email: email.toLowerCase(), phone, address: "BGC High Street, Taguig City",
    passwordHash: hashPassword(password), avatarUrl: null, pointsBalance: 0, lifetimePoints: 0, createdAt: nowIso(),
  });
  return `${email}: created as ${role}`;
}

async function main() {
  const [role, email, password, fullName, phone] = process.argv.slice(2);
  const list = role
    ? [{ role, email, password, fullName: fullName || email, phone: phone || `0917${String(Date.now()).slice(-7)}` }]
    : DEFAULTS;
  for (const account of list) {
    if (!["admin", "barista"].includes(account.role) || !account.email || !account.password) throw new Error("Usage: staff:create -- <admin|barista> <email> <password> [fullName] [phone]");
    console.log(await ensure(account));
  }
}

main().catch((e) => { console.error(`Could not create staff: ${e.cause || e.message}`); process.exit(1); });
