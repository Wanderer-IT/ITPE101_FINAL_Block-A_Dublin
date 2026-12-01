require("../config");
const { products } = require("../repositories");
const { buildOptionGroups } = require("../services/optionTemplates");

(async () => {
  const all = await products.findAll();
  for (const p of all) {
    await products.update(p.id, { optionGroups: buildOptionGroups(p.category, { plantBased: p.plantBased, name: p.name }) });
    console.log(`Updated ${p.name}`);
  }
  console.log(`Done: ${all.length} products refreshed.`);
  process.exit(0);
})().catch((e) => { console.error(`Failed: ${e.cause || e.message}`); process.exit(1); });
