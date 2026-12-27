import axios from 'axios';
import nodemailer from 'nodemailer';
import { env } from '../config/env.js';

let transporter = null;
if (env.smtpHost) {
  transporter = nodemailer.createTransport({
    host: env.smtpHost,
    port: env.smtpPort,
    secure: env.smtpPort === 465,
    auth: env.smtpUser ? { user: env.smtpUser, pass: env.smtpPass } : undefined,
  });
}

export async function sendEmail({ to, subject, text, html }) {
  if (env.resendApiKey) {
    const response = await axios.post(
      'https://api.resend.com/emails',
      {
        from: env.emailFrom,
        to: Array.isArray(to) ? to : [to],
        subject,
        text,
        html: html || undefined,
      },
      {
        headers: {
          Authorization: `Bearer ${env.resendApiKey}`,
          'Content-Type': 'application/json',
        },
        timeout: 10000,
      }
    );
    return { delivered: true, mode: 'resend', messageId: response.data?.id };
  }
  if (!env.smtpHost) {
    console.info('[EMAIL SANDBOX]', { to, subject, preview: String(text).slice(0, 180) });
    return { delivered: false, mode: 'sandbox-log', message: 'Email provider not configured; email logged to console' };
  }
  const info = await transporter.sendMail({ from: env.emailFrom, to, subject, text, html });
  return { delivered: true, mode: 'smtp', messageId: info.messageId };
}

export async function sendOrderConfirmation(order, user) {
  return sendEmail({
    to: user.email,
    subject: `Order ${order.orderNumber} confirmed`,
    text: `Hello ${user.name},\n\nYour order ${order.orderNumber} has been received (total: ${order.total.toFixed(2)} ${order.currency}).\n${order.paymentStatus === 'sandbox_authorized' ? 'Sandbox/demo payment: no real charge was made.' : ''}\n\nThank you for shopping with Aurora Commerce.`,
  });
}

export async function sendPasswordReset(user, resetUrl) {
  return sendEmail({
    to: user.email,
    subject: 'Reset your Aurora Commerce password',
    text: `Hello ${user.name},\n\nUse this link to reset your password (valid 1 hour): ${resetUrl}\nIf you did not request this, ignore this email.`,
    html: `<div style="font-family:sans-serif;max-width:520px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:12px;">
      <h2 style="color:#0f172a;margin:0 0 12px;">Reset your password</h2>
      <p style="color:#334155;">Hello ${user.name},</p>
      <p style="color:#334155;">Click the button below to reset your password. This link is valid for <strong>1 hour</strong>.</p>
      <p style="margin:24px 0;"><a href="${resetUrl}" style="background:#f97316;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:bold;">Reset Password</a></p>
      <p style="color:#64748b;font-size:12px;">If you did not request this, you can safely ignore this email.</p>
    </div>`,
  });
}
