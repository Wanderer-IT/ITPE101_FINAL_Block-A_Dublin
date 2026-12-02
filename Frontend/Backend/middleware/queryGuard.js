const { UnprocessableError } = require("../utils/errors");

module.exports = function queryGuard(req, res, next) {
  const bad = Object.entries(req.query || {}).filter(([, v]) => typeof v !== "string");
  if (bad.length) {
    throw new UnprocessableError("Invalid query parameters", "VALIDATION_ERROR", bad.map(([field]) => ({ field, message: `${field} must be a single text value` })));
  }
  next();
};
