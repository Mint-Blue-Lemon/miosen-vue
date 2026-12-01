import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import SidebarMenuItem from '../SidebarMenuItem.vue'

const ElSubMenuStub = {
  template: '<section data-test="sub-menu"><slot name="title" /><slot /></section>',
}

const ElMenuItemStub = {
  props: ['index'],
  template: '<a data-test="menu-item" :data-index="index"><slot name="title" /><slot /></a>',
}

const RouterLinkStub = {
  props: ['to'],
  template: '<a data-test="page-link" :data-to="to"><slot /></a>',
}

describe('SidebarMenuItem', () => {
  it('keeps a parent page and its child page navigable without a synthetic overview item', () => {
    const wrapper = mount(SidebarMenuItem, {
      props: {
        activePath: '/user',
        menu: {
          id: 540,
          name: '用户管理',
          menuType: 'C',
          path: '/user',
          children: [{
            id: 541,
            name: '角色管理',
            menuType: 'C',
            path: '/role',
            children: [{
              id: 5411,
              name: '查询角色',
              menuType: 'F',
              visible: 1,
            }],
          }],
        },
      },
      global: {
        stubs: {
          'el-sub-menu': ElSubMenuStub,
          'el-menu-item': ElMenuItemStub,
          'el-icon': true,
          RouterLink: RouterLinkStub,
        },
      },
    })

    const menuItems = wrapper.findAll('[data-test="menu-item"]')
    const parentPageLink = wrapper.get('[data-test="page-link"]')

    expect(parentPageLink.attributes('data-to')).toBe('/user')
    expect(parentPageLink.text()).toContain('用户管理')
    expect(menuItems.map(item => item.attributes('data-index'))).toEqual([
      '/role',
    ])
    expect(menuItems[0]?.text()).toContain('角色管理')
    expect(wrapper.findAll('.sidebar-menu-icon')).toHaveLength(2)
    expect(wrapper.text()).not.toContain('概览')
    expect(wrapper.text()).not.toContain('查询角色')
    expect(wrapper.get('[data-test="sub-menu"]').classes()).toContain('is-own-page-active')
  })

  it('renders a directory title as an expander instead of a page link', () => {
    const wrapper = mount(SidebarMenuItem, {
      props: {
        menu: {
          id: 500,
          name: '访问控制',
          menuType: 'M',
          alwaysShow: 0,
          children: [
            { id: 540, name: '用户管理', menuType: 'C', path: '/user' },
            { id: 550, name: '角色管理', menuType: 'C', path: '/role' },
          ],
        },
      },
      global: {
        stubs: {
          'el-sub-menu': ElSubMenuStub,
          'el-menu-item': ElMenuItemStub,
          'el-icon': true,
          RouterLink: RouterLinkStub,
        },
      },
    })

    expect(wrapper.find('[data-test="page-link"]').exists()).toBe(false)
    expect(wrapper.get('[data-test="sub-menu"]').text()).toContain('访问控制')
  })

  it('does not expand child pages when navigating through the parent page title', async () => {
    const wrapper = mount(SidebarMenuItem, {
      props: {
        menu: {
          id: 540,
          name: '用户管理',
          menuType: 'C',
          path: '/user',
          children: [{
            id: 541,
            name: '角色管理',
            menuType: 'C',
            path: '/role',
          }],
        },
      },
      global: {
        stubs: {
          'el-sub-menu': ElSubMenuStub,
          'el-menu-item': ElMenuItemStub,
          'el-icon': true,
          RouterLink: RouterLinkStub,
        },
      },
    })
    const title = wrapper.get('[data-test="sub-menu"]')
    const onClick = vi.fn()
    title.element.addEventListener('click', onClick)

    await wrapper.get('[data-test="page-link"]').trigger('click')

    expect(onClick).not.toHaveBeenCalled()
  })

  it('uses the backend menu tree without page-path permission inference', () => {
    const wrapper = mount(SidebarMenuItem, {
      props: {
        accessOptions: { includeHidden: false },
        menu: {
          id: 500,
          name: '访问控制',
          menuType: 'M',
          children: [
            { id: 540, name: '用户管理', menuType: 'C', path: '/user' },
            { id: 541, name: '租户管理', menuType: 'C', pagePath: 'system/tenant/index', path: '/tenant' },
          ],
        },
      },
      global: {
        stubs: {
          'el-sub-menu': ElSubMenuStub,
          'el-menu-item': ElMenuItemStub,
          'el-icon': true,
          RouterLink: RouterLinkStub,
        },
      },
    })

    expect(wrapper.text()).toContain('用户管理')
    expect(wrapper.text()).toContain('租户管理')
  })
})
