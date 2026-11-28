import jwt from "jsonwebtoken";
import { IRequest } from "../../@types/interfaces";
import { Config } from "../../core/config";
import { HTTP_CODES } from "../../core/httpCodes";
import { withSpan } from "../../core/tracing";
import { throwError } from "../../core/utils";
import { AuthRepository } from "./auth.repository";

interface AppStudioLoginResponse {
  sessionToken?: string;
  user?: {
    uid?: string;
    username?: string;
  };
}

async function exchangePiAccessTokenWithAppStudio(
  accessToken: string,
  traceparent?: string
): Promise<{ uid: string; username: string }> {
  return withSpan("pi.auth.appstudio_login", traceparent, async () => {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };
    if (traceparent) {
      headers.traceparent = traceparent;
    }

    let response: Response;
    try {
      response = await fetch(Config.piAppStudioAuthUrl, {
        method: "POST",
        headers,
        body: JSON.stringify({ accessToken }),
      });
    } catch {
      throwError("Unable to reach Pi App Studio authentication service.", HTTP_CODES.BAD_GATEWAY);
    }

    if (!response.ok) {
      throwError("Pi authentication verification failed. Please sign in again.", HTTP_CODES.UNAUTHORIZED);
    }

    const payload = (await response.json()) as AppStudioLoginResponse;
    const uid = payload?.user?.uid;
    const username = payload?.user?.username;
    if (!uid || !username) {
      throwError("App Studio auth response is missing required user identity fields.", HTTP_CODES.BAD_GATEWAY);
    }

    return { uid: String(uid), username: String(username) };
  });
}

export class AuthService {
  static async signInWithPi(req: IRequest) {
    // Only read accessToken; never trust browser-supplied uid or username.
    const { accessToken } = req.body as { accessToken: string };
    const piIdentity = await exchangePiAccessTokenWithAppStudio(accessToken, req.traceparent);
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
