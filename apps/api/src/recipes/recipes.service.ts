
import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';

import { CreateRecipeDto } from './dto/create-recipe.dto';
import { UpdateRecipeDto } from './dto/update-recipe.dto';
import { CreateRecipeIngredientDto } from './dto/create-recipe-ingredient.dto';
import { UpdateRecipeIngredientDto } from './dto/update-recipe-ingredient.dto';

@Injectable()
export class RecipesService {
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

  private async getRecipe(userId: string, recipeId: string) {
    const recipe = await this.prisma.recipe.findUnique({
      where: { id: recipeId },
    });

    if (!recipe) {
      throw new NotFoundException('Recipe not found');
    }

    await this.verifyMembership(userId, recipe.householdId);

    return recipe;
  }

  async findAll(userId: string, householdId: string) {
    await this.verifyMembership(userId, householdId);

    return this.prisma.recipe.findMany({
      where: { householdId },
      include: {
        createdBy: {
          select: { id: true, name: true },
        },
        _count: {
          select: { ingredients: true },
        },
      },
      orderBy: { updatedAt: 'desc' },
    });
  }

  async findOne(userId: string, recipeId: string) {
    const recipe = await this.getRecipe(userId, recipeId);

    return this.prisma.recipe.findUnique({
      where: { id: recipe.id },
      include: {
        createdBy: {
          select: { id: true, name: true },
        },
        ingredients: {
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

  async create(
    userId: string,
    householdId: string,
    dto: CreateRecipeDto,
  ) {
    await this.verifyMembership(userId, householdId);

    return this.prisma.recipe.create({
      data: {
        householdId,
        createdById: userId,
        name: dto.name.trim(),
        description: dto.description?.trim() || null,
        instructions: dto.instructions.trim(),
        servings: dto.servings ?? 1,
        prepTime: dto.prepTime,
        cookTime: dto.cookTime,
      },
      include: { ingredients: true },
    });
  }

  async update(
    userId: string,
    recipeId: string,
    dto: UpdateRecipeDto,
  ) {
    const recipe = await this.getRecipe(userId, recipeId);

    return this.prisma.recipe.update({
      where: { id: recipe.id },
      data: {
        ...(dto.name !== undefined && { name: dto.name.trim() }),
        ...(dto.description !== undefined && {
          description: dto.description.trim() || null,
        }),
        ...(dto.instructions !== undefined && {
          instructions: dto.instructions.trim(),
        }),
        ...(dto.servings !== undefined && {
          servings: dto.servings,
        }),
        ...(dto.prepTime !== undefined && {
          prepTime: dto.prepTime,
        }),
        ...(dto.cookTime !== undefined && {
          cookTime: dto.cookTime,
        }),
      },
      include: { ingredients: true },
    });
  }

  async remove(userId: string, recipeId: string) {
    const recipe = await this.getRecipe(userId, recipeId);

    await this.prisma.recipe.delete({
      where: { id: recipe.id },
    });

    return { message: 'Recipe removed successfully' };
  }

  async addIngredient(
    userId: string,
    recipeId: string,
    dto: CreateRecipeIngredientDto,
  ) {
    const recipe = await this.getRecipe(userId, recipeId);

    if (dto.productId) {
      const product = await this.prisma.product.findUnique({
        where: { id: dto.productId },
      });

      if (!product) {
        throw new NotFoundException('Product not found');
      }
    }

    const ingredientName = dto.ingredientName.trim();
    const unit = dto.unit.trim();

    const existingIngredients =
      await this.prisma.recipeIngredient.findMany({
        where: { recipeId: recipe.id },
        select: {
          productId: true,
          ingredientName: true,
          unit: true,
        },
      });

    const isDuplicate = existingIngredients.some((item) => {
      if (dto.productId && item.productId === dto.productId) {
        return true;
      }

      if (dto.productId || item.productId) {
        return false;
      }

      return (
        item.ingredientName.trim().toLowerCase() === ingredientName.toLowerCase() &&
        item.unit.trim().toLowerCase() === unit.toLowerCase()
      );
    });

    if (isDuplicate) {
      throw new ConflictException(
        'This ingredient already exists in the recipe',
      );
    }

    return this.prisma.recipeIngredient.create({
      data: {
        recipeId: recipe.id,
        productId: dto.productId,
        ingredientName,
        quantity: new Prisma.Decimal(dto.quantity),
        unit,
      },
      include: { product: true },
    });
  }
  async updateIngredient(
    userId: string,
    recipeId: string,
    ingredientId: string,
    dto: UpdateRecipeIngredientDto,
  ) {
    const recipe = await this.getRecipe(userId, recipeId);

    const ingredient = await this.prisma.recipeIngredient.findFirst({
      where: {
        id: ingredientId,
        recipeId: recipe.id,
      },
    });

    if (!ingredient) {
      throw new NotFoundException('Recipe ingredient not found');
    }

    if (dto.productId) {
      const product = await this.prisma.product.findUnique({
        where: { id: dto.productId },
      });

      if (!product) {
        throw new NotFoundException('Product not found');
      }
    }

    return this.prisma.recipeIngredient.update({
      where: { id: ingredient.id },
      data: {
        ...(dto.productId !== undefined && {
          productId: dto.productId,
        }),
        ...(dto.ingredientName !== undefined && {
          ingredientName: dto.ingredientName.trim(),
        }),
        ...(dto.quantity !== undefined && {
          quantity: new Prisma.Decimal(dto.quantity),
        }),
        ...(dto.unit !== undefined && {
          unit: dto.unit.trim(),
        }),
      },
      include: { product: true },
    });
  }

  async removeIngredient(
    userId: string,
    recipeId: string,
    ingredientId: string,
  ) {
    const recipe = await this.getRecipe(userId, recipeId);

    const ingredient = await this.prisma.recipeIngredient.findFirst({
      where: {
        id: ingredientId,
        recipeId: recipe.id,
      },
    });

    if (!ingredient) {
      throw new NotFoundException('Recipe ingredient not found');
    }

    await this.prisma.recipeIngredient.delete({
      where: { id: ingredient.id },
    });

    return { message: 'Recipe ingredient removed successfully' };
  }


  async generateGroceryList(
    userId: string,
    recipeId: string,
    listId: string,
    requestedServings?: number,
  ) {
    const recipe = await this.getRecipe(userId, recipeId);

    const groceryList = await this.prisma.groceryList.findUnique({
      where: { id: listId },
    });

    if (!groceryList) {
      throw new NotFoundException('Grocery list not found');
    }

    await this.verifyMembership(userId, groceryList.householdId);

    if (recipe.householdId !== groceryList.householdId) {
      throw new ForbiddenException(
        'Recipe and grocery list must belong to the same household',
      );
    }

    if (groceryList.status !== 'ACTIVE') {
      throw new ForbiddenException(
        'Items can only be added to an active grocery list',
      );
    }

    const ingredients = await this.prisma.recipeIngredient.findMany({
      where: { recipeId: recipe.id },
    });

    if (ingredients.length === 0) {
      throw new NotFoundException(
        'This recipe has no ingredients to add',
      );
    }

    const existingItems = await this.prisma.groceryListItem.findMany({
      where: { listId: groceryList.id },
      select: {
        productId: true,
        itemName: true,
        unit: true,
      },
    });

    const getIngredientKey = (item: {
      productId: string | null;
      itemName: string;
      unit: string | null;
    }) =>
      item.productId
        ? `product:${item.productId}`
        : `name:${item.itemName.trim().toLowerCase()}|unit:${(item.unit ?? '').trim().toLowerCase()}`;

    const existingKeys = new Set(existingItems.map(getIngredientKey));

    const newIngredients = ingredients.filter((ingredient) => {
      const key = getIngredientKey({
        productId: ingredient.productId,
        itemName: ingredient.ingredientName,
        unit: ingredient.unit,
      });

      if (existingKeys.has(key)) {
        return false;
      }

      existingKeys.add(key);
      return true;
    });

    const servings = requestedServings ?? recipe.servings;
    const multiplier = servings / recipe.servings;

    const createdItems =
      newIngredients.length > 0
        ? await this.prisma.$transaction(
            newIngredients.map((ingredient) =>
              this.prisma.groceryListItem.create({
                data: {
                  listId: groceryList.id,
                  productId: ingredient.productId,
                  itemName: ingredient.ingredientName,
                  quantity: new Prisma.Decimal(
                    Number(ingredient.quantity) * multiplier,
                  ),
                  unit: ingredient.unit,
                  isChecked: false,
                },
              }),
            ),
          )
        : [];

    const itemsSkipped = ingredients.length - createdItems.length;

    return {
      message:
        createdItems.length === 0
          ? 'All recipe ingredients are already in this grocery list'
          : 'New recipe ingredients added successfully',
      recipeName: recipe.name,
      servings,
      itemsAdded: createdItems.length,
      itemsSkipped,
      items: createdItems,
    };
  }
}

