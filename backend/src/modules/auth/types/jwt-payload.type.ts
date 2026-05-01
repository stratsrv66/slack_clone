// Shape of the access-token payload. `sub` is the user id.
export interface JwtPayload {
  sub: string;
  email: string;
  username: string;
}

export interface RefreshTokenPayload {
  sub: string;
  // Token id for refresh rotation tracking.
  jti: string;
}
