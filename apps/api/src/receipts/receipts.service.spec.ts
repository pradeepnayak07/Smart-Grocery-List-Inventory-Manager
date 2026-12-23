import { jest, expect, describe, it, beforeEach } from '@jest/globals';
import { ReceiptsService } from './receipts.service';
import { PrismaService } from '../prisma/prisma.service';

describe('ReceiptsService - Household Security', () => {
  let service: ReceiptsService;
  let prisma: any;

  const foreignReceipt = {
    id: 'receipt-1',
    householdId: 'household-B',
    status: 'PENDING',
    items: [],
  };

  beforeEach(() => {
    prisma = {
      householdMember: {
        findUnique: jest.fn().mockResolvedValue(null),
      },
      receipt: {
        findUnique: jest.fn().mockResolvedValue(foreignReceipt),
        findMany: jest.fn(),
        updateMany: jest.fn(),
      },
      receiptItem: {
        findFirst: jest.fn(),
        update: jest.fn(),
      },
      $transaction: jest.fn(),
    };

    service = new ReceiptsService(
      prisma as PrismaService,
    );
  });

  it('should reject listing receipts of a household when user is not a member', async () => {
    await expect(
      service.findAll('user-A', 'household-B'),
    ).rejects.toThrow('You are not a member of this household.');

    expect(prisma.receipt.findMany).not.toHaveBeenCalled();
  });

  it('should reject viewing a receipt belonging to another household', async () => {
    await expect(
      service.findOne('user-A', 'receipt-1'),
    ).rejects.toThrow('You are not a member of this household.');
  });

  it('should reject editing a receipt from another household', async () => {
    await expect(
      service.updateItem('user-A', 'receipt-1', 'item-1', {
        quantity: 2,
      }),
    ).rejects.toThrow('You are not a member of this household.');

    expect(prisma.receiptItem.update).not.toHaveBeenCalled();
  });

  it('should reject confirming a receipt from another household', async () => {
    await expect(
      service.confirm('user-A', 'receipt-1'),
    ).rejects.toThrow('You are not a member of this household.');

    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('should reject rejecting a receipt from another household', async () => {
    await expect(
      service.reject('user-A', 'receipt-1'),
    ).rejects.toThrow('You are not a member of this household.');

    expect(prisma.receipt.updateMany).not.toHaveBeenCalled();
  });
});
