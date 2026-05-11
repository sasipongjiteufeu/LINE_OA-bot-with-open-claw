import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { HandoffMessage } from './entities/handoff-message.entity';
import { HandoffTicket } from './entities/handoff-ticket.entity';

export interface CreateHandoffTicketInput {
  displayName?: string;
  lineUserId?: string;
  pictureUrl?: string;
  message?: string;
  sourceType?: string;
}

export interface UpdateHandoffTicketStatusInput {
  status?: string;
}

export interface ReceiveUserLineMessageInput {
  displayName?: string;
  lineUserId?: string;
  message?: string;
  pictureUrl?: string;
  sourceType?: string;
}

export interface HandoffMessageResponse {
  id: number;
  ticketId: number;
  senderType: string;
  lineUserId: string | null;
  message: string;
  createdAt: string;
}

export interface HandoffTicketResponse {
  id: number;
  displayName: string;
  lineUserId: string | null;
  pictureUrl: string | null;
  message: string;
  sourceType: string;
  status: string;
  createdAt: string;
  updatedAt: string;
}

interface AppendHandoffMessageInput {
  senderType: 'user' | 'admin' | 'system';
  lineUserId?: string | null;
  message?: string;
}

const ALLOWED_STATUSES = new Set(['new', 'in_progress', 'resolved']);

@Injectable()
export class HandoffService {
  constructor(
    @InjectRepository(HandoffTicket)
    private readonly handoffTicketRepository: Repository<HandoffTicket>,
    @InjectRepository(HandoffMessage)
    private readonly handoffMessageRepository: Repository<HandoffMessage>,
  ) {}

  async listTickets(): Promise<HandoffTicketResponse[]> {
    const tickets = await this.handoffTicketRepository.find({
      order: {
        updatedAt: 'DESC',
        id: 'DESC',
      },
    });

    return tickets.map((ticket) => this.toTicketResponse(ticket));
  }

  async getTicketById(id: number): Promise<HandoffTicketResponse> {
    return this.toTicketResponse(await this.getTicketEntityById(id));
  }

  async hasActiveHumanHandoff(lineUserId?: string | null, displayName?: string | null) {
    const normalizedLineUserId = lineUserId?.trim();
    const normalizedDisplayName = displayName?.trim() || '';

    if (!normalizedLineUserId) {
      return false;
    }

    const latestTicket = await this.findLatestTrackedTicketForLineUser(
      normalizedLineUserId,
      normalizedDisplayName,
    );

    return Boolean(latestTicket);
  }

  async listTicketMessages(id: number): Promise<HandoffMessageResponse[]> {
    await this.getTicketEntityById(id);

    const messages = await this.handoffMessageRepository.find({
      where: {
        ticket: {
          id,
        },
      },
      relations: {
        ticket: true,
      },
      order: {
        createdAt: 'ASC',
        id: 'ASC',
      },
    });

    return messages.map((message) => this.toMessageResponse(message));
  }

  async createTicket(input: CreateHandoffTicketInput = {}) {
    const message = input.message?.trim();

    if (!message) {
      throw new BadRequestException('Handoff message is required.');
    }

    const ticket = await this.handoffTicketRepository.save({
      displayName: input.displayName?.trim() || 'LINE User',
      lineUserId: input.lineUserId?.trim() || null,
      pictureUrl: input.pictureUrl?.trim() || null,
      message,
      sourceType: input.sourceType?.trim() || 'liff',
      status: 'new',
    });

    await this.appendMessageToTicket(ticket, {
      senderType: 'user',
      lineUserId: ticket.lineUserId,
      message,
    });

    return this.getTicketById(ticket.id);
  }

  async updateTicketStatus(id: number, input: UpdateHandoffTicketStatusInput = {}) {
    const status = input.status?.trim().toLowerCase();

    if (!status || !ALLOWED_STATUSES.has(status)) {
      throw new BadRequestException('Status must be new, in_progress, or resolved.');
    }

    const ticket = await this.getTicketEntityById(id);
    ticket.status = status;

    const savedTicket = await this.handoffTicketRepository.save(ticket);
    return this.toTicketResponse(savedTicket);
  }

  async addAdminReply(id: number, rawMessage?: string) {
    const ticket = await this.getTicketEntityById(id);
    const message = rawMessage?.trim();

    if (!message) {
      throw new BadRequestException('Reply message is required.');
    }

    if (!ticket.lineUserId) {
      throw new BadRequestException('This ticket does not include a LINE user ID.');
    }

    if (ticket.status === 'new') {
      ticket.status = 'in_progress';
      await this.handoffTicketRepository.save(ticket);
    }

    return this.appendMessageToTicket(ticket, {
      senderType: 'admin',
      lineUserId: ticket.lineUserId,
      message,
    });
  }

