import { IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';

// POST /api/v1/workspaces — create a new workspace.
export class CreateWorkspaceDto {
  @IsString()
  @MinLength(2)
  @MaxLength(64)
  name!: string;

  // Si absent, le backend dérive le slug à partir du nom (+ suffixe en cas de collision).
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(40)
  @Matches(/^[a-z0-9-]+$/, { message: 'slug must be lowercase alphanumeric with dashes' })
  slug?: string;

  @IsOptional()
  @IsString()
  @MaxLength(280)
  description?: string;
}
