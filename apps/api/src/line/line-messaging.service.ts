import { BadRequestException, Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';

export interface SendLineTextMessageInput {
  to: string;
  message: string;
}

export interface SendLineTextMessageResult {
  to: string;
  message: string;
  sentAt: string;
  lineResponse: unknown;
}

@Injectable()
export class LineMessagingService {
  private readonly logger = new Logger(LineMessagingService.name);

  async sendTextMessage(
    input: SendLineTextMessageInput,
  ): Promise<SendLineTextMessageResult> {
    const to = input.to?.trim();
    const message = input.message?.trim();
    const accessToken = this.getConfiguredEnvAccessToken();

    if (!to) {
      throw new BadRequestException('Recipient LINE user id is required.');
    }

    if (!message) {
      throw new BadRequestException('LINE message text is required.');
    }

    if (!accessToken) {
      throw new ServiceUnavailableException(
        'LINE_CHANNEL_ACCESS_TOKEN is not configured.',
      );
    }

    let response: Response;
    try {
      response = await fetch('https://api.line.me/v2/bot/message/push', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          to,
          messages: [
            {
              type: 'text',
              text: message,
            },
          ],
        }),
      });
    } catch {
      throw new ServiceUnavailableException(
        'Cannot connect to LINE Messaging API.',
      );
    }

    const rawBody = await response.text();
    let data: unknown = null;

    if (rawBody) {
      try {
        data = JSON.parse(rawBody);
      } catch {
        data = { message: rawBody };
      }
    }

    if (!response.ok) {
      this.logger.warn(
        `LINE push returned status ${response.status} for recipient ${to}.`,
      );
      throw new BadRequestException(
        `Failed to send LINE message: LINE API returned status ${response.status}.`,
      );
    }

    return {
      to,
      message,
      sentAt: new Date().toISOString(),
      lineResponse: data,
    };
  }

  private getConfiguredEnvAccessToken() {
    const normalized = process.env.LINE_CHANNEL_ACCESS_TOKEN?.trim() || '';

    if (!normalized || /^x+$/i.test(normalized) || /^change_me/i.test(normalized)) {
      return '';
    }

    return normalized;
  }
}
