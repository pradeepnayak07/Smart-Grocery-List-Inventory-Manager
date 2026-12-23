
import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import {
  GroceryListStatus,
  Prisma,
} from '../generated/prisma/client';

import { PrismaService } from '../prisma/prisma.service';

import { CreateGroceryListDto } from './dto/create-grocery-list.dto';
import { UpdateGroceryListDto } from './dto/update-grocery-list.dto';
import { CreateGroceryListItemDto } from './dto/create-grocery-list-item.dto';
import { UpdateGroceryListItemDto } from './dto/update-grocery-list-item.dto';

@Injectable()
export class GroceryListsService {
  constructor(private readonly prisma: PrismaService) {}

  private async verifyMembership(userId: string, householdId: string) {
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

    return membership;
  }

  private async getList(userId: string, listId: string) {
    const list = await this.prisma.groceryList.findUnique({
      where: { id: listId },
    });

    if (!list) {
      throw new NotFoundException('Grocery list not found');
    }

    await this.verifyMembership(userId, list.householdId);

    return list;
  }

  async findAll(userId: string, householdId: string) {
    await this.verifyMembership(userId, householdId);

    return this.prisma.groceryList.findMany({
      where: { householdId },
      include: {
        createdBy: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
        _count: {
          select: { items: true },
        },
      },
      orderBy: { updatedAt: 'desc' },
    });
  }

  async findOne(userId: string, listId: string) {
    const list = await this.getList(userId, listId);

    return this.prisma.groceryList.findUnique({
      where: { id: list.id },
      include: {
        createdBy: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
        items: {
          include: {
            product: {
              include: { category: true },
            },
          },
          orderBy: { createdAt: 'asc' },
        },
      },
    });
  }


  async findItemsSortedByAisle(userId: string, listId: string) {
    const list = await this.getList(userId, listId);

    const items = await this.prisma.groceryListItem.findMany({
      where: {
        listId: list.id,
      },
      include: {
        product: {
          include: {
            category: true,
          },
        },
      },
      orderBy: {
        createdAt: 'asc',
      },
    });

    const groups = new Map<string, typeof items>();

    for (const item of items) {
      const aisle = item.product?.aisle?.trim() || 'Unassigned';

      if (!groups.has(aisle)) {
        groups.set(aisle, []);
      }

      groups.get(aisle)!.push(item);
    }

    const sortedGroups = Array.from(groups.entries())
      .sort(([aisleA], [aisleB]) => {
        if (aisleA === 'Unassigned') return 1;
        if (aisleB === 'Unassigned') return -1;

        return aisleA.localeCompare(aisleB, undefined, {
          sensitivity: 'base',
        });
      })
      .map(([aisle, aisleItems]) => ({
        aisle,
        itemCount: aisleItems.length,
        items: aisleItems,
      }));

    return {
      listId: list.id,
      listName: list.name,
      totalItems: items.length,
      groups: sortedGroups,
    };
  }

  async create(
    userId: string,
    householdId: string,
    dto: CreateGroceryListDto,
  ) {
    await this.verifyMembership(userId, householdId);

    return this.prisma.groceryList.create({
      data: {
        householdId,
        createdById: userId,
        name: dto.name.trim(),
      },
      include: { items: true },
    });
  }

  async update(
    userId: string,
    listId: string,
    dto: UpdateGroceryListDto,
  ) {
    const list = await this.getList(userId, listId);

    return this.prisma.groceryList.update({
      where: { id: list.id },
      data: {
        ...(dto.name !== undefined && {
          name: dto.name.trim(),
        }),
        ...(dto.status !== undefined && {
          status: dto.status as GroceryListStatus,
        }),
      },
      include: { items: true },
    });
  }

  async remove(userId: string, listId: string) {
    const list = await this.getList(userId, listId);

    await this.prisma.groceryList.delete({
      where: { id: list.id },
    });

    return {
      message: 'Grocery list removed successfully',
    };
  }

