import { Request } from "express";

export interface AuthenticatedUser {
  id: number;
  piUid: string;
  username: string;
}

export interface IRequest extends Request {
  user?: AuthenticatedUser;
  requestId?: string;
  traceparent?: string;
}
