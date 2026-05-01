import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Patch } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';

import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { JwtPayload } from '../auth/types/jwt-payload.type';
import { UsersService } from './users.service';
import { UpdateUserDto } from './dto/update-user.dto';

@ApiTags('Users')
@ApiBearerAuth()
@Controller({ path: 'users', version: '1' })
export class UsersController {
  constructor(private readonly users: UsersService) {}

  /**
   * GET /users/me — returns the current user's profile.
   */
  @Get('me')
  @ApiOperation({ summary: 'Get the authenticated user' })
  me(@CurrentUser() user: JwtPayload) {
    return this.users.findById(user.sub);
  }

  /**
   * PATCH /users/me — partial profile update.
   * Body: UpdateUserDto { displayName?, bio?, avatarUrl? }
   */
  @Patch('me')
  @ApiOperation({ summary: 'Update profile' })
  update(@CurrentUser() user: JwtPayload, @Body() dto: UpdateUserDto) {
    return this.users.update(user.sub, dto);
  }

  /**
   * DELETE /users/me — soft-delete current user.
   */
  @Delete('me')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Soft-delete the authenticated user' })
  async remove(@CurrentUser() user: JwtPayload): Promise<void> {
    await this.users.deleteSelf(user.sub);
  }

  /**
   * GET /users/:id — public profile lookup.
   */
  @Get(':id')
  @ApiOperation({ summary: 'Get user by id' })
  findOne(@Param('id') id: string) {
    return this.users.findById(id);
  }
}
