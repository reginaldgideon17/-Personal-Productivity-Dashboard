import 'dotenv/config'

// Sends an email through Brevo's web API (plain HTTPS).
// Render's free plan blocks normal email ports (SMTP), so we use an HTTPS API instead.
//
// Environment variables:
//   BREVO_API_KEY  the API key from your Brevo account
//   MAIL_FROM      the sender address you verified in Brevo
//   MAIL_MODE      set to "console" on your own computer to print emails in the
//                  terminal instead of sending them (never set it on Render)
export async function sendEmail({ to, subject, text, html }) {
    if (process.env.MAIL_MODE === 'console') {
        console.log(`\n--- EMAIL (console mode) ---\nTo: ${to}\nSubject: ${subject}\n${text}\n----------------------------\n`)
        return
    }

    if (!process.env.BREVO_API_KEY || !process.env.MAIL_FROM) {
        throw new Error('Email is not configured (BREVO_API_KEY and MAIL_FROM are missing)')
    }

    const response = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: {
            'api-key': process.env.BREVO_API_KEY,
            'content-type': 'application/json',
            accept: 'application/json',
        },
        body: JSON.stringify({
            sender: { name: 'My Hub', email: process.env.MAIL_FROM },
            to: [{ email: to }],
            subject,
            textContent: text,
            htmlContent: html,
        }),
    })

    if (!response.ok) {
        throw new Error(`Email service replied ${response.status}: ${await response.text()}`)
    }
}