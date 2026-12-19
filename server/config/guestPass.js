import { createHmac, timingSafeEqual } from 'node:crypto'

// Passcodes are never stored as typed. We keep a scrambled copy (HMAC) that only the server can make.
export function hashPasscode(teamId, passcode) {
    return createHmac('sha256', process.env.JWT_SECRET).update(`guestpass:${teamId}:${passcode}`).digest('hex')
}

export function passcodeMatches(teamId, passcode, storedHash) {
    if (typeof passcode !== 'string' || !storedHash) return false
    const a = Buffer.from(hashPasscode(teamId, passcode), 'hex')
    const b = Buffer.from(storedHash, 'hex')
    return a.length === b.length && timingSafeEqual(a, b)
}