import { createContext, useCallback, useContext, useState } from 'react'
import Toast from '../components/Toast'

const Ctx = createContext(null)

export function ToastProvider({ children }) {
  const [toast, setToast] = useState(null)

  const show = useCallback((message, type = 'success', actions = null) => {
    setToast({ message, type, id: Date.now(), actions })
  }, [])

  const dismiss = useCallback(() => setToast(null), [])

  return (
    <Ctx.Provider value={{ show, dismiss }}>
      {children}
      {toast && (
        <Toast
          key={toast.id}
          message={toast.message}
          type={toast.type}
          actions={toast.actions}
          onDismiss={dismiss}
        />
      )}
    </Ctx.Provider>
  )
}

export function useToast() {
  return useContext(Ctx) ?? { show: () => {}, dismiss: () => {} }
}
