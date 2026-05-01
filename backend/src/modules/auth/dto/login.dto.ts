import { IsEmail, IsString, MaxLength, MinLength } from 'class-validator';

// POST /api/v1/auth/login
export class LoginDto {
  @IsEmail()
  email!: string;

  @IsString()
  @MinLength(8)
  @MaxLength(128)
  password!: string;
}
