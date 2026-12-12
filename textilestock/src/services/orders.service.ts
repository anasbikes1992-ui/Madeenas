/**
 * Customer Order Service
 * Handles customer order creation, approval workflow, and fulfillment.
 */

import { prisma } from '@/lib/db';
import { createSaleInTx, SALE_TX_OPTIONS } from '@/services/sales.service';
import { computeSaleTotals, num } from '@/lib/money';
import { nextDocNumber } from '@/lib/doc-number';
import { getVatRate } from '@/lib/settings';
import { retailPriceFor } from '@/lib/pricing';
import type { Prisma, OrderStatus } from '@prisma/client';
import type { CreateOrder } from '@/lib/validation';

type CreateOrderFromCartInput = Omit<CreateOrder, 'items'> & {
  items?: Array<{ variantId: string; quantity: number; unitPrice?: number }>;
};

// =============================================================================
// TYPES
// =============================================================================

const orderInclude = {
  items: {
    include: {
      variant: { include: { product: true } },
    },
  },
  customer: {
    select: {
      id: true,
      name: true,
      email: true,
    },
  },
} satisfies Prisma.CustomerOrderInclude;

export type CustomerOrderWithDetails = Prisma.CustomerOrderGetPayload<{
  include: typeof orderInclude;
}>;

export function isOrderOwnedByUser(
  order: {
    orderedBy?: string | null;
    customerId?: string | null;
    customer?: { email?: string | null } | null;
  },
  user: { id: string; email?: string | null }
): boolean {
  if (order.orderedBy && order.orderedBy === user.id) return true;
  if (order.customerId && order.customerId === user.id) return true;
  if (
    user.email &&
    order.customer?.email &&
    order.customer.email.toLowerCase() === user.email.toLowerCase()
  ) {
    return true;
  }
  return false;
}

export function validateStatusTransition(current: OrderStatus, next: OrderStatus): void {
  if (current === next) return;
  const validTransitions: Record<OrderStatus, OrderStatus[]> = {
    PENDING: ['APPROVED', 'CANCELLED'],
    APPROVED: ['PROCESSING', 'READY', 'SHIPPED', 'CANCELLED'],
    PROCESSING: ['READY', 'SHIPPED', 'CANCELLED'],
    READY: ['SHIPPED', 'DELIVERED', 'CANCELLED'],
    SHIPPED: ['DELIVERED'],
    DELIVERED: [],
    CANCELLED: [],
  };

  const allowed = validTransitions[current] ?? [];
  if (!allowed.includes(next)) {
    throw new Error(`Cannot transition order from ${current} to ${next}`);
  }
}

// =============================================================================
// CREATE ORDER FROM CART
// =============================================================================

export async function createOrderFromCart(
  userId: string,
  data: CreateOrderFromCartInput
) {
  const taxRate = await getVatRate();

  const cart = await prisma.cart.findUnique({
    where: { customerId: userId },
    include: {
      items: {
        include: {
          variant: {
            include: { product: { select: { isActive: true, name: true } } },
          },
        },
      },
    },
  });

  const requestedLines =
    data.items && data.items.length > 0
      ? data.items.map((i) => ({ variantId: i.variantId, quantity: num(i.quantity) }))
      : (cart?.items ?? []).map((i) => ({ variantId: i.variantId, quantity: num(i.quantity) }));

  if (requestedLines.length === 0) {
    throw new Error('Cart is empty');
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, name: true, email: true },
  });
  if (!user) {
    throw new Error('User not found');
  }

  // Always resolve authoritative retail prices from current DB variants
  const variantIds = Array.from(new Set(requestedLines.map((l) => l.variantId)));
  const dbVariants = await prisma.productVariant.findMany({
    where: { id: { in: variantIds } },
    include: { product: { select: { isActive: true, name: true } } },
  });
  const variantMap = new Map(dbVariants.map((v) => [v.id, v]));

  const pricedItems: Array<{
    variantId: string;
    saleUnit: string;
    quantity: number;
    unitPrice: number;
  }> = [];

  for (const line of requestedLines) {
    if (!(line.quantity > 0 && Number.isFinite(line.quantity))) {
      throw new Error('Order item quantity must be greater than 0');
    }
    const variant = variantMap.get(line.variantId);
    if (!variant || !variant.isActive || !variant.product.isActive) {
      throw new Error(`Product variant ${line.variantId} is unavailable`);
    }
    const liveRetailPrice = await retailPriceFor(variant.costPrice);

    if (liveRetailPrice === null || liveRetailPrice <= 0) {
      throw new Error(`Product "${variant.product.name}" does not have a valid retail price`);
    }

    pricedItems.push({
      variantId: variant.id,
      saleUnit: variant.saleUnit || 'unit',
      quantity: line.quantity,
      unitPrice: liveRetailPrice,
    });
  }

  const totals = computeSaleTotals(
    pricedItems.map((item) => ({ unitPrice: item.unitPrice, quantity: item.quantity })),
    taxRate
  );

  const order = await prisma.$transaction(async (tx) => {
    const phone = data.phoneNumber?.trim() || null;
    let customer = phone
      ? await tx.customer.findUnique({ where: { phone } })
      : null;

    if (!customer && user.email) {
      customer = await tx.customer.findFirst({
        where: { email: { equals: user.email, mode: 'insensitive' } },
      });
    }

    if (!customer) {
      customer = await tx.customer.create({
        data: {
          name: user.name,
          email: user.email,
          phone,
          address: data.shippingAddress,
        },
      });
    }

    const newOrder = await tx.customerOrder.create({
      data: {
        orderNumber: await nextDocNumber(tx, 'order'),
        customerId: customer.id,
        customerName: user.name,
        orderedBy: user.id,
        shippingAddress: data.shippingAddress,
        customerPhone: data.phoneNumber,
        subTotal: totals.subTotal,
        taxRate: totals.taxRate,
        taxAmount: totals.taxAmount,
        grandTotal: totals.grandTotal,
        note: data.note,
        items: {
          create: pricedItems.map((item, index) => ({
            variantId: item.variantId,
            saleUnit: item.saleUnit,
            quantity: item.quantity,
            unitPrice: totals.items[index].unitPrice,
            subTotal: totals.items[index].subTotal,
            total: totals.items[index].total,
          })),
        },
      },
      include: orderInclude,
    });

    if (cart) {
      await tx.cartItem.deleteMany({
        where: { cartId: cart.id },
      });
    }

    await tx.auditLog.create({
      data: {
        userId: user.id,
        action: 'CREATE_CUSTOMER_ORDER',
        entity: 'CustomerOrder',
        entityId: newOrder.id,
        details: JSON.stringify({
          orderNumber: newOrder.orderNumber,
          grandTotal: newOrder.grandTotal.toString(),
          itemCount: pricedItems.length,
        }),
      },
    });

    return newOrder;
  });

  return order;
}

