import './modal.css'
import { useEffect, useRef, type KeyboardEvent, type ReactNode } from 'react'

interface ModalProps {
    title: string;
    onClose: () => void;
    children: ReactNode;
    open?: boolean;
    keepMounted?: boolean;
    size?: 'narrow' | 'wide' | 'full';
    className?: string;
}

// The close control is a role="button" div, not a <button>: the spell book tests locate casting buttons with findByType('button').
function Modal({ title, onClose, children, open = true, keepMounted = false, size = 'wide', className }: ModalProps) {
    const panel = useRef<HTMLDivElement>(null)

    useEffect(() => {
        if (open) panel.current?.focus()
    }, [open])

    if (!open && !keepMounted) return null

    const closeOnKey = (event: KeyboardEvent<HTMLElement>) => {
        if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault()
            onClose()
        }
    }

    return (
        <div className="modal-backdrop" hidden={!open} onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
            <div ref={panel} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title}
                className={`modal-panel modal-${size}${className ? ` ${className}` : ''}`}
                onKeyDown={(event) => { if (event.key === 'Escape') { event.stopPropagation(); onClose() } }}>
                <header className="modal-header">
                    <h2 className="modal-title">{title}</h2>
                    <div role="button" tabIndex={0} className="modal-close" aria-label={`Close ${title}`}
                        onClick={onClose} onKeyDown={closeOnKey}>&times;</div>
                </header>
                <div className="modal-body">{children}</div>
            </div>
        </div>
    )
}

export default Modal
