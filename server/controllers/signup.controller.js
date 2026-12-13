import bcrypt from 'bcrypt'
import jwt from 'jsonwebtoken'
import { createHmac, randomInt, timingSafeEqual } from 'node:crypto'
import { sendEmail } from '../config/mailer.js'
import { verifyEmail } from '../config/emailTemplates.js'
import {
    SIGNUP_CODE_MINUTES, addAttempt, deletePending, findActivePending, refreshCode, savePending, sentRecently
} from '../model/signup.model.js'
import { createUser, findByEmail } from '../model/user.model.js'

const MAX_ATTEMPTS = 5

// We never store the code itself, only a hash of it.
function hashCode(email, code) {
    return createHmac('sha256', process.env.JWT_SECRET).update(`signup:${email}:${code}`).digest('hex')
}

function sameHash(a, b) {
    const first = Buffer.from(a)
    const second = Buffer.from(b)
    return first.length === second.length && timingSafeEqual(first, second)
}

function newCode() {
    return String(randomInt(0, 1000000)).padStart(6, '0')
}

function readEmail(value) {
    if (typeof value !== 'string') return null
    const email = value.trim().toLowerCase()
    return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : null
}

// POST /api/auth/signup/start   { name, email, password }
// Checks the details, emails a 6-digit code. No account is created yet.
export async function startSignup(req, res) {
    try {
        const { name, password } = req.body
        const email = readEmail(req.body.email)
        if (typeof name !== 'string' || !name.trim() || name.trim().length > 100) {
            return res.status(400).json({ error: 'Name is required' })
        }
        if (!email) {
            return res.status(400).json({ error: 'A valid email is required' })
        }
        if (typeof password !== 'string' || password.length < 8 || password.length > 200) {
            return res.status(400).json({ error: 'Password must be at least 8 characters' })
        }
        if (await findByEmail(email)) {
            return res.status(409).json({ error: 'Email already registered' })
        }
        if (await sentRecently(email)) {
            return res.status(429).json({ error: 'A code was just sent. Wait a minute before asking again.' })
        }

        const code = newCode()
        const passwordHash = await bcrypt.hash(password, 10)
        await savePending(email, name.trim(), passwordHash, hashCode(email, code))

        try {
            await sendEmail({ to: email, ...verifyEmail({ name: name.trim(), code, minutes: SIGNUP_CODE_MINUTES }) })
        } catch (mailError) {
            console.log(mailError)
            await deletePending(email)
            return res.status(502).json({ error: 'We could not send the email. Check the address and try again.' })
        }
        return res.json({ success: true, message: 'We sent a 6-digit code to your email.' })
    } catch (error) {
        console.log(error)
        return res.status(500).json({ error: 'Failed to start sign-up' })
    }
}

// POST /api/auth/signup/resend   { email }
export async function resendSignupCode(req, res) {
    try {
        const email = readEmail(req.body.email)
        if (!email) {
            return res.status(400).json({ error: 'A valid email is required' })
        }
        if (await sentRecently(email)) {
            return res.status(429).json({ error: 'A code was just sent. Wait a minute before asking again.' })
        }
        const code = newCode()
        const pending = await refreshCode(email, hashCode(email, code))
        if (!pending) {
            return res.status(400).json({ error: 'That sign-up has expired. Please start again.' })
        }
        try {
            await sendEmail({ to: email, ...verifyEmail({ name: pending.name, code, minutes: SIGNUP_CODE_MINUTES }) })
        } catch (mailError) {
            console.log(mailError)
            return res.status(502).json({ error: 'We could not send the email. Try again in a moment.' })
        }
        return res.json({ success: true })
    } catch (error) {
        console.log(error)
        return res.status(500).json({ error: 'Failed to send the code' })
    }
}

// POST /api/auth/signup/verify   { email, code }
// Right code = the account is created and the person is signed in.
export async function verifySignup(req, res) {
    try {
        const email = readEmail(req.body.email)
        const code = req.body.code
        if (!email || typeof code !== 'string' || !/^\d{6}$/.test(code.trim())) {
            return res.status(400).json({ error: 'Enter the 6-digit code' })
        }

        const invalid = { error: 'That code is wrong or has expired' }
        const pending = await findActivePending(email)
        if (!pending) {
            return res.status(400).json(invalid)
        }
        if (pending.attempts >= MAX_ATTEMPTS) {
            await deletePending(email)
            return res.status(400).json({ error: 'Too many wrong tries. Please start again.' })
        }
        if (!sameHash(pending.code_hash, hashCode(email, code.trim()))) {
            await addAttempt(email)
            return res.status(400).json(invalid)
        }

        if (await findByEmail(email)) {
            await deletePending(email)
            return res.status(409).json({ error: 'Email already registered' })
        }
        let user
        try {
            user = await createUser(pending.name, email, pending.password_hash)
        } catch (dbError) {
            if (dbError.code === '23505') {
                await deletePending(email)
                return res.status(409).json({ error: 'Email already registered' })
            }
            throw dbError
        }
        await deletePending(email)

        const token = jwt.sign({ userId: user.id }, process.env.JWT_SECRET, { expiresIn: '7d' })
        return res.status(201).json({ token, user: { id: user.id, name: user.name, email: user.email } })
    } catch (error) {
        console.log(error)
        return res.status(500).json({ error: 'Failed to create the account' })
    }
}