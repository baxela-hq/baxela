import { hasPermission } from '@/shared/hooks/use-permissions'
import { ArrowLeftRight, Bell, Boxes, CircleAlert, Cog, CreditCard, GalleryHorizontalEnd, Images, Inbox, LayoutDashboard, Menu as MenuIcon, Newspaper, Package, Percent, ScrollText, Settings, ShieldCheck, Store, Ticket as TicketIcon, TicketPercent, Truck, Users, Webhook } from 'lucide-react'
import { useAuthStore } from '@/stores/auth-store'
import { useAppTranslation } from '@/hooks/useAppTranslation'
import { type NavItem, type SidebarData } from '../types'

/** Drop nav items (and emptied collapsible groups) the user can't access. */
function filterByPermission(items: NavItem[]): NavItem[] {
  return items
    .filter(
      (item) => item.permission === undefined || hasPermission(item.permission)
    )
    .map((item) =>
      'items' in item && item.items
        ? {
            ...item,
            items: item.items.filter(
              (child) =>
                child.permission === undefined ||
                hasPermission(child.permission)
            ),
          }
        : item
    )
    .filter((item) => !('items' in item && item.items) || item.items.length > 0)
}

export const useSidebarData = (): SidebarData => {
  const { t } = useAppTranslation('shared/layout')
  const { user } = useAuthStore()

  return {
    user: {
      name: user?.name ?? '',
      email: user?.email ?? '',
      avatar: '/avatars/shadcn.jpg',
    },
    navGroups: [
      {
        title: t('sidebar.general'),
        items: [
          {
            title: t('sidebar.dashboard'),
            url: '/',
            icon: LayoutDashboard,
          },
          {
            title: t('sidebar.stores'),
            url: '/tenants',
            icon: Store,
            permission: '*',
          },
          {
            title: t('sidebar.settings'),
            url: '/settings/store',
            icon: Settings,
          },
          {
            title: t('sidebar.notifications-inbox'),
            url: '/notifications',
            icon: Bell,
          },
          {
            title: t('sidebar.system'),
            icon: Cog,
            items: [
              {
                title: t('sidebar.security'),
                url: '/settings/security',
                icon: ShieldCheck,
              },
              {
                title: t('sidebar.audit-logs'),
                url: '/audit/logs',
                icon: ScrollText,
                permission: 'audit.admin.logs.list',
              },
              {
                title: t('sidebar.transfer-data'),
                url: '/transfer',
                icon: ArrowLeftRight,
                permission: 'transfer.admin.capabilities.show',
              },
              {
                title: t('sidebar.failed-jobs'),
                url: '/failed-jobs',
                icon: CircleAlert,
                permission: 'core.admin.failed-jobs.list',
              },
              {
                title: t('sidebar.webhooks'),
                url: '/webhooks',
                icon: Webhook,
                permission: 'webhooks.admin.endpoints.list',
              },
              {
                title: t('sidebar.extensions'),
                url: '/extensions',
                icon: Package,
                permission: '*',
              },
            ],
          },
        ],
      },
      {
        title: t('sidebar.modules'),
        items: [
          {
            title: t('sidebar.catalog'),
            icon: Package,
            items: [
              {
                title: t('sidebar.products'),
                url: '/catalog/products',
              },
              {
                title: t('sidebar.categories'),
                url: '/catalog/categories',
              },
              {
                title: t('sidebar.brands'),
                url: '/catalog/brands',
              },
              {
                title: t('sidebar.featured'),
                url: '/catalog/featured',
              },
              {
                title: t('sidebar.options'),
                url: '/catalog/options',
              },
              {
                title: t('sidebar.attributes'),
                url: '/catalog/attributes',
              },
              {
                title: t('sidebar.productComments'),
                url: '/catalog/product-comments',
              },
              {
                title: t('sidebar.catalog-data'),
                url: '/catalog/data',
              },
            ],
          },
          {
            title: t('sidebar.content'),
            icon: Newspaper,
            items: [
              {
                title: t('sidebar.posts'),
                url: '/content/posts',
              },
              {
                title: t('sidebar.featured-posts'),
                url: '/content/featured',
              },
              {
                title: t('sidebar.postCategories'),
                url: '/content/post-categories',
              },
              {
                title: t('sidebar.postComments'),
                url: '/content/post-comments',
              },
              {
                title: t('sidebar.pages'),
                url: '/content/pages',
              },
            ],
          },
          {
            title: t('sidebar.menus'),
            url: '/menu/menus',
            icon: MenuIcon,
          },
          {
            title: t('sidebar.carousels'),
            url: '/carousel/carousels',
            icon: GalleryHorizontalEnd,
            permission: 'carousel.admin.carousels.list',
          },
          {
            title: t('sidebar.contact'),
            icon: Inbox,
            items: [
              {
                title: t('sidebar.contactMessages'),
                url: '/contact/messages',
              },
              {
                title: t('sidebar.newsletter-subscribers'),
                url: '/contact/newsletter-subscribers',
              },
            ],
          },
          {
            title: t('sidebar.support'),
            icon: TicketIcon,
            items: [
              {
                title: t('sidebar.tickets'),
                url: '/support/tickets',
              },
            ],
          },
          {
            title: t('sidebar.users'),
            icon: Users,
            items: [
              {
                title: t('sidebar.users'),
                url: '/user/users',
              },
              {
                title: t('sidebar.members'),
                url: '/members',
                permission: 'tenant.admin.memberships.list',
              },
              {
                title: t('sidebar.roles'),
                url: '/user/roles',
              },
            ],
          },
          {
            title: t('sidebar.media'),
            url: '/media',
            icon: Images,
          },
          {
            title: t('sidebar.order'),
            icon: Package,
            items: [
              {
                title: t('sidebar.orders'),
                url: '/order/orders',
              },

              {
                title: t('sidebar.returns'),
                url: '/order/returns',
                permission: 'order.admin.returns.list',
              },
              {
                title: t('sidebar.invoices'),
                url: '/order/invoices',
                permission: 'order.admin.invoices.list',
              },
            ],
          },
          {
            title: t('sidebar.inventory-stocks'),
            url: '/inventory/inventory-stocks',
            icon: Boxes,
          },
          {
            title: t('sidebar.payment'),
            icon: CreditCard,
            items: [
              {
                title: t('sidebar.payments'),
                url: '/payment/payments',
              },
              {
                title: t('sidebar.payment-methods'),
                url: '/payment/methods',
              },
            ],
          },
          {
            title: t('sidebar.shipping'),
            icon: Truck,
            items: [
              {
                title: t('sidebar.methods'),
                url: '/shipping/methods',
              },
              {
                title: t('sidebar.zones'),
                url: '/shipping/zones',
              },
              {
                title: t('sidebar.rates'),
                url: '/shipping/rates',
              },
              {
                title: t('sidebar.shipments'),
                url: '/shipping/shipments',
              },
            ],
          },
          {
            title: t('sidebar.tax'),
            icon: Percent,
            items: [
              {
                title: t('sidebar.tax-classes'),
                url: '/tax/tax-classes',
                permission: 'tax.admin.tax-classes.list',
              },
              {
                title: t('sidebar.tax-rates'),
                url: '/tax/tax-rates',
                permission: 'tax.admin.tax-rates.list',
              },
            ],
          },
          {
            title: t('sidebar.discount'),
            icon: TicketPercent,
            items: [
              {
                title: t('sidebar.coupons'),
                url: '/discount/coupons',
              },
              {
                title: t('sidebar.promotions'),
                url: '/discount/promotions',
              },
            ],
          },
        ],
      },
    ]
      .map((group) => ({ ...group, items: filterByPermission(group.items) }))
      .filter((group) => group.items.length > 0),
  }
}
