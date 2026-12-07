import { defineStore } from 'pinia'
import { computed, shallowRef } from 'vue'
import { getLoginConfig, type LoginConfig } from '@/api/common/auth'

const STORAGE_KEY = 'miosen-runtime-config'
const REFRESH_INTERVAL = 60_000

const DEFAULT_CONFIG: LoginConfig = {
  tenantEnabled: false,
  registrationEnabled: false,
  passwordRegistrationEnabled: false,
  passwordCaptchaEnabled: false,
  socialRegistrationEnabled: false,
  tenantSelfServiceEnabled: false,
  invitationEnabled: false,
  contactVerificationRequired: false,
  tenantApprovalRequired: false,
}

function normalizeBoolean(value: unknown): boolean {
  if (typeof value === 'boolean') return value
  if (typeof value === 'number') return value === 1
  if (typeof value !== 'string') return false

  return ['true', '1', 'yes', 'on', 'enabled', 'enable'].includes(value.trim().toLowerCase())
}

function normalizeConfig(value?: Partial<LoginConfig> | null): LoginConfig {
  return {
    tenantEnabled: normalizeBoolean(value?.tenantEnabled),
    registrationEnabled: normalizeBoolean(value?.registrationEnabled),
    passwordRegistrationEnabled: normalizeBoolean(value?.passwordRegistrationEnabled),
    passwordCaptchaEnabled: normalizeBoolean(value?.passwordCaptchaEnabled),
    socialRegistrationEnabled: normalizeBoolean(value?.socialRegistrationEnabled),
    tenantSelfServiceEnabled: normalizeBoolean(value?.tenantSelfServiceEnabled),
    invitationEnabled: normalizeBoolean(value?.invitationEnabled),
    contactVerificationRequired: normalizeBoolean(value?.contactVerificationRequired),
    tenantApprovalRequired: normalizeBoolean(value?.tenantApprovalRequired),
  }
}

function readCachedConfig(): LoginConfig | null {
  try {
    const value = sessionStorage.getItem(STORAGE_KEY)
    if (!value) return null
    const parsed = JSON.parse(value) as Partial<LoginConfig>
    return typeof parsed.tenantEnabled === 'boolean' ? normalizeConfig(parsed) : null
  } catch {
    return null
  }
}

export const useRuntimeConfigStore = defineStore('runtime-config', () => {
  const cached = readCachedConfig()
  const config = shallowRef<LoginConfig>(cached || DEFAULT_CONFIG)
  const loaded = shallowRef(Boolean(cached))
  const initialized = shallowRef(false)
  const loading = shallowRef(false)
  const lastLoadedAt = shallowRef(0)
  let pending: Promise<LoginConfig> | null = null

  const tenantEnabled = computed(() => config.value.tenantEnabled)
  const registrationEnabled = computed(() => config.value.registrationEnabled)
  const socialRegistrationEnabled = computed(() => config.value.socialRegistrationEnabled)
  const tenantSelfServiceEnabled = computed(() => config.value.tenantSelfServiceEnabled)
  const invitationEnabled = computed(() => config.value.invitationEnabled)

  async function loadRuntimeConfig(force = false): Promise<LoginConfig> {
    const cacheFresh = initialized.value && Date.now() - lastLoadedAt.value < REFRESH_INTERVAL
    if (!force && cacheFresh) return config.value
    if (pending) return pending

    loading.value = true
    pending = getLoginConfig()
      .then((res: ApiResponse<LoginConfig>) => {
        config.value = normalizeConfig(res.data)
        loaded.value = true
        initialized.value = true
        lastLoadedAt.value = Date.now()
        sessionStorage.setItem(STORAGE_KEY, JSON.stringify(config.value))
        return config.value
      })
      .finally(() => {
        loading.value = false
        pending = null
      })
    return pending
  }

  return {
    config,
    loaded,
    initialized,
    loading,
    lastLoadedAt,
    tenantEnabled,
    registrationEnabled,
    socialRegistrationEnabled,
    tenantSelfServiceEnabled,
    invitationEnabled,
    loadRuntimeConfig,
  }
})
