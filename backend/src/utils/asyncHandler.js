// Express 5 forwards rejected promises automatically; kept for clarity/compat.
module.exports = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