// =============================================================================
// LIST ORDERS
// =============================================================================

export interface ListOrdersParams {
  customerId?: string;
  orderedByUserId?: string;
  customerEmail?: string;
  status?: OrderStatus;
  startDate?: Date;
  endDate?: Date;
  page: number;
  limit: number;
}

export async function listOrders(params: ListOrdersParams) {
  const { customerId, orderedByUserId, customerEmail, status, startDate, endDate, page, limit } =
    params;

  const where: Prisma.CustomerOrderWhereInput = {};

  if (orderedByUserId) {
    const orClauses: Prisma.CustomerOrderWhereInput[] = [
      { orderedBy: orderedByUserId },
      { customerId: orderedByUserId },
    ];
    if (customerEmail) {
      orClauses.push({
        customer: { email: { equals: customerEmail, mode: 'insensitive' } },
      });
    }
    where.OR = orClauses;
  } else if (customerId) {
    where.customerId = customerId;
  }

  if (status) {
    where.status = status;
  }

  if (startDate || endDate) {
    where.createdAt = {};
    if (startDate) {
      where.createdAt.gte = startDate;
    }
    if (endDate) {
      where.createdAt.lte = endDate;
    }
  }

  const safePage = Math.max(1, page);
  const safeLimit = Math.min(100, Math.max(1, limit));

  const [orders, total] = await Promise.all([
    prisma.customerOrder.findMany({
      where,
      include: orderInclude,
      orderBy: { createdAt: 'desc' },
      skip: (safePage - 1) * safeLimit,
      take: safeLimit,
    }),
    prisma.customerOrder.count({ where }),
  ]);

  return {
    orders,
    total,
    page: safePage,
    limit: safeLimit,
    totalPages: Math.ceil(total / safeLimit),
  };
}

export async function getOrderById(id: string): Promise<CustomerOrderWithDetails | null> {
  return prisma.customerOrder.findUnique({
    where: { id },
    include: orderInclude,
  });
}

export async function getOrderByNumber(
  orderNumber: string
): Promise<CustomerOrderWithDetails | null> {
  return prisma.customerOrder.findUnique({
    where: { orderNumber },
    include: orderInclude,
  });
}

