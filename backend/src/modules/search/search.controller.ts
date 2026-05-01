import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';

import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { JwtPayload } from '../auth/types/jwt-payload.type';
import { SearchService } from './search.service';
import { SearchMessagesDto } from './dto/search-messages.dto';

@ApiTags('Search')
@ApiBearerAuth()
@Controller({ path: 'search', version: '1' })
export class SearchController {
  constructor(private readonly search: SearchService) {}

  /**
   * GET /search/messages?query=&workspaceId=&limit=
   * Full-text search across messages the caller can see.
   * 200 -> SearchResultRow[] (sorted by rank DESC, createdAt DESC)
   */
  @Get('messages')
  @ApiOperation({ summary: 'Full-text search messages' })
  searchMessages(@CurrentUser() user: JwtPayload, @Query() dto: SearchMessagesDto) {
    return this.search.searchMessages(user.sub, dto);
  }
}
