// Stops people from guessing team codes and passcodes.
// 1) Every wrong guess counts against the visitor's address. Too many in a while and that address waits.
// 2) A second, shared limit counts wrong guesses from everyone, so a crowd of addresses
//    cannot grind through the 6-digit codes together.
// (Needs app.set('trust proxy', 1) in app.js so Render gives us the visitor's real address.)

const WINDOW_MS = 15 * 60 * 1000
const MAX_MISSES = 20            // per address, per window
const ALL_WINDOW_MS = 10 * 60 * 1000
const MAX_ALL_MISSES = 1000      // everyone together, per window
const misses = new Map()         // address -> { count, resetAt }
let all = { count: 0, resetAt: 0 }

export function isBlocked(address) {
    const now = Date.now()
    if (all.resetAt >= now && all.count >= MAX_ALL_MISSES) return true
    const entry = misses.get(address)
    if (!entry) return false
    if (entry.resetAt < now) {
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
    if (all.resetAt < now) all = { count: 1, resetAt: now + ALL_WINDOW_MS }
    else all.count += 1
    // keep memory small
    if (misses.size > 5000) {
        for (const [key, value] of misses) {
            if (value.resetAt < now) misses.delete(key)
        }
    }
}