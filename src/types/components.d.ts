export {}

declare module 'vue' {
  export interface GlobalComponents {
    AppPagination: typeof import('../components/common/AppPagination.vue')['default']
  }
}
