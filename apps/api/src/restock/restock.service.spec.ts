import { Test, TestingModule } from '@nestjs/testing';
import { RestockService } from './restock.service';
import { PrismaService } from '../prisma/prisma.service';

describe('RestockService', () => {
  let service: RestockService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RestockService,
        { provide: PrismaService, useValue: {} },
      ],
    }).compile();

    service = module.get<RestockService>(RestockService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
