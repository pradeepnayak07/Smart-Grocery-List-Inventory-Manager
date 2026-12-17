
import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';

import { InventoryService } from './inventory.service';
import { AddBarcodeInventoryDto } from './dto/add-barcode-inventory.dto';
import { CreateInventoryItemDto } from './dto/create-inventory-item.dto';
import { UpdateInventoryItemDto } from './dto/update-inventory-item.dto';
import { AddInventoryLotDto } from './dto/add-inventory-lot.dto';
import { AdjustInventoryLotDto } from './dto/adjust-inventory-lot.dto';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';

@Controller('inventory')
@UseGuards(JwtAuthGuard)
export class InventoryController {
  constructor(
    private readonly inventoryService: InventoryService,
  ) {}

  @Get()
  findAll(
    @CurrentUser('userId') userId: string,
    @Query('householdId') householdId: string,
  ) {
    return this.inventoryService.findAll(userId, householdId);
  }

  @Get('expiring')
  getExpiringItems(
    @CurrentUser('userId') userId: string,
    @Query('householdId') householdId: string,
    @Query('days', new ParseIntPipe({ optional: true })) days?: number,
  ) {
    return this.inventoryService.getExpiringItems(
      userId,
      householdId,
      days ?? 7,
    );
  }

  @Get(':id')
  findOne(
    @CurrentUser('userId') userId: string,
    @Param('id') itemId: string,
  ) {
    return this.inventoryService.findOne(userId, itemId);
  }

  @Post()
  create(
    @CurrentUser('userId') userId: string,
    @Query('householdId') householdId: string,
    @Body() dto: CreateInventoryItemDto,
  ) {
    return this.inventoryService.create(userId, householdId, dto);
  }

  @Patch(':id')
  update(
    @CurrentUser('userId') userId: string,
    @Param('id') itemId: string,
    @Body() dto: UpdateInventoryItemDto,
  ) {
    return this.inventoryService.update(userId, itemId, dto);
  }

  @Delete(':id')
  remove(
    @CurrentUser('userId') userId: string,
    @Param('id') itemId: string,
  ) {
    return this.inventoryService.remove(userId, itemId);
  }

  @Post(':id/lots')
  addLot(
    @CurrentUser('userId') userId: string,
    @Param('id') itemId: string,
    @Body() dto: AddInventoryLotDto,
  ) {
    return this.inventoryService.addLot(userId, itemId, dto);
  }

  @Patch(':id/lots/:lotId')
  updateLot(
    @CurrentUser('userId') userId: string,
    @Param('id') itemId: string,
    @Param('lotId') lotId: string,
    @Body() dto: AddInventoryLotDto,
  ) {
    return this.inventoryService.updateLot(
      userId,
      itemId,
      lotId,
      dto,
    );
  }

  @Patch(':id/lots/:lotId/adjust')
  adjustLot(
    @CurrentUser('userId') userId: string,
    @Param('id') itemId: string,
    @Param('lotId') lotId: string,
    @Body() dto: AdjustInventoryLotDto,
  ) {
    return this.inventoryService.adjustLot(
      userId,
      itemId,
      lotId,
      dto,
    );
  }
  @Delete(':id/lots/:lotId')
  removeLot(
    @CurrentUser('userId') userId: string,
    @Param('id') itemId: string,
    @Param('lotId') lotId: string,
  ) {
    return this.inventoryService.removeLot(
      userId,
      itemId,
      lotId,
    );
  }

  @Post('barcode/:barcode')
  addByBarcode(
    @CurrentUser('userId') userId: string,
    @Query('householdId') householdId: string,
    @Param('barcode') barcode: string,
    @Body() dto: AddBarcodeInventoryDto,
  ) {
    return this.inventoryService.addByBarcode(
      userId,
      householdId,
      barcode,
      dto,
    );
  }
}
