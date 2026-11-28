import { Response } from "express";
import { IRequest } from "../../@types/interfaces";
import { AppResponse } from "../../core/response";
import { HTTP_CODES } from "../../core/httpCodes";
import { handleRequest } from "../../middleware/asyncHandler";
import { DropsService } from "./drops.service";

export class DropsController {
  static listDrops = handleRequest(DropsService.listDrops);
  static getDrop = handleRequest(DropsService.getDrop);
  static getLibrary = handleRequest(DropsService.getLibrary);
  static createDrop = handleRequest(DropsService.createDrop, HTTP_CODES.CREATED);

  static downloadDrop(req: IRequest, res: Response): Response | void {
    try {
      if (!req.user) {
        return AppResponse.error({
          res,
          code: HTTP_CODES.UNAUTHORIZED,
          message: "Authentication required.",
        });
      }

      const fileInfo = DropsService.resolveAuthorizedDownload(req.user.id, String(req.params.id));
      res.setHeader("Content-Type", fileInfo.fileMime);
      res.setHeader("Content-Disposition", `attachment; filename="${fileInfo.fileName}"`);
      return res.sendFile(fileInfo.filePath);
    } catch (error) {
      const code = (error as { code?: number })?.code || HTTP_CODES.INTERNAL_SERVER_ERROR;
      const message =
        code >= 500
          ? "Unable to stream digital drop file."
          : (error as Error).message || "Download denied.";
      return AppResponse.error({ res, code, message });
    }
  }
}
