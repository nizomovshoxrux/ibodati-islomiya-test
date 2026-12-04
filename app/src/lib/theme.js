export function isDark() {
  const t = document.documentElement.getAttribute('data-theme')
  if (t) return t === 'dark'
  return !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches)
}
