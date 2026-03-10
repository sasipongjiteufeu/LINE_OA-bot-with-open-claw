import {
  BadRequestException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';

export interface IssueLineAccessTokenInput {
  channelId?: string;
  channelSecret?: string;
}

interface LineAccessTokenResponse {
  access_token?: string;
  token_type?: string;
  expires_in?: number;
  scope?: string;
  error?: string;
  error_description?: string;
}

@Injectable()
export class AppService {
  getHello(): string {
    return 'Hello World!';
  }

  async issueLineAccessToken(input: IssueLineAccessTokenInput = {}) {
    const channelId = input.channelId?.trim() || process.env.LINE_CHANNEL_ID?.trim();
    const channelSecret =
      input.channelSecret?.trim() || process.env.LINE_CHANNEL_SECRET?.trim();

    if (!channelId || !channelSecret) {
      throw new BadRequestException(
        'LINE channel id and channel secret are required. Send them in body or set LINE_CHANNEL_ID/LINE_CHANNEL_SECRET in env.',
      );
    }

    const body = new URLSearchParams({
      grant_type: 'client_credentials',
      client_id: channelId,
      client_secret: channelSecret,
    });

    let response: Response;
    try {
      response = await fetch('https://api.line.me/v2/oauth/accessToken', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body,
      });
    } catch {
      throw new ServiceUnavailableException('Cannot connect to LINE API.');
    }

    let data: LineAccessTokenResponse = {};
    try {
      data = (await response.json()) as LineAccessTokenResponse;
    } catch {
      // Keep empty object for fallback error handling.
    }

    if (!response.ok || !data.access_token) {
      const detail =
        data.error_description ||
        data.error ||
        `LINE API returned status ${response.status}`;

      throw new BadRequestException(`Failed to issue LINE access token: ${detail}`);
    }

    return {
      accessToken: data.access_token,
      tokenType: data.token_type ?? 'Bearer',
      expiresIn: data.expires_in ?? null,
      scope: data.scope ?? null,
      issuedAt: new Date().toISOString(),
    };
  }
}
