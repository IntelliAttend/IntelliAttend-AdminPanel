/** Portal-aware login route for expired sessions (QE-022). */
export function loginPathForPathname(pathname: string): string {
  return pathname.startsWith('/student-expenses')
    ? '/student-expenses/login'
    : '/login'
}
