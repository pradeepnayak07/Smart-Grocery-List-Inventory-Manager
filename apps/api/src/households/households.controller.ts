
import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Delete,
  UseGuards,
} from '@nestjs/common';

import { HouseholdsService } from './households.service';
import { CreateHouseholdDto } from './dto/create-household.dto';
import { UpdateHouseholdDto } from './dto/update-household.dto';
import { AddHouseholdMemberDto } from './dto/add-household-member.dto';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';

@Controller('households')
@UseGuards(JwtAuthGuard)
export class HouseholdsController {
  constructor(
    private readonly householdsService: HouseholdsService,
  ) {}

  // Get all households
  @Get()
  findAll(@CurrentUser('userId') userId: string) {
    return this.householdsService.findAll(userId);
  }

  // Get one household
  @Get(':id')
  findOne(
    @CurrentUser('userId') userId: string,
    @Param('id') householdId: string,
  ) {
    return this.householdsService.findOne(userId, householdId);
  }

  // Update household
  @Patch(':id')
  update(
    @CurrentUser('userId') userId: string,
    @Param('id') householdId: string,
    @Body() updateHouseholdDto: UpdateHouseholdDto,
  ) {
    return this.householdsService.update(
      userId,
      householdId,
      updateHouseholdDto,
    );
  }

  // Add household member
  @Post(':id/members')
  addMember(
    @CurrentUser('userId') userId: string,
    @Param('id') householdId: string,
    @Body() addMemberDto: AddHouseholdMemberDto,
  ) {
    return this.householdsService.addMember(
      userId,
      householdId,
      addMemberDto,
    );
  }

  // Remove household member
  @Delete(':id/members/:memberUserId')
  removeMember(
    @CurrentUser('userId') userId: string,
    @Param('id') householdId: string,
    @Param('memberUserId') memberUserId: string,
  ) {
    return this.householdsService.removeMember(
      userId,
      householdId,
      memberUserId,
    );
  }

  // Create household
  @Post()
  create(
    @CurrentUser('userId') userId: string,
    @Body() createHouseholdDto: CreateHouseholdDto,
  ) {
    return this.householdsService.create(userId, createHouseholdDto);
  }
}
