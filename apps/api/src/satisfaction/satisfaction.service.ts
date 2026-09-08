import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Between, LessThanOrEqual, MoreThanOrEqual, Repository } from 'typeorm';
import { HandoffMessage } from '../handoff/entities/handoff-message.entity';
import { HandoffTicket } from '../handoff/entities/handoff-ticket.entity';
import { Login } from '../login/entities/login.entity';
import { SatisfactionFeedback } from './entities/satisfaction-feedback.entity';

export interface CreateSatisfactionFeedbackInput {
  clientKey?: string;
  rating?: number;
  reference?: string;
  comment?: string;
  sourceType?: string;
  staffId?: string;
}

export interface SubmitSatisfactionVoteInput {
  rating?: number;
  score?: number;
  comment?: string;
  staffId?: string;
}

export interface SatisfactionStaffResponse {
  id: string;
  name: string;
}

export interface SatisfactionVoteResponse {
  ticketId: number;
  providerNames: string;
  submitted: boolean;
  expired: boolean;
}

export interface SatisfactionFeedbackResponse {
  id: number;
  rating: number;
  reference: string | null;
  staffId: string | null;
  staffName: string | null;
  comment: string | null;
  sourceType: string;
  createdAt: string;
}

export interface SatisfactionReportResponse {
  total: number;
  ticketCount: number;
  senderIdCount: number;
  messageCount: number;
  newUserCount: number;
  averageRating: number;
  positive: number;
  negative: number;
  distribution: Record<number, number>;
  recentFeedback: SatisfactionFeedbackResponse[];
  feedback: SatisfactionFeedbackResponse[];
  tickets: HandoffTicketReportResponse[];
  messages: HandoffMessageReportResponse[];
  messageTypes: Record<string, number>;
  ticketStatuses: Record<string, number>;
  filters: {
    from: string | null;
    to: string | null;
  };
}

export interface SatisfactionReportFilterInput {
  from?: string;
  to?: string;
}

export interface HandoffTicketReportResponse {
  id: number;
  displayName: string;
  lineUserId: string | null;
  message: string;
  sourceType: string;
  status: string;
  assignedTo: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface HandoffMessageReportResponse {
  id: number;
  ticketId: number | null;
  senderType: string;
  lineUserId: string | null;
  message: string;
  createdAt: string;
}

interface ParsedReportDateRange {
  operator: ReturnType<SatisfactionService['buildDateOperator']> | null;
  from: Date | null;
  to: Date | null;
}

const MAX_COMMENT_LENGTH = 1000;
const PUBLIC_FEEDBACK_THROTTLE_MS = 1000;

@Injectable()
export class SatisfactionService {
  private readonly publicFeedbackAttempts = new Map<string, number>();

  constructor(
    @InjectRepository(SatisfactionFeedback)
    private readonly satisfactionFeedbackRepository: Repository<SatisfactionFeedback>,
    @InjectRepository(HandoffTicket)
    private readonly handoffTicketRepository: Repository<HandoffTicket>,
    @InjectRepository(HandoffMessage)
    private readonly handoffMessageRepository: Repository<HandoffMessage>,
    @InjectRepository(Login)
    private readonly loginRepository: Repository<Login>,
  ) {}

  async getStaff(): Promise<SatisfactionStaffResponse[]> {
    const users = await this.loginRepository.find({
      select: { id: true, name: true },
      order: { name: 'ASC' },
    });

    return users
      .flatMap((user) => {
        const name = this.getEligibleStaffName(user.name);

        return name ? [{ id: user.id, name }] : [];
      })
      .sort((first, second) =>
        first.name.localeCompare(second.name, 'th') ||
        first.id.localeCompare(second.id),
      );
  }

  async createFeedback(input: CreateSatisfactionFeedbackInput = {}) {
    const rating = Number(input.rating);

    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      throw new BadRequestException('Rating must be an integer from 1 to 5.');
    }

    const comment = input.comment?.trim() || '';
    const sourceType = input.sourceType?.trim() || 'public_link';

    if (comment.length > MAX_COMMENT_LENGTH) {
      throw new BadRequestException(
        `Comment must be ${MAX_COMMENT_LENGTH} characters or fewer.`,
      );
    }

