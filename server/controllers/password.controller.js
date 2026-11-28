/* eslint-disable no-undef */
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import validator from 'validator';
import User from '../models/auth.model.js';
import { sendEmail } from '../utils/mailer.js';
import {
  passwordChangedEmail,
  passwordResetEmail,
} from '../utils/emailTemplates.js';

const RESET_TTL_MINUTES =
  Number(process.env.PASSWORD_RESET_TTL_MINUTES) > 0
    ? Number(process.env.PASSWORD_RESET_TTL_MINUTES)
    : 30;
// Minimum gap between two reset emails for the same account.
const RESEND_COOLDOWN_MS = 60 * 1000;

const GENERIC_FORGOT_MESSAGE =
  "If an account exists for that email, we've sent a link to reset your password.";
const INVALID_LINK_MESSAGE =
  'This reset link is invalid or has expired. Please request a new one.';

// Same rules the Register page enforces.
export const PASSWORD_RULES = {
  minLength: 8,
  minLowercase: 1,
  minUppercase: 1,
  minNumbers: 1,
  minSymbols: 1,
};
const PASSWORD_RULES_MESSAGE =
  'Password must be at least 8 characters and include an uppercase letter, a lowercase letter, a number and a special character.';

const clientUrl = () =>
  (process.env.CLIENT_URL || process.env.DEV_URL || 'http://localhost:5173')
    .trim()
    .replace(/\/+$/, '');

const hashToken = (token) =>
  crypto.createHash('sha256').update(token).digest('hex');

// Reset tokens are 64 hex chars; reject anything else before touching the DB.
const isWellFormedToken = (token) =>
  typeof token === 'string' && /^[a-f0-9]{64}$/i.test(token);

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// "jane.doe@gmail.com" -> "ja******@gmail.com"
const maskEmail = (email) => {
  const [local, domain] = email.split('@');
  const visible = local.slice(0, Math.min(2, local.length));
  return `${visible}${'*'.repeat(Math.max(local.length - visible.length, 3))}@${domain}`;
};

const findUserByValidToken = (token, extraFields = '') =>
  User.findOne({
    passwordResetToken: hashToken(token),
    passwordResetExpires: { $gt: new Date() },
  }).select(`+passwordResetToken +passwordResetExpires ${extraFields}`.trim());

/**
 * POST /api/forgot-password  { email }
 * Always answers with the same message whether or not the email is
 * registered, so the endpoint can't be used to discover accounts.
 */
export const forgotPassword = async (req, res) => {
  const email =
    typeof req.body?.email === 'string' ? req.body.email.trim() : '';

  if (!email) {
    return res.status(400).json({ message: 'Email is required.' });
  }
  if (!validator.isEmail(email)) {
    return res
      .status(400)
      .json({ message: 'Please enter a valid email address.' });
  }

  try {
    // Registration stores emails as typed, so match case-insensitively.
    const user = await User.findOne({
      email: new RegExp(`^${escapeRegex(email)}$`, 'i'),
    }).select('+passwordResetRequestedAt');

    if (!user) {
      return res.status(200).json({ message: GENERIC_FORGOT_MESSAGE });
    }

    // Quietly ignore rapid repeat requests: the previous email is still valid.
    if (
      user.passwordResetRequestedAt &&
      Date.now() - user.passwordResetRequestedAt.getTime() < RESEND_COOLDOWN_MS
    ) {
      return res.status(200).json({ message: GENERIC_FORGOT_MESSAGE });
    }

    const rawToken = crypto.randomBytes(32).toString('hex');
    const now = new Date();

    // A new request replaces any earlier token, so older links stop working.
    await User.updateOne(
      { _id: user._id },
      {
        $set: {
          passwordResetToken: hashToken(rawToken),
          passwordResetExpires: new Date(
            now.getTime() + RESET_TTL_MINUTES * 60 * 1000
          ),
          passwordResetRequestedAt: now,
        },
      }
    );

    const resetUrl = `${clientUrl()}/reset-password/${rawToken}`;
    const message = passwordResetEmail({
      firstName: user.firstName,
      resetUrl,
      expiresInMinutes: RESET_TTL_MINUTES,
    });

    try {
      await sendEmail({ to: user.email, ...message });
    } catch (mailError) {
      console.error('[forgotPassword] Failed to send reset email:', mailError);
      // Don't leave a live token behind for an email that never arrived.
      await User.updateOne(
        { _id: user._id },
        {
          $unset: {
            passwordResetToken: 1,
            passwordResetExpires: 1,
            passwordResetRequestedAt: 1,
          },
        }
      );
      return res.status(502).json({
        message:
          "We couldn't send the reset email right now. Please try again in a few minutes.",
      });
    }

    return res.status(200).json({ message: GENERIC_FORGOT_MESSAGE });
  } catch (error) {
    console.error('[forgotPassword] Error:', error);
    return res
      .status(500)
      .json({ message: 'Something went wrong. Please try again later.' });
  }
};

