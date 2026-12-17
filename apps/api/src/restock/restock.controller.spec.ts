import { Test, TestingModule } from '@nestjs/testing';
import { RestockController } from './restock.controller';

describe('RestockController', () => {
  let controller: RestockController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [RestockController],
    }).compile();

    controller = module.get<RestockController>(RestockController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
