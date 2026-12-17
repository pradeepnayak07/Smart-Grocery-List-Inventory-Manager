
import { Controller, Get, UseGuards } from '@nestjs/common';

import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { CurrentUser } from './decorators/current-user.decorator';
import type { AuthenticatedUser } from './decorators/current-user.decorator';
@Controller('auth')
export class AuthTestController {
  @Get('profile')
  @UseGuards(JwtAuthGuard)
  getProfile(
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return {
      message: 'Authentication successful',
      user,
    };
  }
}
