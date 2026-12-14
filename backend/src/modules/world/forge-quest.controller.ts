import {
  Body,
  Controller,
  Get,
  Post,
  Req,
  UnauthorizedException,
} from "@nestjs/common";
import { DtoPipe } from "../auth/auth-input.dto";
import type { AuthenticatedRequest } from "../../core/security/jwt-auth.guard";
import {
  ForgeQuestService,
  parseForgeQuestCommand,
} from "./forge-quest.service";
@Controller("world/me/forge-quest")
export class ForgeQuestController {
  constructor(private readonly forge: ForgeQuestService) {}
  private user(req: AuthenticatedRequest) {
    if (!req.user) throw new UnauthorizedException();
    return req.user.sub;
  }
  @Get() get(@Req() req: AuthenticatedRequest) {
    return this.forge.get(this.user(req));
  }
  @Post("command") command(
    @Req() req: AuthenticatedRequest,
    @Body(new DtoPipe((v) => ({ action: parseForgeQuestCommand(v) })))
    body: unknown,
  ) {
    return this.forge.command(this.user(req), body);
  }
}
