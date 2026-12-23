import { jest, expect, describe, it, beforeEach } from '@jest/globals';
import { GroceryListsService } from './grocery-lists.service';
import { PrismaService } from '../prisma/prisma.service';

describe('GroceryListsService - Household Security', () => {
  let service: GroceryListsService;
  let prisma: any;

  beforeEach(() => {
    prisma = {
      householdMember: {
        findUnique: jest.fn().mockResolvedValue(null),
      },
      groceryList: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'list-B',
          householdId: 'household-B',
          status: 'ACTIVE',
        }),
        findMany: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
      },
    };

    service = new GroceryListsService(
      prisma as PrismaService,
    );
  });

  it('should reject listing another household grocery lists', async () => {
    await expect(
      service.findAll('user-A', 'household-B'),
    ).rejects.toThrow('You are not a member of this household');

    expect(prisma.groceryList.findMany).not.toHaveBeenCalled();
  });

  it('should reject viewing another household grocery list', async () => {
    await expect(
      service.findOne('user-A', 'list-B'),
    ).rejects.toThrow('You are not a member of this household');
  });

  it('should reject updating another household grocery list', async () => {
    await expect(
      service.update('user-A', 'list-B', {
        name: 'Unauthorized update',
      }),
    ).rejects.toThrow('You are not a member of this household');

    expect(prisma.groceryList.update).not.toHaveBeenCalled();
  });

  it('should reject deleting another household grocery list', async () => {
    await expect(
      service.remove('user-A', 'list-B'),
    ).rejects.toThrow('You are not a member of this household');

    expect(prisma.groceryList.delete).not.toHaveBeenCalled();
  });
});
