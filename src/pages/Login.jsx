import { useState } from 'react'
import { BookOpen, Mail, Lock, ArrowRight, Loader2 } from 'lucide-react'
import { useAuth } from '../context/AuthContext'

const NAVY = '#1B2A4A'
const TEAL = '#4A9B8F'

function Field({ label, type, value, onChange, placeholder }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label className="text-xs font-semibold uppercase tracking-wider" style={{ color: '#6B7280' }}>
        {label}
      </label>
      <div className="relative">
        <span className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: '#C4C0BA' }}>
          {type === 'email' ? <Mail size={15} /> : <Lock size={15} />}
        </span>
        <input
          type={type}
          value={value}
          onChange={e => onChange(e.target.value)}
          placeholder={placeholder}
          autoComplete={type === 'email' ? 'email' : type === 'password' ? 'current-password' : 'off'}
          className="w-full pl-9 pr-4 py-2.5 text-sm rounded-lg outline-none transition-all"
          style={{
            border: '1.5px solid #E5E7EB',
            color: '#111827',
            background: '#FAFAFA',
          }}
          onFocus={e => { e.target.style.borderColor = TEAL; e.target.style.background = '#fff' }}
          onBlur={e =>  { e.target.style.borderColor = '#E5E7EB'; e.target.style.background = '#FAFAFA' }}
        />
      </div>
    </div>
  )
}

export default function Login() {
  const { signIn, signUp } = useAuth()

  const [mode, setMode]         = useState('signin')   // 'signin' | 'signup'
  const [email, setEmail]       = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy]         = useState(false)
  const [error, setError]       = useState('')
  const [confirmed, setConfirmed] = useState(false)

  const isSignUp = mode === 'signup'

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    setBusy(true)

    try {
      if (isSignUp) {
        const { error: err } = await signUp(email, password)
        if (err) throw err
        setConfirmed(true)
      } else {
        const { error: err } = await signIn(email, password)
        if (err) throw err
        // AuthContext listener handles redirect
      }
    } catch (err) {
      setError(err.message ?? 'Something went wrong.')
    } finally {
      setBusy(false)
    }
  }

  function switchMode() {
    setMode(m => m === 'signin' ? 'signup' : 'signin')
    setError('')
    setConfirmed(false)
  }

  return (
    <div
      className="min-h-screen flex flex-col items-center justify-center px-4"
      style={{ background: '#F8F7F4' }}
    >
      {/* Logo */}
      <div className="flex items-center gap-2.5 mb-8">
        <div
          className="w-9 h-9 rounded-xl flex items-center justify-center"
          style={{ background: NAVY }}
        >
          <BookOpen size={18} color="white" strokeWidth={2} />
        </div>
        <span className="text-2xl font-bold tracking-tight" style={{ color: NAVY }}>
          LexBase
        </span>
      </div>

      {/* Card */}
      <div
        className="w-full bg-white flex flex-col gap-6 p-8"
        style={{
          maxWidth: '400px',
          borderRadius: '12px',
          boxShadow: '0px 4px 24px rgba(0,0,0,0.08)',
        }}
      >
        {/* Heading */}
        <div>
          <h1 className="text-lg font-bold mb-1" style={{ color: NAVY }}>
            {isSignUp ? 'Create your account' : 'Sign in to LexBase'}
          </h1>
          <p className="text-sm" style={{ color: '#9CA3AF' }}>
            {isSignUp
              ? 'Start building your forensic psychology library.'
              : 'Legal knowledge management for forensic practitioners.'}
          </p>
        </div>

        {confirmed ? (
          <div
            className="text-sm px-4 py-3 rounded-lg"
            style={{ background: '#F0FDF4', color: '#15803D', border: '1px solid #BBF7D0' }}
          >
            Check your email to confirm your account, then sign in.
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <Field
              label="Email address"
              type="email"
              value={email}
              onChange={setEmail}
              placeholder="you@example.com"
            />
            <Field
              label="Password"
              type="password"
              value={password}
              onChange={setPassword}
              placeholder={isSignUp ? 'Minimum 6 characters' : '••••••••'}
            />

            {error && (
              <p
                className="text-xs px-3 py-2 rounded-lg"
                style={{ background: '#FEF2F2', color: '#B91C1C', border: '1px solid #FECACA' }}
              >
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={busy || !email || !password}
              className="flex items-center justify-center gap-2 w-full py-2.5 text-sm font-semibold text-white rounded-lg transition-opacity disabled:opacity-50"
              style={{ background: NAVY, borderRadius: '8px' }}
            >
              {busy
                ? <Loader2 size={15} className="animate-spin" />
                : <>
                    {isSignUp ? 'Create account' : 'Sign in'}
                    <ArrowRight size={15} />
                  </>
              }
            </button>
          </form>
        )}

        {/* Toggle */}
        <p className="text-center text-sm" style={{ color: '#9CA3AF' }}>
          {isSignUp ? 'Already have an account?' : "Don't have an account?"}{' '}
          <button
            onClick={switchMode}
            className="font-semibold"
            style={{ color: TEAL }}
          >
            {isSignUp ? 'Sign in' : 'Sign up'}
          </button>
        </p>
      </div>
    </div>
  )
}
