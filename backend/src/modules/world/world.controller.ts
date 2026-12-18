import {
  BadRequestException,
  Body,
  Controller,
  Get,
  NotFoundException,
  Patch,
  Post,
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
  // This is a fixed once-per-started-save reward, not proof of physical movement.
  // The client never supplies the amount, owner or claimed flag.
  @Get("lyra-treasure") async lyraStatus(@Req() req: AuthenticatedRequest) {
    const save = await this.saves
      .findOne({ ...this.owner(req), start_completed: true })
      .select("lyra_treasure_claimed credits")
      .lean()
      .exec();
    if (!save) throw new NotFoundException("Started save not found.");
    return { claimed: save.lyra_treasure_claimed === true, credits: save.credits };
  }

  @Post("lyra-treasure") async claimLyra(
    @Req() req: AuthenticatedRequest,
    @Body() body?: unknown,
  ) {
    if (body !== undefined && (!body || typeof body !== "object" || Array.isArray(body) || Object.keys(body).length))
      throw new BadRequestException("No reward parameters accepted.");
    // Both writes affect the same document: atomic conditional update, including retries.
    const save = await this.saves.findOneAndUpdate(
      { ...this.owner(req), start_completed: true, lyra_treasure_claimed: { $ne: true }, credits: { $gte: 0, $lte: Number.MAX_SAFE_INTEGER - 60 } },
      { $set: { lyra_treasure_claimed: true }, $inc: { credits: 60 } },
      { new: true, runValidators: true },
    ).select("lyra_treasure_claimed credits").lean().exec();
    if (save) return { claimed: true, granted: true, credits: save.credits };
    const status = await this.lyraStatus(req);
    if (!status.claimed) throw new BadRequestException("Reward unavailable.");
    return { ...status, granted: false };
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
