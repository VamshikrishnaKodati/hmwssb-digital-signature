const jwt = require('jsonwebtoken');
const { validateJwtSecret } = require('../utils/security');
const { requireCurrentIdentity } = require('./reportAccess');

const JWT_SECRET = validateJwtSecret();

function authenticate(req, res, next) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return res.status(401).json({ success: false, message: 'No token provided' });
  }
  try {
    req.user = jwt.verify(header.split(' ')[1], JWT_SECRET);
    // Legacy staff sessions have no audience. External sessions can never be staff.
    if (req.user.aud && req.user.aud !== 'wms-staff')
      return res.status(401).json({ success: false, message: 'Invalid session audience' });
    return requireCurrentIdentity(req, res, next);
  } catch {
    return res.status(401).json({ success: false, message: 'Invalid or expired token' });
  }
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.Designation)) {
      return res.status(403).json({
        success: false,
        message: `Access denied. Required role: ${roles.join(' or ')}`,
      });
    }
    next();
  };
}

module.exports = { authenticate, requireRole, JWT_SECRET };
