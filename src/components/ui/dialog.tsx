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
    <div className={cn("w-full max-w-lg rounded-xl border border-border-subtle bg-white shadow-[0_18px_45px_rgba(18,52,91,0.16)]", className)}>
      <div className="flex items-center justify-between p-4 border-b border-slate-200">
        <div />
        {onClose && (
          <button 
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-slate-100 transition-colors"
          >
            <X className="h-5 w-5 text-slate-600" />
          </button>
        )}
      </div>
      <div className="p-4">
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
