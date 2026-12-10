// Browser-side encryption for the password vault.
// Everything here runs in the browser. The master password and the key never go to the server.

const encoder = new TextEncoder()
const decoder = new TextDecoder()
const ITERATIONS = 600000            // PBKDF2 rounds: slow on purpose, so guessing is expensive
const CHECK_TEXT = 'my-hub-vault-ok' // a known value, used to test the master password

function toBase64(bytes) {
  let text = ''
  for (const byte of new Uint8Array(bytes)) text += String.fromCharCode(byte)
  return btoa(text)
}

function fromBase64(text) {
  const binary = atob(text)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return bytes
}

// A random salt (16 bytes). Not secret. It is stored on the server.
export function newSalt() {
  return toBase64(crypto.getRandomValues(new Uint8Array(16)))
}

// Master password + salt -> a 256-bit AES key. The key cannot be exported or read back.
export async function deriveKey(masterPassword, saltBase64) {
  const material = await crypto.subtle.importKey(
    'raw', encoder.encode(masterPassword), 'PBKDF2', false, ['deriveKey']
  )
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: fromBase64(saltBase64), iterations: ITERATIONS, hash: 'SHA-256' },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  )
}

// Text -> { iv, data }. A fresh random IV every time, never reused.
export async function encryptText(key, text) {
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const cipher = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, encoder.encode(text))
  return { iv: toBase64(iv), data: toBase64(cipher) }
}

// { iv, data } -> text. Throws if the key is wrong or the data was changed.
export async function decryptText(key, iv, data) {
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromBase64(iv) }, key, fromBase64(data))
  return decoder.decode(plain)
}

// An object (name, account, password...) -> { iv, data }
export function encryptItem(key, item) {
  return encryptText(key, JSON.stringify(item))
}

export async function decryptItem(key, row) {
  return JSON.parse(await decryptText(key, row.iv, row.data))
}

// Used when the vault is created: encrypt a known value so we can test the password later.
export async function makeCheck(key) {
  const { iv, data } = await encryptText(key, CHECK_TEXT)
  return { check_iv: iv, check_data: data }
}

// Used when unlocking: true only if this key decrypts the check value.
export async function verifyKey(key, checkIv, checkData) {
  try {
    return (await decryptText(key, checkIv, checkData)) === CHECK_TEXT
  } catch {
    return false
  }
}