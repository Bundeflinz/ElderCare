/* eslint-disable no-undef */
const APP_NAME = process.env.GMAIL_FROM_NAME || 'ElderCare';
const BRAND = '#2563eb';

const escapeHtml = (value = '') =>
  String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

// Table-based layout with inline styles: the only thing that renders the same
// in Gmail, Outlook and Apple Mail.
const layout = ({ preheader, heading, body }) => `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="color-scheme" content="light">
  <title>${escapeHtml(heading)}</title>
</head>
<body style="margin:0;padding:0;background:#f3f4f6;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#111827;">
  <span style="display:none!important;visibility:hidden;opacity:0;height:0;width:0;overflow:hidden;">${escapeHtml(preheader)}</span>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3f4f6;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 4px 16px rgba(0,0,0,0.06);">
          <tr>
            <td style="background:${BRAND};padding:24px 32px;">
              <span style="font-size:20px;font-weight:700;color:#ffffff;letter-spacing:0.2px;">&#10084;&#65039; ${escapeHtml(APP_NAME)}</span>
            </td>
          </tr>
          <tr>
            <td style="padding:32px;">
              <h1 style="margin:0 0 16px;font-size:22px;line-height:1.3;color:#111827;">${escapeHtml(heading)}</h1>
              ${body}
            </td>
          </tr>
          <tr>
            <td style="padding:20px 32px;background:#f9fafb;border-top:1px solid #e5e7eb;font-size:12px;line-height:1.5;color:#6b7280;">
              This is an automated message from ${escapeHtml(APP_NAME)}. Please don't reply to this email.
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

const paragraph = (html) =>
  `<p style="margin:0 0 16px;font-size:15px;line-height:1.6;color:#374151;">${html}</p>`;

export const passwordResetEmail = ({ firstName, resetUrl, expiresInMinutes }) => {
  const name = escapeHtml(firstName || 'there');
  const url = escapeHtml(resetUrl);

  const html = layout({
    preheader: `Reset your ${APP_NAME} password. This link expires in ${expiresInMinutes} minutes.`,
    heading: 'Reset your password',
    body: `
      ${paragraph(`Hi ${name},`)}
      ${paragraph(`We received a request to reset the password for your ${escapeHtml(APP_NAME)} account. Click the button below to choose a new one.`)}
      <table role="presentation" cellpadding="0" cellspacing="0" style="margin:24px 0;">
        <tr>
          <td style="border-radius:8px;background:${BRAND};">
            <a href="${url}" target="_blank" style="display:inline-block;padding:12px 28px;font-size:15px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:8px;">Reset password</a>
          </td>
        </tr>
      </table>
      ${paragraph(`This link expires in <strong>${expiresInMinutes} minutes</strong> and can only be used once.`)}
      ${paragraph(`If the button doesn't work, copy and paste this link into your browser:<br><a href="${url}" style="color:${BRAND};word-break:break-all;">${url}</a>`)}
      <div style="margin-top:24px;padding:14px 16px;background:#fef3c7;border-radius:8px;font-size:13px;line-height:1.5;color:#92400e;">
        Didn't ask for this? You can safely ignore this email — your password won't change unless you open the link above.
      </div>`,
  });

  const text = [
    `Hi ${firstName || 'there'},`,
    '',
    `We received a request to reset the password for your ${APP_NAME} account.`,
    'Open the link below to choose a new password:',
    '',
    resetUrl,
    '',
    `This link expires in ${expiresInMinutes} minutes and can only be used once.`,
    '',
    "Didn't ask for this? You can ignore this email — your password won't change.",
  ].join('\n');

  return { subject: `Reset your ${APP_NAME} password`, html, text };
};

export const passwordChangedEmail = ({ firstName, loginUrl, changedAt }) => {
  const name = escapeHtml(firstName || 'there');
  const when = changedAt.toUTCString();

  const html = layout({
    preheader: `Your ${APP_NAME} password was just changed.`,
    heading: 'Your password was changed',
    body: `
      ${paragraph(`Hi ${name},`)}
      ${paragraph(`The password for your ${escapeHtml(APP_NAME)} account was changed on <strong>${escapeHtml(when)}</strong>. For your security, you've been signed out on all devices.`)}
      <table role="presentation" cellpadding="0" cellspacing="0" style="margin:24px 0;">
        <tr>
          <td style="border-radius:8px;background:${BRAND};">
            <a href="${escapeHtml(loginUrl)}" target="_blank" style="display:inline-block;padding:12px 28px;font-size:15px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:8px;">Log in</a>
          </td>
        </tr>
      </table>
      <div style="padding:14px 16px;background:#fee2e2;border-radius:8px;font-size:13px;line-height:1.5;color:#991b1b;">
        <strong>Wasn't you?</strong> Reset your password right away using "Forgot password" on the login page, and check your account for anything unusual.
      </div>`,
  });

  const text = [
    `Hi ${firstName || 'there'},`,
    '',
    `The password for your ${APP_NAME} account was changed on ${when}.`,
    "For your security, you've been signed out on all devices.",
    '',
    `Log in: ${loginUrl}`,
    '',
    "Wasn't you? Reset your password immediately using 'Forgot password' on the login page.",
  ].join('\n');

  return { subject: `Your ${APP_NAME} password was changed`, html, text };
};
