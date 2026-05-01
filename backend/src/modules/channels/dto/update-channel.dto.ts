import { IsOptional, IsString, MaxLength } from 'class-validator';

// PATCH /api/v1/workspaces/:workspaceId/channels/:channelId
export class UpdateChannelDto {
  @IsOptional()
  @IsString()
  @MaxLength(250)
  topic?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;
}