export async function updateOrderStatus(
  orderId: string,
  status: OrderStatus,
  userId: string,
  note?: string
) {
  const order = await prisma.customerOrder.findUnique({
    where: { id: orderId },
  });

  if (!order) {
    throw new Error('Order not found');
  }

  validateStatusTransition(order.status, status);

  return prisma.$transaction(async (tx) => {
    const claimed = await tx.customerOrder.updateMany({
      where: { id: orderId, status: order.status },
      data: {
        status,
        ...(note && { note: `${order.note ? order.note + '\n' : ''}${note}` }),
      },
    });
    if (claimed.count === 0) {
      throw new Error('Order status changed concurrently; please refresh');
    }

    const updated = await tx.customerOrder.findUniqueOrThrow({
      where: { id: orderId },
      include: orderInclude,
    });

    await tx.auditLog.create({
      data: {
        userId,
        action: 'UPDATE_ORDER_STATUS',
        entity: 'CustomerOrder',
        entityId: orderId,
        details: JSON.stringify({
          oldStatus: order.status,
          newStatus: status,
          note,
        }),
      },
    });

    return updated;
  });
}

export async function approveOrder(orderId: string, approvedBy: string, note?: string) {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.customerOrder.findUnique({ where: { id: orderId } });
    if (!existing) {
      throw new Error('Order not found');
    }
    validateStatusTransition(existing.status, 'APPROVED');

    const claimed = await tx.customerOrder.updateMany({
      where: { id: orderId, status: 'PENDING' },
      data: {
        status: 'APPROVED',
        approvedBy,
        approvedAt: new Date(),
        ...(note && { note: existing.note ? `${existing.note}\n${note}` : note }),
      },
    });
    if (claimed.count === 0) {
      throw new Error(`Cannot approve order in status ${existing.status}`);
    }

    const order = await tx.customerOrder.findUniqueOrThrow({
      where: { id: orderId },
      include: orderInclude,
    });

    await tx.auditLog.create({
      data: {
        userId: approvedBy,
        action: 'APPROVE_ORDER',
        entity: 'CustomerOrder',
        entityId: orderId,
        details: JSON.stringify({
          orderNumber: order.orderNumber,
          note,
        }),
      },
    });

    return order;
  });
}

export async function fulfillOrder(
  orderId: string,
  fulfilledBy: string,
  locationId: string
) {
  const order = await prisma.customerOrder.findUnique({
    where: { id: orderId },
    include: {
      items: true,
    },
  });

  if (!order) {
    throw new Error('Order not found');
  }

  if (order.status !== 'APPROVED' && order.status !== 'PROCESSING') {
    throw new Error('Order must be approved before fulfillment');
  }

  return prisma.$transaction(async (tx) => {
    const claimed = await tx.customerOrder.updateMany({
      where: { id: orderId, status: { in: ['APPROVED', 'PROCESSING'] } },
      data: {
        status: 'SHIPPED',
        fulfilledBy,
        fulfilledAt: new Date(),
      },
    });
    if (claimed.count === 0) {
      throw new Error('Order must be approved before fulfillment');
    }

    const sale = await createSaleInTx(tx, {
      locationId,
      soldById: fulfilledBy,
      items: order.items.map((item) => ({
        variantId: item.variantId,
        saleQty: num(item.quantity),
        saleUnit: item.saleUnit || undefined,
        unitPriceOverride: num(item.unitPrice),
      })),
      paymentMode: 'CREDIT',
      customerName: order.customerName,
      customerPhone: order.customerPhone,
      note: `Fulfilled from order ${order.orderNumber}`,
    });

    const updatedOrder = await tx.customerOrder.findUniqueOrThrow({
      where: { id: orderId },
      include: orderInclude,
    });

    await tx.auditLog.create({
      data: {
        userId: fulfilledBy,
        action: 'FULFILL_ORDER',
        entity: 'CustomerOrder',
        entityId: orderId,
        details: JSON.stringify({
          orderNumber: order.orderNumber,
          receiptNo: sale.receiptNo,
        }),
      },
    });

    return {
      order: updatedOrder,
      sale,
    };
  }, SALE_TX_OPTIONS);
}

export async function cancelOrder(orderId: string, cancelledBy: string, reason: string) {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.customerOrder.findUnique({ where: { id: orderId } });
    if (!existing) {
      throw new Error('Order not found');
    }
    validateStatusTransition(existing.status, 'CANCELLED');

    const claimed = await tx.customerOrder.updateMany({
      where: { id: orderId, status: { in: ['PENDING', 'APPROVED', 'PROCESSING', 'READY'] } },
      data: {
        status: 'CANCELLED',
        note: existing.note
          ? `${existing.note}\nCancelled: ${reason}`
          : `Cancelled: ${reason}`,
      },
    });
    if (claimed.count === 0) {
      throw new Error(`Order in status ${existing.status} cannot be cancelled`);
    }

    const order = await tx.customerOrder.findUniqueOrThrow({
      where: { id: orderId },
      include: orderInclude,
    });

    await tx.auditLog.create({
      data: {
        userId: cancelledBy,
        action: 'CANCEL_ORDER',
        entity: 'CustomerOrder',
        entityId: orderId,
        details: JSON.stringify({
          orderNumber: order.orderNumber,
          reason,
        }),
      },
    });

    return order;
  });
}
