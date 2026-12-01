/**
 * 按钮类型常量
 * 对应字典 sys_button_type
 *
 * 用法:
 *   import { ButtonType } from '@/constants/buttonType'
 *   <el-button v-hasPermi="[ButtonType.ADD]">新增</el-button>
 */
export const ButtonType = {
  ADD: 'add',
  EDIT: 'edit',
  STATUS: 'status',
  DELETE: 'delete',
  VIEW: 'view',
  EXPORT: 'export',
  IMPORT: 'import',
  AUDIT: 'audit',
  ASSIGN: 'assign',
  BIND: 'bind',
  UPLOAD: 'upload',
  DOWNLOAD: 'download',
  CUSTOM: 'custom',
  RESET_PWD: 'resetPwd',
  CLEAN: 'clean',
  MARK_READ: 'markRead',
  REFRESH: 'refresh',
} as const

export type ButtonTypeValue = (typeof ButtonType)[keyof typeof ButtonType]
