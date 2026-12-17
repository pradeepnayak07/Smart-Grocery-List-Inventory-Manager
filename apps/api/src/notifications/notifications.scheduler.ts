
import {
  Injectable,
  OnModuleInit,
} from '@nestjs/common';

import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { Cron } from '@nestjs/schedule';

@Injectable()
export class NotificationsScheduler implements OnModuleInit {
  constructor(
    @InjectQueue('notifications')
    private readonly notificationsQueue: Queue,
  ) {}

  async onModuleInit() {
    await this.notificationsQueue.add(
      'generate-daily-notifications',
      {},
      {
        jobId: `notifications-initial-${Date.now()}`,
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 5000,
        },
        removeOnComplete: 100,
        removeOnFail: 500,
      },
    );

    console.log('Initial notification job queued.');
  }

  @Cron('0 8 * * *', {
    timeZone: 'Asia/Kolkata',
  })
  async scheduleDailyNotifications() {
    await this.notificationsQueue.add(
      'generate-daily-notifications',
      {},
      {
        jobId: `notifications-daily-${new Date().toISOString().slice(0, 10)}`,
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 5000,
        },
        removeOnComplete: 100,
        removeOnFail: 500,
      },
    );

    console.log('Daily notification job queued.');
  }
}
