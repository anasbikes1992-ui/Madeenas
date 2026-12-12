import { prisma } from '@/lib/db'
import { validateStatusTransition } from '@/services/orders.service'
import type { Prisma, OrderStatus } from '@prisma/client'

const ORDER_STATUS_VALUES: OrderStatus[] = [
  'PENDING',
  'APPROVED',
  'PROCESSING',
  'READY',
  'SHIPPED',
  'DELIVERED',
  'CANCELLED',
]

const orderInclude = {
  items: {
    include: {
      variant: {
        select: {
          id: true,
          sku: true,
          colorName: true,
          saleUnit: true,
          product: {
            select: {
              id: true,
              name: true,
              category: {
                select: {
                  name: true,
                },
              },
            },
          },
        },
      },
    },
  },
  customer: { select: { id: true, name: true, email: true, phone: true } },
} satisfies Prisma.CustomerOrderInclude

export async function listCustomerOrders(params: {
  status?: string | null
  page: number
  limit: number
}) {
  const { status, page, limit } = params
  const where: Prisma.CustomerOrderWhereInput = {}
  if (status && ORDER_STATUS_VALUES.includes(status as OrderStatus)) {
    where.status = status as OrderStatus
  }

  const [orders, total] = await Promise.all([
    prisma.customerOrder.findMany({
      where,
      include: orderInclude,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.customerOrder.count({ where }),
  ])
  return { orders, total }
}

export async function getCustomerOrderById(id: string) {
  return prisma.customerOrder.findUnique({
    where: { id },
    include: orderInclude,
  })
}

export async function updateCustomerOrder(
  id: string,
  data: { status?: OrderStatus }
) {
  const existing = await prisma.customerOrder.findUnique({ where: { id } })
  if (!existing) {
    throw new Error('Order not found')
  }

  const patch: Prisma.CustomerOrderUpdateInput = {}
  if (data.status !== undefined) {
    validateStatusTransition(existing.status, data.status)
    patch.status = data.status
  }

  return prisma.customerOrder.update({
    where: { id },
    data: patch,
    include: orderInclude,
  })
}
