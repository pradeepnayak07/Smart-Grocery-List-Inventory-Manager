import {
  Controller,
  Get,
  Query,
  UseGuards,
} from '@nestjs/common';

import { RestockService } from './restock.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';

@Controller('restock')
@UseGuards(JwtAuthGuard)
export class RestockController {
  constructor(private readonly restockService: RestockService) {}

  @Get('suggestions')
  getSuggestions(
    @CurrentUser('userId') userId: string,
    @Query('householdId') householdId: string,
  ) {
    return this.restockService.getSuggestions(userId, householdId);
  }
}
