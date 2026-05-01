import { IsEnum, IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';
import { ChannelType } from '@prisma/client';

// POST /api/v1/workspaces/:workspaceId/channels
export class CreateChannelDto {
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  @Matches(/^[a-z0-9_-]+$/, { message: 'channel name must be lowercase alphanumeric with _-' })
  name!: string;

  @IsOptional()
  @IsString()
  @MaxLength(250)
  topic?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;

  @IsOptional()
  @IsEnum(ChannelType)
  type?: ChannelType;
}
