import { useState } from 'react'
import Icon from './Icon.jsx'

// A password box with an eye button that shows or hides what you typed.
// It accepts everything a normal <input> accepts (value, onChange, name, required...).
export default function PasswordInput(props) {
  const [shown, setShown] = useState(false)

  return (
    <span className="password-input">
      <input {...props} type={shown ? 'text' : 'password'} />
      <button
        aria-label={shown ? 'Hide password' : 'Show password'}
        aria-pressed={shown}
        className="password-toggle"
        onClick={() => setShown((current) => !current)}
        title={shown ? 'Hide password' : 'Show password'}
        type="button"
      >
        <Icon name={shown ? 'eyeOff' : 'eye'} size={17} />
      </button>
    </span>
  )
}