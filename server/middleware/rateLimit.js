import { rateLimit } from 'express-rate-limit';

const limitedResponse = (message) => (req, res, _next, options) =>
  res.status(options.statusCode).json({ message });

// Limits how many reset emails one IP can trigger (protects the Gmail quota
// and stops anyone flooding a user's inbox).
export const forgotPasswordLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: limitedResponse(
    'Too many reset requests. Please wait 15 minutes and try again.'
  ),
});

export const resetPasswordLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: limitedResponse(
    'Too many attempts. Please wait a few minutes and try again.'
  ),
});
