
import {
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service';
import { NotificationQueryDto } from './dto/notification-query.dto';

@Injectable()
export class NotificationsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(userId: string, query: NotificationQueryDto) {
    const where = {
      userId,
      ...(query.householdId
        ? { householdId: query.householdId }
        : {}),
    };

    const [notifications, unreadCount] = await Promise.all([
      this.prisma.notification.findMany({
        where,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.notification.count({
        where: { ...where, readAt: null },
      }),
    ]);

    return {
      unreadCount,
      total: notifications.length,
      notifications,
    };
  }

  async markAsRead(userId: string, notificationId: string) {
    const result = await this.prisma.notification.updateMany({
      where: {
        id: notificationId,
        userId,
        readAt: null,
      },
      data: { readAt: new Date() },
    });

    if (result.count === 0) {
      const notification = await this.prisma.notification.findFirst({
        where: { id: notificationId, userId },
      });

      if (!notification) {
        throw new NotFoundException('Notification not found');
      }

      return notification;
    }

    return this.prisma.notification.findFirst({
      where: { id: notificationId, userId },
    });
  }

  async markAllAsRead(userId: string) {
    const result = await this.prisma.notification.updateMany({
      where: { userId, readAt: null },
      data: { readAt: new Date() },
    });

    return {
      message: 'All notifications marked as read',
      updatedCount: result.count,
    };
  }

  async generateDailyNotifications() {
    const now = new Date();
    const sevenDaysFromNow = new Date(
      now.getTime() + 7 * 24 * 60 * 60 * 1000,
    );

    const today = now.toISOString().slice(0, 10);

    const households = await this.prisma.household.findMany({
      include: {
        members: {
          select: { userId: true },
        },
        inventoryItems: {
          include: {
            product: {
              select: { name: true },
            },
            lots: {
              where: {
                quantity: { gt: 0 },
              },
            },
          },
        },
      },
    });

    const notifications: {
      householdId: string;
      userId: string;
      type: 'EXPIRY' | 'LOW_STOCK';
      title: string;
      message: string;
      dedupeKey: string;
    }[] = [];

    for (const household of households) {
      for (const item of household.inventoryItems) {
        const productName = item.product.name;

        const totalQuantity = item.lots.reduce(
          (total, lot) => total + Number(lot.quantity),
          0,
        );

        // Low-stock notification
        if (totalQuantity <= Number(item.minimumStock)) {
          for (const member of household.members) {
            notifications.push({
              householdId: household.id,
              userId: member.userId,
              type: 'LOW_STOCK',
              title: 'Low stock alert',
              message: `${productName} is running low. Available quantity: ${totalQuantity}.`,
              dedupeKey: `LOW_STOCK:${household.id}:${item.id}:${member.userId}:${today}`,
            });
          }
        }

        // Expiry notifications
        for (const lot of item.lots) {
          if (!lot.expiresAt) continue;

          if (
            lot.expiresAt <= sevenDaysFromNow
          ) {
            const daysLeft = Math.ceil(
              (lot.expiresAt.getTime() - now.getTime()) /
                (24 * 60 * 60 * 1000),
            );

            const message =
              daysLeft < 0
                ? `${productName} has expired. Please check your inventory.`
                : daysLeft === 0
                  ? `${productName} expires today.`
                  : `${productName} expires in ${daysLeft} day(s).`;

            for (const member of household.members) {
              notifications.push({
                householdId: household.id,
                userId: member.userId,
                type: 'EXPIRY',
                title: 'Expiry alert',
                message,
                dedupeKey: `EXPIRY:${lot.id}:${member.userId}`,
              });
            }
          }
        }
      }
    }

    if (notifications.length === 0) {
      return { createdCount: 0 };
    }

    const result = await this.prisma.notification.createMany({
      data: notifications,
      skipDuplicates: true,
    });

    return {
      createdCount: result.count,
    };
  }
}
