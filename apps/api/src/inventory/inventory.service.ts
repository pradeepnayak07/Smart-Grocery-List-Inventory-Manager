
import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AddBarcodeInventoryDto } from './dto/add-barcode-inventory.dto';
import { CreateInventoryItemDto } from './dto/create-inventory-item.dto';
import { UpdateInventoryItemDto } from './dto/update-inventory-item.dto';
import { AddInventoryLotDto } from './dto/add-inventory-lot.dto';
import { AdjustInventoryLotDto } from './dto/adjust-inventory-lot.dto';

@Injectable()
export class InventoryService {
  constructor(private readonly prisma: PrismaService) {}

  private async verifyMembership(userId: string, householdId: string) {
    const membership = await this.prisma.householdMember.findUnique({
      where: {
        householdId_userId: { householdId, userId },
      },
    });

    if (!membership) {
      throw new ForbiddenException('You are not a member of this household');
    }

    return membership;
  }

  private async getInventoryItem(userId: string, itemId: string) {
    const item = await this.prisma.inventoryItem.findUnique({
      where: { id: itemId },
      include: { household: true },
    });

    if (!item) {
      throw new NotFoundException('Inventory item not found');
    }

    await this.verifyMembership(userId, item.householdId);
    return item;
  }

  async findAll(userId: string, householdId: string) {
    await this.verifyMembership(userId, householdId);

    const items = await this.prisma.inventoryItem.findMany({
      where: { householdId },
      include: {
        product: { include: { category: true } },
        lots: { orderBy: { expiresAt: 'asc' } },
      },
      orderBy: { createdAt: 'desc' },
    });

    return items.map((item) => ({
      ...item,
      totalQuantity: item.lots.reduce(
        (total, lot) => total + Number(lot.quantity),
        0,
      ),
    }));
  }

  async findOne(userId: string, itemId: string) {
    const item = await this.getInventoryItem(userId, itemId);

    const details = await this.prisma.inventoryItem.findUnique({
      where: { id: item.id },
      include: {
        product: { include: { category: true } },
        lots: { orderBy: { expiresAt: 'asc' } },
      },
    });

    return {
      ...details,
      totalQuantity: details!.lots.reduce(
        (total, lot) => total + Number(lot.quantity),
        0,
      ),
    };
  }

  async create(
    userId: string,
    householdId: string,
    dto: CreateInventoryItemDto,
  ) {
    await this.verifyMembership(userId, householdId);

    const product = await this.prisma.product.findUnique({
      where: { id: dto.productId },
    });

    if (!product) {
      throw new NotFoundException('Product not found');
    }

    const existing = await this.prisma.inventoryItem.findUnique({
      where: {
        householdId_productId: {
          householdId,
          productId: dto.productId,
        },
      },
    });

    if (existing) {
      throw new ConflictException(
        'This product already exists in household inventory. Add a new stock lot instead.',
      );
    }

    const minimumStock = dto.minimumStock ?? 1;
    const targetStock = dto.targetStock ?? 5;

    if (targetStock < minimumStock) {
      throw new ConflictException(
        'Target stock must be greater than or equal to minimum stock',
      );
    }

    return this.prisma.inventoryItem.create({
      data: {
        householdId,
        productId: dto.productId,
        notes: dto.notes?.trim() || null,
        minimumStock: new Prisma.Decimal(minimumStock),
        targetStock: new Prisma.Decimal(targetStock),
      },
      include: {
        product: true,
        lots: true,
      },
    });
  }

