
import { Module } from '@nestjs/common';

import { RestockController } from './restock.controller';
import { RestockService } from './restock.service';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [RestockController],
  providers: [RestockService],
})
export class RestockModule {}
