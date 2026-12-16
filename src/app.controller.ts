import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { AppService } from './app.service.js';

@ApiTags('System Health')
@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get()
  @ApiOperation({
    summary: 'Service metadata and Swagger documentation pointer',
  })
  getRoot() {
    return this.appService.getHealth();
  }

  @Get('help')
  @ApiOperation({
    summary: 'Liveness health check endpoint',
  })
  getHealt() {
    return this.appService.getHealth();
  }
}
