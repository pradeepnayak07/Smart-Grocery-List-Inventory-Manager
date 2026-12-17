
import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';

@Injectable()
export class ProductsService {
  constructor(private readonly prisma: PrismaService) {}

  // Get all products
  async findAll() {
    return this.prisma.product.findMany({
      include: {
        category: true,
      },
      orderBy: {
        name: 'asc',
      },
    });
  }

  // Create a new product
  async create(createProductDto: CreateProductDto) {
    try {
      return await this.prisma.product.create({
        data: {
          name: createProductDto.name,
          barcode: createProductDto.barcode,
          brand: createProductDto.brand,
          aisle: createProductDto.aisle?.trim() || null,
          categoryId: createProductDto.categoryId,
        },
        include: {
          category: true,
        },
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === 'P2002') {
          throw new ConflictException(
            'A product with this barcode already exists',
          );
        }

        if (error.code === 'P2003') {
          throw new NotFoundException(
            'The selected category does not exist',
          );
        }
      }

      throw error;
    }
  }

  // Update an existing product
  async update(id: string, updateProductDto: UpdateProductDto) {
    try {
      return await this.prisma.product.update({
        where: { id },
        data: {
          name: updateProductDto.name,
          barcode: updateProductDto.barcode,
          brand: updateProductDto.brand,
          ...(updateProductDto.aisle !== undefined && {
            aisle: updateProductDto.aisle.trim() || null,
          }),
          categoryId: updateProductDto.categoryId,
        },
        include: {
          category: true,
        },
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === 'P2025') {
          throw new NotFoundException('Product not found');
        }

        if (error.code === 'P2002') {
          throw new ConflictException(
            'A product with this barcode already exists',
          );
        }

        if (error.code === 'P2003') {
          throw new NotFoundException(
            'The selected category does not exist',
          );
        }
      }

      throw error;
    }
  }

  // Delete an existing product
  async remove(id: string) {
    try {
      return await this.prisma.product.delete({
        where: { id },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2025'
      ) {
        throw new NotFoundException('Product not found');
      }

      throw error;
    }
  }

  // Find product by barcode
  async findByBarcode(barcode: string) {
    const product = await this.prisma.product.findUnique({
      where: { barcode },
      include: {
        category: true,
      },
    });

    if (!product) {
      throw new NotFoundException(
        'Product not found with this barcode',
      );
    }

    return product;
  }
}
