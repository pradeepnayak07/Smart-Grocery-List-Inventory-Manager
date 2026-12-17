
import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';

import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';

import { ReceiptsService } from './receipts.service';
import { UpdateReceiptItemDto } from './dto/update-receipt-item.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';

@Controller('receipts')
@UseGuards(JwtAuthGuard)
export class ReceiptsController {
  constructor(
    private readonly receiptsService: ReceiptsService,
  ) {}

  @Post('scan')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: {
        fileSize: 10 * 1024 * 1024,
      },
      fileFilter: (_req, file, callback) => {
        const allowedTypes = [
          'image/jpeg',
          'image/png',
          'image/webp',
        ];

        if (!allowedTypes.includes(file.mimetype)) {
          return callback(
            new BadRequestException(
              'Only JPEG, PNG and WEBP images are supported.',
            ),
            false,
          );
        }

        callback(null, true);
      },
    }),
  )
  scan(
    @CurrentUser('userId') userId: string,
    @Query('householdId') householdId: string,
    @UploadedFile() file: Express.Multer.File,
  ) {
    if (!householdId) {
      throw new BadRequestException('householdId is required.');
    }

    return this.receiptsService.scan(
      userId,
      householdId,
      file,
    );
  }

  @Get()
  findAll(
    @CurrentUser('userId') userId: string,
    @Query('householdId') householdId: string,
  ) {
    if (!householdId) {
      throw new BadRequestException('householdId is required.');
    }

    return this.receiptsService.findAll(userId, householdId);
  }

  @Get(':id')
  findOne(
    @CurrentUser('userId') userId: string,
    @Param('id') receiptId: string,
  ) {
    return this.receiptsService.findOne(userId, receiptId);
  }

  @Patch(':id/items/:itemId')
  updateItem(
    @CurrentUser('userId') userId: string,
    @Param('id') receiptId: string,
    @Param('itemId') itemId: string,
    @Body() dto: UpdateReceiptItemDto,
  ) {
    return this.receiptsService.updateItem(
      userId,
      receiptId,
      itemId,
      dto,
    );
  }

  @Post(':id/confirm')
  confirm(
    @CurrentUser('userId') userId: string,
    @Param('id') receiptId: string,
  ) {
    return this.receiptsService.confirm(userId, receiptId);
  }

  @Post(':id/reject')
  reject(
    @CurrentUser('userId') userId: string,
    @Param('id') receiptId: string,
  ) {
    return this.receiptsService.reject(userId, receiptId);
  }
}
