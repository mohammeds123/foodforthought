import { HttpError } from '../errors.js';

// Put one of these in front of every handler that is not public (ARCHITECTURE.md 3.3).
// Roles: 'staff', 'volunteer', 'household', 'donor'.

export function requireLogin(req, res, next) {
  if (!req.session.account) throw new HttpError(401, 'Login required');
  next();
}

// Example: router.get('/', requireRole('staff', 'volunteer'), async (req, res) => { ... });
export function requireRole(...roles) {
  return (req, res, next) => {
    const { account } = req.session;
    if (!account) throw new HttpError(401, 'Login required');
    if (!roles.includes(account.role)) throw new HttpError(403, 'Forbidden');
    next();
  };
}
