
import {
  ForbiddenException,
  Injectable,
} from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class RestockService {
  constructor(private readonly prisma: PrismaService) {}

  async getSuggestions(userId: string, householdId: string) {
    const membership = await this.prisma.householdMember.findUnique({
      where: {
        householdId_userId: {
          householdId,
          userId,
        },
      },
    });

    if (!membership) {
      throw new ForbiddenException(
        'You are not a member of this household',
      );
    }

    const inventoryItems = await this.prisma.inventoryItem.findMany({
      where: { householdId },
      include: {
        product: {
          include: {
            category: true,
          },
        },
        lots: true,
      },
      orderBy: {
        product: {
          name: 'asc',
        },
      },
    });

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    return inventoryItems
      .map((item) => {
        const validLots = item.lots.filter(
          (lot) => !lot.expiresAt || lot.expiresAt >= today,
        );

        const currentQuantity = validLots.reduce(
          (total, lot) => total + Number(lot.quantity),
          0,
        );

        const minimumStock = Number(item.minimumStock);
        const targetStock = Number(item.targetStock);

        return {
          inventoryItemId: item.id,
          productId: item.productId,
          productName: item.product.name,
          brand: item.product.brand,
          category: item.product.category?.name ?? null,
          currentQuantity,
          minimumStock,
          targetStock,
          suggestedQuantity: Math.max(0, targetStock - currentQuantity),
          unit: validLots[0]?.unit ?? null,
          status:
            currentQuantity <= minimumStock
              ? 'LOW_STOCK'
              : 'SUFFICIENT_STOCK',
        };
      })
      .filter((item) => item.status === 'LOW_STOCK');
  }
}
