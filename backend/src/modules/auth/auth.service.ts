import {
  ConflictException,
  Injectable,
  UnauthorizedException,
  BadRequestException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import { randomUUID, createHash } from 'crypto';

import { PrismaService } from '../prisma/prisma.service';
import { AppConfig } from '../../config/configuration';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { JwtPayload, RefreshTokenPayload } from './types/jwt-payload.type';

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

export interface AuthUser {
  id: string;
  email: string;
  username: string;
  avatarUrl: string | null;
  presence: 'ONLINE' | 'AWAY' | 'OFFLINE';
}

export interface AuthResponse extends AuthTokens {
  user: AuthUser;
}

const BCRYPT_ROUNDS = 12;

// Hash refresh tokens with SHA-256 before persisting (constant-time lookup, no offline crack risk).
function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService<AppConfig, true>,
  ) {}

  // Register a new user. Throws CONFLICT if email or username already taken.
  async register(dto: RegisterDto): Promise<AuthResponse> {
    const existing = await this.prisma.user.findFirst({
      where: { OR: [{ email: dto.email }, { username: dto.username }] },
    });
    if (existing) throw new ConflictException('Email or username already in use');

    const passwordHash = await bcrypt.hash(dto.password, BCRYPT_ROUNDS);
    const user = await this.prisma.user.create({
      data: {
        email: dto.email.toLowerCase(),
        username: dto.username,
        displayName: dto.displayName,
        passwordHash,
      },
      select: {
        id: true,
        email: true,
        username: true,
        avatarUrl: true,
        presence: true,
      },
    });

    const tokens = await this.issueTokens(user);
    return { ...tokens, user };
  }

  // Validate credentials and return tokens.
  async login(dto: LoginDto): Promise<AuthResponse> {
    const user = await this.prisma.user.findFirst({
      where: { email: dto.email.toLowerCase(), deletedAt: null },
      select: {
        id: true,
        email: true,
        username: true,
        avatarUrl: true,
        presence: true,
        passwordHash: true,
      },
    });
    if (!user) throw new UnauthorizedException('Invalid credentials');

    const ok = await bcrypt.compare(dto.password, user.passwordHash);
    if (!ok) throw new UnauthorizedException('Invalid credentials');

    const { passwordHash: _passwordHash, ...publicUser } = user;
    const tokens = await this.issueTokens({
      id: user.id,
      email: user.email,
      username: user.username,
    });
    return { ...tokens, user: publicUser };
  }

  // Rotate refresh token: invalidate the presented one and issue a fresh pair.
  async refresh(refreshToken: string): Promise<AuthTokens> {
    let payload: RefreshTokenPayload;
    try {
      payload = await this.jwt.verifyAsync<RefreshTokenPayload>(refreshToken, {
        secret: this.config.get('jwt.refreshSecret', { infer: true }),
      });
    } catch {
      throw new UnauthorizedException('Invalid refresh token');
    }

    const tokenHash = hashToken(refreshToken);
    const stored = await this.prisma.refreshToken.findUnique({ where: { tokenHash } });
    if (!stored || stored.revokedAt || stored.expiresAt < new Date() || stored.userId !== payload.sub) {
      throw new UnauthorizedException('Refresh token revoked or expired');
    }

    const user = await this.prisma.user.findFirst({
      where: { id: payload.sub, deletedAt: null },
      select: { id: true, email: true, username: true },
    });
    if (!user) throw new UnauthorizedException('User no longer exists');

    // Rotate: revoke old token, issue new pair, link them.
    const newTokens = await this.issueTokens(user);
    const newHash = hashToken(newTokens.refreshToken);
    await this.prisma.refreshToken.update({
      where: { id: stored.id },
      data: { revokedAt: new Date(), replacedBy: newHash },
    });

    return newTokens;
  }

  // Logout: revoke the presented refresh token. Idempotent.
  async logout(refreshToken: string): Promise<void> {
    if (!refreshToken) throw new BadRequestException('refreshToken required');
    const tokenHash = hashToken(refreshToken);
    await this.prisma.refreshToken.updateMany({
      where: { tokenHash, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  // Issue a fresh access/refresh pair and persist the refresh token hash.
  private async issueTokens(user: {
    id: string;
    email: string;
    username: string;
  }): Promise<AuthTokens> {
    const access: JwtPayload = { sub: user.id, email: user.email, username: user.username };
    const accessToken = await this.jwt.signAsync(access, {
      secret: this.config.get('jwt.accessSecret', { infer: true }),
      expiresIn: this.config.get('jwt.accessExpiresIn', { infer: true }),
    });

    const jti = randomUUID();
    const refresh: RefreshTokenPayload = { sub: user.id, jti };
    const refreshToken = await this.jwt.signAsync(refresh, {
      secret: this.config.get('jwt.refreshSecret', { infer: true }),
      expiresIn: this.config.get('jwt.refreshExpiresIn', { infer: true }),
    });

    const expiresAt = new Date(Date.now() + parseExpiry(this.config.get('jwt.refreshExpiresIn', { infer: true })));
    await this.prisma.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash: hashToken(refreshToken),
        expiresAt,
      },
    });

    return { accessToken, refreshToken };
  }
}

// Tiny duration parser for "7d" / "900s" / "15m" / "12h"
function parseExpiry(value: string): number {
  const match = /^(\d+)\s*(s|m|h|d)$/.exec(value.trim());
  if (!match) return 7 * 24 * 60 * 60 * 1000;
  const n = Number(match[1]);
  const unit = match[2];
  switch (unit) {
    case 's': return n * 1000;
    case 'm': return n * 60 * 1000;
    case 'h': return n * 60 * 60 * 1000;
    case 'd': return n * 24 * 60 * 60 * 1000;
    default: return n * 1000;
  }
}
