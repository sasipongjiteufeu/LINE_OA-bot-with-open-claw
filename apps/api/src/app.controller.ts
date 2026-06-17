import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Param,
  ParseIntPipe,
  Post,
  Put,
  Req,
} from '@nestjs/common';
import type { RawBodyRequest } from '@nestjs/common';
import type { Request } from 'express';
import { AppService } from './app.service';
import { HandoffService } from './handoff/handoff.service';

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
    message?: {
      type?: string;
      text?: string;
    };
  }>;
  [key: string]: unknown;
}

class SendHandoffReplyBody extends IssueLineAccessTokenBody {
  message?: string;
  accessToken?: string;
  preferIssuedToken?: boolean;
}

@Controller()
export class AppController {
  constructor(
    private readonly appService: AppService,
    private readonly handoffService: HandoffService,
  ) {}

  @Get()
  getHello(): string {
    return this.appService.getHello();
  }

  @Get('health')
  getHealth() {
    return {
      ok: true,
      service: 'line-oa-api',
      timestamp: new Date().toISOString(),
    };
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
  receiveLineWebhook(
    @Body() body: ReceiveLineWebhookBody = {},
    @Headers('x-line-signature') lineSignature?: string,
    @Req() request?: RawBodyRequest<Request>,
  ) {
    return this.appService.receiveLineWebhook(
      body,
      lineSignature,
      request?.rawBody,
    );
  }

  @Post('handoff/tickets/:id/reply')
  async sendHandoffReply(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: SendHandoffReplyBody = {},
  ) {
    const ticket = await this.handoffService.getTicketById(id);
    const message = body.message?.trim();

    if (!message) {
      throw new BadRequestException('Reply message is required.');
    }

    if (!ticket.lineUserId) {
      throw new BadRequestException(
        'This ticket does not include a LINE user ID.',
      );
    }

    const lineResult = await this.appService.sendLineTestMessage({
      channelId: body.channelId,
      channelSecret: body.channelSecret,
      accessToken: body.accessToken,
      preferIssuedToken: body.preferIssuedToken,
      to: ticket.lineUserId,
      message,
    });
    const handoffMessage = await this.handoffService.addAdminReply(id, message);

    return {
      ticketId: id,
      handoffMessage,
      lineResult,
    };
  }

  @Post('line/recipients')
  getLineRecipients() {
    return this.appService.getRecentLineRecipients();
  }

  @Post('line/config')
  getLineConfig() {
    return this.appService.getLineConfig();
  }

  @Put('line/config')
  updateLineConfig(@Body() body: UpdateLineConfigBody = {}) {
    return this.appService.updateLineConfig(body);
  }
}
