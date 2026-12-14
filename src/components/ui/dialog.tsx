"use client"

import * as React from "react"
import { createPortal } from "react-dom"
import { X } from "lucide-react"
import { cn } from "@/lib/utils"

interface DialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  children: React.ReactNode
}

export function Dialog({ open, onOpenChange, children }: DialogProps) {
  React.useEffect(() => {
    if (!open) return
    const overflowAnterior = document.body.style.overflow
    document.body.style.overflow = "hidden"
    return () => {
      document.body.style.overflow = overflowAnterior
    }
  }, [open])

  if (!open || typeof document === "undefined") return null

  type DialogChildProps = { onClose?: () => void }

  return createPortal(
    <>
      <div 
        className="fixed inset-0 z-[100] bg-black/50"
        onClick={() => onOpenChange(false)}
      />
      <div className="pointer-events-none fixed inset-0 z-[101] flex items-center justify-center p-4">
        <div className="pointer-events-auto w-full flex justify-center">
          {React.Children.map(children, (child) => 
            React.isValidElement<DialogChildProps>(child) ? React.cloneElement(child, { onClose: () => onOpenChange(false) }) : child
          )}
        </div>
      </div>
    </>,
    document.body,
  )
}

interface DialogContentProps {
  children: React.ReactNode
  className?: string
  onClose?: () => void
}

export function DialogContent({ children, className, onClose }: DialogContentProps) {
  return (
    <div className={cn("relative flex max-h-[calc(100dvh-2rem)] w-full max-w-lg flex-col overflow-hidden rounded-xl border border-border-subtle bg-white shadow-[0_18px_45px_rgba(18,52,91,0.16)]", className)}>
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          className="absolute right-3 top-3 z-10 cursor-pointer p-1.5 text-red-600 transition-colors hover:text-red-800"
          aria-label="Fechar modal"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      )}
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 pr-12">
        {children}
      </div>
    </div>
  )
}

interface DialogHeaderProps {
  children: React.ReactNode
  className?: string
}

export function DialogHeader({ children, className }: DialogHeaderProps) {
  return (
    <div className={cn("mb-4", className)}>
      {children}
    </div>
  )
}

interface DialogTitleProps {
  children: React.ReactNode
  className?: string
}

export function DialogTitle({ children, className }: DialogTitleProps) {
  return (
    <h2 className={cn("text-lg font-semibold text-institutional", className)}>
      {children}
    </h2>
  )
}

interface DialogDescriptionProps {
  children: React.ReactNode
  className?: string
}

export function DialogDescription({ children, className }: DialogDescriptionProps) {
  return (
    <p className={cn("text-sm text-slate-600 mt-1", className)}>
      {children}
    </p>
  )
}
