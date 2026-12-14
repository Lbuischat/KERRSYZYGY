import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  HttpCode,
  HttpStatus,
  Req,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../../core/security/jwt-auth.guard';
import type { AuthenticatedRequest } from '../../core/security/jwt-auth.guard';
import { InventoryService } from './inventory.service';

import { DtoPipe } from '../auth/auth-input.dto';
import { parseHotbar, parseEquipment, parseLoadout } from './inventory-input.dto';
import type { HotbarDto, EquipmentDto } from './inventory-input.dto';

@Controller('inventory')
@UseGuards(JwtAuthGuard)
export class InventoryController {
  constructor(private readonly inventoryService: InventoryService) {}

  @Get('catalog')
  async getCatalog(@Req() request: AuthenticatedRequest) {
    if (!request.user) throw new UnauthorizedException();
    return { items: await this.inventoryService.getCatalog() };
  }

  @Get('me')
  async getInventory(@Req() request: AuthenticatedRequest) {
    if (!request.user) {
      throw new UnauthorizedException();
    }
    const inventory = await this.inventoryService.getCurrentInventory(
      request.user.sub,
    );
    return { inventory };
  }

  @Post('me/initialize')
  @HttpCode(HttpStatus.OK)
  async initializeInventory(@Req() request: AuthenticatedRequest) {
    if (!request.user) {
      throw new UnauthorizedException();
    }
    const inventory = await this.inventoryService.initializeInventory(
      request.user.sub,
    );
    return { inventory };
  }

  @Get('me/hotbar')
  async getHotbar(@Req() request: AuthenticatedRequest) {
    if (!request.user) {
      throw new UnauthorizedException();
    }
    const slots = await this.inventoryService.getHotbar(request.user.sub);
    return { slots };
  }

  @Patch('me/hotbar')
  async updateHotbar(
    @Req() request: AuthenticatedRequest,
    @Body(new DtoPipe(parseHotbar)) body: HotbarDto,
  ) {
    if (!request.user) {
      throw new UnauthorizedException();
    }
    const slots = await this.inventoryService.updateHotbar(
      request.user.sub,
      body,
    );
    return { slots };
  }

  @Get('me/equipment')
  async getEquipment(@Req() request: AuthenticatedRequest) {
    if (!request.user) {
      throw new UnauthorizedException();
    }
    const equipment = await this.inventoryService.getEquipment(
      request.user.sub,
    );
    return { equipment };
  }

  @Patch('me/equipment')
  async updateEquipment(
    @Req() request: AuthenticatedRequest,
    @Body(new DtoPipe(parseEquipment)) body: EquipmentDto,
  ) {
    if (!request.user) {
      throw new UnauthorizedException();
    }
    const equipment = await this.inventoryService.updateEquipment(
      request.user.sub,
      body,
    );
    return { equipment };
  }
  @Patch('me/loadout')
  async updateLoadout(@Req() request: AuthenticatedRequest, @Body(new DtoPipe(parseLoadout)) body: unknown) {
    if (!request.user) throw new UnauthorizedException();
    return this.inventoryService.updateLoadout(request.user.sub,body);
  }

}
