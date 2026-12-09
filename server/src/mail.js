import nodemailer from "nodemailer";
let transporter;

function getTransporter() {
  if (!process.env.SMTP_HOST || !process.env.SMTP_USER || !process.env.SMTP_PASS) return null;
  if (!transporter) {
    const port = Number(process.env.SMTP_PORT || 587);
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure: port === 465,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
    });
  }
  return transporter;
}

export function isMailConfigured() {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
}

export async function sendEmailOtp({ to, code, purpose, name }) {
  const transport = getTransporter();
  if (!transport) {
    if (process.env.NODE_ENV === "production") {
      const error = new Error("Email delivery is not configured. Add SMTP settings to the server environment.");
      error.statusCode = 503;
      throw error;
    }
    console.info("Development Learnova " + purpose + " code for " + to + ": " + code);
    return { developmentCode: code };
  }

  const isLogin = purpose === "login";
  const subject = isLogin ? "Your Learnova sign-in code" : "Verify your Learnova email";
  const safeName = String(name || "").replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]);
  const greeting = safeName ? "Hi " + safeName + "," : "Hello,";
  const action = isLogin ? "Use this one-time code to finish signing in." : "Use this one-time code to verify your email address.";
  const html = "<div style=\"max-width:560px;margin:24px auto;padding:30px 28px;border:1px solid #e5e7df;border-radius:16px;background:#fffefa;color:#203029;font-family:'DM Sans',Arial,sans-serif\">"
    + "<p style=\"margin:0 0 24px;color:#1a795e;font-family:Manrope,Arial,sans-serif;font-size:22px;font-weight:800;letter-spacing:-1px\">Learnova<span style=\"color:#e5886b\">.</span></p>"
    + "<p style=\"margin:0 0 10px\">" + greeting + "</p><p style=\"margin:0 0 22px;color:#65746a;line-height:1.65\">" + action + "</p>"
    + "<div style=\"padding:18px;border-radius:12px;background:#e4f0e8;color:#155b49;text-align:center;font-family:Manrope,Arial,sans-serif;font-size:32px;font-weight:800;letter-spacing:8px\">" + code + "</div>"
    + "<p style=\"margin:20px 0 0;color:#738078;font-size:13px;line-height:1.6\">This code expires in 10 minutes. If you did not request it, you can ignore this email.</p></div>";
  const text = greeting + "\n\n" + action + "\n\nYour code: " + code + "\n\nIt expires in 10 minutes. If you did not request it, you can ignore this email.";
  try {
    await transport.sendMail({
      from: process.env.MAIL_FROM || "Learnova <no-reply@example.com>",
      to,
      subject,
      text,
      html
    });
  } catch {
    const error = new Error("We couldn’t send the email code. Check the site’s SMTP settings and try again.");
    error.statusCode = 503;
    throw error;
  }
  return {};
}

export async function sendActionEmail({ to, subject, url, action }) {
  const transport = getTransporter();
  if (!transport) {
    if (process.env.NODE_ENV === "production") throw new Error("Email delivery is not configured.");
    console.info("Development " + action + " link for " + to + ": " + url);
    return;
  }
  await transport.sendMail({
    from: process.env.MAIL_FROM || "Learnova <no-reply@example.com>",
    to,
    subject,
    text: "Use this link to " + action + ":\n\n" + url + "\n\nIf you did not request this, you can ignore this email.",
    html: "<div style='font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#17211d'><h1 style='color:#17805f'>Learnova</h1><p>Use this link to " + action + ":</p><p><a href='" + url + "' style='display:inline-block;background:#17805f;color:white;padding:12px 18px;border-radius:8px;text-decoration:none'>Continue</a></p><p>If you did not request this, you can ignore this email.</p></div>"
  });
}

