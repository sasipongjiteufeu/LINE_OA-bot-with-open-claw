import { LineReportsService } from './line-reports.service';

function createTicket(overrides: Record<string, unknown> = {}) {
  const now = new Date('2026-07-13T10:00:00.000Z');

  return {
    id: 1,
    displayName: 'LINE User',
    lineUserId: 'U123',
    message: 'Need help',
    sourceType: 'liff',
    status: 'resolved',
    assignedTo: 'May',
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

function createFeedback(overrides: Record<string, unknown> = {}) {
  return {
    id: 1,
    rating: 5,
    reference: null,
    comment: 'public feedback',
    sourceType: 'public_link',
    createdAt: new Date('2026-07-13T11:00:00.000Z'),
    ...overrides,
  };
}

function createService({
  feedback = [],
  messages = [],
  tickets = [],
}: {
  feedback?: unknown[];
  messages?: unknown[];
  tickets?: unknown[];
}) {
  const loginService = {
    findPublicById: jest.fn().mockResolvedValue({
      id: 'user-1',
      name: 'May',
      username: 'may',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }),
  };

  return new LineReportsService(
    {
      find: jest.fn().mockResolvedValue(tickets),
    } as never,
    {
      find: jest.fn().mockResolvedValue(messages),
    } as never,
    {
      find: jest.fn().mockResolvedValue(feedback),
    } as never,
    loginService as never,
  );
}

describe('LineReportsService public satisfaction feedback', () => {
  it('includes unlinked public feedback in the all report', async () => {
    const service = createService({
      feedback: [createFeedback()],
      tickets: [createTicket()],
    });

    const report = await service.getAllReport('user-1');

    expect(report.summary.satisfaction.totalResponses).toBe(1);
    expect(report.summary.satisfaction.averageScore).toBe(5);
    expect(report.details).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: 'feedback-1',
          itemTypeLabel: 'แบบประเมินสาธารณะ',
          referenceId: null,
          assignedTo: null,
          sourceType: 'แบบประเมินสาธารณะ',
        }),
      ]),
    );
  });

  it('excludes unlinked public feedback from the current staff report', async () => {
    const service = createService({
      feedback: [
        createFeedback(),
        createFeedback({
          id: 2,
          reference: 'ticket-1',
          comment: 'ticket feedback',
          sourceType: 'ticket_survey',
        }),
      ],
      tickets: [createTicket()],
    });

    const report = await service.getMyReport('user-1');

    expect(report.summary.satisfaction.totalResponses).toBe(1);
    expect(report.details).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: 'feedback-2',
          itemTypeLabel: 'คะแนนความพึงพอใจ',
          referenceId: 'ticket-1',
        }),
      ]),
    );
    expect(report.details).not.toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: 'feedback-1',
        }),
      ]),
    );
  });
});
