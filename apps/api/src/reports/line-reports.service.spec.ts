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
    staffId: null,
    staffName: null,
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

  it('includes public feedback for the selected staff ID without any tickets', async () => {
    const service = createService({
      feedback: [
        createFeedback({ staffId: 'user-1', staffName: 'Former May' }),
        createFeedback({ id: 2, staffId: 'user-2', staffName: 'Nok' }),
      ],
    });

    const report = await service.getMyReport('user-1');

    expect(report.summary.satisfaction.totalResponses).toBe(1);
    expect(report.details).toEqual([
      expect.objectContaining({
        id: 'feedback-1',
        assignedTo: 'Former May',
        satisfaction: expect.objectContaining({
          score: 5,
          staffName: 'Former May',
        }),
      }),
    ]);
  });

  it('matches a name-only selection and never overrides an explicit staff ID', async () => {
    const service = createService({
      feedback: [
        createFeedback({ staffName: ' MAY ' }),
        createFeedback({
          id: 2,
          staffId: 'user-2',
          staffName: 'May',
          reference: 'ticket-1',
        }),
        createFeedback({
          id: 3,
          staffName: 'Nok',
          reference: 'ticket-1',
        }),
      ],
      tickets: [createTicket()],
    });

    const report = await service.getMyReport('user-1');

    expect(report.summary.satisfaction.totalResponses).toBe(1);
    expect(report.details.filter((item) => item.itemType === 'feedback')).toEqual([
      expect.objectContaining({ id: 'feedback-1', assignedTo: 'MAY' }),
    ]);
  });

  it('preserves the ticket survey origin when the selected staff does not own the ticket', async () => {
    const service = createService({
      feedback: [
        createFeedback({
          staffId: 'user-1',
          staffName: 'May',
          reference: 'ticket-1',
          sourceType: 'ticket_survey',
        }),
      ],
      tickets: [createTicket({ assignedTo: 'Nok' })],
    });

    const report = await service.getMyReport('user-1');

    expect(report.details).toEqual([
      expect.objectContaining({
        id: 'feedback-1',
        itemTypeLabel: 'คะแนนความพึงพอใจ',
        assignedTo: 'May',
        referenceId: 'ticket-1',
        sourceType: 'ticket_survey',
      }),
    ]);
  });

  it('does not attach another staff member\'s selected score to a shared ticket or message', async () => {
    const ticket = createTicket({ assignedTo: 'May, Nok' });
    const service = createService({
      feedback: [
        createFeedback({
          staffId: 'user-2',
          staffName: 'Nok',
          reference: 'ticket-1',
        }),
      ],
      tickets: [ticket],
      messages: [
        {
          id: 1,
          lineUserId: ticket.lineUserId,
          senderType: 'admin',
          message: 'Resolved',
          createdAt: ticket.createdAt,
          ticket,
        },
      ],
    });

    const report = await service.getMyReport('user-1');

    expect(report.summary.satisfaction.totalResponses).toBe(0);
    expect(report.summary.satisfaction.pendingEvaluation).toBe(1);
    expect(report.details).toHaveLength(2);
    report.details.forEach((item) => {
      expect(item.satisfaction.score).toBeNull();
      expect(item.satisfaction.staffName).toBeNull();
    });
  });

  it('uses the current staff vote for shared tickets and identifies recipients in all reports and exports', async () => {
    const ticket = createTicket({ assignedTo: 'May, Nok' });
    const service = createService({
      feedback: [
        createFeedback({
          staffId: 'user-1',
          staffName: 'May',
          reference: 'ticket-1',
          rating: 4,
        }),
        createFeedback({
          id: 2,
          staffId: 'user-2',
          staffName: 'Nok',
          reference: 'ticket-1',
          rating: 1,
          createdAt: new Date('2026-07-13T12:00:00.000Z'),
        }),
      ],
      tickets: [ticket],
      messages: [
        {
          id: 1,
          lineUserId: ticket.lineUserId,
          senderType: 'admin',
          message: 'Resolved',
          createdAt: ticket.createdAt,
          ticket,
        },
      ],
    });

    const personalReport = await service.getMyReport('user-1');

    expect(personalReport.summary.satisfaction.totalResponses).toBe(1);
    expect(personalReport.summary.satisfaction.averageScore).toBe(4);
    personalReport.details.forEach((item) => {
      expect(item.satisfaction).toEqual(
        expect.objectContaining({ score: 4, staffName: 'May' }),
      );
    });

    const allReport = await service.getAllReport('user-1');
    const exportedReport = await service.getAllReport('user-1', { exportAll: true });

    expect(allReport.summary.satisfaction.totalResponses).toBe(2);
    expect(allReport.summary.satisfaction.averageScore).toBe(2.5);
    expect(allReport.details).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: 'feedback-1', assignedTo: 'May' }),
        expect.objectContaining({ id: 'feedback-2', assignedTo: 'Nok' }),
        expect.objectContaining({
          id: 'ticket-1',
          assignedTo: 'May, Nok',
          satisfaction: expect.objectContaining({ score: 1, staffName: 'Nok' }),
        }),
        expect.objectContaining({
          id: 'message-1',
          assignedTo: 'May, Nok',
          satisfaction: expect.objectContaining({ score: 1, staffName: 'Nok' }),
        }),
      ]),
    );
    expect(exportedReport.details).toEqual(allReport.details);
  });
});
