import React from 'react'

function cn(...classes) {
  return classes.filter(Boolean).join(' ')
}

export function Progress({ value = 0, className = '' }) {
  const safeValue = Math.max(0, Math.min(100, Number(value) || 0))
  return (
    <div className={cn('relative h-3 w-full overflow-hidden rounded-full bg-white/10', className)}>
      <div
        className="h-full rounded-full bg-gradient-to-r from-cyan-400 via-fuchsia-500 to-orange-400 transition-all duration-500"
        style={{ width: `${safeValue}%` }}
      />
    </div>
  )
}
