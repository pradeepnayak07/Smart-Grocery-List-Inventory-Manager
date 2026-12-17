import { Module } from '@nestjs/common';

import { GroceryListsController } from './grocery-lists.controller';
import { GroceryListsService } from './grocery-lists.service';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [GroceryListsController],
  providers: [GroceryListsService],
})
export class GroceryListsModule {}