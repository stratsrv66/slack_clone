import { Test } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { ConflictException, UnauthorizedException } from '@nestjs/common';

import { AuthService } from './auth.service';
import { PrismaService } from '../prisma/prisma.service';

describe('AuthService', () => {
  let service: AuthService;
  let prisma: { user: any; refreshToken: any };
  let jwt: { signAsync: jest.Mock; verifyAsync: jest.Mock };

  beforeEach(async () => {
    prisma = {
      user: {
        findFirst: jest.fn(),
        create: jest.fn(),
      },
      refreshToken: {
        create: jest.fn(),
        findUnique: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn(),
      },
    };
    jwt = { signAsync: jest.fn().mockResolvedValue('signed.token'), verifyAsync: jest.fn() };

    const moduleRef = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: PrismaService, useValue: prisma },
        { provide: JwtService, useValue: jwt },
        {
          provide: ConfigService,
          useValue: {
            get: (key: string) => {
              const map: Record<string, string> = {
                'jwt.accessSecret': 'access-secret-1234',
                'jwt.accessExpiresIn': '900s',
                'jwt.refreshSecret': 'refresh-secret-1234',
                'jwt.refreshExpiresIn': '7d',
              };
              return map[key];
            },
          },
        },
      ],
    }).compile();

    service = moduleRef.get(AuthService);
  });

  it('rejects duplicate registration', async () => {
    prisma.user.findFirst.mockResolvedValueOnce({ id: 'u1' });
    await expect(
      service.register({
        email: 'a@b.com',
        username: 'alice',
        password: 'password123',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('rejects login with bad password', async () => {
    prisma.user.findFirst.mockResolvedValueOnce({
      id: 'u1',
      email: 'a@b.com',
      username: 'alice',
      // bcrypt-hash of "different-password"
      passwordHash: '$2b$12$abcdefghijklmnopqrstuv',
    });
    await expect(
      service.login({ email: 'a@b.com', password: 'wrong-password' }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });
});
