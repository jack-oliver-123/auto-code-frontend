import { describe, expect, it } from 'vitest'

import {
  APPLICATION_CODE_GEN_TYPE_OPTIONS,
  DEFAULT_APPLICATION_CODE_GEN_TYPE,
  getApplicationCodeGenTypeLabel,
  normalizeApplicationCodeGenType,
} from '@/utils/app'

describe('application generation types', () => {
  it('uses Vue 3 projects for new first generations', () => {
    expect(DEFAULT_APPLICATION_CODE_GEN_TYPE).toBe('vue_project')
    expect(APPLICATION_CODE_GEN_TYPE_OPTIONS).toContainEqual({
      value: 'vue_project',
      label: 'Vue 3 工程',
    })
  })

  it('normalizes supported values and keeps unknown future values visible', () => {
    expect(normalizeApplicationCodeGenType(' vue_project ')).toBe('vue_project')
    expect(normalizeApplicationCodeGenType('future_project')).toBeUndefined()
    expect(getApplicationCodeGenTypeLabel('html')).toBe('单页 HTML')
    expect(getApplicationCodeGenTypeLabel('multi_file')).toBe('原生多文件')
    expect(getApplicationCodeGenTypeLabel('future_project')).toBe('future_project')
    expect(getApplicationCodeGenTypeLabel(undefined, '尚未生成')).toBe('尚未生成')
  })
})
