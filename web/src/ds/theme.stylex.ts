import * as stylex from '@stylexjs/stylex'

export const screen = stylex.defineConsts({
  phone: '@media (max-width: 767px)',
})

export const colour = stylex.defineVars({
  canvas: 'light-dark(#ffffff, #0f1117)',
  sidebar: 'light-dark(#f4f5f7, #0b0d12)',
  surface: 'light-dark(#ffffff, #141720)',
  raised: 'light-dark(#ffffff, #1c2130)',
  hover: 'light-dark(#eef0f3, #1d2230)',
  selected: 'light-dark(#e4e7ec, #252b3b)',
  line: 'light-dark(#e6e8ec, #252a3a)',
  lineStrong: 'light-dark(#8a92a0, #66718c)',
  text: 'light-dark(#111827, #f3f4f6)',
  textSoft: 'light-dark(#4b5563, #cbd5e1)',
  textFaint: 'light-dark(#5b6472, #94a3b8)',
  brand: 'var(--brand-text)',
  brandFill: 'var(--brand-fill)',
  brandFillHover: 'var(--brand-fill-hover)',
  brandSoft: 'var(--brand-soft)',
  danger: 'light-dark(#b42318, #fca5a5)',
  dangerFill: '#b42318',
  dangerFillHover: '#912018',
  dangerSoft: 'light-dark(#fef2f2, #3a1a1e)',
  onFill: '#ffffff',
  success: 'light-dark(#166534, #6ee7b7)',
  successSoft: 'light-dark(#ecfdf3, #12302a)',
  scrim: 'light-dark(rgb(17 24 39 / 0.3), rgb(0 0 0 / 0.55))',
})

export const space = stylex.defineVars({
  xs: '4px',
  sm: '8px',
  md: '12px',
  lg: '16px',
  xl: '24px',
  xxl: '32px',
})

export const size = stylex.defineConsts({
  control: '36px',
  touch: '44px',
  sidebar: '240px',
  sheet: '480px',
  reading: '680px',
  icon: '18px',
})

export const radius = stylex.defineVars({
  control: '8px',
  block: '12px',
  round: '999px',
})

export const shadow = stylex.defineVars({
  raised: '0 12px 32px light-dark(rgb(17 24 39 / 0.14), rgb(0 0 0 / 0.55))',
})

export const text = stylex.defineVars({
  small: '12px',
  body: '14px',
  title: '16px',
  page: '22px',
  field: '16px',
})

export const weight = stylex.defineConsts({
  normal: 450,
  strong: 600,
  title: 700,
})

export const motion = stylex.defineVars({
  quick: '120ms',
  calm: '200ms',
  enter: 'cubic-bezier(0.16, 1, 0.3, 1)',
  leave: 'cubic-bezier(0.4, 0, 0.2, 1)',
})

export const layer = stylex.defineConsts({
  notice: 10,
})