  async update(
    userId: string,
    itemId: string,
    dto: UpdateInventoryItemDto,
  ) {
    const item = await this.getInventoryItem(userId, itemId);

    const minimumStock =
      dto.minimumStock !== undefined
        ? dto.minimumStock
        : Number(item.minimumStock);

    const targetStock =
      dto.targetStock !== undefined
        ? dto.targetStock
        : Number(item.targetStock);

    if (targetStock < minimumStock) {
      throw new ConflictException(
        'Target stock must be greater than or equal to minimum stock',
      );
    }

    return this.prisma.inventoryItem.update({
      where: { id: item.id },
      data: {
        ...(dto.notes !== undefined && {
          notes: dto.notes.trim() || null,
        }),
        ...(dto.minimumStock !== undefined && {
          minimumStock: new Prisma.Decimal(dto.minimumStock),
        }),
        ...(dto.targetStock !== undefined && {
          targetStock: new Prisma.Decimal(dto.targetStock),
        }),
      },
      include: {
        product: true,
        lots: true,
      },
    });
  }

  async remove(userId: string, itemId: string) {
    const item = await this.getInventoryItem(userId, itemId);

    await this.prisma.inventoryItem.delete({
      where: { id: item.id },
    });

    return { message: 'Inventory item removed successfully' };
  }


async addLot(
  userId: string,
  itemId: string,
  dto: AddInventoryLotDto,
) {
  const item = await this.getInventoryItem(userId, itemId);

  return this.prisma.$transaction(async (tx) => {
    const lot = await tx.inventoryLot.create({
      data: {
        inventoryItemId: item.id,
        quantity: new Prisma.Decimal(dto.quantity),
        unit: dto.unit.trim(),
        expiresAt: dto.expiresAt ? new Date(dto.expiresAt) : null,
        purchasedAt: dto.purchasedAt ? new Date(dto.purchasedAt) : null,
        unitCost:
          dto.unitCost !== undefined
            ? new Prisma.Decimal(dto.unitCost)
            : null,
      },
    });

    if (dto.unitCost !== undefined) {
      await tx.priceHistory.create({
        data: {
          householdId: item.householdId,
          productId: item.productId,
          unitCost: new Prisma.Decimal(dto.unitCost),
          quantity: new Prisma.Decimal(dto.quantity),
          unit: dto.unit.trim(),
          purchasedAt: dto.purchasedAt
            ? new Date(dto.purchasedAt)
            : new Date(),
        },
      });
    }

    return lot;
  });
}

  async adjustLot(
    userId: string,
    itemId: string,
    lotId: string,
    dto: AdjustInventoryLotDto,
  ) {
    const item = await this.getInventoryItem(userId, itemId);

    return this.prisma.$transaction(async (tx) => {
      const lot = await tx.inventoryLot.findFirst({
        where: {
          id: lotId,
          inventoryItemId: item.id,
        },
      });

      if (!lot) {
        throw new NotFoundException('Inventory lot not found');
      }

      const currentQuantity = Number(lot.quantity);
      const adjustmentQuantity = dto.quantity;

      if (
        dto.direction === 'DECREASE' &&
        adjustmentQuantity >= currentQuantity
      ) {
        throw new ConflictException(
          'Adjustment must leave a positive quantity in this lot. Use the delete option only when you intend to remove the entire lot.',
        );
      }

      const newQuantity =
        dto.direction === 'INCREASE'
          ? currentQuantity + adjustmentQuantity
          : currentQuantity - adjustmentQuantity;

      const updatedLot = await tx.inventoryLot.update({
        where: { id: lot.id },
        data: {
          quantity: new Prisma.Decimal(newQuantity.toFixed(3)),
        },
      });

      return {
        message: 'Stock adjusted successfully',
        lot: updatedLot,
        previousQuantity: currentQuantity,
        adjustedBy: dto.direction,
        adjustmentQuantity,
        newQuantity,
        reason: dto.reason?.trim() || null,
      };
    });
  }
  async updateLot(
    userId: string,
    itemId: string,
    lotId: string,
    dto: AddInventoryLotDto,
  ) {
    const item = await this.getInventoryItem(userId, itemId);

    const lot = await this.prisma.inventoryLot.findFirst({
      where: {
        id: lotId,
        inventoryItemId: item.id,
      },
    });

    if (!lot) {
      throw new NotFoundException('Inventory lot not found');
    }

    return this.prisma.inventoryLot.update({
      where: { id: lot.id },
      data: {
        quantity: new Prisma.Decimal(dto.quantity),
        unit: dto.unit.trim(),
        expiresAt: dto.expiresAt ? new Date(dto.expiresAt) : null,
        purchasedAt: dto.purchasedAt ? new Date(dto.purchasedAt) : null,
        unitCost:
          dto.unitCost !== undefined
            ? new Prisma.Decimal(dto.unitCost)
            : null,
      },
    });
  }

