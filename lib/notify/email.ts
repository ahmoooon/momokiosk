import { createTransport, type Transporter } from 'nodemailer';
import { isNotifyFake, type SendResult } from './telegram.ts';

// Email through a Gmail account (SMTP + app password): free, about 500 a day.
// shortcut: a personal Gmail sender suits the demo; switch to Resend once the hotel has a verified domain.

/** Off until GMAIL_USER and GMAIL_APP_PASSWORD are set; nothing is sent or logged before then. */
export const emailEnabled = () => isNotifyFake() || Boolean(process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD);

let transport: Transporter | null = null;

export async function sendEmail(to: string, message: { subject: string; text: string }): Promise<{ result: SendResult; error?: string }> {
  if (isNotifyFake()) return { result: 'fake' };
  const user = process.env.GMAIL_USER ?? '';
  try {
    transport ??= createTransport({
      host: 'smtp.gmail.com',
      port: 465,
      secure: true,
      auth: { user, pass: process.env.GMAIL_APP_PASSWORD ?? '' },
      connectionTimeout: 8000,
      greetingTimeout: 8000,
      socketTimeout: 8000,
    });
    await transport.sendMail({ from: { name: "MoMo's", address: user }, to, subject: message.subject, text: message.text });
    return { result: 'sent' };
  } catch (e) {
    return { result: 'failed', error: (e as Error).message };
  }
}
