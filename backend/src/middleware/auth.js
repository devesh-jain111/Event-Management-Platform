const ApiError = require('../utils/ApiError');
const { verifyToken } = require('../utils/token');
const { User } = require('../models');

async function loadUser(req) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) return null;
  let payload;
  try {
    payload = verifyToken(token);
  } catch {
    throw ApiError.unauthorized('Invalid or expired token');
  }
  const user = await User.findById(payload.sub);
  if (!user || !user.isActive) throw ApiError.unauthorized('Account not found or disabled');
  return user;
}

exports.protect = async (req, res, next) => {
  const user = await loadUser(req);
  if (!user) throw ApiError.unauthorized();
  req.user = user;
  next();
};

exports.optionalAuth = async (req, res, next) => {
  try {
    req.user = (await loadUser(req)) || undefined;
  } catch {
    req.user = undefined;
  }
  next();
};

exports.authorize = (...roles) => (req, res, next) => {
  if (!req.user || !roles.includes(req.user.role)) throw ApiError.forbidden();
  next();
};