    const staff = await this.resolveSelectedStaff(input.staffId);

    this.enforcePublicFeedbackThrottle(
      sourceType,
      input.clientKey?.trim() || 'anonymous',
    );

    const savedFeedback = await this.satisfactionFeedbackRepository.save({
      rating,
      reference: input.reference?.trim() || null,
      comment: comment || null,
      sourceType,
      ...staff,
    });

    return this.toFeedbackResponse(savedFeedback);
  }

  private enforcePublicFeedbackThrottle(
    sourceType: string,
    clientKey: string,
  ) {
    if (sourceType !== 'public_link') {
      return;
    }

    const key = `${sourceType}:${clientKey}`;
    const now = Date.now();
    const lastAttemptAt = this.publicFeedbackAttempts.get(key) || 0;

    if (now - lastAttemptAt < PUBLIC_FEEDBACK_THROTTLE_MS) {
      throw new BadRequestException(
        'Please wait a moment before submitting another evaluation.',
      );
    }

    this.publicFeedbackAttempts.set(key, now);
  }

  async getVoteByToken(token: string): Promise<SatisfactionVoteResponse> {
    const ticket = await this.getTicketBySatisfactionToken(token);

    return {
      ticketId: ticket.id,
      providerNames: this.formatProviderNames(ticket.assignedTo),
      submitted: Boolean(ticket.satisfactionSubmittedAt),
      expired: false,
    };
  }

  async submitVoteByToken(
    token: string,
    input: SubmitSatisfactionVoteInput = {},
  ) {
    const ticket = await this.getTicketBySatisfactionToken(token);

    if (ticket.satisfactionSubmittedAt) {
      throw new BadRequestException('รายการนี้ได้รับการประเมินแล้ว');
    }

    const rating = Number(input.rating ?? input.score);

    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      throw new BadRequestException('Rating must be an integer from 1 to 5.');
    }

    const staff = await this.resolveSelectedStaff(input.staffId);
    const reference = this.getTicketFeedbackReference(ticket);
    const existingFeedback = await this.satisfactionFeedbackRepository.find({
      where: {
        reference,
      },
      take: 1,
    });

    if (existingFeedback.length) {
      ticket.satisfactionSubmittedAt = new Date();
      await this.handoffTicketRepository.save(ticket);
      throw new BadRequestException('รายการนี้ได้รับการประเมินแล้ว');
    }

    const savedFeedback = await this.satisfactionFeedbackRepository.save({
      rating,
      reference,
      comment: input.comment?.trim() || null,
      sourceType: 'ticket_survey',
      ...staff,
    });

    ticket.satisfactionSubmittedAt = new Date();
    await this.handoffTicketRepository.save(ticket);

