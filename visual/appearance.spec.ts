import { expect, test, type Locator, type Page } from '@playwright/test'
import { contrastRatio, PALETTE_PRESETS } from '../src/utils/themePalette'
import { installAppearanceFixtures } from './fixtures'

async function noHorizontalOverflow(page: Page) {
  const overflow = await page.evaluate(() => {
    const viewport = document.documentElement.clientWidth
    return [...document.querySelectorAll<HTMLElement>('.workbench, .table-page, .el-dialog, .el-drawer')]
      .filter(el => el.checkVisibility())
      .filter(el => el.getBoundingClientRect().right > viewport + 1 || el.scrollWidth > el.clientWidth + 1)
      .map(el => el.className)
  })
  expect(overflow, '页面、抽屉和表单不得横向溢出').toEqual([])
}

async function readable(locator: Locator) {
  const colors = await locator.evaluate(element => {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 1
    const context = canvas.getContext('2d')!
    const rgb = (value: string) => {
      context.clearRect(0, 0, 1, 1)
      context.fillStyle = value
      context.fillRect(0, 0, 1, 1)
      return [...context.getImageData(0, 0, 1, 1).data]
    }
    const hex = (value: number[]) => '#' + value.slice(0, 3).map(v => Math.round(v).toString(16).padStart(2, '0')).join('')
    const ancestors: Element[] = []
    for (let el: Element | null = element; el; el = el.parentElement) ancestors.unshift(el)
    let background = [255, 255, 255]
    for (const el of ancestors) {
      const color = rgb(getComputedStyle(el).backgroundColor)
      const alpha = color[3]! / 255
      background = background.map((channel, i) => color[i]! * alpha + channel * (1 - alpha))
    }
    return { foreground: hex(rgb(getComputedStyle(element).color)), background: hex(background) }
  })
  expect(contrastRatio(colors.foreground, colors.background), `${await locator.textContent()}: ${JSON.stringify(colors)}`).toBeGreaterThanOrEqual(4.5)
}

for (const theme of ['light', 'dark'] as const) {
  test(`${theme} 工作台、列表和表单`, async ({ page }, testInfo) => {
    const verify = await installAppearanceFixtures(page, { theme })
    await page.goto('/home')
    await expect(page.getByRole('heading', { name: '管理工作台' })).toBeVisible()
    await noHorizontalOverflow(page)
    await page.screenshot({ path: testInfo.outputPath('home.png'), fullPage: true, animations: 'disabled' })
    const search = page.getByRole('textbox', { name: '搜索工作台页面' })
    await search.fill('不存在的功能')
    await expect(page.getByText('没有匹配的页面')).toBeVisible()
    await page.getByRole('button', { name: '清空搜索' }).click()
    await expect(page.locator('.workbench').getByRole('link', { name: '用户管理' })).toBeVisible()
    await page.locator('.workbench').getByRole('link', { name: '用户管理' }).click()
    await expect(page.locator('.el-table').getByText('演示管理员', { exact: true })).toBeVisible()
    await expect(page.locator('.el-loading-mask:visible')).toHaveCount(0)
    await noHorizontalOverflow(page)
    await readable(page.getByRole('button', { name: '新增', exact: true }))
    await readable(page.locator('.el-tag--primary').first())
    await readable(page.locator('.el-tag--success').first())
    await readable(page.locator('.el-tag--warning').first())
    await readable(page.getByRole('button', { name: '编辑', exact: true }).first())
    if (!testInfo.project.use.isMobile) {
      for (const label of ['编辑', '重置密码', '删除']) {
        const action = page.getByRole('button', { name: label, exact: true }).first()
        await action.hover()
        await readable(action)
      }
      await page.mouse.move(0, 0)
    }
    await page.screenshot({ path: testInfo.outputPath('users.png'), fullPage: true, animations: 'disabled' })
    if (testInfo.project.use.isMobile) {
      await expect(page.locator('.el-table-fixed-column--right').first()).toHaveCSS('position', 'static')
      await page.locator('.el-table').getByText('visual_admin', { exact: true }).scrollIntoViewIfNeeded()
      await expect(page.locator('.el-table').getByText('visual_admin', { exact: true })).toBeInViewport()
      const editUser = page.getByRole('button', { name: '编辑', exact: true }).first()
      await editUser.scrollIntoViewIfNeeded()
      await editUser.click()
      await expect(page.getByRole('dialog', { name: '编辑用户' })).toBeVisible()
      await page.getByRole('dialog').getByRole('button', { name: '取消', exact: true }).click()
    }

    await page.goto('/config')
    await expect(page.getByRole('button', { name: '新增配置' })).toBeVisible()
    await page.getByRole('button', { name: '编辑', exact: true }).click()
    const dialog = page.getByRole('dialog', { name: '编辑配置' })
    await expect(dialog.getByRole('textbox', { name: /配置名称/ })).toHaveValue('工作台名称')
    await expect(dialog.getByRole('textbox', { name: /配置键/ })).toBeDisabled()
    await expect(dialog.getByText('正常', { exact: true })).toBeVisible()
    await noHorizontalOverflow(page)
    await readable(dialog.getByRole('button', { name: '保存', exact: true }))
    await page.screenshot({ path: testInfo.outputPath('form.png'), fullPage: true, animations: 'disabled' })
    await dialog.getByRole('button', { name: '取消', exact: true }).click()
    await page.getByRole('button', { name: '新增配置' }).click()
    await page.getByRole('dialog').getByRole('button', { name: '保存', exact: true }).click()
    await expect(page.locator('.el-form-item__error').first()).toBeVisible()
    await noHorizontalOverflow(page)
    verify()
  })
}

