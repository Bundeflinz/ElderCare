/* eslint-disable no-undef */
import nodemailer from 'nodemailer';
import dotenv from 'dotenv';

dotenv.config();

const GMAIL_USER = process.env.GMAIL_USER;
// Google shows app passwords as "abcd efgh ijkl mnop" — strip the spaces.
const GMAIL_APP_PASSWORD = (process.env.GMAIL_APP_PASSWORD || '').replace(
  /\s+/g,
  ''
);
const FROM_EMAIL = process.env.GMAIL_FROM_EMAIL || GMAIL_USER;
const FROM_NAME = process.env.GMAIL_FROM_NAME || 'ElderCare';

export const isMailerConfigured = Boolean(GMAIL_USER && GMAIL_APP_PASSWORD);

const transporter = isMailerConfigured
  ? nodemailer.createTransport({
      host: 'smtp.gmail.com',
      port: 465,
      secure: true,
      auth: { user: GMAIL_USER, pass: GMAIL_APP_PASSWORD },
      pool: true,
      maxConnections: 3,
    })
  : null;

/**
 * Checks the SMTP connection once at startup so a bad credential shows up in
 * the logs immediately instead of on the first password reset request.
 */
export const verifyMailer = async () => {
  if (!transporter) {
    console.warn(
      '[mailer] GMAIL_USER / GMAIL_APP_PASSWORD not set — emails are disabled.'
    );
    return false;
  }
  try {
    await transporter.verify();
    console.log(`[mailer] Gmail SMTP ready (${GMAIL_USER})`);
    return true;
  } catch (err) {
    console.error('[mailer] Gmail SMTP verification failed:', err.message);
    return false;
  }
};

/**
 * Sends an email. Throws if the mailer isn't configured or delivery fails.
 * @param {{ to: string, subject: string, html: string, text: string }} options
 */
export const sendEmail = async ({ to, subject, html, text }) => {
  if (!transporter) {
    throw new Error('Email service is not configured.');
  }
  return transporter.sendMail({
    from: { name: FROM_NAME, address: FROM_EMAIL },
    to,
    subject,
    html,
    text,
  });
};
