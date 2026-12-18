// Stops people from guessing team codes.
// Every wrong code counts against the visitor's address. Too many wrong codes
// in a short time and that address has to wait.
// (Needs app.set('trust proxy', 1) in app.js so Render gives us the visitor's real address.)

const WINDOW_MS = 10 * 60 * 1000
const MAX_MISSES = 40
const misses = new Map()   // address -> { count, resetAt }

export function isBlocked(address) {
    const entry = misses.get(address)
    if (!entry) return false
    if (entry.resetAt < Date.now()) {
        misses.delete(address)
        return false
    }
    return entry.count >= MAX_MISSES
}

export function recordMiss(address) {
    const now = Date.now()
    const entry = misses.get(address)
    if (!entry || entry.resetAt < now) {
        misses.set(address, { count: 1, resetAt: now + WINDOW_MS })
    } else {
        entry.count += 1
    }
    // keep memory small
    if (misses.size > 5000) {
        for (const [key, value] of misses) {
            if (value.resetAt < now) misses.delete(key)
        }
    }
}