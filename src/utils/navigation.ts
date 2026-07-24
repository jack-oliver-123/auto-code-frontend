export function getSafeRedirect(value: unknown, fallback = '/'): string {
  const candidate = Array.isArray(value) ? value[0] : value

  if (
    typeof candidate !== 'string' ||
    !candidate.startsWith('/') ||
    candidate.startsWith('//') ||
    candidate.includes('\\')
  ) {
    return fallback
  }

  try {
    const target = new URL(candidate, window.location.origin)
    const path = `${target.pathname}${target.search}${target.hash}`

    if (target.origin !== window.location.origin || target.pathname === '/user/login') {
      return fallback
    }

    return path
  } catch {
    return fallback
  }
}
