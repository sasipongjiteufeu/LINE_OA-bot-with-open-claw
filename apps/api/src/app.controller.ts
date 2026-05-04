import { Body, Controller, Get, HttpCode, Post, Put } from '@nestjs/common';
import { AppService } from './app.service';

class IssueLineAccessTokenBody {
  channelId?: string;
  channelSecret?: string;
}

class SendLineTestMessageBody extends IssueLineAccessTokenBody {
  to?: string;
  message?: string;
  accessToken?: string;
  preferIssuedToken?: boolean;
}

class UpdateLineConfigBody {
  channelId?: string;
  channelSecret?: string;
}

class ReceiveLineWebhookBody {
  destination?: string;
  events?: Array<{
    type?: string;
    timestamp?: number;
    source?: {
      type?: string;
      userId?: string;
      groupId?: string;
      roomId?: string;
    };
  }>;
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

  @Post('line/test-message')
  sendLineTestMessage(@Body() body: SendLineTestMessageBody = {}) {
    return this.appService.sendLineTestMessage(body);
  }

  @HttpCode(200)
  @Post('line/webhook')
  receiveLineWebhook(@Body() body: ReceiveLineWebhookBody = {}) {
    return this.appService.receiveLineWebhook(body);
  }

  @Get('line/recipients')
  getLineRecipients() {
    return this.appService.getRecentLineRecipients();
  }

  @Get('line/config')
  getLineConfig() {
    return this.appService.getLineConfig();
  }

  @Put('line/config')
  updateLineConfig(@Body() body: UpdateLineConfigBody = {}) {
    return this.appService.updateLineConfig(body);
  }
}
