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
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import type { AuthenticatedRequest } from '../auth/jwt-auth.guard';
import { InventoryService } from './inventory.service';

@Controller('inventory')
@UseGuards(JwtAuthGuard)
export class InventoryController {
  constructor(private readonly inventoryService: InventoryService) {}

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
    @Body() body: unknown,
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
    @Body() body: unknown,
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
}
