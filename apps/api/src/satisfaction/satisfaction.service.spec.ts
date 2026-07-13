import { SatisfactionService } from './satisfaction.service';

type TicketRecord = {
  id: number;
  displayName: string;
  lineUserId: string | null;
  message: string;
  sourceType: string;
  status: string;
  assignedTo: string | null;
  satisfactionToken: string | null;
  satisfactionSubmittedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

type FeedbackRecord = {
  id: number;
  rating: number;
  reference: string | null;
  comment: string | null;
  sourceType: string;
  createdAt: Date;
};

function createTicketRepository() {
  const tickets: TicketRecord[] = [];
  let ticketId = 0;

  const cloneTicket = (ticket: TicketRecord): TicketRecord => ({
    ...ticket,
    satisfactionSubmittedAt: ticket.satisfactionSubmittedAt
      ? new Date(ticket.satisfactionSubmittedAt)
      : null,
    createdAt: new Date(ticket.createdAt),
    updatedAt: new Date(ticket.updatedAt),
  });

  return {
    async save(value: Partial<TicketRecord>) {
      if (typeof value.id === 'number') {
        const index = tickets.findIndex((entry) => entry.id === value.id);

        if (index === -1) {
          throw new Error(`Ticket ${value.id} not found.`);
        }

        tickets[index] = {
          ...tickets[index],
          ...value,
          updatedAt: value.updatedAt ?? new Date(),
        };

        return cloneTicket(tickets[index]);
      }

      const now = new Date();
      const ticket: TicketRecord = {
        id: ++ticketId,
        displayName: value.displayName ?? 'LINE User',
        lineUserId: value.lineUserId ?? null,
        message: value.message ?? 'Need help',
        sourceType: value.sourceType ?? 'liff',
        status: value.status ?? 'resolved',
        assignedTo: value.assignedTo ?? null,
        satisfactionToken: value.satisfactionToken ?? null,
        satisfactionSubmittedAt: value.satisfactionSubmittedAt ?? null,
        createdAt: now,
        updatedAt: now,
      };
      tickets.push(ticket);

      return cloneTicket(ticket);
    },
    async findOneBy(where: Partial<TicketRecord>) {
      const ticket = tickets.find((entry) =>
        Object.entries(where).every(
          ([key, value]) => entry[key as keyof TicketRecord] === value,
        ),
      );

      return ticket ? cloneTicket(ticket) : null;
    },
    async find() {
      return tickets.map(cloneTicket);
    },
  };
}

function createFeedbackRepository() {
  const feedback: FeedbackRecord[] = [];
  let feedbackId = 0;

  const cloneFeedback = (item: FeedbackRecord): FeedbackRecord => ({
    ...item,
    createdAt: new Date(item.createdAt),
  });

  return {
    async save(value: Partial<FeedbackRecord>) {
      const item: FeedbackRecord = {
        id: ++feedbackId,
        rating: value.rating ?? 0,
        reference: value.reference ?? null,
        comment: value.comment ?? null,
        sourceType: value.sourceType ?? 'ticket_survey',
        createdAt: new Date(),
      };
      feedback.push(item);

      return cloneFeedback(item);
    },
    async find({ where }: { where?: Partial<FeedbackRecord> } = {}) {
      return feedback
        .filter((item) => {
          if (!where) return true;

          return Object.entries(where).every(
            ([key, value]) => item[key as keyof FeedbackRecord] === value,
          );
        })
        .map(cloneFeedback);
    },
  };
}

function createMessageRepository() {
  return {
    async find() {
      return [];
    },
  };
}

describe('SatisfactionService vote tokens', () => {
  it('stores public-link feedback without a ticket token and trims optional comments', async () => {
    const service = new SatisfactionService(
      createFeedbackRepository() as never,
      createTicketRepository() as never,
      createMessageRepository() as never,
    );

    await expect(
      service.createFeedback({
        rating: 5,
        comment: '  ดีมาก  ',
        sourceType: 'public_link',
      }),
    ).resolves.toEqual(
      expect.objectContaining({
        rating: 5,
        reference: null,
        comment: 'ดีมาก',
        sourceType: 'public_link',
      }),
    );
  });

  it('stores public-link feedback when the comment is empty', async () => {
    const service = new SatisfactionService(
      createFeedbackRepository() as never,
      createTicketRepository() as never,
      createMessageRepository() as never,
    );

    await expect(
      service.createFeedback({
        rating: 4,
        comment: '   ',
        sourceType: 'public_link',
      }),
    ).resolves.toEqual(
      expect.objectContaining({
        rating: 4,
        reference: null,
        comment: null,
        sourceType: 'public_link',
      }),
    );
  });

  it('rejects public-link feedback ratings outside 1 to 5', async () => {
    const service = new SatisfactionService(
      createFeedbackRepository() as never,
      createTicketRepository() as never,
      createMessageRepository() as never,
    );

    await expect(
      service.createFeedback({ rating: 0, sourceType: 'public_link' }),
    ).rejects.toThrow('Rating must be an integer from 1 to 5.');
    await expect(
      service.createFeedback({ rating: 6, sourceType: 'public_link' }),
    ).rejects.toThrow('Rating must be an integer from 1 to 5.');
  });

  it('rejects duplicate public-link feedback submitted in a very short interval', async () => {
    const service = new SatisfactionService(
      createFeedbackRepository() as never,
      createTicketRepository() as never,
      createMessageRepository() as never,
    );

    await service.createFeedback({
      rating: 5,
      comment: 'same payload',
      sourceType: 'public_link',
    });

    await expect(
      service.createFeedback({
        rating: 5,
        comment: 'same payload',
        sourceType: 'public_link',
      }),
    ).rejects.toThrow(
      'Please wait a moment before submitting another evaluation.',
    );
  });

  it('includes public-link feedback in the overall satisfaction report', async () => {
    const feedbackRepository = createFeedbackRepository();
    const service = new SatisfactionService(
      feedbackRepository as never,
      createTicketRepository() as never,
      createMessageRepository() as never,
    );

    await service.createFeedback({
      rating: 5,
      comment: 'public feedback',
      sourceType: 'public_link',
    });

    await expect(service.getReport()).resolves.toEqual(
      expect.objectContaining({
        total: 1,
        averageRating: 5,
        feedback: [
          expect.objectContaining({
            rating: 5,
            reference: null,
            comment: 'public feedback',
            sourceType: 'public_link',
          }),
        ],
      }),
    );
  });

  it('returns ticket metadata for a valid satisfaction token', async () => {
    const ticketRepository = createTicketRepository();
    const service = new SatisfactionService(
      createFeedbackRepository() as never,
      ticketRepository as never,
      createMessageRepository() as never,
    );
    const ticket = await ticketRepository.save({
      assignedTo: 'ระบบ, Panita Phetchit, beer, Panita Phetchit',
      satisfactionToken: 'valid-token',
    });

    await expect(service.getVoteByToken('valid-token')).resolves.toEqual({
      ticketId: ticket.id,
      providerNames: 'Panita Phetchit, beer',
      submitted: false,
      expired: false,
    });
  });

  it('rejects an invalid satisfaction token', async () => {
    const service = new SatisfactionService(
      createFeedbackRepository() as never,
      createTicketRepository() as never,
      createMessageRepository() as never,
    );

    await expect(service.submitVoteByToken('bad-token', { rating: 5 })).rejects.toThrow(
      'ลิงก์ประเมินไม่ถูกต้อง',
    );
  });

  it('stores one feedback record for a valid token and blocks duplicate submissions', async () => {
    const ticketRepository = createTicketRepository();
    const feedbackRepository = createFeedbackRepository();
    const service = new SatisfactionService(
      feedbackRepository as never,
      ticketRepository as never,
      createMessageRepository() as never,
    );
    const ticket = await ticketRepository.save({
      satisfactionToken: 'valid-token',
    });

    const result = await service.submitVoteByToken('valid-token', {
      rating: 5,
      comment: 'Great',
    });
    const updatedTicket = await ticketRepository.findOneBy({ id: ticket.id });

    expect(result).toEqual(
      expect.objectContaining({
        ticketId: ticket.id,
        submitted: true,
      }),
    );
    expect(result.feedback).toEqual(
      expect.objectContaining({
        rating: 5,
        reference: `ticket-${ticket.id}`,
        comment: 'Great',
        sourceType: 'ticket_survey',
      }),
    );
    expect(updatedTicket?.satisfactionSubmittedAt).toBeInstanceOf(Date);
    await expect(
      service.submitVoteByToken('valid-token', { rating: 4 }),
    ).rejects.toThrow('รายการนี้ได้รับการประเมินแล้ว');
  });
});
