
import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';

import { PriceHistoryService } from './price-history.service';
import { CreatePriceHistoryDto } from './dto/create-price-history.dto';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';

@Controller('price-history')
@UseGuards(JwtAuthGuard)
export class PriceHistoryController {
  constructor(
    private readonly priceHistoryService: PriceHistoryService,
  ) {}

  @Post()
  create(
    @CurrentUser('userId') userId: string,
    @Query('householdId') householdId: string,
    @Body() dto: CreatePriceHistoryDto,
  ) {
    return this.priceHistoryService.create(
      userId,
      householdId,
      dto,
    );
  }

  @Get()
  findAll(
    @CurrentUser('userId') userId: string,
    @Query('householdId') householdId: string,
    @Query('productId') productId: string,
  ) {
    return this.priceHistoryService.findAll(
      userId,
      householdId,
      productId,
    );
  }

  @Delete(':id')
  remove(
    @CurrentUser('userId') userId: string,
    @Param('id') recordId: string,
  ) {
    return this.priceHistoryService.remove(userId, recordId);
  }
}
