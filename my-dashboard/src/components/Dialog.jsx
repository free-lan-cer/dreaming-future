import { useLayoutEffect, useRef } from 'react'
import { Icon } from './Icon.jsx'
import './Dialog.css'

export function Dialog({ title, children, onClose }) {
  const ref = useRef(null)
  useLayoutEffect(() => {
    const dialog = ref.current
    dialog.showModal()
    dialog.querySelector('input')?.focus()
    return () => dialog.close()
  }, [])

  return (
    <dialog ref={ref} aria-labelledby="dialog-title" onCancel={onClose}>
      <div className="row">
        <h2 id="dialog-title">{title}</h2>
        <button className="close" aria-label="닫기" onClick={onClose}><Icon name="close" /></button>
      </div>
      {children}
    </dialog>
  )
}

export function Actions({ label, onClose }) {
  return (
    <div className="actions">
      <button type="button" className="secondary" onClick={onClose}>취소</button>
      <button className="primary" type="submit">{label}</button>
    </div>
  )
}
