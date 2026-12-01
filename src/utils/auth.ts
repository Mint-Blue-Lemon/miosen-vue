export function getToken(): string | null {
  const user = localStorage.getItem('user')
  if (user) {
    try {
      const parsed = JSON.parse(user)
      return parsed.token || null
    } catch {
      return null
    }
  }
  return null
}

export function getRefreshToken(): string | null {
  const user = localStorage.getItem('user')
  if (user) {
    try {
      const parsed = JSON.parse(user)
      return parsed.refreshToken || null
    } catch {
      return null
    }
  }
  return null
}

export function setTokenData(data: {
  token: string
  refreshToken: string
  expiresIn?: number
}): void {
  const existing = getUser() || {}
  const updated = {
    ...existing,
    token: data.token,
    refreshToken: data.refreshToken,
    tokenExpireAt: data.expiresIn
      ? Date.now() + data.expiresIn * 1000
      : undefined,
  }
  localStorage.setItem('user', JSON.stringify(updated))
}

export function setToken(user: any): void {
  localStorage.setItem('user', JSON.stringify(user))
}

export function removeToken(): void {
  localStorage.removeItem('user')
}

export function getUser(): any {
  const user = localStorage.getItem('user')
  if (user) {
    try {
      return JSON.parse(user)
    } catch {
      return null
    }
  }
  return null
}

export function setUser(user: any): void {
  localStorage.setItem('user', JSON.stringify(user))
}

export function getRoles(): string[] {
  const roles = localStorage.getItem('roles')
  if (roles) {
    try {
      return JSON.parse(roles)
    } catch {
      return []
    }
  }
  return []
}

export function setRoles(roles: string[]): void {
  localStorage.setItem('roles', JSON.stringify(roles))
}

export function getMenus(): any[] {
  const menus = localStorage.getItem('menus')
  if (menus) {
    try {
      return JSON.parse(menus)
    } catch {
      return []
    }
  }
  return []
}

export function setMenus(menus: any[]): void {
  localStorage.setItem('menus', JSON.stringify(menus))
}

export function clearAuth(): void {
  localStorage.removeItem('user')
  localStorage.removeItem('roles')
  localStorage.removeItem('menus')
}
