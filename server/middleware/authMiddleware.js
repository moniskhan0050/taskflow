import jwt from 'jsonwebtoken';
import User from '../models/User.js';

export async function protect(req, res, next) {
  const [scheme, token] = req.headers.authorization?.split(' ') ?? [];
  if (scheme !== 'Bearer' || !token) {
    return res.status(401).json({ message: 'Not authorized, no token' });
  }

  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return res.status(401).json({ message: 'Session expired or invalid, please log in again' });
  }

  const user = await User.findById(payload.id);
  if (!user) return res.status(401).json({ message: 'Account no longer exists' });
  if (user.passwordChangedAt && payload.iat * 1000 < user.passwordChangedAt.getTime()) {
    return res.status(401).json({ message: 'Password was changed, please log in again' });
  }

  req.user = user; // controllers scope every query with req.user.id
  next();
}
