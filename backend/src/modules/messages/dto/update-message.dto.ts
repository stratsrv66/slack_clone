import { IsString, MaxLength } from 'class-validator';

// PATCH /api/v1/messages/:messageId
export class UpdateMessageDto {
  @IsString()
  @MaxLength(8000)
  content!: string;
}