/**
 * GET /api/reset-password/:token
 * Lets the reset page check the link before showing the form.
 */
export const validateResetToken = async (req, res) => {
  const { token } = req.params;
  if (!isWellFormedToken(token)) {
    return res.status(400).json({ valid: false, message: INVALID_LINK_MESSAGE });
  }

  try {
    const user = await findUserByValidToken(token);
    if (!user) {
      return res
        .status(400)
        .json({ valid: false, message: INVALID_LINK_MESSAGE });
    }
    return res.status(200).json({
      valid: true,
      email: maskEmail(user.email),
      expiresAt: user.passwordResetExpires,
    });
  } catch (error) {
    console.error('[validateResetToken] Error:', error);
    return res
      .status(500)
      .json({ message: 'Something went wrong. Please try again later.' });
  }
};

/**
 * POST /api/reset-password/:token  { password, confirmPassword }
 */
export const resetPassword = async (req, res) => {
  const { token } = req.params;
  const { password, confirmPassword } = req.body || {};

  if (!isWellFormedToken(token)) {
    return res.status(400).json({ message: INVALID_LINK_MESSAGE });
  }
  if (!password || !confirmPassword) {
    return res
      .status(400)
      .json({ message: 'Please enter and confirm your new password.' });
  }
  if (typeof password !== 'string' || password.length > 128) {
    return res
      .status(400)
      .json({ message: 'Password must be at most 128 characters.' });
  }
  if (password !== confirmPassword) {
    return res.status(400).json({ message: 'Passwords do not match.' });
  }
  if (!validator.isStrongPassword(password, PASSWORD_RULES)) {
    return res.status(400).json({ message: PASSWORD_RULES_MESSAGE });
  }

  try {
    const user = await findUserByValidToken(token, '+password');
    if (!user) {
      return res.status(400).json({ message: INVALID_LINK_MESSAGE });
    }

    if (await bcrypt.compare(password, user.password)) {
      return res.status(400).json({
        message: 'Your new password must be different from your current one.',
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    // Back-dated 1s so a login right after the reset (JWT iat is in whole
    // seconds) isn't treated as "issued before the change".
    const changedAt = new Date(Date.now() - 1000);

    // Consume the token in the same atomic write that sets the password, so a
    // link can't be used twice even by two simultaneous requests.
    const updated = await User.findOneAndUpdate(
      { _id: user._id, passwordResetToken: hashToken(token) },
      {
        $set: { password: hashedPassword, passwordChangedAt: changedAt },
        $unset: {
          passwordResetToken: 1,
          passwordResetExpires: 1,
          passwordResetRequestedAt: 1,
        },
      },
      { new: true }
    );

    if (!updated) {
      return res.status(400).json({ message: INVALID_LINK_MESSAGE });
    }

    // Security notice. The reset already succeeded, so a failure is only logged.
    sendEmail({
      to: updated.email,
      ...passwordChangedEmail({
        firstName: updated.firstName,
        loginUrl: `${clientUrl()}/login`,
        changedAt: new Date(),
      }),
    }).catch((mailError) =>
      console.error(
        '[resetPassword] Failed to send confirmation email:',
        mailError.message
      )
    );

    return res
      .clearCookie('authToken', { httpOnly: true, secure: true, sameSite: 'None' })
      .status(200)
      .json({
        message: 'Your password has been reset. You can now log in.',
      });
  } catch (error) {
    console.error('[resetPassword] Error:', error);
    return res
      .status(500)
      .json({ message: 'Something went wrong. Please try again later.' });
  }
};
