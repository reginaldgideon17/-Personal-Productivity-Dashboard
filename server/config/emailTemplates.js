// Pretty HTML emails that carry a 6-digit code.
// Emails only support old-style HTML, so this uses tables and inline styles
// (no external CSS, no images) which look right in Gmail, Outlook and phones.

const BLUE = '#1f5fc7'
const DARK = '#1b2540'
const MUTED = '#6b7690'

function escapeHtml(value) {
    return String(value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
}

// One layout, used by every code email
function codeEmail({ name, code, minutes, subject, heading, intro, textIntro, ignoreNote }) {
    const safeName = escapeHtml(name)

    const text =
        `Hi ${name},\n\n` +
        `${textIntro} ${code}.\n` +
        `It works for ${minutes} minutes.\n\n` +
        `${ignoreNote}\n\n` +
        `Never share this code with anyone. My Hub will never ask you for it.\n\n` +
        `- My Hub`

    const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0;padding:0;background:#e8eefb;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">Your code is ${code}. It works for ${minutes} minutes.</div>
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background:#e8eefb;">
<tr><td align="center" style="padding:32px 16px;">

  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:480px;background:#ffffff;border-radius:20px;overflow:hidden;font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">

    <tr><td style="background:${BLUE};padding:26px 32px;">
      <table role="presentation" cellspacing="0" cellpadding="0" border="0"><tr>
        <td style="width:38px;height:38px;background:#ffffff;border-radius:11px;text-align:center;vertical-align:middle;font-size:20px;font-weight:800;color:${BLUE};line-height:38px;">H</td>
        <td style="padding-left:12px;font-size:22px;font-weight:700;color:#ffffff;">My Hub</td>
      </tr></table>
    </td></tr>

    <tr><td style="padding:34px 32px 8px 32px;">
      <h1 style="margin:0 0 10px 0;font-size:22px;line-height:1.3;color:${DARK};">${escapeHtml(heading)}</h1>
      <p style="margin:0;font-size:15px;line-height:1.6;color:${MUTED};">Hi ${safeName}, ${escapeHtml(intro)}</p>
    </td></tr>

    <tr><td align="center" style="padding:22px 32px;">
      <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="width:100%;"><tr>
        <td align="center" style="background:#eef3fd;border:1px solid #cfdcf7;border-radius:14px;padding:20px 8px;font-family:Consolas,'SFMono-Regular',Menlo,monospace;font-size:32px;font-weight:700;letter-spacing:8px;white-space:nowrap;color:${BLUE};">${code}</td>
      </tr></table>
      <p style="margin:14px 0 0 0;font-size:13px;color:${MUTED};">This code expires in <strong style="color:${DARK};">${minutes} minutes</strong>.</p>
    </td></tr>

    <tr><td style="padding:0 32px 30px 32px;">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0"><tr>
        <td style="background:#fff7e6;border-radius:12px;padding:14px 16px;font-size:13px;line-height:1.55;color:#7a5a12;">
          <strong>Never share this code.</strong> My Hub will never ask you for it. ${escapeHtml(ignoreNote)}
        </td>
      </tr></table>
    </td></tr>

    <tr><td style="border-top:1px solid #e6ecf8;padding:18px 32px;font-size:12px;line-height:1.5;color:#98a2b8;text-align:center;">
      Sent by My Hub &middot; your personal workspace<br>
      You got this email because someone used your address on My Hub.
    </td></tr>

  </table>

</td></tr>
</table>
</body>
</html>`

    return { subject, text, html }
}

export function resetEmail({ name, code, minutes }) {
    return codeEmail({
        name, code, minutes,
        subject: `${code} is your My Hub password reset code`,
        heading: 'Reset your password',
        intro: 'use this code to choose a new password for your My Hub account.',
        textIntro: 'Your My Hub password reset code is',
        ignoreNote: 'If you did not ask for this, ignore this email. Your password has not changed.',
    })
}

export function verifyEmail({ name, code, minutes }) {
    return codeEmail({
        name, code, minutes,
        subject: `${code} is your My Hub verification code`,
        heading: 'Verify your email',
        intro: 'welcome to My Hub! Use this code to confirm your email and finish creating your account.',
        textIntro: 'Your My Hub verification code is',
        ignoreNote: 'If you did not try to sign up, ignore this email. No account will be created.',
    })
}