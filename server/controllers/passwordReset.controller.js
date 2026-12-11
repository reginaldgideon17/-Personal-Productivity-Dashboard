import bcrypt from 'bcrypt'
import { createHmac, randomInt, timingSafeEqual } from 'node:crypto'
import { sendEmail } from '../config/mailer.js'
import {
    CODE_MINUTES, addAttempt, deleteReset, findActiveReset, saveResetCode, sentRecently
} from '../model/passwordReset.model.js'
import { findByEmail, updatePassword } from '../model/user.model.js'

const MAX_ATTEMPTS = 5

// We never store the code itself, only a hash of it.
function hashCode(userId, code) {
    return createHmac('sha256', process.env.JWT_SECRET).update(`${userId}:${code}`).digest('hex')
}

function sameHash(a, b) {
    const first = Buffer.from(a)
    const second = Buffer.from(b)
    return first.length === second.length && timingSafeEqual(first, second)
}

// POST /api/auth/forgot-password   { email }
// The answer is always the same, so nobody can use this to find out who has an account.
export async function forgotPassword(req, res) {
    const generic = { success: true, message: 'If that email has an account, a code has been sent.' }
    try {
        const { email } = req.body
        if (typeof email !== 'string' || !email.includes('@')) {
            return res.status(400).json({ error: 'A valid email is required' })
        }

        const user = await findByEmail(email.trim().toLowerCase())
        if (!user || (await sentRecently(user.id))) {
            return res.json(generic)
        }

        const code = String(randomInt(0, 1000000)).padStart(6, '0')
        await saveResetCode(user.id, hashCode(user.id, code))

        await sendEmail({
            to: user.email,
            subject: 'Your My Hub password reset code',
            text: `Hi ${user.name},\n\nYour My Hub password reset code is ${code}.\nIt works for ${CODE_MINUTES} minutes.\n\nIf you did not ask for this, ignore this email. Your password has not changed.`,
            html: `<p>Hi ${escapeHtml(user.name)},</p><p>Your My Hub password reset code is:</p><p style="font-size:28px;font-weight:700;letter-spacing:6px">${code}</p><p>It works for ${CODE_MINUTES} minutes.</p><p>If you did not ask for this, ignore this email. Your password has not changed.</p>`,
        })
        return res.json(generic)
    } catch (error) {
        console.log(error)
        // Same answer on purpose, so errors do not reveal anything either
        return res.json(generic)
    }
}

// POST /api/auth/reset-password   { email, code, newPassword }
export async function resetPassword(req, res) {
    try {
        const { email, code, newPassword } = req.body
        if (typeof email !== 'string' || !email.includes('@')) {
            return res.status(400).json({ error: 'A valid email is required' })
        }
        if (typeof code !== 'string' || !/^\d{6}$/.test(code.trim())) {
            return res.status(400).json({ error: 'Enter the 6-digit code' })
        }
        if (typeof newPassword !== 'string' || newPassword.length < 8) {
            return res.status(400).json({ error: 'Password must be at least 8 characters' })
        }

        const invalid = { error: 'That code is wrong or has expired' }
        const user = await findByEmail(email.trim().toLowerCase())
        if (!user) {
            return res.status(400).json(invalid)
        }

        const reset = await findActiveReset(user.id)
        if (!reset) {
            return res.status(400).json(invalid)
        }
        if (reset.attempts >= MAX_ATTEMPTS) {
            await deleteReset(user.id)
            return res.status(400).json({ error: 'Too many wrong tries. Ask for a new code.' })
        }

        if (!sameHash(reset.code_hash, hashCode(user.id, code.trim()))) {
            await addAttempt(user.id)
            return res.status(400).json(invalid)
        }

        const passwordHash = await bcrypt.hash(newPassword, 10)
        await updatePassword(user.id, passwordHash)
        await deleteReset(user.id)
        return res.json({ success: true, message: 'Password changed. You can sign in now.' })
    } catch (error) {
        console.log(error)
        return res.status(500).json({ error: 'Failed to reset password' })
    }
}

function escapeHtml(text) {
    return String(text).replace(/[&<>"']/g, (char) => (
        { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]
    ))
}