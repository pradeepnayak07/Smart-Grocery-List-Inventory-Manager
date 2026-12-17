
import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreatePriceHistoryDto } from './dto/create-price-history.dto';

@Injectable()
export class PriceHistoryService {
  constructor(private readonly prisma: PrismaService) {}

  private async verifyMembership(
    userId: string,
    householdId: string,
  ) {
    const membership = await this.prisma.householdMember.findUnique({
      where: {
        householdId_userId: { householdId, userId },
      },
    });

    if (!membership) {
      throw new ForbiddenException(
        'You are not a member of this household',
      );
    }
  }

  async create(
    userId: string,
    householdId: string,
    dto: CreatePriceHistoryDto,
  ) {
    await this.verifyMembership(userId, householdId);

    const product = await this.prisma.product.findUnique({
      where: { id: dto.productId },
    });

    if (!product) {
      throw new NotFoundException('Product not found');
    }

    return this.prisma.priceHistory.create({
      data: {
        householdId,
        productId: dto.productId,
        unitCost: new Prisma.Decimal(dto.unitCost),
        quantity: new Prisma.Decimal(dto.quantity),
        unit: dto.unit.trim(),
        purchasedAt: dto.purchasedAt
          ? new Date(dto.purchasedAt)
          : new Date(),
      },
      include: {
        product: { include: { category: true } },
      },
    });
  }

  async findAll(
    userId: string,
    householdId: string,
    productId: string,
  ) {
    await this.verifyMembership(userId, householdId);

    const product = await this.prisma.product.findUnique({
      where: { id: productId },
    });

    if (!product) {
      throw new NotFoundException('Product not found');
    }

    const records = await this.prisma.priceHistory.findMany({
      where: {
        householdId,
        productId,
      },
      orderBy: { purchasedAt: 'desc' },
      include: {
        product: { include: { category: true } },
      },
    });

    if (records.length === 0) {
      return {
        product,
        totalRecords: 0,
        latestPrice: null,
        lowestPrice: null,
        averagePrice: null,
        history: [],
      };
    }

    const prices = records.map((record) =>
      Number(record.unitCost),
    );

    return {
      product,
      totalRecords: records.length,
      latestPrice: prices[0],
      lowestPrice: Math.min(...prices),
      averagePrice:
        prices.reduce((total, price) => total + price, 0) /
        prices.length,
      history: records,
    };
  }

  async remove(userId: string, recordId: string) {
    const record = await this.prisma.priceHistory.findUnique({
      where: { id: recordId },
    });

    if (!record) {
      throw new NotFoundException('Price history record not found');
    }

    await this.verifyMembership(userId, record.householdId);

    await this.prisma.priceHistory.delete({
      where: { id: record.id },
    });

    return {
      message: 'Price history record deleted successfully',
    };
  }
}
