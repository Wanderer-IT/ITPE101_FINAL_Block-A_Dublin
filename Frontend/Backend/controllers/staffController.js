const dashboardService = require("../services/dashboardService");
const { ok } = require("../utils/respond");
const { decorateController } = require("../utils/decorators");

// Admin-only screens. Order status changes live in orderController (barista and admin).
module.exports = decorateController("staff", {
  dashboard: async (req, res) => ok(res, await dashboardService.summary()),
});
