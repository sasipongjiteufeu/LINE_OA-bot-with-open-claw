import { BadRequestException } from '@nestjs/common';
import { AppService } from './app.service';

function createLineConfigRepository() {
  return {
    find: jest.fn().mockResolvedValue([]),
    remove: jest.fn().mockResolvedValue([]),
    save: jest.fn().mockImplementation(async (value) => ({
      id: 1,
      ...value,
      createdAt: new Date('2026-04-14T00:00:00.000Z'),
      updatedAt: new Date('2026-04-14T00:00:00.000Z'),
    })),
  };
}

function createHandoffService() {
  return {
    hasActiveHumanHandoff: jest.fn().mockResolvedValue(false),
    receiveUserLineMessage: jest.fn().mockResolvedValue({ id: 1 }),
  };
}

describe('AppService', () => {
  const originalEnv = { ...process.env };
  const originalFetch = global.fetch;

  afterEach(() => {
    process.env = { ...originalEnv };
    global.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  it('reports stored LINE config state from the database', async () => {
    process.env.LINE_CHANNEL_ACCESS_TOKEN = 'token-value';
    const repository = createLineConfigRepository();
    repository.find.mockResolvedValue([
      {
        id: 1,
        channelId: '2000123456',
        channelSecret: 'secret-value',
        updatedAt: new Date('2026-04-14T00:00:00.000Z'),
      },
    ]);

    const service = new AppService(
      repository as any,
      createHandoffService() as any,
    );

    await expect(service.getLineConfig()).resolves.toMatchObject({
      channelId: '2000123456',
      channelSecret: 'secret-value',
      hasChannelSecret: true,
      hasAccessToken: true,
      updatedAt: '2026-04-14T00:00:00.000Z',
    });
  });

  it('ignores placeholder LINE access token values from env config', async () => {
    process.env.LINE_CHANNEL_ACCESS_TOKEN = 'xxxxx';
    const service = new AppService(
      createLineConfigRepository() as any,
      createHandoffService() as any,
    );

    await expect(service.getLineConfig()).resolves.toMatchObject({
      hasAccessToken: false,
    });
  });

  it('replaces previous database config rows when saving a new one', async () => {
    const repository = createLineConfigRepository();
    repository.find
      .mockResolvedValueOnce([
        {
          id: 1,
          channelId: 'old-channel',
          channelSecret: 'old-secret',
          updatedAt: new Date('2026-04-13T00:00:00.000Z'),
        },
      ])
      .mockResolvedValueOnce([
        {
          id: 1,
          channelId: 'old-channel',
          channelSecret: 'old-secret',
        },
      ])
      .mockResolvedValueOnce([
        {
          id: 2,
          channelId: 'new-channel',
          channelSecret: 'new-secret',
          updatedAt: new Date('2026-04-14T00:00:00.000Z'),
        },
      ]);

    const service = new AppService(
      repository as any,
      createHandoffService() as any,
    );
    const result = await service.updateLineConfig({
      channelId: 'new-channel',
      channelSecret: 'new-secret',
    });

    expect(repository.find).toHaveBeenCalled();
    expect(repository.remove).toHaveBeenCalledWith([
      expect.objectContaining({
        channelId: 'old-channel',
      }),
    ]);
    expect(repository.save).toHaveBeenCalledWith({
      channelId: 'new-channel',
      channelSecret: 'new-secret',
    });
    expect(result).toMatchObject({
      channelId: 'new-channel',
      channelSecret: 'new-secret',
      hasChannelSecret: true,
    });
  });

  it('sends a test message with the env access token', async () => {
    process.env.LINE_CHANNEL_ACCESS_TOKEN = 'env-access-token';
    const fetchMock = jest
      .fn()
      .mockResolvedValue(new Response('', { status: 200 }));
    global.fetch = fetchMock as typeof fetch;

    const service = new AppService(
      createLineConfigRepository() as any,
      createHandoffService() as any,
    );
    const result = await service.sendLineTestMessage({
      to: 'U1234567890',
      message: 'hello from test',
    });

    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.line.me/v2/bot/message/push',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({
          Authorization: 'Bearer env-access-token',
          'Content-Type': 'application/json',
        }),
      }),
    );
    expect(result).toMatchObject({
      to: 'U1234567890',
      message: 'hello from test',
      accessTokenSource: 'env',
    });
  });

  it('issues an access token from stored database config when none is passed in', async () => {
    const repository = createLineConfigRepository();
    repository.find.mockResolvedValue([
      {
        id: 1,
        channelId: '2000123456',
        channelSecret: 'secret-value',
        updatedAt: new Date('2026-04-14T00:00:00.000Z'),
      },
    ]);
    const fetchMock = jest
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            access_token: 'issued-access-token',
            token_type: 'Bearer',
            expires_in: 3600,
          }),
          {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          },
        ),
      )
      .mockResolvedValueOnce(new Response('', { status: 200 }));
    global.fetch = fetchMock as typeof fetch;

    const service = new AppService(
      repository as any,
      createHandoffService() as any,
    );
    const result = await service.sendLineTestMessage({
      to: 'U1234567890',
      message: 'hello from issued token',
    });

    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      'https://api.line.me/v2/oauth/accessToken',
      expect.objectContaining({
        method: 'POST',
      }),
    );
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      'https://api.line.me/v2/bot/message/push',
      expect.objectContaining({
        headers: expect.objectContaining({
          Authorization: 'Bearer issued-access-token',
        }),
      }),
    );
    expect(result.accessTokenSource).toBe('issued');
  });

  it('prefers an issued token over env token when requested', async () => {
    process.env.LINE_CHANNEL_ACCESS_TOKEN = 'stale-env-token';
    const fetchMock = jest
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            access_token: 'fresh-issued-token',
            token_type: 'Bearer',
            expires_in: 3600,
          }),
          {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          },
        ),
      )
      .mockResolvedValueOnce(new Response('', { status: 200 }));
    global.fetch = fetchMock as typeof fetch;

    const service = new AppService(
      createLineConfigRepository() as any,
      createHandoffService() as any,
    );
    const result = await service.sendLineTestMessage({
      channelId: '2000123456',
      channelSecret: 'secret-value',
      to: 'U1234567890',
      message: 'hello from fresh token',
      preferIssuedToken: true,
    });

    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      'https://api.line.me/v2/oauth/accessToken',
      expect.anything(),
    );
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      'https://api.line.me/v2/bot/message/push',
      expect.objectContaining({
        headers: expect.objectContaining({
          Authorization: 'Bearer fresh-issued-token',
        }),
      }),
    );
    expect(result.accessTokenSource).toBe('issued');
  });

  it('rejects empty recipient ids', async () => {
    const service = new AppService(
      createLineConfigRepository() as any,
      createHandoffService() as any,
    );

    await expect(
      service.sendLineTestMessage({
        message: 'hello',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('captures webhook recipient ids for later lookup', async () => {
    jest.spyOn(console, 'log').mockImplementation(() => undefined);
    const handoffService = createHandoffService();
    const service = new AppService(
      createLineConfigRepository() as any,
      handoffService as any,
    );

    const result = await service.receiveLineWebhook({
      events: [
        {
          type: 'message',
          timestamp: Date.UTC(2026, 3, 13, 5, 20, 0),
          source: {
            type: 'user',
            userId: 'U1234567890',
          },
        },
        {
          type: 'join',
          timestamp: Date.UTC(2026, 3, 13, 5, 21, 0),
          source: {
            type: 'group',
            groupId: 'C1234567890',
            userId: 'Ugroupmember123',
          },
        },
      ],
    });

    expect(result).toEqual({
      ok: true,
      eventCount: 2,
      capturedRecipientCount: 2,
      capturedHandoffMessageCount: 0,
      forwardedBotnoiEventCount: 0,
      botnoiConfigured: false,
    });
    expect(service.getRecentLineRecipients()).toEqual([
      expect.objectContaining({
        recipientId: 'C1234567890',
        sourceType: 'group',
        groupId: 'C1234567890',
        userId: 'Ugroupmember123',
        lastEventType: 'join',
      }),
      expect.objectContaining({
        recipientId: 'U1234567890',
        sourceType: 'user',
        userId: 'U1234567890',
        lastEventType: 'message',
      }),
    ]);
  });

  it('stores incoming LINE text messages in handoff', async () => {
    const handoffService = createHandoffService();
    handoffService.hasActiveHumanHandoff.mockResolvedValue(true);
    const service = new AppService(
      createLineConfigRepository() as any,
      handoffService as any,
    );

    const result = await service.receiveLineWebhook({
      events: [
        {
          type: 'message',
          source: {
            type: 'user',
            userId: 'U1234567890',
          },
          message: {
            type: 'text',
            text: 'hi again',
          },
        },
      ],
    });

    expect(result).toMatchObject({
      capturedHandoffMessageCount: 1,
    });
    expect(handoffService.receiveUserLineMessage).toHaveBeenCalledWith({
      displayName: undefined,
      lineUserId: 'U1234567890',
      message: 'hi again',
      pictureUrl: undefined,
      sourceType: 'line_webhook',
    });
  });

  it('does not forward LINE user messages to Botnoi while handoff is active', async () => {
    process.env.BOTNOI_WEBHOOK_URL = 'https://botnoi.example/webhook';
    const handoffService = createHandoffService();
    handoffService.hasActiveHumanHandoff.mockResolvedValue(true);
    const fetchMock = jest
      .fn()
      .mockResolvedValue(new Response('', { status: 200 }));
    global.fetch = fetchMock as typeof fetch;

    const service = new AppService(
      createLineConfigRepository() as any,
      handoffService as any,
    );
    const result = await service.receiveLineWebhook({
      events: [
        {
          type: 'message',
          source: {
            type: 'user',
            userId: 'U1234567890',
          },
          message: {
            type: 'text',
            text: 'admin should handle this',
          },
        },
      ],
    });

    expect(result).toMatchObject({
      capturedHandoffMessageCount: 1,
      forwardedBotnoiEventCount: 0,
      botnoiConfigured: true,
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('does not forward Botnoi-style massend messages while handoff is active', async () => {
    process.env.BOTNOI_WEBHOOK_URL = 'https://botnoi.example/webhook';
    const handoffService = createHandoffService();
    handoffService.hasActiveHumanHandoff.mockResolvedValue(true);
    const fetchMock = jest
      .fn()
      .mockResolvedValue(new Response('', { status: 200 }));
    global.fetch = fetchMock as typeof fetch;

    const service = new AppService(
      createLineConfigRepository() as any,
      handoffService as any,
    );
    const result = await service.receiveLineWebhook({
      events: [
        {
          type: 'message',
          source: {
            type: 'user',
            user_id: 'U1234567890',
          },
          message: {
            type: 'text',
            text: 'massend',
          },
        },
      ],
    });

    expect(result).toMatchObject({
      capturedHandoffMessageCount: 1,
      forwardedBotnoiEventCount: 0,
      botnoiConfigured: true,
    });
    expect(handoffService.hasActiveHumanHandoff).toHaveBeenCalledWith(
      'U1234567890',
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('forwards LINE user messages to Botnoi when no active handoff ticket exists', async () => {
    process.env.BOTNOI_WEBHOOK_URL = 'https://botnoi.example/webhook';
    const fetchMock = jest
      .fn()
      .mockResolvedValue(new Response('', { status: 200 }));
    global.fetch = fetchMock as typeof fetch;

    const service = new AppService(
      createLineConfigRepository() as any,
      createHandoffService() as any,
    );
    const result = await service.receiveLineWebhook({
      destination: 'line-destination',
      events: [
        {
          type: 'message',
          source: {
            type: 'user',
            userId: 'U1234567890',
          },
          message: {
            type: 'text',
            text: 'bot can handle this',
          },
        },
      ],
    });

    expect(result).toMatchObject({
      capturedHandoffMessageCount: 0,
      forwardedBotnoiEventCount: 1,
      botnoiConfigured: true,
    });
    expect(fetchMock).toHaveBeenCalledWith(
      'https://botnoi.example/webhook',
      expect.objectContaining({
        method: 'POST',
      }),
    );
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({
      destination: 'line-destination',
      events: [
        expect.objectContaining({
          type: 'message',
        }),
      ],
    });
  });

  it('forwards the original raw LINE webhook body and signature when all events go to Botnoi', async () => {
    process.env.BOTNOI_WEBHOOK_URL = 'https://botnoi.example/webhook';
    const fetchMock = jest
      .fn()
      .mockResolvedValue(new Response('', { status: 200 }));
    global.fetch = fetchMock as typeof fetch;
    const rawBody = Buffer.from(
      '{"destination":"line-destination","events":[{"type":"message","source":{"type":"user","userId":"U1234567890"},"message":{"type":"text","text":"bot can handle this"}}]}',
    );

    const service = new AppService(
      createLineConfigRepository() as any,
      createHandoffService() as any,
    );

    await service.receiveLineWebhook(
      {
        destination: 'line-destination',
        events: [
          {
            type: 'message',
            source: {
              type: 'user',
              userId: 'U1234567890',
            },
            message: {
              type: 'text',
              text: 'bot can handle this',
            },
          },
        ],
      },
      'line-signature',
      rawBody,
    );

    expect(fetchMock).toHaveBeenCalledWith(
      'https://botnoi.example/webhook',
      expect.objectContaining({
        headers: expect.objectContaining({
          'x-line-signature': 'line-signature',
        }),
        body: rawBody.toString('utf8'),
      }),
    );
  });

  it('does not forward the LINE signature when the Botnoi body is filtered', async () => {
    process.env.BOTNOI_WEBHOOK_URL = 'https://botnoi.example/webhook';
    const handoffService = createHandoffService();
    handoffService.hasActiveHumanHandoff.mockResolvedValue(true);
    const fetchMock = jest
      .fn()
      .mockResolvedValue(new Response('', { status: 200 }));
    global.fetch = fetchMock as typeof fetch;

    const service = new AppService(
      createLineConfigRepository() as any,
      handoffService as any,
    );

    await service.receiveLineWebhook(
      {
        destination: 'line-destination',
        events: [
          {
            type: 'message',
            source: {
              type: 'user',
              userId: 'U1234567890',
            },
            message: {
              type: 'text',
              text: 'admin should handle this',
            },
          },
          {
            type: 'join',
            source: {
              type: 'group',
              groupId: 'C1234567890',
            },
          },
        ],
      },
      'line-signature',
      Buffer.from('original-line-body'),
    );

    expect(fetchMock).toHaveBeenCalledWith(
      'https://botnoi.example/webhook',
      expect.objectContaining({
        headers: expect.not.objectContaining({
          'x-line-signature': 'line-signature',
        }),
      }),
    );
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({
      destination: 'line-destination',
      events: [
        expect.objectContaining({
          type: 'join',
        }),
      ],
    });
  });

  it('does not forward non-message LINE user events to Botnoi while handoff is active', async () => {
    process.env.BOTNOI_WEBHOOK_URL = 'https://botnoi.example/webhook';
    const handoffService = createHandoffService();
    handoffService.hasActiveHumanHandoff.mockResolvedValue(true);
    const fetchMock = jest
      .fn()
      .mockResolvedValue(new Response('', { status: 200 }));
    global.fetch = fetchMock as typeof fetch;

    const service = new AppService(
      createLineConfigRepository() as any,
      handoffService as any,
    );
    const result = await service.receiveLineWebhook({
      events: [
        {
          type: 'postback',
          source: {
            type: 'user',
            userId: 'U1234567890',
          },
          postback: {
            data: 'action=botnoi-menu',
          },
        },
      ],
    });

    expect(result).toMatchObject({
      capturedHandoffMessageCount: 0,
      forwardedBotnoiEventCount: 0,
      botnoiConfigured: true,
    });
    expect(handoffService.hasActiveHumanHandoff).toHaveBeenCalledWith(
      'U1234567890',
    );
    expect(handoffService.receiveUserLineMessage).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('ignores incoming LINE text when there is no active handoff ticket', async () => {
    const handoffService = createHandoffService();
    const service = new AppService(
      createLineConfigRepository() as any,
      handoffService as any,
    );

    const result = await service.receiveLineWebhook({
      events: [
        {
          type: 'message',
          source: {
            type: 'user',
            userId: 'U1234567890',
          },
          message: {
            type: 'text',
            text: 'normal chat message',
          },
        },
      ],
    });

    expect(result).toMatchObject({
      capturedHandoffMessageCount: 0,
    });
    expect(handoffService.hasActiveHumanHandoff).toHaveBeenCalledWith(
      'U1234567890',
    );
    expect(handoffService.receiveUserLineMessage).not.toHaveBeenCalled();
  });

  it('ignores webhook events without a usable recipient id', async () => {
    const service = new AppService(
      createLineConfigRepository() as any,
      createHandoffService() as any,
    );

    const result = await service.receiveLineWebhook({
      events: [
        {
          type: 'message',
          source: {
            type: 'user',
          },
        },
      ],
    });

    expect(result).toEqual({
      ok: true,
      eventCount: 1,
      capturedRecipientCount: 0,
      capturedHandoffMessageCount: 0,
      forwardedBotnoiEventCount: 0,
      botnoiConfigured: false,
    });
    expect(service.getRecentLineRecipients()).toEqual([]);
  });
});
