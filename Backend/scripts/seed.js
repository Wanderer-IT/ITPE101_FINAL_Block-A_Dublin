const { runSeed } = require("../db/bootstrap");

runSeed()
  .then((r) => { console.log(r.seeded ? "Seed complete: demo data added." : "Seed complete: catalog topped up, existing demo data kept (nothing duplicated)."); })
  .catch((e) => { console.error(`Seed failed: ${e.cause || e.message}`); process.exit(1); });