  async receiveUserLineMessage(input: ReceiveUserLineMessageInput = {}) {
    const lineUserId = input.lineUserId?.trim();
    const message = input.message?.trim();

    if (!lineUserId || !message) {
      return null;
    }

    const openTicket = await this.findLatestTrackedTicketForLineUser(
      lineUserId,
      input.displayName?.trim(),
    );

    if (!openTicket) {
      return this.createTicket({
        displayName: input.displayName?.trim() || lineUserId,
        lineUserId,
        pictureUrl: input.pictureUrl?.trim() || '',
        message,
        sourceType: input.sourceType?.trim() || 'line_webhook',
      });
    }

    let shouldSaveTicket = false;

    if (input.displayName?.trim() && openTicket.displayName !== input.displayName.trim()) {
      openTicket.displayName = input.displayName.trim();
      shouldSaveTicket = true;
    }

    if (input.pictureUrl?.trim() && openTicket.pictureUrl !== input.pictureUrl.trim()) {
      openTicket.pictureUrl = input.pictureUrl.trim();
      shouldSaveTicket = true;
    }

    if (openTicket.lineUserId !== lineUserId) {
      openTicket.lineUserId = lineUserId;
      shouldSaveTicket = true;
    }

    if (openTicket.status === 'resolved') {
      openTicket.status = 'in_progress';
      shouldSaveTicket = true;
    }

    if (shouldSaveTicket) {
      await this.handoffTicketRepository.save(openTicket);
    }

    await this.appendMessageToTicket(openTicket, {
      senderType: 'user',
      lineUserId,
      message,
    });

    return this.getTicketById(openTicket.id);
  }

  private async appendMessageToTicket(
    ticket: HandoffTicket,
    input: AppendHandoffMessageInput,
  ): Promise<HandoffMessageResponse> {
    const message = input.message?.trim();

    if (!message) {
      throw new BadRequestException('Message is required.');
    }

    const savedMessage = await this.handoffMessageRepository.save({
      ticket,
      senderType: input.senderType,
      lineUserId: input.lineUserId?.trim() || null,
      message,
    });

    // Touch the ticket so it moves to the top of the inbox when a new message arrives.
    await this.handoffTicketRepository.save({
      ...ticket,
      updatedAt: new Date(),
    });

    return this.toMessageResponse({
      ...savedMessage,
      ticket,
    });
  }

  private async getTicketEntityById(id: number) {
    const ticket = await this.handoffTicketRepository.findOneBy({ id });

    if (!ticket) {
      throw new NotFoundException(`Handoff ticket ${id} not found.`);
    }

    return ticket;
  }

  private async findLatestTrackedTicketForLineUser(lineUserId: string, displayName = '') {
    const directMatch = await this.handoffTicketRepository
      .createQueryBuilder('ticket')
      .where('ticket.lineUserId = :lineUserId', { lineUserId })
      .andWhere('ticket.status != :resolvedStatus', { resolvedStatus: 'resolved' })
      .orderBy('ticket.updatedAt', 'DESC')
      .addOrderBy('ticket.id', 'DESC')
      .getOne();

    if (directMatch) {
      return directMatch;
    }

    const normalizedDisplayName = displayName.trim();

    if (normalizedDisplayName) {
      const displayNameMatches = await this.handoffTicketRepository
        .createQueryBuilder('ticket')
        .where('ticket.displayName = :displayName', {
          displayName: normalizedDisplayName,
        })
        .andWhere('ticket.status != :resolvedStatus', { resolvedStatus: 'resolved' })
        .andWhere('ticket.updatedAt >= :cutoff', {
          cutoff: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000),
        })
        .orderBy('ticket.updatedAt', 'DESC')
        .addOrderBy('ticket.id', 'DESC')
        .take(2)
        .getMany();

      if (displayNameMatches.length === 1) {
        displayNameMatches[0].lineUserId = lineUserId;
        return this.handoffTicketRepository.save(displayNameMatches[0]);
      }
    }

    const recentTickets = await this.handoffTicketRepository
      .createQueryBuilder('ticket')
      .where('ticket.updatedAt >= :cutoff', {
        cutoff: new Date(Date.now() - 24 * 60 * 60 * 1000),
      })
      .andWhere('ticket.status != :resolvedStatus', { resolvedStatus: 'resolved' })
      .orderBy('ticket.updatedAt', 'DESC')
      .addOrderBy('ticket.id', 'DESC')
      .take(2)
      .getMany();

    if (recentTickets.length !== 1) {
      return null;
    }

    recentTickets[0].lineUserId = lineUserId;
    return this.handoffTicketRepository.save(recentTickets[0]);
  }

  private toTicketResponse(ticket: HandoffTicket): HandoffTicketResponse {
    return {
      id: ticket.id,
      displayName: ticket.displayName,
      lineUserId: ticket.lineUserId,
      pictureUrl: ticket.pictureUrl,
      message: ticket.message,
      sourceType: ticket.sourceType,
      status: ticket.status,
      createdAt: ticket.createdAt.toISOString(),
      updatedAt: ticket.updatedAt.toISOString(),
    };
  }

  private toMessageResponse(message: HandoffMessage): HandoffMessageResponse {
    return {
      id: message.id,
      ticketId: message.ticket.id,
      senderType: message.senderType,
      lineUserId: message.lineUserId,
      message: message.message,
      createdAt: message.createdAt.toISOString(),
    };
  }
}
