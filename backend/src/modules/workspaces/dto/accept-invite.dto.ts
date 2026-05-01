import { IsString, MinLength } from 'class-validator';

// POST /api/v1/workspaces/invitations/accept
export class AcceptInviteDto {
  @IsString()
  @MinLength(20)
  token!: string;
}
