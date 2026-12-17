
import { IsOptional, IsUUID } from 'class-validator';

export class NotificationQueryDto {
  @IsOptional()
  @IsUUID()
  householdId?: string;
}
