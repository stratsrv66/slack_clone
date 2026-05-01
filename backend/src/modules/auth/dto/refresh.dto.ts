import { IsString, MinLength } from 'class-validator';

// POST /api/v1/auth/refresh
export class RefreshDto {
  @IsString()
  @MinLength(20)
  refreshToken!: string;
}
