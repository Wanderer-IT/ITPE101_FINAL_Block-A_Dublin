const dashboardService = require("../services/dashboardService");
const contactService = require("../services/contactService");
const { parsePagination } = require("../utils/helpers");
const { UnprocessableError } = require("../utils/errors");
const { ok } = require("../utils/respond");
const { decorateController } = require("../utils/decorators");

// Admin dashboard lives here. Order status changes live in orderController (barista and admin).
// The Customer Help inbox is open to both admin and barista.
module.exports = decorateController("staff", {
  dashboard: async (req, res) => ok(res, await dashboardService.summary()),

  helpList: async (req, res) => {
    const { status } = req.query;
    if (status !== undefined && ![...contactService.HELP_STATUSES, "all"].includes(status)) {
      throw new UnprocessableError("Invalid query parameters", "VALIDATION_ERROR", [{ field: "status", message: "status must be one of: open, closed, all" }]);
    }
    const { items, meta } = await contactService.listForStaff(req.query, parsePagination(req.query, { defaultLimit: 10 }));
    ok(res, items, meta);
  },
  helpSetStatus: async (req, res) => ok(res, await contactService.setStatus(req.params.id, req.body.status)),
});
