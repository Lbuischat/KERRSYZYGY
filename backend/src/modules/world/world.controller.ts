import {
  Body,
  Controller,
  Get,
  NotFoundException,
  Patch,
  Req,
  UnauthorizedException,
} from "@nestjs/common";
import { InjectModel } from "@nestjs/mongoose";
import { Model, Types } from "mongoose";
import { Save, SaveDocument } from "../accounts/save.schema";
import type { AuthenticatedRequest } from "../../core/security/jwt-auth.guard";
import { DtoPipe } from "../auth/auth-input.dto";
import { parseDiscoveries } from "./world-input";
@Controller("world/me")
export class WorldController {
  constructor(
    @InjectModel(Save.name) private readonly saves: Model<SaveDocument>,
  ) {}
  private owner(req: AuthenticatedRequest) {
    if (!req.user || !/^[a-fA-F0-9]{24}$/.test(req.user.sub))
      throw new UnauthorizedException();
    return { user_id: new Types.ObjectId(req.user.sub), slot: "main" };
  }
  @Get("discoveries") async get(@Req() req: AuthenticatedRequest) {
    const save = await this.saves
      .findOne(this.owner(req))
      .select("visual_discoveries")
      .lean()
      .exec();
    if (!save) throw new NotFoundException("Save not found.");
    return { regions: save.visual_discoveries ?? [] };
  }
  @Patch("discoveries") async patch(
    @Req() req: AuthenticatedRequest,
    @Body(new DtoPipe((v) => ({ regions: parseDiscoveries(v) }))) body: unknown,
  ) {
    const regions = parseDiscoveries(body);
    if (!regions.length) return this.get(req);
    const save = await this.saves
      .findOneAndUpdate(
        this.owner(req),
        { $addToSet: { visual_discoveries: { $each: regions } } },
        { new: true, runValidators: true },
      )
      .select("visual_discoveries")
      .lean()
      .exec();
    if (!save) throw new NotFoundException("Save not found.");
    return { regions: save.visual_discoveries ?? [] };
  }
}
