export const INVITE_TOKEN_BYTES = 32;

export function newInviteToken(): { token: string; tokenHash: string } {
  throw new Error("not implemented");
}

export function hashInviteToken(_token: string): string {
  throw new Error("not implemented");
}

export function inviteTokenMatches(_token: string, _tokenHash: string): boolean {
  throw new Error("not implemented");
}
