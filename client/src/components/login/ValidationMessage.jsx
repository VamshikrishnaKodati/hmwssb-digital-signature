import { AlertCircle } from 'lucide-react'

export default function ValidationMessage({ message, id }) {
  if (!message) return null
  return (
    <p id={id} className="ec-error-text flex items-center gap-1 animate-fadeIn" role="alert">
      <AlertCircle className="w-3 h-3 shrink-0" />
      <span>{message}</span>
    </p>
  )
}
