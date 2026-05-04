import { Test, TestingModule } from '@nestjs/testing';
import { AppController } from './app.controller';
import { AppService } from './app.service';

describe('AppController', () => {
  let appController: AppController;

  const appService = {
    getHello: jest.fn(() => 'Hello World!'),
    receiveLineWebhook: jest.fn((body) => ({
      ok: true,
      eventCount: body.events?.length ?? 0,
      capturedRecipientCount: body.events?.length ?? 0,
    })),
    getRecentLineRecipients: jest.fn(() => [
      {
        recipientId: 'U1234567890',
        sourceType: 'user',
      },
    ]),
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    const app: TestingModule = await Test.createTestingModule({
      controllers: [AppController],
      providers: [
        {
          provide: AppService,
          useValue: appService,
        },
      ],
    }).compile();

    appController = app.get<AppController>(AppController);
  });

  describe('root', () => {
    it('should return "Hello World!"', () => {
      expect(appController.getHello()).toBe('Hello World!');
    });
  });

  describe('line webhook helpers', () => {
    it('stores recipient ids from webhook events', () => {
      expect(
        appController.receiveLineWebhook({
          events: [
            {
              type: 'message',
              source: {
                type: 'user',
                userId: 'U1234567890',
              },
            },
          ],
        }),
      ).toEqual({
        ok: true,
        eventCount: 1,
        capturedRecipientCount: 1,
      });

      expect(appController.getLineRecipients()).toEqual([
        expect.objectContaining({
          recipientId: 'U1234567890',
          sourceType: 'user',
        }),
      ]);
    });
  });
});
