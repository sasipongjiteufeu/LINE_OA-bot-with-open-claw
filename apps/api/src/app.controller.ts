import { Body, Controller, Get, Post } from '@nestjs/common';
import { AppService } from './app.service';

class IssueLineAccessTokenBody {
  channelId?: string;
  channelSecret?: string;
}

@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get()
  getHello(): string {
    return this.appService.getHello();
  }

  @Post('line/access-token')
  issueLineAccessToken(@Body() body: IssueLineAccessTokenBody = {}) {
    return this.appService.issueLineAccessToken(body);
  }
}
