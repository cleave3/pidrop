import jwt from "jsonwebtoken";
import { IRequest } from "../../@types/interfaces";
import { Config } from "../../core/config";
import { HTTP_CODES } from "../../core/httpCodes";
import { withSpan } from "../../core/tracing";
import { throwError } from "../../core/utils";
import { AuthRepository } from "./auth.repository";

interface PiMeResponse {
  uid?: string;
  username?: string;
}

async function verifyPiAccessToken(accessToken: string, traceparent?: string): Promise<{ uid: string; username: string }> {
  return withSpan("pi.auth.verify_me", traceparent, async () => {
    const headers: Record<string, string> = {
      Authorization: `Bearer ${accessToken}`,
    };
    if (traceparent) {
      headers.traceparent = traceparent;
    }

    let response: Response;
    try {
      response = await fetch(`${Config.piApiBaseUrl}/me`, { method: "GET", headers });
    } catch {
      throwError("Unable to reach Pi Network authentication service.", HTTP_CODES.BAD_GATEWAY);
    }

    if (!response.ok) {
      throwError("Pi authentication verification failed. Please sign in again.", HTTP_CODES.UNAUTHORIZED);
    }

    const payload = (await response.json()) as PiMeResponse;
    if (!payload?.uid || !payload?.username) {
      throwError("Pi profile response is missing required identity fields.", HTTP_CODES.BAD_GATEWAY);
    }

    return { uid: String(payload.uid), username: String(payload.username) };
  });
}

export class AuthService {
  static async signInWithPi(req: IRequest) {
    const { accessToken } = req.body as { accessToken: string };
    const piIdentity = await verifyPiAccessToken(accessToken, req.traceparent);
    const user = AuthRepository.upsertPioneer(piIdentity.uid, piIdentity.username);

    const token = jwt.sign(
      { piUid: user.pi_uid, username: user.username },
      Config.jwtSecret,
      {
        subject: String(user.id),
        expiresIn: Config.jwtExpiresIn as jwt.SignOptions["expiresIn"],
      }
    );

    return {
      message: "Signed in with Pi Network",
      data: {
        token,
        user: {
          id: user.id,
          piUid: user.pi_uid,
          username: user.username,
        },
      },
    };
  }

  static async getCurrentUser(req: IRequest) {
    if (!req.user) {
      throwError("Authentication required.", HTTP_CODES.UNAUTHORIZED);
    }
    const user = AuthRepository.findById(req.user.id);
    if (!user) {
      throwError("User account not found.", HTTP_CODES.NOT_FOUND);
    }
    return {
      data: {
        id: user.id,
        piUid: user.pi_uid,
        username: user.username,
        createdAt: user.created_at,
      },
    };
  }
}
