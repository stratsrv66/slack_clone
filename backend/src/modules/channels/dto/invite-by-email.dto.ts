import { IsEmail, MaxLength } from 'class-validator';

// POST /api/v1/workspaces/:workspaceId/channels/:channelId/invite
// Body: { email } — l'utilisateur ciblé sera ajouté au canal (et au workspace si besoin).
export class InviteByEmailDto {
  @IsEmail()
  @MaxLength(254)
  email!: string;
}
