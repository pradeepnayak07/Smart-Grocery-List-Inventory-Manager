
import {
  BadGatewayException,
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { UpdateReceiptItemDto } from './dto/update-receipt-item.dto';

@Injectable()
export class ReceiptsService {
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
        'You are not a member of this household.',
      );
    }

    return membership;
  }

  async scan(
    userId: string,
    householdId: string,
    file: Express.Multer.File,
  ) {
    await this.verifyMembership(userId, householdId);

    if (!file) {
      throw new BadRequestException('Receipt image is required.');
    }

    const formData = new FormData();

    formData.append(
      'file',
      new Blob([new Uint8Array(file.buffer)], {
        type: file.mimetype,
      }),
      file.originalname,
    );

    let ocrResponse: Response;

    try {
      ocrResponse = await fetch(
        `${process.env.OCR_SERVICE_URL ?? 'http://localhost:8000'}/receipts/scan`,
        {
          method: 'POST',
          body: formData,
          signal: AbortSignal.timeout(60000),
        },
      );
    } catch {
      throw new BadGatewayException(
        'Receipt OCR service is unavailable.',
      );
    }

    const result = await ocrResponse.json().catch(() => null);

    if (!ocrResponse.ok || !result?.success) {
      throw new BadGatewayException(
        result?.detail ?? 'Receipt OCR processing failed.',
      );
    }

    const receipt = result.receipt;

    if (!receipt || typeof result.rawText !== 'string') {
      throw new BadGatewayException(
        'OCR service returned an invalid response.',
      );
    }

    const purchasedAt = receipt.purchaseDate
      ? new Date(`${receipt.purchaseDate}T00:00:00.000Z`)
      : null;

    if (purchasedAt && Number.isNaN(purchasedAt.getTime())) {
      throw new BadGatewayException(
        'OCR service returned an invalid purchase date.',
      );
    }

    const totalAmount =
      typeof receipt.totalAmount === 'number' &&
      Number.isFinite(receipt.totalAmount) &&
      receipt.totalAmount >= 0
        ? new Prisma.Decimal(receipt.totalAmount)
        : null;

     const currencyCode =
      typeof receipt.currencyCode === 'string' &&
      /^(INR|USD|EUR|GBP)$/i.test(receipt.currencyCode)
        ? receipt.currencyCode.toUpperCase()
        : null;

    const items = Array.isArray(receipt.items)
      ? receipt.items
          .filter(
            (item: any) =>
              typeof item.name === 'string' &&
              item.name.trim().length > 0,
          )
          .map((item: any) => ({
            itemName: item.name.trim().slice(0, 255),
            amount:
              typeof item.price === 'number' &&
              Number.isFinite(item.price) &&
              item.price >= 0
                ? new Prisma.Decimal(item.price)
                : null,
          }))
      : [];

    const savedReceipt = await this.prisma.receipt.create({
      data: {
        householdId,
        createdById: userId,
        merchant:
          typeof receipt.merchant === 'string'
            ? receipt.merchant.trim().slice(0, 255) || null
            : null,
        purchasedAt,
        totalAmount,
        currencyCode,
        rawText: result.rawText,
        status: 'PENDING',
        items: {
          create: items,
        },
      },
      include: {
        items: true,
      },
    });

    return {
      message: 'Receipt scanned and saved for review.',
      reviewRequired: true,
      receipt: savedReceipt,
    };
  }

  async findAll(userId: string, householdId: string) {
    await this.verifyMembership(userId, householdId);

    return this.prisma.receipt.findMany({
      where: { householdId },
      include: {
        items: {
          include: { product: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(userId: string, receiptId: string) {
    const receipt = await this.prisma.receipt.findUnique({
      where: { id: receiptId },
      include: {
        items: {
          include: { product: true },
        },
      },
    });

    if (!receipt) {
      throw new NotFoundException('Receipt not found.');
    }

    await this.verifyMembership(userId, receipt.householdId);

    return receipt;
  }

  async updateItem(
    userId: string,
    receiptId: string,
    itemId: string,
    dto: UpdateReceiptItemDto,
  ) {
    const receipt = await this.prisma.receipt.findUnique({
      where: { id: receiptId },
    });

    if (!receipt) {
      throw new NotFoundException('Receipt not found.');
    }

    await this.verifyMembership(userId, receipt.householdId);

    if (receipt.status !== 'PENDING') {
      throw new ConflictException(
        'Only pending receipts can be edited.',
      );
    }

    const item = await this.prisma.receiptItem.findFirst({
      where: {
        id: itemId,
        receiptId,
      },
    });

    if (!item) {
      throw new NotFoundException('Receipt item not found.');
    }

    return this.prisma.receiptItem.update({
      where: { id: itemId },
      data: {
        ...(dto.productId !== undefined && {
          productId: dto.productId,
        }),
        ...(dto.quantity !== undefined && {
          quantity: new Prisma.Decimal(dto.quantity),
        }),
        ...(dto.unit !== undefined && {
          unit: dto.unit.trim(),
        }),
        ...(dto.amount !== undefined && {
          amount: new Prisma.Decimal(dto.amount),
        }),
      },
      include: {
        product: true,
      },
    });
  }

  async confirm(userId: string, receiptId: string) {
    const receipt = await this.prisma.receipt.findUnique({
      where: { id: receiptId },
      include: { items: true },
    });

    if (!receipt) {
      throw new NotFoundException('Receipt not found.');
    }

    await this.verifyMembership(userId, receipt.householdId);

    if (receipt.status !== 'PENDING') {
      throw new ConflictException(
        'Only pending receipts can be confirmed.',
      );
    }

    if (receipt.items.length === 0) {
      throw new BadRequestException(
        'Receipt has no items to confirm.',
      );
    }

    for (const item of receipt.items) {
      if (!item.productId) {
        throw new BadRequestException(
          `Map "${item.itemName}" to a product before confirming.`,
        );
      }

      if (!item.quantity || item.quantity.lessThanOrEqualTo(0)) {
        throw new BadRequestException(
          `Enter a valid quantity for "${item.itemName}".`,
        );
      }

      if (!item.unit?.trim()) {
        throw new BadRequestException(
          `Enter a unit for "${item.itemName}".`,
        );
      }
    }

    return this.prisma.$transaction(async (tx) => {
      const statusUpdate = await tx.receipt.updateMany({
        where: {
          id: receiptId,
          status: 'PENDING',
        },
        data: {
          status: 'CONFIRMED',
        },
      });

      if (statusUpdate.count !== 1) {
        throw new ConflictException(
          'This receipt has already been processed.',
        );
      }

      const purchasedAt = receipt.purchasedAt ?? receipt.createdAt;

      for (const item of receipt.items) {
        const inventoryItem = await tx.inventoryItem.upsert({
          where: {
            householdId_productId: {
              householdId: receipt.householdId,
              productId: item.productId!,
            },
          },
          create: {
            householdId: receipt.householdId,
            productId: item.productId!,
            minimumStock: new Prisma.Decimal(1),
            targetStock: new Prisma.Decimal(5),
          },
          update: {},
        });

        const unitCost =
          item.amount !== null
            ? item.amount.div(item.quantity!)
            : null;

        await tx.inventoryLot.create({
          data: {
            inventoryItemId: inventoryItem.id,
            quantity: item.quantity!,
            unit: item.unit!.trim(),
            purchasedAt,
            unitCost,
          },
        });

        if (unitCost !== null) {
          await tx.priceHistory.create({
            data: {
              householdId: receipt.householdId,
              productId: item.productId!,
              unitCost,
              quantity: item.quantity!,
              unit: item.unit!.trim(),
              purchasedAt,
            },
          });
        }
      }

      return tx.receipt.findUnique({
        where: { id: receiptId },
        include: {
          items: {
            include: { product: true },
          },
        },
      });
    });
  }

  async reject(userId: string, receiptId: string) {
    const receipt = await this.prisma.receipt.findUnique({
      where: { id: receiptId },
    });

    if (!receipt) {
      throw new NotFoundException('Receipt not found.');
    }

    await this.verifyMembership(userId, receipt.householdId);

    const result = await this.prisma.receipt.updateMany({
      where: {
        id: receiptId,
        status: 'PENDING',
      },
      data: {
        status: 'REJECTED',
      },
    });

    if (result.count !== 1) {
      throw new ConflictException(
        'Only pending receipts can be rejected.',
      );
    }

    return {
      message: 'Receipt rejected successfully.',
      receiptId,
      status: 'REJECTED',
    };
  }
}

