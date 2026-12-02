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
