
import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { NotificationsService } from './notifications.service';

@Processor('notifications')
export class NotificationsProcessor extends WorkerHost {
  constructor(
    private readonly notificationsService: NotificationsService,
  ) {
    super();
  }

  async process(job: Job): Promise<unknown> {
    if (job.name === 'generate-daily-notifications') {
      const result =
        await this.notificationsService.generateDailyNotifications();

      console.log(
        `Notifications generated: ${result.createdCount}`,
      );

      return result;
    }

    return { message: `Unknown job: ${job.name}` };
  }
}
