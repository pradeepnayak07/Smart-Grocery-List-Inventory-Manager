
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

import { RecipesService } from './recipes.service';
import { GenerateGroceryListDto } from './dto/generate-grocery-list.dto';
import { CreateRecipeDto } from './dto/create-recipe.dto';
import { UpdateRecipeDto } from './dto/update-recipe.dto';
import { CreateRecipeIngredientDto } from './dto/create-recipe-ingredient.dto';
import { UpdateRecipeIngredientDto } from './dto/update-recipe-ingredient.dto';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';

@Controller('recipes')
@UseGuards(JwtAuthGuard)
export class RecipesController {
  constructor(
    private readonly recipesService: RecipesService,
  ) {}

  @Get()
  findAll(
    @CurrentUser('userId') userId: string,
    @Query('householdId') householdId: string,
  ) {
    return this.recipesService.findAll(userId, householdId);
  }

  @Get(':id')
  findOne(
    @CurrentUser('userId') userId: string,
    @Param('id') recipeId: string,
  ) {
    return this.recipesService.findOne(userId, recipeId);
  }

  @Post()
  create(
    @CurrentUser('userId') userId: string,
    @Query('householdId') householdId: string,
    @Body() dto: CreateRecipeDto,
  ) {
    return this.recipesService.create(userId, householdId, dto);
  }

  @Patch(':id')
  update(
    @CurrentUser('userId') userId: string,
    @Param('id') recipeId: string,
    @Body() dto: UpdateRecipeDto,
  ) {
    return this.recipesService.update(userId, recipeId, dto);
  }

  @Delete(':id')
  remove(
    @CurrentUser('userId') userId: string,
    @Param('id') recipeId: string,
  ) {
    return this.recipesService.remove(userId, recipeId);
  }

  @Post(':id/ingredients')
  addIngredient(
    @CurrentUser('userId') userId: string,
    @Param('id') recipeId: string,
    @Body() dto: CreateRecipeIngredientDto,
  ) {
    return this.recipesService.addIngredient(
      userId,
      recipeId,
      dto,
    );
  }

  @Patch(':id/ingredients/:ingredientId')
  updateIngredient(
    @CurrentUser('userId') userId: string,
    @Param('id') recipeId: string,
    @Param('ingredientId') ingredientId: string,
    @Body() dto: UpdateRecipeIngredientDto,
  ) {
    return this.recipesService.updateIngredient(
      userId,
      recipeId,
      ingredientId,
      dto,
    );
  }

  @Delete(':id/ingredients/:ingredientId')
  removeIngredient(
    @CurrentUser('userId') userId: string,
    @Param('id') recipeId: string,
    @Param('ingredientId') ingredientId: string,
  ) {
    return this.recipesService.removeIngredient(
      userId,
      recipeId,
      ingredientId,
    );
  }


  @Post(':id/generate-grocery-list/:listId')
  generateGroceryList(
    @CurrentUser('userId') userId: string,
    @Param('id') recipeId: string,
    @Param('listId') listId: string,
    @Body() dto: GenerateGroceryListDto,
  ) {
    return this.recipesService.generateGroceryList(
      userId,
      recipeId,
      listId,
      dto.servings,
    );
  }
}
