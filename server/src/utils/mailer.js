// Tiny mailer module. Everything that sends email goes through sendMail(), so
// switching from "print to console" to real email later only touches this file.
//
// Development (default): the email is printed to the SERVER CONSOLE, so you can
// copy the password-reset link from the terminal. No email service needed.
//
// Production: set SMTP_HOST (plus SMTP_PORT, SMTP_USER, SMTP_PASS, MAIL_FROM)
// and run `npm install nodemailer`. Nothing else in the app has to change.

async function sendMail({ to, subject, text }) {
  if (process.env.SMTP_HOST) {
    let nodemailer;
    try {
      nodemailer = require('nodemailer'); // loaded only when SMTP is configured
    } catch (err) {
      throw new Error('SMTP_HOST is set but nodemailer is not installed. Run: npm install nodemailer');
    }
    const transport = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT) || 587,
      auth: process.env.SMTP_USER
        ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
        : undefined,
    });
    await transport.sendMail({
      from: process.env.MAIL_FROM || 'no-reply@example.com',
      to,
      subject,
      text,
    });
    return;
  }

  // Console "transport" (quiet while running tests).
  if (process.env.NODE_ENV !== 'test') {
    console.log('\n----- EMAIL (development: printed instead of sent) -----');
    console.log(`To:      ${to}`);
    console.log(`Subject: ${subject}`);
    console.log(text);
    console.log('--------------------------------------------------------\n');
  }
}

module.exports = { sendMail };
