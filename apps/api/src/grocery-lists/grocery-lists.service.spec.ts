import { jest, expect, describe, it, beforeEach } from '@jest/globals';
import { Test, TestingModule } from '@nestjs/testing';
import { GroceryListsService } from './grocery-lists.service';
import { PrismaService } from '../prisma/prisma.service';

describe('GroceryListsService', () => {
  let service: GroceryListsService;
  let prisma: any;
  let tx: any;

  beforeEach(async () => {
    tx = {
      groceryList: {
        findFirst: jest.fn().mockResolvedValue({ id: 'list-1' }),
      },
      product: {
        findUnique: jest.fn().mockResolvedValue({ id: 'product-1' }),
      },
      groceryListItem: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({ id: 'new-item' }),
        update: jest.fn().mockResolvedValue({ id: 'updated-item' }),
      },
      $queryRaw: jest.fn().mockResolvedValue([]),
    };

    prisma = {
      $transaction: jest.fn(async (callback: any) => callback(tx)),
      product: {
        findUnique: jest.fn().mockResolvedValue({ id: 'product-1' }),
      },
      groceryListItem: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'item-1',
          listId: 'list-1',
        }),
        update: jest.fn().mockResolvedValue({ id: 'updated-item' }),
        delete: jest.fn().mockResolvedValue({ id: 'item-1' }),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GroceryListsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();

    service = module.get<GroceryListsService>(GroceryListsService);

    jest.spyOn(service as any, 'getList').mockResolvedValue({
      id: 'list-1',
      status: 'ACTIVE',
    });
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('should merge quantity when the same product and unit already exist', async () => {
    tx.groceryListItem.findFirst.mockResolvedValue({
      id: 'existing-item',
    });

    const result = await service.addItem('user-1', 'list-1', {
      productId: 'product-1',
      itemName: 'Apple',
      quantity: 2,
      unit: ' PCS ',
    });

    expect(tx.groceryListItem.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          listId: 'list-1',
          productId: 'product-1',
          unit: 'pcs',
        },
      }),
    );

    expect(tx.groceryListItem.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'existing-item' },
        data: {
          quantity: {
            increment: expect.anything(),
          },
        },
      }),
    );

    const updateData = tx.groceryListItem.update.mock.calls[0][0].data;
    expect(updateData.quantity.increment.toString()).toBe('2');
    expect(tx.groceryListItem.create).not.toHaveBeenCalled();
    expect(result).toEqual({ id: 'updated-item' });
  });

  it('should create a separate item when the unit is different', async () => {
    await service.addItem('user-1', 'list-1', {
      productId: 'product-1',
      itemName: 'Apple',
      quantity: 3,
      unit: ' KG ',
    });

    expect(tx.groceryListItem.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          listId: 'list-1',
          productId: 'product-1',
          unit: 'kg',
        },
      }),
    );

    expect(tx.groceryListItem.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          unit: 'kg',
          quantity: expect.anything(),
        }),
      }),
    );

    expect(tx.groceryListItem.update).not.toHaveBeenCalled();
  });

  it('should create a normal item when productId is not provided', async () => {
    await service.addItem('user-1', 'list-1', {
      itemName: 'Fresh vegetables',
      quantity: 2,
      unit: 'Bunch',
    });

    expect(tx.product.findUnique).not.toHaveBeenCalled();
    expect(tx.$queryRaw).not.toHaveBeenCalled();
    expect(tx.groceryListItem.findFirst).not.toHaveBeenCalled();

    expect(tx.groceryListItem.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          itemName: 'Fresh vegetables',
          unit: 'bunch',
        }),
      }),
    );
  });

  it('should reject when the requested product does not exist', async () => {
    tx.product.findUnique.mockResolvedValue(null);

    await expect(
      service.addItem('user-1', 'list-1', {
        productId: 'missing-product',
        itemName: 'Apple',
        quantity: 1,
      }),
    ).rejects.toThrow('Product not found');

    expect(tx.groceryListItem.create).not.toHaveBeenCalled();
  });

  it('should reject adding items to a non-active list', async () => {
    (service as any).getList.mockResolvedValue({
      id: 'list-1',
      status: 'COMPLETED',
    });

    await expect(
      service.addItem('user-1', 'list-1', {
        itemName: 'Apple',
        quantity: 1,
      }),
    ).rejects.toThrow('Items can only be added to active grocery lists');

    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('should update an existing grocery list item', async () => {
    const result = await service.updateItem('user-1', 'list-1', 'item-1', {
      itemName: 'Green Apple',
      quantity: 4,
      unit: 'PCS',
      isChecked: true,
    });

    expect(prisma.groceryListItem.findFirst).toHaveBeenCalledWith({
      where: { id: 'item-1', listId: 'list-1' },
    });

    expect(prisma.groceryListItem.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'item-1' },
        data: expect.objectContaining({
          itemName: 'Green Apple',
          unit: 'PCS',
          isChecked: true,
          quantity: expect.anything(),
        }),
      }),
    );

    expect(result).toEqual({ id: 'updated-item' });
  });

  it('should reject updating a grocery item that does not exist', async () => {
    prisma.groceryListItem.findFirst.mockResolvedValue(null);

    await expect(
      service.updateItem('user-1', 'list-1', 'missing-item', {
        itemName: 'Apple',
      }),
    ).rejects.toThrow('Grocery list item not found');

    expect(prisma.groceryListItem.update).not.toHaveBeenCalled();
  });

  it('should reject updating an item in a non-active list', async () => {
    (service as any).getList.mockResolvedValue({
      id: 'list-1',
      status: 'COMPLETED',
    });

    await expect(
      service.updateItem('user-1', 'list-1', 'item-1', {
        itemName: 'Apple',
      }),
    ).rejects.toThrow('Items can only be updated in active grocery lists');

    expect(prisma.groceryListItem.update).not.toHaveBeenCalled();
  });

  it('should reject updating an item with an unknown product', async () => {
    prisma.product.findUnique.mockResolvedValue(null);

    await expect(
      service.updateItem('user-1', 'list-1', 'item-1', {
        productId: 'missing-product',
      }),
    ).rejects.toThrow('Product not found');

    expect(prisma.groceryListItem.update).not.toHaveBeenCalled();
  });

  it('should remove an existing grocery list item', async () => {
    const result = await service.removeItem(
      'user-1',
      'list-1',
      'item-1',
    );

    expect(prisma.groceryListItem.delete).toHaveBeenCalledWith({
      where: { id: 'item-1' },
    });

    expect(result).toEqual({
      message: 'Grocery list item removed successfully',
    });
  });

  it('should reject removing a grocery item that does not exist', async () => {
    prisma.groceryListItem.findFirst.mockResolvedValue(null);

    await expect(
      service.removeItem('user-1', 'list-1', 'missing-item'),
    ).rejects.toThrow('Grocery list item not found');

    expect(prisma.groceryListItem.delete).not.toHaveBeenCalled();
  });

  it('should reject removing an item from a non-active list', async () => {
    (service as any).getList.mockResolvedValue({
      id: 'list-1',
      status: 'COMPLETED',
    });

    await expect(
      service.removeItem('user-1', 'list-1', 'item-1'),
    ).rejects.toThrow('Items can only be removed from active grocery lists');

    expect(prisma.groceryListItem.delete).not.toHaveBeenCalled();
  });});