for (const theme of ['light', 'dark'] as const) {
  test(`${theme} 六套配色的控件与双模式预览`, async ({ page }, testInfo) => {
    const verify = await installAppearanceFixtures(page, { theme })
    await page.goto('/user')
    await expect(page.locator('.el-table').getByText('演示管理员', { exact: true })).toBeVisible()
    const drawer = page.getByRole('dialog', { name: '偏好设置' })
    const openPreferences = async () => {
      if (testInfo.project.use.isMobile) {
        await page.getByRole('button', { name: /打开账户菜单/ }).click()
        await page.getByRole('menuitem', { name: '偏好设置', exact: true }).click()
      } else {
        await page.getByRole('button', { name: '偏好设置', exact: true }).click()
      }
    }
    for (const preset of PALETTE_PRESETS) {
      await openPreferences()
      const option = drawer.getByRole('button', { name: `选择${preset.name}配色` })
      await option.click()
      await expect(option).toHaveAttribute('aria-pressed', 'true')
      await expect(option.locator('[data-mode="light"]')).toBeVisible()
      await expect(option.locator('[data-mode="dark"]')).toBeVisible()
      await readable(option.locator('.palette-option__footer'))
      await noHorizontalOverflow(page)
      if (preset.id === 'graphite') {
        await page.screenshot({ path: testInfo.outputPath('palette-choices.png'), animations: 'disabled' })
        if (!testInfo.project.use.isMobile) {
          await drawer.locator('.palette-settings').screenshot({ path: testInfo.outputPath('palette-options.png'), animations: 'disabled' })
        }
      }
      await page.keyboard.press('Escape')
      await expect(drawer).not.toBeVisible()
      await readable(page.getByRole('button', { name: '新增', exact: true }))
      await readable(page.locator('.el-tag--primary').first())
      await readable(page.getByRole('button', { name: '编辑', exact: true }).first())
      if (!testInfo.project.use.isMobile) {
        const add = page.getByRole('button', { name: '新增', exact: true })
        await add.hover()
        await readable(add)
        await page.mouse.move(0, 0)
        await page.screenshot({ path: testInfo.outputPath(`palette-${preset.id}.png`), animations: 'disabled' })
      }
    }
    await page.reload()
    await openPreferences()
    await expect(drawer.getByRole('button', { name: '选择极简灰配色' })).toHaveAttribute('aria-pressed', 'true')
    await drawer.getByRole('button', { name: '选择自定义配色' }).click()
    await expect(drawer.locator('.palette-custom')).toBeVisible()
    await noHorizontalOverflow(page)
    await drawer.getByRole('button', { name: '恢复默认配色', exact: true }).click()
    await expect(drawer.getByRole('button', { name: '选择晴空蓝配色' })).toHaveAttribute('aria-pressed', 'true')
    verify()
  })
}

test('偏好设置、系统主题、密度和大字号保持生效', async ({ page }, testInfo) => {
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' })
  const verify = await installAppearanceFixtures(page, { theme: 'auto' })
  await page.goto('/home')
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  await page.emulateMedia({ colorScheme: 'dark' })
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await page.getByRole('button', { name: '工作台偏好设置', exact: true }).click()
  const drawer = page.getByRole('dialog', { name: '偏好设置' })
  await drawer.getByRole('button', { name: '浅色', exact: true }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  await drawer.locator('.el-radio-button').filter({ hasText: /^大$/ }).click()
  await expect(drawer.getByRole('radio', { name: '大', exact: true })).toBeChecked()
  await drawer.getByText('紧凑', { exact: true }).click()
  await expect(drawer.getByRole('radio', { name: '紧凑', exact: true })).toBeChecked()
  await expect(page.locator('html')).toHaveAttribute('data-density', 'compact')
  await expect(page.locator('html')).toHaveCSS('font-size', '15px')
  await drawer.getByRole('button', { name: '选择松林绿配色' }).click()
  await readable(drawer.locator('.el-radio-button__inner').filter({ hasText: /^大$/ }))
  await expect(drawer.getByRole('button', { name: '选择松林绿配色' })).toHaveAttribute('aria-pressed', 'true')
  await drawer.getByRole('button', { name: '选择松林绿配色' }).focus()
  await expect(drawer.getByRole('button', { name: '选择松林绿配色' })).toBeFocused()
  await noHorizontalOverflow(page)
  await page.screenshot({ path: testInfo.outputPath('preferences.png'), fullPage: true, animations: 'disabled' })
  await drawer.getByRole('tab', { name: '通用', exact: true }).click()
  await drawer.locator('.el-switch').filter({ has: page.getByRole('switch', { name: '页面动画', exact: true }) }).click()
  await expect(drawer.getByRole('switch', { name: '页面动画', exact: true })).not.toBeChecked()
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'reduced')
  await page.keyboard.press('Escape')
  await expect(drawer).not.toBeVisible()
  await page.reload()
  await expect(page.getByRole('heading', { name: '管理工作台' })).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('data-density', 'compact')
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  await expect(page.locator('html')).toHaveCSS('font-size', '15px')
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'reduced')
  await noHorizontalOverflow(page)
  await page.goto('/config')
  await page.getByRole('button', { name: '新增配置' }).click()
  await noHorizontalOverflow(page)
  await expect(page.getByRole('dialog').getByRole('button', { name: '保存', exact: true })).toBeInViewport()
  verify()
})