  async addItem(
    userId: string,
    listId: string,
    dto: CreateGroceryListItemDto,
  ) {
    const list = await this.getList(userId, listId);

    if (list.status !== 'ACTIVE') {
      throw new ForbiddenException(
        'Items can only be added to active grocery lists',
      );
    }

    const normalizedUnit = dto.unit?.trim().toLowerCase() || null;

    return this.prisma.$transaction(
      async (tx) => {
        const activeList = await tx.groceryList.findFirst({
          where: {
            id: list.id,
            status: 'ACTIVE',
          },
          select: { id: true },
        });

        if (!activeList) {
          throw new ForbiddenException(
            'Items can only be added to active grocery lists',
          );
        }

        if (dto.productId) {
          const lockKey =
            `grocery-list-item:${list.id}:${dto.productId}:${normalizedUnit ?? ''}`;

          await tx.$queryRaw`
            SELECT pg_advisory_xact_lock(hashtext(${lockKey})::bigint)
          `;

          const product = await tx.product.findUnique({
            where: { id: dto.productId },
          });

          if (!product) {
            throw new NotFoundException('Product not found');
          }

          const existingItem = await tx.groceryListItem.findFirst({
            where: {
              listId: list.id,
              productId: dto.productId,
              unit: normalizedUnit,
            },
            orderBy: { createdAt: 'asc' },
          });

          if (existingItem) {
            return tx.groceryListItem.update({
              where: { id: existingItem.id },
              data: {
                quantity: {
                  increment: new Prisma.Decimal(dto.quantity),
                },
              },
              include: { product: true },
            });
          }
        }

        return tx.groceryListItem.create({
          data: {
            listId: list.id,
            productId: dto.productId,
            itemName: dto.itemName.trim(),
            quantity: new Prisma.Decimal(dto.quantity),
            unit: normalizedUnit,
            isChecked: dto.isChecked ?? false,
            notes: dto.notes?.trim(),
          },
          include: { product: true },
        });
      },
      {
        isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted,
      },
    );
  }
  async updateItem(
    userId: string,
    listId: string,
    itemId: string,
    dto: UpdateGroceryListItemDto,
  ) {
    const list = await this.getList(userId, listId);

    const item = await this.prisma.groceryListItem.findFirst({
      where: {
        id: itemId,
        listId: list.id,
      },
    });

    if (!item) {
      throw new NotFoundException('Grocery list item not found');
    }

    if (list.status !== 'ACTIVE') {
      throw new ForbiddenException(
        'Items can only be updated in active grocery lists',
      );
    }

    if (dto.productId) {
      const product = await this.prisma.product.findUnique({
        where: { id: dto.productId },
      });

      if (!product) {
        throw new NotFoundException('Product not found');
      }
    }

    return this.prisma.groceryListItem.update({
      where: { id: item.id },
      data: {
        ...(dto.productId !== undefined && {
          productId: dto.productId,
        }),
        ...(dto.itemName !== undefined && {
          itemName: dto.itemName.trim(),
        }),
        ...(dto.quantity !== undefined && {
          quantity: new Prisma.Decimal(dto.quantity),
        }),
        ...(dto.unit !== undefined && {
          unit: dto.unit.trim(),
        }),
        ...(dto.isChecked !== undefined && {
          isChecked: dto.isChecked,
        }),
        ...(dto.notes !== undefined && {
          notes: dto.notes.trim(),
        }),
      },
      include: { product: true },
    });
  }

  async removeItem(
    userId: string,
    listId: string,
    itemId: string,
  ) {
    const list = await this.getList(userId, listId);

    const item = await this.prisma.groceryListItem.findFirst({
      where: {
        id: itemId,
        listId: list.id,
      },
    });

    if (!item) {
      throw new NotFoundException('Grocery list item not found');
    }

    if (list.status !== 'ACTIVE') {
      throw new ForbiddenException(
        'Items can only be removed from active grocery lists',
      );
    }

    await this.prisma.groceryListItem.delete({
      where: { id: item.id },
    });

    return {
      message: 'Grocery list item removed successfully',
    };
  }
}
