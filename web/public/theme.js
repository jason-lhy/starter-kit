try {
  const chosen = localStorage.getItem('app-theme')
  if (chosen) document.documentElement.dataset.theme = chosen
} catch {
  document.documentElement.removeAttribute('data-theme')
}