    return {
      feedback: this.toFeedbackResponse(savedFeedback),
      ticketId: ticket.id,
      submitted: true,
    };
  }

  async getReport(
    filters: SatisfactionReportFilterInput = {},
  ): Promise<SatisfactionReportResponse> {
    const dateRange = this.parseDateRange(filters);
    const [feedback, tickets, messages, allTickets] = await Promise.all([
      this.satisfactionFeedbackRepository.find({
        where: dateRange.operator
          ? {
              createdAt: dateRange.operator,
            }
          : undefined,
        order: {
          createdAt: 'DESC',
          id: 'DESC',
        },
      }),
      this.handoffTicketRepository.find({
        where: dateRange.operator
          ? {
              createdAt: dateRange.operator,
            }
          : undefined,
        order: {
          createdAt: 'DESC',
          id: 'DESC',
        },
      }),
      this.handoffMessageRepository.find({
        where: dateRange.operator
          ? {
              createdAt: dateRange.operator,
            }
          : undefined,
        relations: {
          ticket: true,
        },
        order: {
          createdAt: 'DESC',
          id: 'DESC',
        },
      }),
      this.handoffTicketRepository.find({
        order: {
          createdAt: 'ASC',
          id: 'ASC',
        },
      }),
    ]);

    const distribution = {
      1: 0,
      2: 0,
      3: 0,
      4: 0,
      5: 0,
    };

    let ratingTotal = 0;
    let positive = 0;
    let negative = 0;
    const uniqueReferences = new Set<string>();
    const uniqueLineUsers = new Set<string>();
    const ticketStatuses: Record<string, number> = {
      new: 0,
      in_progress: 0,
      resolved: 0,
    };
    const messageTypes: Record<string, number> = {
      user: 0,
      admin: 0,
      system: 0,
    };

    feedback.forEach((item) => {
      const rating = Number(item.rating);

      if (rating >= 1 && rating <= 5) {
        distribution[rating] += 1;
      }

      ratingTotal += rating;

      if (item.reference) {
        uniqueReferences.add(item.reference);
      }

      if (item.rating >= 4) {
        positive += 1;
      } else if (item.rating <= 2) {
        negative += 1;
      }
    });

    tickets.forEach((ticket) => {
      const status = ticket.status || 'unknown';
      ticketStatuses[status] = (ticketStatuses[status] || 0) + 1;

      if (ticket.lineUserId) {
        uniqueLineUsers.add(ticket.lineUserId);
      }
    });

    messages.forEach((message) => {
      const senderType = message.senderType || 'unknown';
      messageTypes[senderType] = (messageTypes[senderType] || 0) + 1;

      if (message.lineUserId) {
        uniqueLineUsers.add(message.lineUserId);
      }
    });

    const newUserCount = this.countNewUsersInRange(allTickets, dateRange);
    const mappedFeedback = feedback.map((item) =>
      this.toFeedbackResponse(item),
    );

    return {
      total: feedback.length,
      ticketCount: uniqueReferences.size,
      senderIdCount: uniqueLineUsers.size || uniqueReferences.size,
      messageCount: messages.length,
      newUserCount,
      averageRating: feedback.length
        ? Number((ratingTotal / feedback.length).toFixed(2))
        : 0,
      positive,
      negative,
      distribution,
      recentFeedback: mappedFeedback.slice(0, 20),
      feedback: mappedFeedback,
      tickets: tickets.map((ticket) => this.toTicketReportResponse(ticket)),
      messages: messages.map((message) =>
        this.toMessageReportResponse(message),
      ),
      messageTypes,
      ticketStatuses,
      filters: {
        from: filters.from?.trim() || null,
        to: filters.to?.trim() || null,
      },
    };
  }

  private parseDateRange(
    filters: SatisfactionReportFilterInput,
  ): ParsedReportDateRange {
    const from = this.parseDate(filters.from, 'from');
    const to = this.parseDate(filters.to, 'to');

    if (from && to && from > to) {
      throw new BadRequestException(
        'From date must be before or equal to to date.',
      );
    }

    return {
      operator: this.buildDateOperator(from, to),
      from,
      to,
    };
  }

  private buildDateOperator(from: Date | null, to: Date | null) {
    if (from && to) {
      return Between(from, to);
    }

    if (from) {
      return MoreThanOrEqual(from);
    }

    if (to) {
      return LessThanOrEqual(to);
    }

    return null;
  }

  private countNewUsersInRange(
    tickets: HandoffTicket[],
    dateRange: ParsedReportDateRange,
  ) {
    const firstTicketByLineUser = new Map<string, HandoffTicket>();

    tickets.forEach((ticket) => {
      if (!ticket.lineUserId) {
        return;
      }

      if (!firstTicketByLineUser.has(ticket.lineUserId)) {
        firstTicketByLineUser.set(ticket.lineUserId, ticket);
      }
    });

    return Array.from(firstTicketByLineUser.values()).filter((ticket) => {
      if (!dateRange.from && !dateRange.to) {
        return true;
      }

      return this.isDateInRange(ticket.createdAt, dateRange);
    }).length;
  }

  private isDateInRange(date: Date, dateRange: ParsedReportDateRange) {
    if (dateRange.from && date < dateRange.from) {
      return false;
    }

    if (dateRange.to && date > dateRange.to) {
      return false;
    }

    return true;
  }

  private parseDate(value: string | undefined, boundary: 'from' | 'to') {
    const normalizedValue = value?.trim();

    if (!normalizedValue) {
      return null;
    }

    const date = new Date(
      boundary === 'to'
        ? `${normalizedValue}T23:59:59.999Z`
        : `${normalizedValue}T00:00:00.000Z`,
    );

    if (Number.isNaN(date.getTime())) {
      throw new BadRequestException(`${boundary} must be a valid date.`);
    }

    return date;
  }

  private toFeedbackResponse(
    feedback: SatisfactionFeedback,
  ): SatisfactionFeedbackResponse {
    return {
      id: feedback.id,
      rating: feedback.rating,
      reference: feedback.reference,
      staffId: feedback.staffId ?? null,
      staffName: feedback.staffName ?? null,
      comment: feedback.comment,
      sourceType: feedback.sourceType,
      createdAt: feedback.createdAt.toISOString(),
    };
  }

  private getEligibleStaffName(value: unknown) {
    if (typeof value !== 'string') {
      return null;
    }

    const name = value.trim();

    return name && !['system', 'ระบบ'].includes(name.toLocaleLowerCase())
      ? name
      : null;
  }

  private async resolveSelectedStaff(staffId: unknown) {
    if (staffId === undefined) {
      return { staffId: null, staffName: null };
    }

    if (typeof staffId !== 'string' || !staffId.trim()) {
      throw new BadRequestException('กรุณาเลือกเจ้าหน้าที่ที่ต้องการประเมิน');
    }

    const user = await this.loginRepository.findOne({
      select: { id: true, name: true },
      where: { id: staffId.trim() },
    });
    const name = this.getEligibleStaffName(user?.name);

    if (!user || !name) {
      throw new BadRequestException('ไม่พบเจ้าหน้าที่ที่เลือก กรุณาเลือกเจ้าหน้าที่อีกครั้ง');
    }

    return { staffId: user.id, staffName: name };
  }

  private async getTicketBySatisfactionToken(token: string) {
    const normalizedToken = token?.trim();

    if (!normalizedToken) {
      throw new BadRequestException('ลิงก์ประเมินไม่ถูกต้อง');
    }

    const ticket = await this.handoffTicketRepository.findOneBy({
      satisfactionToken: normalizedToken,
    });

    if (!ticket) {
      throw new NotFoundException('ลิงก์ประเมินไม่ถูกต้อง');
    }

    return ticket;
  }

  private getTicketFeedbackReference(ticket: HandoffTicket) {
    return `ticket-${ticket.id}`;
  }

  private toTicketReportResponse(
    ticket: HandoffTicket,
  ): HandoffTicketReportResponse {
    return {
      id: ticket.id,
      displayName: ticket.displayName,
      lineUserId: ticket.lineUserId,
      message: ticket.message,
      sourceType: ticket.sourceType,
      status: ticket.status,
      assignedTo: this.normalizeAssigneeList(ticket.assignedTo),
      createdAt: ticket.createdAt.toISOString(),
      updatedAt: ticket.updatedAt.toISOString(),
    };
  }

  private toMessageReportResponse(
    message: HandoffMessage,
  ): HandoffMessageReportResponse {
    return {
      id: message.id,
      ticketId: message.ticket?.id || null,
      senderType: message.senderType,
      lineUserId: message.lineUserId,
      message: message.message,
      createdAt: message.createdAt.toISOString(),
    };
  }

  private getAssigneeNames(value?: string | null) {
    return String(value || '')
      .split(',')
      .map((name) => name.trim())
      .filter(Boolean);
  }

  private normalizeAssigneeList(value?: string | null) {
    const uniqueNames = new Map<string, string>();

    for (const name of this.getAssigneeNames(value)) {
      const key = name.toLocaleLowerCase();

      if (!uniqueNames.has(key)) {
        uniqueNames.set(key, name);
      }
    }

    const names = Array.from(uniqueNames.values());

    return names.length ? names.join(', ') : null;
  }

  private formatProviderNames(value?: string | null) {
    const names = this.getAssigneeNames(this.normalizeAssigneeList(value));
    const systemNames = new Set(['ระบบ', 'system']);
    const realNames = names.filter(
      (name) => !systemNames.has(name.toLocaleLowerCase()),
    );
    const displayNames = realNames.length ? realNames : names;

    return displayNames.length
      ? displayNames.join(', ')
      : 'เจ้าหน้าที่ผู้ดูแลระบบ';
  }
}