  async removeLot(userId: string, itemId: string, lotId: string) {
    const item = await this.getInventoryItem(userId, itemId);

    const lot = await this.prisma.inventoryLot.findFirst({
      where: {
        id: lotId,
        inventoryItemId: item.id,
      },
    });

    if (!lot) {
      throw new NotFoundException('Inventory lot not found');
    }

    await this.prisma.inventoryLot.delete({
      where: { id: lot.id },
    });

    return { message: 'Inventory lot removed successfully' };
  }

  async getExpiringItems(
    userId: string,
    householdId: string,
    days = 7,
  ) {
    await this.verifyMembership(userId, householdId);

    const now = new Date();
    const futureDate = new Date(now);
    futureDate.setDate(futureDate.getDate() + days);

    const lots = await this.prisma.inventoryLot.findMany({
      where: {
        inventoryItem: { householdId },
        expiresAt: {
          not: null,
          lte: futureDate,
        },
      },
      include: {
        inventoryItem: {
          include: { product: true },
        },
      },
      orderBy: { expiresAt: 'asc' },
    });

    return lots.map((lot) => ({
      ...lot,
      expiryStatus:
        lot.expiresAt && lot.expiresAt < now
          ? 'EXPIRED'
          : 'EXPIRING_SOON',
    }));
  }

async addByBarcode(
  userId: string,
  householdId: string,
  barcode: string,
  dto: AddBarcodeInventoryDto,
) {
  await this.verifyMembership(userId, householdId);

  const product = await this.prisma.product.findUnique({
    where: { barcode },
    include: { category: true },
  });

  if (!product) {
    throw new NotFoundException(
      'Product not found. Register the product before adding it to inventory.',
    );
  }

  return this.prisma.$transaction(async (tx) => {
    let inventoryItem = await tx.inventoryItem.findUnique({
      where: {
        householdId_productId: {
          householdId,
          productId: product.id,
        },
      },
    });

    let inventoryItemCreated = false;

    if (!inventoryItem) {
      inventoryItem = await tx.inventoryItem.create({
        data: {
          householdId,
          productId: product.id,
          minimumStock: new Prisma.Decimal(1),
          targetStock: new Prisma.Decimal(5),
        },
      });

      inventoryItemCreated = true;
    }

    const lot = await tx.inventoryLot.create({
      data: {
        inventoryItemId: inventoryItem.id,
        quantity: new Prisma.Decimal(dto.quantity),
        unit: dto.unit.trim(),
        expiresAt: dto.expiresAt ? new Date(dto.expiresAt) : null,
        purchasedAt: dto.purchasedAt
          ? new Date(dto.purchasedAt)
          : null,
        unitCost:
          dto.unitCost !== undefined
            ? new Prisma.Decimal(dto.unitCost)
            : null,
      },
    });

    if (dto.unitCost !== undefined) {
      await tx.priceHistory.create({
        data: {
          householdId,
          productId: product.id,
          unitCost: new Prisma.Decimal(dto.unitCost),
          quantity: new Prisma.Decimal(dto.quantity),
          unit: dto.unit.trim(),
          purchasedAt: dto.purchasedAt
            ? new Date(dto.purchasedAt)
            : new Date(),
        },
      });
    }

    return {
      message: 'Product added to household inventory successfully',
      product,
      inventoryItem,
      lot,
      inventoryItemCreated,
    };
  });
}
}
