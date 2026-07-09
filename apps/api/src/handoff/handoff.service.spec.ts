import { HandoffService } from './handoff.service';

type TicketRecord = {
  id: number;
  displayName: string;
  lineUserId: string | null;
  pictureUrl: string | null;
  message: string;
  sourceType: string;
  status: string;
  assignedTo: string | null;
  createdAt: Date;
  updatedAt: Date;
};

type MessageRecord = {
  id: number;
  ticket: TicketRecord;
  senderType: string;
  lineUserId: string | null;
  message: string;
  createdAt: Date;
};

function createTicketRepository() {
  const tickets: TicketRecord[] = [];
  let ticketId = 0;

  const cloneTicket = (ticket: TicketRecord): TicketRecord => ({
    ...ticket,
    createdAt: new Date(ticket.createdAt),
    updatedAt: new Date(ticket.updatedAt),
  });

  const repository = {
    async find() {
      return tickets
        .slice()
        .sort((left, right) => {
          const updatedDiff =
            right.updatedAt.getTime() - left.updatedAt.getTime();
          if (updatedDiff !== 0) {
            return updatedDiff;
          }

          return right.id - left.id;
        })
        .map(cloneTicket);
    },
    async findOneBy({ id }: { id: number }) {
      const ticket = tickets.find((entry) => entry.id === id);
      return ticket ? cloneTicket(ticket) : null;
    },
    async save(value: Partial<TicketRecord>) {
      if (typeof value.id === 'number') {
        const index = tickets.findIndex((entry) => entry.id === value.id);
        if (index === -1) {
          throw new Error(`Ticket ${value.id} not found.`);
        }

        tickets[index] = {
          ...tickets[index],
          ...value,
          createdAt: value.createdAt ?? tickets[index].createdAt,
          updatedAt: value.updatedAt ?? new Date(),
        };
        return cloneTicket(tickets[index]);
      }

      const now = new Date();
      const nextTicket: TicketRecord = {
        id: ++ticketId,
        displayName: value.displayName ?? 'LINE User',
        lineUserId: value.lineUserId ?? null,
        pictureUrl: value.pictureUrl ?? null,
        message: value.message ?? '',
        sourceType: value.sourceType ?? 'liff',
        status: value.status ?? 'new',
        assignedTo: value.assignedTo ?? null,
        createdAt: now,
        updatedAt: now,
      };
      tickets.push(nextTicket);
      return cloneTicket(nextTicket);
    },
    async delete(id: number) {
      const index = tickets.findIndex((entry) => entry.id === id);

      if (index === -1) {
        return {
          affected: 0,
        };
      }

      tickets.splice(index, 1);
      return {
        affected: 1,
      };
    },
    createQueryBuilder() {
      let lineUserId = '';
      let activeStatuses = ['new', 'in_progress'];

      return {
        where(_query: string, params: Record<string, string>) {
          lineUserId = params.lineUserId;
          return this;
        },
        andWhere(_query: string, params: Record<string, string | string[]>) {
          if (Array.isArray(params.activeStatuses)) {
            activeStatuses = params.activeStatuses;
          }

          return this;
        },
        orderBy() {
          return this;
        },
        addOrderBy() {
          return this;
        },
        async getOne() {
          const match = tickets
            .filter(
              (ticket) =>
                ticket.lineUserId === lineUserId &&
                activeStatuses.includes(ticket.status),
            )
            .sort((left, right) => {
              const updatedDiff =
                right.updatedAt.getTime() - left.updatedAt.getTime();
              if (updatedDiff !== 0) {
                return updatedDiff;
              }

              return right.id - left.id;
            })[0];

          return match ? cloneTicket(match) : null;
        },
      };
    },
  };

  return repository;
}

function createMessageRepository() {
  const messages: MessageRecord[] = [];
  let messageId = 0;

  const cloneMessage = (message: MessageRecord): MessageRecord => ({
    ...message,
    ticket: {
      ...message.ticket,
      createdAt: new Date(message.ticket.createdAt),
      updatedAt: new Date(message.ticket.updatedAt),
    },
    createdAt: new Date(message.createdAt),
  });

  return {
    async find({
      where,
    }: {
      where: {
        ticket: {
          id: number;
        };
      };
    }) {
      return messages
        .filter((message) => message.ticket.id === where.ticket.id)
        .sort((left, right) => {
          const createdDiff =
            left.createdAt.getTime() - right.createdAt.getTime();
          if (createdDiff !== 0) {
            return createdDiff;
          }

          return left.id - right.id;
        })
        .map(cloneMessage);
    },
    async save(value: Partial<MessageRecord>) {
      const nextMessage: MessageRecord = {
        id: ++messageId,
        ticket: value.ticket as TicketRecord,
        senderType: value.senderType ?? 'user',
        lineUserId: value.lineUserId ?? null,
        message: value.message ?? '',
        createdAt: new Date(),
      };
      messages.push(nextMessage);
      return cloneMessage(nextMessage);
    },
  };
}

