import React from 'react'

function cn(...classes) {
  return classes.filter(Boolean).join(' ')
}

export const Input = React.forwardRef(function Input({ className = '', ...props }, ref) {
  return (
    <input
      ref={ref}
      className={cn(
        'flex h-11 w-full border px-4 py-2 text-sm outline-none transition',
        'disabled:cursor-not-allowed disabled:opacity-50',
        className,
      )}
      {...props}
    />
  )
})
