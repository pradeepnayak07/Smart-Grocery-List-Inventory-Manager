
import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Patch,
  Query,
  UseGuards,
} from '@nestjs/common';

import { GroceryListsService } from './grocery-lists.service';

import { CreateGroceryListDto } from './dto/create-grocery-list.dto';
import { UpdateGroceryListDto } from './dto/update-grocery-list.dto';
import { CreateGroceryListItemDto } from './dto/create-grocery-list-item.dto';
import { UpdateGroceryListItemDto } from './dto/update-grocery-list-item.dto';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';

@Controller('grocery-lists')
@UseGuards(JwtAuthGuard)
export class GroceryListsController {
  constructor(
    private readonly groceryListsService: GroceryListsService,
  ) {}

  @Get()
  findAll(
    @CurrentUser('userId') userId: string,
    @Query('householdId') householdId: string,
  ) {
    return this.groceryListsService.findAll(userId, householdId);
  }


  @Get(':id/items/sorted-by-aisle')
  findItemsSortedByAisle(
    @CurrentUser('userId') userId: string,
    @Param('id') listId: string,
  ) {
    return this.groceryListsService.findItemsSortedByAisle(
      userId,
      listId,
    );
  }

  @Get(':id')
  findOne(
    @CurrentUser('userId') userId: string,
    @Param('id') listId: string,
  ) {
    return this.groceryListsService.findOne(userId, listId);
  }

  @Post()
  create(
    @CurrentUser('userId') userId: string,
    @Query('householdId') householdId: string,
    @Body() dto: CreateGroceryListDto,
  ) {
    return this.groceryListsService.create(
      userId,
      householdId,
      dto,
    );
  }

  @Patch(':id')
  update(
    @CurrentUser('userId') userId: string,
    @Param('id') listId: string,
    @Body() dto: UpdateGroceryListDto,
  ) {
    return this.groceryListsService.update(userId, listId, dto);
  }

  @Delete(':id')
  remove(
    @CurrentUser('userId') userId: string,
    @Param('id') listId: string,
  ) {
    return this.groceryListsService.remove(userId, listId);
  }

  @Post(':id/items')
  addItem(
    @CurrentUser('userId') userId: string,
    @Param('id') listId: string,
    @Body() dto: CreateGroceryListItemDto,
  ) {
    return this.groceryListsService.addItem(
      userId,
      listId,
      dto,
    );
  }

  @Patch(':id/items/:itemId')
  updateItem(
    @CurrentUser('userId') userId: string,
    @Param('id') listId: string,
    @Param('itemId') itemId: string,
    @Body() dto: UpdateGroceryListItemDto,
  ) {
    return this.groceryListsService.updateItem(
      userId,
      listId,
      itemId,
      dto,
    );
  }

  @Delete(':id/items/:itemId')
  removeItem(
    @CurrentUser('userId') userId: string,
    @Param('id') listId: string,
    @Param('itemId') itemId: string,
  ) {
    return this.groceryListsService.removeItem(
      userId,
      listId,
      itemId,
    );
  }
}
