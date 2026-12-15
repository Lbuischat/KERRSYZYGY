import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Param,
  Req,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../../core/security/jwt-auth.guard';
import type { AuthenticatedRequest } from '../../core/security/jwt-auth.guard';
import {
  parseForgeOperation,
  parseMerchantPurchase,
  parseShopPurchase,
  PurchasesService,
} from './purchases.service';
import { merchantOffers } from './merchant-catalog';
import { DtoPipe } from '../auth/auth-input.dto';
import { parseProgressItem } from './progression';

@Controller('purchases')
@UseGuards(JwtAuthGuard)
export class PurchasesController {
  constructor(private readonly purchasesService: PurchasesService) {}

  // Read-only configuration preview. This does not authorize a purchase or unlock a merchant.
  @Get('catalog')
  getCatalog(@Req() request: AuthenticatedRequest) {
    if (!request.user) throw new UnauthorizedException();
    return { offers: merchantOffers() };
  }

  @Get('me')
  async getHistory(@Req() request: AuthenticatedRequest) {
    if (!request.user) throw new UnauthorizedException();
    const purchases = await this.purchasesService.getHistory(request.user.sub);
    return { purchases };
  }

  @Get('me/receipt/:requestId')
  getReceipt(@Req() request: AuthenticatedRequest, @Param('requestId') requestId: string) {
    if (!request.user) throw new UnauthorizedException();
    return this.purchasesService.getReceipt(request.user.sub, requestId);
  }

  @Get('me/economy')
  async getEconomy(@Req() request: AuthenticatedRequest) {
    if (!request.user) throw new UnauthorizedException();
    return this.purchasesService.getEconomySnapshot(request.user.sub);
  }

  // Only permanent progression effects are supported until combat is synchronized.
  @Post('me/use-progression-item')
  @HttpCode(HttpStatus.OK)
  async useProgressionItem(
    @Req() request: AuthenticatedRequest,
    @Body(new DtoPipe(parseProgressItem)) body: unknown,
  ) {
    if (!request.user) throw new UnauthorizedException();
    const receipt = await this.purchasesService.consumeProgressItem(
      request.user.sub,
      body,
    );
    return { receipt };
  }

  @Get('fountain')
  getFountain(@Req() request: AuthenticatedRequest) {
    if (!request.user) throw new UnauthorizedException();
    return this.purchasesService.getFountainStatus(request.user.sub);
  }

  @Post('fountain')
  @HttpCode(HttpStatus.OK)
  async offerAtFountain(@Req() request: AuthenticatedRequest, @Body() body: unknown) {
    if (!request.user) throw new UnauthorizedException();
    return { purchase: await this.purchasesService.offerAtFountain(request.user.sub, body) };
  }

  @Post('shop')
  @HttpCode(HttpStatus.OK)
  async purchaseFromShop(
    @Req() request: AuthenticatedRequest,
    @Body(new DtoPipe(parseShopPurchase)) body: unknown,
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

  @Post('guild')
  @HttpCode(HttpStatus.OK)
  async purchaseFromGuild(
    @Req() request: AuthenticatedRequest,
    @Body(new DtoPipe((body) => parseMerchantPurchase('guild', body)))
    body: unknown,
  ) {
    if (!request.user) throw new UnauthorizedException();
    const input = parseMerchantPurchase('guild', body);
    await this.purchasesService.ensureReady();
    const purchase = await this.purchasesService.buyFromMerchant(
      request.user.sub,
      'guild',
      input,
    );
    return { purchase };
  }

  @Post('farm')
  @HttpCode(HttpStatus.OK)
  async purchaseFromFarm(
    @Req() request: AuthenticatedRequest,
    @Body(new DtoPipe((body) => parseMerchantPurchase('farm', body)))
    body: unknown,
  ) {
    if (!request.user) throw new UnauthorizedException();
    const input = parseMerchantPurchase('farm', body);
    await this.purchasesService.ensureReady();
    const purchase = await this.purchasesService.buyFromMerchant(
      request.user.sub,
      'farm',
      input,
    );
    return { purchase };
  }
  @Post('forge')
  @HttpCode(HttpStatus.OK)
  async purchaseFromForge(
    @Req() request: AuthenticatedRequest,
    @Body(new DtoPipe((body) => parseForgeOperation(body, 'buy')))
    body: unknown,
  ) {
    if (!request.user) throw new UnauthorizedException();
    const input = parseForgeOperation(body, 'buy');
    await this.purchasesService.ensureReady();
    const purchase = await this.purchasesService.buyFromMerchant(
      request.user.sub,
      'forge',
      input,
    );
    return { purchase };
  }

  @Post('forge/craft')
  @HttpCode(HttpStatus.OK)
  async craftAtForge(
    @Req() request: AuthenticatedRequest,
    @Body(new DtoPipe((body) => parseForgeOperation(body, 'craft')))
    body: unknown,
  ) {
    if (!request.user) throw new UnauthorizedException();
    const input = parseForgeOperation(body, 'craft');
    await this.purchasesService.ensureReady();
    const purchase = await this.purchasesService.craftAtForge(
      request.user.sub,
      input,
    );
    return { purchase };
  }
}
