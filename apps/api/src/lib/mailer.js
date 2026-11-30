const nodemailer = require("nodemailer");
const { env } = require("./env");

let transporter;

function getTransporter() {
  if (!env.smtpHost) return null;
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: env.smtpHost,
      port: env.smtpPort,
      secure: env.smtpSecure,
      auth: env.smtpUser ? { user: env.smtpUser, pass: env.smtpPass } : undefined,
      // nodemailer's own default (socketTimeout) is 10 minutes of inactivity
      // before it gives up — far longer than this should ever hold open the
      // customer sign-up/resend-code request that awaits sendVerificationCode
      // inline. connectionTimeout/greetingTimeout keep their already-sane
      // defaults (2 min / 30s); only the inactivity window is tightened.
      socketTimeout: 30 * 1000,
    });
  }
  return transporter;
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);
}

// Converts the lightweight Markdown-style markup the admin Advertisement
// page's toolbar writes into bodyText (see apps/admin/app/advertisement/
// page.jsx's AdTextToolbar) into real HTML, so a staff member clicking Bold
// there actually renders bold in the recipient's inbox. bodyText is always
// escaped first — markers are matched and re-inserted as tags *after*
// escaping, so nothing a customer-adjacent admin types can inject markup
// beyond this fixed set of tags.
//
// Order matters: bold (**) before italic (*) so "**x**" isn't first read as
// italic-italic. Bullet lines ("- " at line start) are grouped into a single
// <ul> rather than wrapping each line in its own list — consecutive bullet
// lines in the source are meant to be one list, not several one-item lists.
function markupToHtml(bodyText) {
  const lines = escapeHtml(bodyText).split("\n");
  const htmlLines = [];
  let inList = false;

  function closeList() {
    if (inList) {
      htmlLines.push("</ul>");
      inList = false;
    }
  }

  for (const line of lines) {
    const bulletMatch = line.match(/^- (.*)$/);
    if (bulletMatch) {
      if (!inList) {
        htmlLines.push("<ul style=\"margin:8px 0;padding-left:20px\">");
        inList = true;
      }
      htmlLines.push(`<li>${bulletMatch[1]}</li>`);
      continue;
    }
    closeList();
    htmlLines.push(line === "" ? "<br>" : `<p style="margin:0 0 8px">${line}</p>`);
  }
  closeList();

  return htmlLines
    .join("")
    .replace(/\*\*(.+?)\*\*/g, "<b>$1</b>")
    .replace(/\*(.+?)\*/g, "<i>$1</i>")
    .replace(/__(.+?)__/g, "<u>$1</u>");
}

// Sends the 6-digit sign-up verification code. Throws if it cannot be
// delivered — the caller must surface that instead of telling the customer a
// code is on its way when it isn't.
//
// With no SMTP configured, non-production environments print the code to the
// API console so the flow is testable locally. Production never does: a
// misconfigured deploy must fail loudly, and the code must never be logged
// where a customer-facing environment's logs could expose it.
async function sendVerificationCode({ to, firstName, code, expiresInMinutes }) {
  const transport = getTransporter();

  if (!transport) {
    if (env.nodeEnv === "production") {
      throw new Error("SMTP is not configured (SMTP_HOST is unset); cannot send verification emails");
    }
    console.log(`[mailer] SMTP not configured — verification code for ${to}: ${code}`);
    return { delivered: false };
  }

  const text = [
    `Hi ${firstName},`,
    "",
    `Your Big Ed's verification code is: ${code}`,
    "",
    `It expires in ${expiresInMinutes} minutes. If you didn't try to create an account, you can ignore this email.`,
  ].join("\n");

  const html = `
    <p>Hi ${escapeHtml(firstName)},</p>
    <p>Your Big Ed's verification code is:</p>
    <p style="font-size:28px;font-weight:700;letter-spacing:6px;margin:16px 0">${escapeHtml(code)}</p>
    <p>It expires in ${expiresInMinutes} minutes. If you didn't try to create an account, you can ignore this email.</p>
  `;

  await transport.sendMail({
    from: env.mailFrom,
    to,
    subject: `${code} is your Big Ed's verification code`,
    text,
    html,
  });
  return { delivered: true };
}

// Sends one advertisement email to one customer. Throws if it cannot be
// delivered — the caller (advertisements.routes.js's background send loop)
// catches this per-recipient so one failure doesn't stop the rest of the
// batch. bodyText is plain text typed by staff with this app's own lightweight
// markup (see markupToHtml above) for bold/italic/underline/bullets, not raw
// HTML. An imageUrl — already a hosted Cloudinary URL, not a file — is simply
// embedded as an <img src>, avoiding a MIME attachment and the size limits
// that come with one.
//
// Same no-SMTP-configured console-log fallback as sendVerificationCode: local
// dev without SMTP_HOST set can still exercise the full send flow.
async function sendAdvertisement({ to, name, subject, bodyText, imageUrl }) {
  const transport = getTransporter();
  const greetingName = name ? name.split(" ")[0] : "there";

  if (!transport) {
    if (env.nodeEnv === "production") {
      throw new Error("SMTP is not configured (SMTP_HOST is unset); cannot send advertisement emails");
    }
    console.log(`[mailer] SMTP not configured — advertisement for ${to}: ${subject}`);
    return { delivered: false };
  }

  // The plain-text fallback keeps the raw markers (**bold**, - bullets) as
  // typed — unstyled but still readable — for mail clients that render text
  // over html.
  const text = [`Hi ${greetingName},`, "", bodyText].join("\n");

  const html = `
    <p>Hi ${escapeHtml(greetingName)},</p>
    ${markupToHtml(bodyText)}
    ${imageUrl ? `<p><img src="${escapeHtml(imageUrl)}" alt="" style="max-width:100%;height:auto"></p>` : ""}
  `;

  await transport.sendMail({
    from: env.mailFrom,
    to,
    subject,
    text,
    html,
  });
  return { delivered: true };
}

module.exports = { sendVerificationCode, sendAdvertisement };
