import {
  BadRequestException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { LineConfig } from './entities/line-config.entity';
import { HandoffService } from './handoff/handoff.service';

export interface IssueLineAccessTokenInput {
  channelId?: string;
  channelSecret?: string;
}

export interface SendLineTestMessageInput extends IssueLineAccessTokenInput {
  to?: string;
  message?: string;
  accessToken?: string;
  preferIssuedToken?: boolean;
}

export interface UpdateLineConfigInput {
  channelId?: string;
  channelSecret?: string;
}

export interface LineWebhookSource {
  type?: string;
  userId?: string;
  user_id?: string;
  lineUserId?: string;
  line_user_id?: string;
  groupId?: string;
  group_id?: string;
  roomId?: string;
  room_id?: string;
  [key: string]: unknown;
}

export interface LineWebhookEvent {
  type?: string;
  timestamp?: number;
  source?: LineWebhookSource;
  message?: {
    type?: string;
    text?: string;
  };
  [key: string]: unknown;
}

export interface LineWebhookInput {
  destination?: string;
  events?: LineWebhookEvent[];
  [key: string]: unknown;
}

interface LineAccessTokenResponse {
  access_token?: string;
  token_type?: string;
  expires_in?: number;
  scope?: string;
  error?: string;
  error_description?: string;
}

export interface LinePushMessageApiResponse {
  message?: string;
  details?: Array<{
    message?: string;
    property?: string;
  }>;
}

interface LineUserProfileResponse {
  userId?: string;
  displayName?: string;
  pictureUrl?: string;
  statusMessage?: string;
}

interface HandoffCaptureResult {
  captured: boolean;
  shouldForwardToBotnoi: boolean;
}

export interface SendLineTestMessageResult {
  to: string;
  message: string;
  accessTokenSource: 'request' | 'env' | 'issued';
  sentAt: string;
  lineResponse: LinePushMessageApiResponse | null;
}

export interface LineRecipientRecord {
  recipientId: string;
  sourceType: string;
  userId: string | null;
  groupId: string | null;
  roomId: string | null;
  lastEventType: string;
  lastSeenAt: string;
}

@Injectable()
export class AppService {
  private readonly logger = new Logger(AppService.name);
  private readonly recentLineRecipients = new Map<
    string,
    LineRecipientRecord
  >();

  constructor(
    @InjectRepository(LineConfig)
    private readonly lineConfigRepository: Repository<LineConfig>,
    private readonly handoffService: HandoffService,
  ) {}

  getHello(): string {
    return 'Hello World!';
  }

  async getLineConfig() {
    return this.toLineConfigResponse(await this.getStoredLineConfig());
  }

  async updateLineConfig(input: UpdateLineConfigInput = {}) {
    const hasChannelId = Object.prototype.hasOwnProperty.call(
      input,
      'channelId',
    );
    const hasChannelSecret = Object.prototype.hasOwnProperty.call(
      input,
      'channelSecret',
    );
    const channelId = input.channelId?.trim();
    const channelSecret = input.channelSecret?.trim();
    const storedConfig = await this.getStoredLineConfig();
    const nextChannelId = hasChannelId
      ? channelId || ''
      : storedConfig?.channelId || '';
    const nextChannelSecret = hasChannelSecret
      ? channelSecret || ''
      : storedConfig?.channelSecret || '';

    if (!nextChannelId) {
      throw new BadRequestException('LINE channel id is required.');
    }

    if (!nextChannelSecret) {
      throw new BadRequestException(
        'LINE channel secret is required. Send it at least once before issuing a token.',
      );
    }

    const existingConfigs = await this.lineConfigRepository.find();
    if (existingConfigs.length > 0) {
      await this.lineConfigRepository.remove(existingConfigs);
    }

    await this.lineConfigRepository.save({
      channelId: nextChannelId,
      channelSecret: nextChannelSecret,
    });

    return this.toLineConfigResponse(await this.getStoredLineConfig());
  }

  async issueLineAccessToken(input: IssueLineAccessTokenInput = {}) {
    const storedConfig = await this.getStoredLineConfig();
    const channelId =
      this.normalizeLineValue(input.channelId) || storedConfig?.channelId || '';
    const channelSecret =
      this.normalizeLineValue(input.channelSecret) ||
      storedConfig?.channelSecret ||
      '';

    if (!channelId || !channelSecret) {
      throw new BadRequestException(
        'LINE channel id and channel secret are required. Save them via /line/config or send them in the request body.',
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

      throw new BadRequestException(
        `Failed to issue LINE access token: ${detail}`,
      );
    }

    return {
      accessToken: data.access_token,
      tokenType: data.token_type ?? 'Bearer',
      expiresIn: data.expires_in ?? null,
      scope: data.scope ?? null,
      issuedAt: new Date().toISOString(),
    };
  }

  async receiveLineWebhook(
    input: LineWebhookInput = {},
    lineSignature = '',
    rawBody?: Buffer,
  ) {
    const events = Array.isArray(input.events) ? input.events : [];
    const botnoiEvents: LineWebhookEvent[] = [];
    let capturedRecipientCount = 0;
    let capturedHandoffMessageCount = 0;

    for (const event of events) {
      const record = this.captureLineRecipient(event);
      if (record) {
        capturedRecipientCount += 1;
      }

      const handoffCapture = await this.captureHandoffMessage(event);

      if (handoffCapture.captured) {
        capturedHandoffMessageCount += 1;
      }

      if (handoffCapture.shouldForwardToBotnoi) {
        botnoiEvents.push(event);
      }
    }

    const forwardedBotnoiEventCount = await this.forwardWebhookEventsToBotnoi(
      input,
      botnoiEvents,
      lineSignature,
      rawBody,
      botnoiEvents.length === events.length,
    );

    return {
      ok: true,
      eventCount: events.length,
      capturedRecipientCount,
      capturedHandoffMessageCount,
      forwardedBotnoiEventCount,
      botnoiConfigured: Boolean(this.getBotnoiWebhookUrl()),
    };
  }

  getRecentLineRecipients() {
    return Array.from(this.recentLineRecipients.values())
      .sort((left, right) => right.lastSeenAt.localeCompare(left.lastSeenAt))
      .slice(0, 20);
  }

  async sendLineTestMessage(
    input: SendLineTestMessageInput = {},
  ): Promise<SendLineTestMessageResult> {
    const to = input.to?.trim();
    const message = input.message?.trim();

    if (!to) {
      throw new BadRequestException(
        'Recipient LINE user, group, or room id is required.',
      );
    }

    if (!message) {
      throw new BadRequestException('Test message text is required.');
    }

    const requestAccessToken = this.normalizeLineValue(input.accessToken);
    const envAccessToken = this.getConfiguredEnvAccessToken();
    const preferIssuedToken = input.preferIssuedToken === true;
    let accessTokenSource: SendLineTestMessageResult['accessTokenSource'];
    let accessToken: string;

    if (requestAccessToken) {
      accessTokenSource = 'request';
      accessToken = requestAccessToken;
    } else if (preferIssuedToken) {
      accessTokenSource = 'issued';
      accessToken = (
        await this.issueLineAccessToken({
          channelId: input.channelId,
          channelSecret: input.channelSecret,
        })
      ).accessToken;
    } else if (envAccessToken) {
      accessTokenSource = 'env';
      accessToken = envAccessToken;
    } else {
      accessTokenSource = 'issued';
      accessToken = (
        await this.issueLineAccessToken({
          channelId: input.channelId,
          channelSecret: input.channelSecret,
        })
      ).accessToken;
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
    let data: LinePushMessageApiResponse | null = null;
    if (rawBody) {
      try {
        data = JSON.parse(rawBody) as LinePushMessageApiResponse;
      } catch {
        data = {
          message: rawBody,
        };
      }
    }

    if (!response.ok) {
      const detailMessages =
        data?.details
          ?.map((detail) =>
            [detail.property?.trim(), detail.message?.trim()]
              .filter(Boolean)
              .join(': '),
          )
          .filter(Boolean) ?? [];
      const detail = [data?.message?.trim(), ...detailMessages]
        .filter(Boolean)
        .join(' | ');
      const normalizedDetail = detail.toLowerCase();
      const authHint =
        normalizedDetail.includes('authentication failed') &&
        accessTokenSource === 'env'
          ? ' The API used LINE_CHANNEL_ACCESS_TOKEN from the server environment, and LINE rejected it. Clear or replace that env token, or send with current Channel ID and Channel Secret.'
          : normalizedDetail.includes('authentication failed') &&
              accessTokenSource === 'issued'
            ? ' LINE rejected the newly issued token. Confirm the Channel ID and Channel Secret belong to the correct Messaging API channel.'
            : '';

      throw new BadRequestException(
        `Failed to send LINE test message: ${detail || `LINE API returned status ${response.status}`}.${authHint}`,
      );
    }

    return {
      to,
      message,
      accessTokenSource,
      sentAt: new Date().toISOString(),
      lineResponse: data,
    };
  }

  private captureLineRecipient(event: LineWebhookEvent) {
    const source = event.source ?? {};
    const sourceType = source.type?.trim() || this.inferSourceType(source);
    const groupId =
      this.firstTrimmedString(source.groupId, source.group_id) || null;
    const roomId =
      this.firstTrimmedString(source.roomId, source.room_id) || null;
    const userId = this.getLineUserIdFromEvent(event);
    const recipientId =
      (sourceType === 'group' ? groupId : null) ||
      (sourceType === 'room' ? roomId : null) ||
      (sourceType === 'user' ? userId : null) ||
      groupId ||
      roomId ||
      userId;

    if (!recipientId) {
      return null;
    }

    const lastSeenAt =
      typeof event.timestamp === 'number' && Number.isFinite(event.timestamp)
        ? new Date(event.timestamp).toISOString()
        : new Date().toISOString();
    const record: LineRecipientRecord = {
      recipientId,
      sourceType,
      userId,
      groupId,
      roomId,
      lastEventType: event.type?.trim() || 'unknown',
      lastSeenAt,
    };
    const key = `${record.sourceType}:${record.recipientId}`;

    this.recentLineRecipients.set(key, record);

    if (this.recentLineRecipients.size > 50) {
      const limitedRecipients = this.getRecentLineRecipients().slice(0, 50);
      this.recentLineRecipients.clear();

      for (const recipient of limitedRecipients) {
        this.recentLineRecipients.set(
          `${recipient.sourceType}:${recipient.recipientId}`,
          recipient,
        );
      }
    }

    this.logger.log(
      `Captured LINE recipient ${record.recipientId} from ${record.sourceType} ${record.lastEventType}`,
    );

    return record;
  }

  private async captureHandoffMessage(
    event: LineWebhookEvent,
  ): Promise<HandoffCaptureResult> {
    const text =
      event.message?.type === 'text' ? event.message.text?.trim() : '';
    const lineUserId = this.getLineUserIdFromEvent(event);

    if (!lineUserId) {
      return {
        captured: false,
        shouldForwardToBotnoi: true,
      };
    }

    if (!(await this.handoffService.hasActiveHumanHandoff(lineUserId))) {
      return {
        captured: false,
        shouldForwardToBotnoi: true,
      };
    }

    if (event.type !== 'message') {
      return {
        captured: false,
        shouldForwardToBotnoi: false,
      };
    }

    if (!text) {
      return {
        captured: false,
        shouldForwardToBotnoi: false,
      };
    }

    const profile = await this.getLineUserProfile(lineUserId);

    await this.handoffService.receiveUserLineMessage({
      displayName: profile?.displayName,
      lineUserId,
      message: text,
      pictureUrl: profile?.pictureUrl,
      sourceType: 'line_webhook',
    });

    return {
      captured: true,
      shouldForwardToBotnoi: false,
    };
  }

  private inferSourceType(source: LineWebhookSource) {
    if (this.firstTrimmedString(source.groupId, source.group_id)) {
      return 'group';
    }

    if (this.firstTrimmedString(source.roomId, source.room_id)) {
      return 'room';
    }

    if (
      this.firstTrimmedString(
        source.userId,
        source.user_id,
        source.lineUserId,
        source.line_user_id,
      )
    ) {
      return 'user';
    }

    return 'unknown';
  }

  private getLineUserIdFromEvent(event: LineWebhookEvent) {
    const source = event.source ?? {};

    return this.firstTrimmedString(
      source.userId,
      source.user_id,
      source.lineUserId,
      source.line_user_id,
      event.userId,
      event.user_id,
      event.lineUserId,
      event.line_user_id,
    );
  }

  private firstTrimmedString(...values: unknown[]) {
    for (const value of values) {
      if (typeof value !== 'string') {
        continue;
      }

      const trimmed = value.trim();

      if (trimmed) {
        return trimmed;
      }
    }

    return '';
  }

  private getConfiguredEnvAccessToken() {
    return this.normalizeLineValue(process.env.LINE_CHANNEL_ACCESS_TOKEN);
  }

  private getBotnoiWebhookUrl() {
    return this.normalizeLineValue(process.env.BOTNOI_WEBHOOK_URL);
  }

  private async getLineUserProfile(lineUserId: string) {
    const accessToken = this.getConfiguredEnvAccessToken();

    if (!accessToken) {
      return null;
    }

    try {
      const response = await fetch(
        `https://api.line.me/v2/bot/profile/${encodeURIComponent(lineUserId)}`,
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
        },
      );

      if (!response.ok) {
        this.logger.warn(
          `Cannot load LINE profile for ${lineUserId}. LINE returned ${response.status}.`,
        );
        return null;
      }

      return (await response.json()) as LineUserProfileResponse;
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      this.logger.warn(
        `Cannot load LINE profile for ${lineUserId}: ${message}`,
      );
      return null;
    }
  }

  private async forwardWebhookEventsToBotnoi(
    input: LineWebhookInput,
    events: LineWebhookEvent[],
    lineSignature: string,
    rawBody: Buffer | undefined,
    canUseOriginalBody: boolean,
  ) {
    const botnoiWebhookUrl = this.getBotnoiWebhookUrl();

    if (!botnoiWebhookUrl || !events.length) {
      return 0;
    }

    const forwardBody =
      canUseOriginalBody && rawBody
        ? rawBody.toString('utf8')
        : JSON.stringify({
            ...input,
            events,
          });
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };

    if (lineSignature.trim() && canUseOriginalBody && rawBody) {
      headers['x-line-signature'] = lineSignature.trim();
    }

    try {
      const response = await fetch(botnoiWebhookUrl, {
        method: 'POST',
        headers,
        body: forwardBody,
      });

      if (!response.ok) {
        this.logger.warn(
          `Botnoi webhook returned status ${response.status}. Events were not handled by Botnoi.`,
        );
        return 0;
      }

      return events.length;
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      this.logger.warn(
        `Cannot forward LINE webhook events to Botnoi: ${message}`,
      );
      return 0;
    }
  }

  private async getStoredLineConfig() {
    const [lineConfig] = await this.lineConfigRepository.find({
      order: {
        updatedAt: 'DESC',
        id: 'DESC',
      },
      take: 1,
    });

    return lineConfig ?? null;
  }

  private toLineConfigResponse(lineConfig: LineConfig | null) {
    return {
      channelId: lineConfig?.channelId || '',
      channelSecret: lineConfig?.channelSecret || '',
      hasChannelSecret: Boolean(lineConfig?.channelSecret),
      hasAccessToken: Boolean(this.getConfiguredEnvAccessToken()),
      updatedAt: lineConfig?.updatedAt?.toISOString() || null,
    };
  }

  private normalizeLineValue(value?: string | null) {
    const normalized = value?.trim() || '';

    if (!normalized || this.isPlaceholderLineValue(normalized)) {
      return '';
    }

    return normalized;
  }

  private isPlaceholderLineValue(value: string) {
    return /^x+$/i.test(value) || /^change_me/i.test(value);
  }
}
