import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UnauthorizedException,
} from "@nestjs/common";
import type { AuthenticatedRequest } from "../../core/security/jwt-auth.guard";
import { DtoPipe } from "../auth/auth-input.dto";
import { parseQuestCommand } from "./quest-input";
import { DailyService } from './daily.service';
import { parseDailyCommand } from './daily-rules';
import { QuestsService } from "./quests.service";
@Controller("quests/me")
export class QuestsController {
  constructor(private readonly quests: QuestsService,private readonly daily:DailyService) {}
  private user(req: AuthenticatedRequest) {
    if (!req.user) throw new UnauthorizedException();
    return req.user.sub;
  }
  @Get("daily") getDaily(@Req() req:AuthenticatedRequest){return this.daily.get(this.user(req));}
  @Post("daily/command") dailyCommand(@Req() req:AuthenticatedRequest,@Body(new DtoPipe(parseDailyCommand)) body:unknown){return this.daily.command(this.user(req),body);}
  @Get("personal") list(
    @Req() req: AuthenticatedRequest,
    @Query("before") before?: string,
  ) {
    return this.quests.list(this.user(req), before);
  }
  @Post("personal") create(
    @Req() req: AuthenticatedRequest,
    @Body() body: unknown,
  ) {
    // Service validates the exact wire format, including explicit sync consent.
    return this.quests.create(this.user(req), body);
  }
  @Patch("personal/:id") change(
    @Req() req: AuthenticatedRequest,
    @Param("id") id: string,
    @Body(new DtoPipe(parseQuestCommand)) body: unknown,
  ) {
    return this.quests.change(this.user(req), id, body);
  }
}
