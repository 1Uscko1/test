import React from 'react'

function cn(...classes) {
  return classes.filter(Boolean).join(' ')
}

export function Card({ className = '', ...props }) {
  return <div className={cn('rounded-xl', className)} {...props} />
}

export function CardHeader({ className = '', ...props }) {
  return <div className={cn('p-6', className)} {...props} />
}

export function CardTitle({ className = '', ...props }) {
  return <h2 className={cn('text-lg font-semibold', className)} {...props} />
}

export function CardContent({ className = '', ...props }) {
  return <div className={cn('p-6 pt-0', className)} {...props} />
}