describe('HandoffService', () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
    delete process.env.BOTNOI_WEBHOOK_URL;
    delete process.env.BOTNOI_HANDOFF_AGENT_TRIGGER_TEXT;
    delete process.env.BOTNOI_HANDOFF_BOT_TRIGGER_TEXT;
  });

  it('keeps the same open ticket thread when user replies in LINE after admin replies', async () => {
    const ticketRepository = createTicketRepository();
    const messageRepository = createMessageRepository();
    const service = new HandoffService(
      ticketRepository as never,
      messageRepository as never,
    );

    const ticket = await service.createTicket({
      displayName: 'Beermn',
      lineUserId: 'U305ea69929082c3f63e3de2aa330000a',
      message: 'Test',
      sourceType: 'liff_utou',
    });

    await service.addAdminReply(ticket.id, 'Hello Beermn,\n\nI am the admin.');
    await service.receiveUserLineMessage({
      lineUserId: 'U305ea69929082c3f63e3de2aa330000a',
      message: 'Ho',
      sourceType: 'line_webhook',
    });

    const messages = await service.listTicketMessages(ticket.id);
    const refreshedTicket = await service.getTicketById(ticket.id);

    expect(
      messages.map((message) => [message.senderType, message.message]),
    ).toEqual([
      ['user', 'Test'],
      ['admin', 'Hello Beermn,\n\nI am the admin.'],
      ['user', 'Ho'],
    ]);
    expect(refreshedTicket.status).toBe('in_progress');
    expect(refreshedTicket.message).toBe('Ho');
  });

  it('normalizes Botnoi-style ticket user id fields for active handoff checks', async () => {
    const ticketRepository = createTicketRepository();
    const messageRepository = createMessageRepository();
    const service = new HandoffService(
      ticketRepository as never,
      messageRepository as never,
    );

    const ticket = await service.createTicket({
      display_name: 'Beermn',
      line_user_id: 'U305ea69929082c3f63e3de2aa330000a',
      message: 'Need help',
      source_type: 'botnoi',
    });

    await service.updateTicketStatus(ticket.id, { status: 'in_progress' });

    await expect(
      service.hasActiveHumanHandoff('U305ea69929082c3f63e3de2aa330000a'),
    ).resolves.toBe(true);
  });

  it('stores multiple admins taking care of a ticket', async () => {
    const ticketRepository = createTicketRepository();
    const messageRepository = createMessageRepository();
    const service = new HandoffService(
      ticketRepository as never,
      messageRepository as never,
    );

    const ticket = await service.createTicket({
      displayName: 'Beermn',
      lineUserId: 'U305ea69929082c3f63e3de2aa330000a',
      message: 'Need help',
      sourceType: 'liff',
    });

    const assignedTicket = await service.updateTicketStatus(ticket.id, {
      assignedTo: 'May',
    });
    const reassignedTicket = await service.updateTicketStatus(ticket.id, {
      assignedTo: 'Bee',
    });
    const duplicateAssignedTicket = await service.updateTicketStatus(
      ticket.id,
      {
        assignedTo: 'may',
      },
    );

    expect(assignedTicket.assignedTo).toBe('May');
    expect(reassignedTicket.assignedTo).toBe('May, Bee');
    expect(duplicateAssignedTicket.assignedTo).toBe('May, Bee');
    await expect(service.getTicketById(ticket.id)).resolves.toEqual(
      expect.objectContaining({
        assignedTo: 'May, Bee',
        status: 'in_progress',
      }),
    );
  });

  it('does not duplicate the same assignee name', async () => {
    const ticketRepository = createTicketRepository();
    const messageRepository = createMessageRepository();
    const service = new HandoffService(
      ticketRepository as never,
      messageRepository as never,
    );
    const ticket = await service.createTicket({
      message: 'Need help',
    });

    await service.updateTicketStatus(ticket.id, { assignedTo: 'May' });
    const duplicateTicket = await service.updateTicketStatus(ticket.id, {
      assignedTo: 'May',
    });

    expect(duplicateTicket.assignedTo).toBe('May');
  });

  it('deduplicates assignee names case-insensitively', async () => {
    const ticketRepository = createTicketRepository();
    const messageRepository = createMessageRepository();
    const service = new HandoffService(
      ticketRepository as never,
      messageRepository as never,
    );
    const ticket = await service.createTicket({
      message: 'Need help',
    });

    await service.updateTicketStatus(ticket.id, { assignedTo: 'May' });
    const duplicateTicket = await service.updateTicketStatus(ticket.id, {
      assignedTo: 'may',
    });

    expect(duplicateTicket.assignedTo).toBe('May');
  });

  it('keeps existing multi-assignee order when adding a duplicate name', async () => {
    const ticketRepository = createTicketRepository();
    const messageRepository = createMessageRepository();
    const service = new HandoffService(
      ticketRepository as never,
      messageRepository as never,
    );
    const ticket = await service.createTicket({
      message: 'Need help',
    });

    await service.updateTicketStatus(ticket.id, { assignedTo: 'May' });
    await service.updateTicketStatus(ticket.id, { assignedTo: 'Bee' });
    const duplicateTicket = await service.updateTicketStatus(ticket.id, {
      assignedTo: 'Bee',
    });

    expect(duplicateTicket.assignedTo).toBe('May, Bee');
  });

  it('deduplicates comma-separated assignee payloads', async () => {
    const ticketRepository = createTicketRepository();
    const messageRepository = createMessageRepository();
    const service = new HandoffService(
      ticketRepository as never,
      messageRepository as never,
    );
    const ticket = await service.createTicket({
      message: 'Need help',
    });

    await service.updateTicketStatus(ticket.id, { assignedTo: 'May' });
    await service.updateTicketStatus(ticket.id, { assignedTo: 'Bee' });
    const duplicateTicket = await service.updateTicketStatus(ticket.id, {
      assignedTo: 'May, Bee',
    });

    expect(duplicateTicket.assignedTo).toBe('May, Bee');
  });

  it('deduplicates an existing repeated assignee list when the same list is submitted again', async () => {
    const ticketRepository = createTicketRepository();
    const messageRepository = createMessageRepository();
    const service = new HandoffService(
      ticketRepository as never,
      messageRepository as never,
    );
    const ticket = await service.createTicket({
      message: 'Need help',
    });

    await ticketRepository.save({
      id: ticket.id,
      assignedTo: 'ระบบ, Panita Phetchit, beer, ระบบ, Panita Phetchit, beer',
    });
    const duplicateTicket = await service.updateTicketStatus(ticket.id, {
      assignedTo: 'ระบบ, Panita Phetchit, beer, ระบบ, Panita Phetchit, beer',
    });

    expect(duplicateTicket.assignedTo).toBe('ระบบ, Panita Phetchit, beer');
  });

  it('does not duplicate an assignee when the same status change is submitted repeatedly', async () => {
    const ticketRepository = createTicketRepository();
    const messageRepository = createMessageRepository();
    const service = new HandoffService(
      ticketRepository as never,
      messageRepository as never,
    );
    const ticket = await service.createTicket({
      message: 'Need help',
    });

    await service.updateTicketStatus(ticket.id, {
      status: 'in_progress',
      assignedTo: 'May',
    });
    await service.updateTicketStatus(ticket.id, {
      status: 'in_progress',
      assignedTo: 'May',
    });
    const updatedTicket = await service.updateTicketStatus(ticket.id, {
      status: 'in_progress',
      assignedTo: 'May',
    });

    expect(updatedTicket.assignedTo).toBe('May');
  });

  it('sends configured Botnoi intent triggers when a handoff starts and resolves', async () => {
    process.env.BOTNOI_WEBHOOK_URL = 'https://botnoi.example/webhook';
    process.env.BOTNOI_HANDOFF_AGENT_TRIGGER_TEXT = '__handoff_agent__';
    process.env.BOTNOI_HANDOFF_BOT_TRIGGER_TEXT = '__handoff_bot__';
    const fetchMock = jest
      .fn()
      .mockResolvedValue(new Response('', { status: 200 }));
    global.fetch = fetchMock as typeof fetch;
    const ticketRepository = createTicketRepository();
    const messageRepository = createMessageRepository();
    const service = new HandoffService(
      ticketRepository as never,
      messageRepository as never,
    );

    const ticket = await service.createTicket({
      displayName: 'Beermn',
      lineUserId: 'U305ea69929082c3f63e3de2aa330000a',
      message: 'Need help',
      sourceType: 'liff',
    });
    await service.updateTicketStatus(ticket.id, { status: 'resolved' });

    expect(ticket.status).toBe('in_progress');
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      'https://botnoi.example/webhook',
      expect.objectContaining({
        method: 'POST',
      }),
    );
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({
      events: [
        {
          type: 'message',
          source: {
            type: 'user',
            userId: 'U305ea69929082c3f63e3de2aa330000a',
          },
          message: {
            type: 'text',
            text: '__handoff_agent__',
          },
        },
      ],
    });
    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({
      events: [
        expect.objectContaining({
          message: {
            type: 'text',
            text: '__handoff_bot__',
          },
        }),
      ],
    });
  });

  it('keeps Botnoi in agent mode while another active ticket exists', async () => {
    process.env.BOTNOI_WEBHOOK_URL = 'https://botnoi.example/webhook';
    process.env.BOTNOI_HANDOFF_AGENT_TRIGGER_TEXT = '__handoff_agent__';
    process.env.BOTNOI_HANDOFF_BOT_TRIGGER_TEXT = '__handoff_bot__';
    const fetchMock = jest
      .fn()
      .mockResolvedValue(new Response('', { status: 200 }));
    global.fetch = fetchMock as typeof fetch;
    const ticketRepository = createTicketRepository();
    const messageRepository = createMessageRepository();
    const service = new HandoffService(
      ticketRepository as never,
      messageRepository as never,
    );
    const lineUserId = 'U305ea69929082c3f63e3de2aa330000a';

    const firstTicket = await service.createTicket({
      displayName: 'Beermn',
      lineUserId,
      message: 'First issue',
      sourceType: 'liff',
    });
    await service.createTicket({
      displayName: 'Beermn',
      lineUserId,
      message: 'Second issue',
      sourceType: 'liff',
    });

    await service.updateTicketStatus(firstTicket.id, { status: 'resolved' });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(
      fetchMock.mock.calls.map(
        (call) => JSON.parse(call[1].body).events[0].message.text,
      ),
    ).toEqual(['__handoff_agent__', '__handoff_agent__']);
  });

  it('does not append LINE replies when there is no active open ticket for that user', async () => {
    const ticketRepository = createTicketRepository();
    const messageRepository = createMessageRepository();
    const service = new HandoffService(
      ticketRepository as never,
      messageRepository as never,
    );

    const result = await service.receiveUserLineMessage({
      lineUserId: 'U305ea69929082c3f63e3de2aa330000a',
      message: 'Ho',
      sourceType: 'line_webhook',
    });

    expect(result).toBeNull();
  });

  it('does not treat resolved tickets as active handoff sessions', async () => {
    const ticketRepository = createTicketRepository();
    const messageRepository = createMessageRepository();
    const service = new HandoffService(
      ticketRepository as never,
      messageRepository as never,
    );

    const ticket = await service.createTicket({
      displayName: 'Beermn',
      lineUserId: 'U305ea69929082c3f63e3de2aa330000a',
      message: 'Need help',
      sourceType: 'botnoi',
    });

    await service.updateTicketStatus(ticket.id, { status: 'resolved' });

    await expect(
      service.hasActiveHumanHandoff('U305ea69929082c3f63e3de2aa330000a'),
    ).resolves.toBe(false);
  });

  it('treats new and in_progress tickets as active handoff sessions', async () => {
    const ticketRepository = createTicketRepository();
    const messageRepository = createMessageRepository();
    const service = new HandoffService(
      ticketRepository as never,
      messageRepository as never,
    );

    const ticket = await service.createTicket({
      displayName: 'Beermn',
      lineUserId: 'U305ea69929082c3f63e3de2aa330000a',
      message: 'Need help',
      sourceType: 'botnoi',
    });

    await expect(
      service.hasActiveHumanHandoff('U305ea69929082c3f63e3de2aa330000a'),
    ).resolves.toBe(true);

    await service.updateTicketStatus(ticket.id, { status: 'in_progress' });

    await expect(
      service.hasActiveHumanHandoff('U305ea69929082c3f63e3de2aa330000a'),
    ).resolves.toBe(true);
  });

  it('treats a user as active when one of many tickets is open', async () => {
    const ticketRepository = createTicketRepository();
    const messageRepository = createMessageRepository();
    const service = new HandoffService(
      ticketRepository as never,
      messageRepository as never,
    );

    const lineUserId = 'U305ea69929082c3f63e3de2aa330000a';

    const firstTicket = await service.createTicket({
      displayName: 'Beermn',
      lineUserId,
      message: 'Old issue',
      sourceType: 'botnoi',
    });
    const secondTicket = await service.createTicket({
      displayName: 'Beermn',
      lineUserId,
      message: 'Current issue',
      sourceType: 'botnoi',
    });

    await service.updateTicketStatus(firstTicket.id, { status: 'resolved' });
    await service.updateTicketStatus(secondTicket.id, {
      status: 'in_progress',
    });

    await expect(service.hasActiveHumanHandoff(lineUserId)).resolves.toBe(true);
  });

  it('deletes handoff tickets', async () => {
    const ticketRepository = createTicketRepository();
    const messageRepository = createMessageRepository();
    const service = new HandoffService(
      ticketRepository as never,
      messageRepository as never,
    );

    const ticket = await service.createTicket({
      displayName: 'Beermn',
      lineUserId: 'U305ea69929082c3f63e3de2aa330000a',
      message: 'Need help',
      sourceType: 'botnoi',
    });

    await expect(service.deleteTicket(ticket.id)).resolves.toEqual({
      deleted: true,
      id: ticket.id,
    });
    await expect(service.listTickets()).resolves.toEqual([]);
  });
});
