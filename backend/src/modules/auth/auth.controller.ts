import { handleRequest } from "../../middleware/asyncHandler";
import { AuthService } from "./auth.service";

export class AuthController {
  static signInWithPi = handleRequest(AuthService.signInWithPi);
  static getCurrentUser = handleRequest(AuthService.getCurrentUser);
}
