import React from 'react'

function cn(...classes) {
  return classes.filter(Boolean).join(' ')
}

const variants = {
  default: 'bg-white text-slate-900 hover:bg-white/90',
  destructive: 'bg-rose-500 text-white hover:bg-rose-400',
  outline: 'border border-white/10 bg-white/10 text-white hover:bg-white/15',
}

const sizes = {
  default: 'h-10 px-4 py-2',
  icon: 'h-10 w-10',
}

export const Button = React.forwardRef(function Button(
  { className = '', variant = 'default', size = 'default', type = 'button', ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      className={cn(
        'inline-flex items-center justify-center gap-2 rounded-xl text-sm font-medium transition disabled:pointer-events-none disabled:opacity-50',
        variants[variant] || variants.default,
        sizes[size] || sizes.default,
        className,
      )}
      {...props}
    />
  )
})
