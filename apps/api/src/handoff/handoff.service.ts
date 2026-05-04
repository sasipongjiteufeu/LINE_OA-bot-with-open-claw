import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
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

const ALLOWED_STATUSES = new Set(['new', 'in_progress', 'resolved']);

@Injectable()
export class HandoffService {
  constructor(
    @InjectRepository(HandoffTicket)
    private readonly handoffTicketRepository: Repository<HandoffTicket>,
  ) {}

  async listTickets() {
    const tickets = await this.handoffTicketRepository.find({
      order: {
        createdAt: 'DESC',
        id: 'DESC',
      },
    });

    return tickets.map((ticket) => this.toTicketResponse(ticket));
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

    return this.toTicketResponse(ticket);
  }

  async updateTicketStatus(id: number, input: UpdateHandoffTicketStatusInput = {}) {
    const status = input.status?.trim().toLowerCase();

    if (!status || !ALLOWED_STATUSES.has(status)) {
      throw new BadRequestException('Status must be new, in_progress, or resolved.');
    }

    const ticket = await this.handoffTicketRepository.findOneBy({ id });

    if (!ticket) {
      throw new NotFoundException(`Handoff ticket ${id} not found.`);
    }

    ticket.status = status;

    const savedTicket = await this.handoffTicketRepository.save(ticket);
    return this.toTicketResponse(savedTicket);
  }

  private toTicketResponse(ticket: HandoffTicket) {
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
}
