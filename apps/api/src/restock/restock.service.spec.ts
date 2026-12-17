import { Test, TestingModule } from '@nestjs/testing';
import { RestockService } from './restock.service';

describe('RestockService', () => {
  let service: RestockService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [RestockService],
    }).compile();

    service = module.get<RestockService>(RestockService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
