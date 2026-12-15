import { Controller, Get } from '@nestjs/common';
import { AppService } from './app.service';
import { Public } from './core/security/public.decorator';

@Controller()
export class AppController {
  constructor(private readonly appService: AppService) { }

  @Public()
  @Get()
  getHello(): string {
    return this.appService.getHello();
  }

  @Public()
  @Get('test')
  getTest() {
    return {
      message: 'Hello from the KERRSYZYGY backend!'
    };
  }
}