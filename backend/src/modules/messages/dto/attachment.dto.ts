import { IsInt, IsMimeType, IsOptional, IsString, IsUrl, Max, MaxLength, Min } from 'class-validator';

// Basic attachment metadata. Actual upload flow (S3/local) is out of scope here —
// the client uploads, then sends the resulting URL with the message.
export class AttachmentDto {
  @IsUrl({ require_protocol: true })
  @MaxLength(2048)
  url!: string;

  @IsString()
  @MaxLength(255)
  filename!: string;

  @IsMimeType()
  mimeType!: string;

  @IsInt()
  @Min(1)
  @Max(50 * 1024 * 1024)
  sizeBytes!: number;

  @IsOptional()
  @IsInt()
  width?: number;

  @IsOptional()
  @IsInt()
  height?: number;
}
