import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import type { AuthenticatedRequest } from '../auth/jwt-auth.guard';
import { parseShopPurchase, PurchasesService } from './purchases.service';

@Controller('purchases')
@UseGuards(JwtAuthGuard)
export class PurchasesController {
  constructor(private readonly purchasesService: PurchasesService) {}

  @Get('me')
  async getHistory(@Req() request: AuthenticatedRequest) {
    if (!request.user) throw new UnauthorizedException();
    const purchases = await this.purchasesService.getHistory(request.user.sub);
    return { purchases };
  }

  @Post('shop')
  @HttpCode(HttpStatus.OK)
  async purchaseFromShop(
    @Req() request: AuthenticatedRequest,
    @Body() body: unknown,
  ) {
    if (!request.user) throw new UnauthorizedException();
    const input = parseShopPurchase(body);
    await this.purchasesService.ensureReady();
    const purchase = await this.purchasesService.buyFromShop(
      request.user.sub,
      input,
    );
    return { purchase };
  }
}
