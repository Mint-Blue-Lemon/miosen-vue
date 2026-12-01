import type { Component } from 'vue'

type AsyncViewComponent = () => Promise<{ default: Component }>

const viewModules = import.meta.glob<{ default: Component }>('/src/views/**/*.{vue,tsx}')

export const TENANT_VIEW_PATH = 'system/tenant/index'

export function normalizeViewPath(pagePath: string | undefined): string {
  if (!pagePath) return ''

  let normalized = pagePath.trim().replace(/\\/g, '/')
  normalized = normalized.replace(/^@\/+/, '')
  normalized = normalized.replace(/^\/+/, '')
  normalized = normalized.replace(/^src\/+/, '')
  normalized = normalized.replace(/^views\/+/, '')
  normalized = normalized.replace(/\.(?:vue|tsx)$/i, '')
  normalized = normalized.replace(/\/{2,}/g, '/').replace(/\/$/, '')

  if (!normalized || normalized.split('/').includes('..')) return ''
  return normalized
}

export function resolveViewComponent(pagePath: string | undefined): AsyncViewComponent | undefined {
  const normalized = normalizeViewPath(pagePath)
  if (!normalized) return undefined

  return viewModules[`/src/views/${normalized}.vue`] || viewModules[`/src/views/${normalized}.tsx`]
}

export function isTenantView(pagePath: string | undefined): boolean {
  return normalizeViewPath(pagePath) === TENANT_VIEW_PATH
}

export function isPlatformAdminView(pagePath: string | undefined): boolean {
  return isTenantView(pagePath)
}
