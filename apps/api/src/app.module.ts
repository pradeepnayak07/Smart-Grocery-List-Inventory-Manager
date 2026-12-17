
import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { ScheduleModule } from '@nestjs/schedule';

import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrismaModule } from './prisma/prisma.module';
import { CategoriesModule } from './categories/categories.module';
import { ProductsModule } from './products/products.module';
import { HouseholdsModule } from './households/households.module';
import { AuthModule } from './auth/auth.module';
import { InventoryModule } from './inventory/inventory.module';
import { GroceryListsModule } from './grocery-lists/grocery-lists.module';
import { RecipesModule } from './recipes/recipes.module';
import { RestockModule } from './restock/restock.module';
import { PriceHistoryModule } from './price-history/price-history.module';
import { ReceiptsModule } from './receipts/receipts.module';
import { NotificationsModule } from './notifications/notifications.module';

@Module({
  imports: [
    BullModule.forRoot({
      connection: {
        host: process.env.REDIS_HOST ?? 'localhost',
        port: Number(process.env.REDIS_PORT ?? 6379),
      },
    }),
    ScheduleModule.forRoot(),

    PrismaModule,
    CategoriesModule,
    ProductsModule,
    HouseholdsModule,
    AuthModule,
    InventoryModule,
    GroceryListsModule,
    RecipesModule,
    RestockModule,
    PriceHistoryModule,
    ReceiptsModule,
    NotificationsModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
