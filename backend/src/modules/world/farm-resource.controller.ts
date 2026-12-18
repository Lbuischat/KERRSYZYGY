import { BadRequestException, Body, Controller, Get, Post, Req, UnauthorizedException } from '@nestjs/common';
import type { AuthenticatedRequest } from '../../core/security/jwt-auth.guard';
import { FarmResourceService } from './farm-resource.service';
import { FARM_NODES } from './resource-rules';

export function parseFarmClaim(raw: unknown): {node:string;expectedReadyAt:number} {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new BadRequestException('Invalid farm claim.');
  const d=raw as Record<string,unknown>;
  if (Object.keys(d).length!==2 || typeof d.node!=='string' || !Object.prototype.hasOwnProperty.call(FARM_NODES,d.node) || typeof d.expectedReadyAt!=='number' || !Number.isSafeInteger(d.expectedReadyAt) || d.expectedReadyAt<0) throw new BadRequestException('Invalid farm claim.');
  return {node:d.node,expectedReadyAt:d.expectedReadyAt};
}
@Controller('world/me/farm')
export class FarmResourceController {
  constructor(private readonly farm:FarmResourceService) {}
  private user(req:AuthenticatedRequest){if(!req.user)throw new UnauthorizedException();return req.user.sub;}
  @Get() status(@Req() req:AuthenticatedRequest){return this.farm.status(this.user(req));}
  @Post('collect') collect(@Req() req:AuthenticatedRequest,@Body() body:unknown){const claim=parseFarmClaim(body);return this.farm.claimBoundedNode(this.user(req),claim.node,claim.expectedReadyAt);}
}
