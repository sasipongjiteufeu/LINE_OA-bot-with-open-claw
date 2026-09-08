import {
  BadRequestException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  Between,
  FindOperator,
  In,
  LessThanOrEqual,
  MoreThanOrEqual,
  Repository,
} from 'typeorm';
import { HandoffMessage } from '../handoff/entities/handoff-message.entity';
import { HandoffTicket } from '../handoff/entities/handoff-ticket.entity';
import { LoginService, PublicLoginUser } from '../login/login.service';
import { SatisfactionFeedback } from '../satisfaction/entities/satisfaction-feedback.entity';

export interface LineReportRequestInput {
  endDate?: string;
  exportAll?: boolean | string;
  page?: number | string;
  pageSize?: number | string;
  startDate?: string;
}

type LineReportType = 'MY_REPORT' | 'ALL_REPORT';

interface ParsedDateRange {
  operator: FindOperator<Date> | null;
  start: Date | null;
  end: Date | null;
}

export interface SatisfactionDetail {
  score: number | null;
  level: string;
  comment: string;
  evaluatedAt: string | null;
  staffName: string | null;
}

@Injectable()
export class LineReportsService {
  constructor(
    @InjectRepository(HandoffTicket)
    private readonly handoffTicketRepository: Repository<HandoffTicket>,
    @InjectRepository(HandoffMessage)
    private readonly handoffMessageRepository: Repository<HandoffMessage>,
    @InjectRepository(SatisfactionFeedback)
    private readonly satisfactionFeedbackRepository: Repository<SatisfactionFeedback>,
    private readonly loginService: LoginService,
  ) {}

  async getMyReport(currentUserId: string, input: LineReportRequestInput = {}) {
    const currentUser = await this.getCurrentUser(currentUserId);
    const dateRange = this.parseDateRange(input);
    const ownerNames = this.getUserReportKeys(currentUser);
    const allTickets = await this.handoffTicketRepository.find({
      where: dateRange.operator ? { createdAt: dateRange.operator } : undefined,
      order: { createdAt: 'DESC', id: 'DESC' },
    });
    const tickets = allTickets.filter((ticket) =>
      this.ticketBelongsToUser(ticket, ownerNames),
    );
    const ticketIds = tickets.map((ticket) => ticket.id);
    const [messages, allFeedback] = await Promise.all([
      ticketIds.length
        ? this.handoffMessageRepository.find({
            where: {
              ...(dateRange.operator ? { createdAt: dateRange.operator } : {}),
              ticket: { id: In(ticketIds) },
            },
            relations: { ticket: true },
            order: { createdAt: 'DESC', id: 'DESC' },
          })
        : [],
      this.satisfactionFeedbackRepository.find({
        where: dateRange.operator ? { createdAt: dateRange.operator } : undefined,
        order: { createdAt: 'DESC', id: 'DESC' },
      }),
    ]);
    const feedback = this.filterFeedbackForUser(allFeedback, tickets, currentUser);

    return this.buildReport('MY_REPORT', currentUser, currentUser, input, dateRange, {
      feedback,
      messages,
      tickets,
    });
  }

  async getAllReport(currentUserId: string, input: LineReportRequestInput = {}) {
    const currentUser = await this.getCurrentUser(currentUserId);

    const dateRange = this.parseDateRange(input);
    const [tickets, messages, feedback] = await Promise.all([
      this.handoffTicketRepository.find({
        where: dateRange.operator ? { createdAt: dateRange.operator } : undefined,
        order: { createdAt: 'DESC', id: 'DESC' },
      }),
      this.handoffMessageRepository.find({
        where: dateRange.operator ? { createdAt: dateRange.operator } : undefined,
        relations: { ticket: true },
        order: { createdAt: 'DESC', id: 'DESC' },
      }),
      this.satisfactionFeedbackRepository.find({
        where: dateRange.operator ? { createdAt: dateRange.operator } : undefined,
        order: { createdAt: 'DESC', id: 'DESC' },
      }),
    ]);

    return this.buildReport('ALL_REPORT', currentUser, null, input, dateRange, {
      feedback,
      messages,
      tickets,
    });
  }

  private async getCurrentUser(currentUserId: string) {
    const currentUser = await this.loginService.findPublicById(currentUserId);

    if (!currentUser) {
      throw new UnauthorizedException('กรุณาเข้าสู่ระบบก่อนดูรายงาน');
    }

    return currentUser;
  }

  private buildReport(
    reportType: LineReportType,
    generatedBy: PublicLoginUser,
    reportOwner: PublicLoginUser | null,
    input: LineReportRequestInput,
    dateRange: ParsedDateRange,
    data: {
      feedback: SatisfactionFeedback[];
      messages: HandoffMessage[];
      tickets: HandoffTicket[];
    },
  ) {
    const details = this.buildDetails(data);
    const pagination = this.parsePagination(input, details.length);
    const pagedDetails = pagination.exportAll
      ? details
      : details.slice(pagination.offset, pagination.offset + pagination.pageSize);
    const uniqueUsers = new Set<string>();

    data.tickets.forEach((ticket) => {
      if (ticket.lineUserId) uniqueUsers.add(ticket.lineUserId);
    });
    data.messages.forEach((message) => {
      if (message.lineUserId) uniqueUsers.add(message.lineUserId);
    });
    data.feedback.forEach((feedback) => {
      if (feedback.reference) uniqueUsers.add(feedback.reference);
    });

    return {
      reportType,
      generatedBy: this.toReportUser(generatedBy),
      reportOwner: reportOwner
        ? this.toReportUser(reportOwner)
        : {
            id: 'all',
            name: 'ทั้งหมด',
          },
      dateRange: {
        startDate: input.startDate?.trim() || null,
        endDate: input.endDate?.trim() || null,
      },
      generatedAt: new Date().toISOString(),
      summary: {
        totalItems: data.tickets.length + data.messages.length + data.feedback.length,
        totalUsers: uniqueUsers.size,
        totalMessages: data.messages.length,
        totalActions: data.messages.filter((message) => message.senderType !== 'user').length,
        totalResolved: data.tickets.filter((ticket) => ticket.status === 'resolved').length,
        totalPending: data.tickets.filter((ticket) => ticket.status !== 'resolved').length,
        satisfaction: this.buildSatisfactionSummary(data.tickets, data.feedback),
      },
      details: pagedDetails,
      pagination: {
        exportAll: pagination.exportAll,
        page: pagination.page,
        pageSize: pagination.pageSize,
        total: details.length,
        totalPages: pagination.exportAll
          ? 1
          : Math.max(1, Math.ceil(details.length / pagination.pageSize)),
      },
      meta: {
        dateRangeStart: dateRange.start?.toISOString() || null,
        dateRangeEnd: dateRange.end?.toISOString() || null,
      },
    };
  }

  private buildDetails(data: {
    feedback: SatisfactionFeedback[];
    messages: HandoffMessage[];
    tickets: HandoffTicket[];
  }) {
    const feedbackLookup = this.buildFeedbackLookup(data.feedback);
    const ticketLookup = this.buildTicketLookup(data.tickets);

    return [
      ...data.tickets.map((ticket) => {
        const satisfaction = this.toSatisfactionDetail(
          this.findFeedbackForTicket(ticket, feedbackLookup),
        );

        return {
          id: `ticket-${ticket.id}`,
          itemType: 'ticket',
          itemTypeLabel: 'รายการรับเรื่อง',
          referenceId: ticket.id,
          lineUserId: ticket.lineUserId,
          displayName: ticket.displayName,
          assignedTo: this.normalizeAssigneeList(ticket.assignedTo),
          status: ticket.status,
          sourceType: ticket.sourceType,
          message: ticket.message,
          satisfaction,
          createdAt: ticket.createdAt.toISOString(),
          updatedAt: ticket.updatedAt.toISOString(),
        };
      }),
      ...data.messages.map((message) => {
        const satisfaction = this.toSatisfactionDetail(
          message.ticket
            ? this.findFeedbackForTicket(message.ticket, feedbackLookup)
            : this.findFeedbackByReference(message.lineUserId, feedbackLookup),
        );

        return {
          id: `message-${message.id}`,
          itemType: 'message',
          itemTypeLabel:
            message.senderType === 'admin'
              ? 'ข้อความตอบกลับเจ้าหน้าที่'
              : 'ข้อความ',
          referenceId: message.ticket?.id || null,
          lineUserId: message.lineUserId,
          displayName: message.ticket?.displayName || null,
          assignedTo: this.normalizeAssigneeList(message.ticket?.assignedTo),
          status: message.senderType,
          sourceType: 'handoff_message',
          message: message.message,
          satisfaction,
          createdAt: message.createdAt.toISOString(),
          updatedAt: message.createdAt.toISOString(),
        };
      }),
      ...data.feedback.map((feedback) => {
        const linkedTicket = this.findTicketForFeedback(feedback, ticketLookup);
        const isTicketSurvey = Boolean(linkedTicket) || feedback.sourceType === 'ticket_survey';

        return {
          id: `feedback-${feedback.id}`,
          itemType: 'feedback',
          itemTypeLabel: isTicketSurvey
            ? 'คะแนนความพึงพอใจ'
            : 'แบบประเมินสาธารณะ',
          referenceId: feedback.reference,
          lineUserId: feedback.reference,
          displayName: linkedTicket?.displayName || null,
          assignedTo:
            feedback.staffName?.trim() ||
            this.normalizeAssigneeList(linkedTicket?.assignedTo),
          status: `${feedback.rating}/5`,
          sourceType: isTicketSurvey
            ? feedback.sourceType
            : 'แบบประเมินสาธารณะ',
          message: feedback.comment || `ให้คะแนน ${feedback.rating}/5`,
          satisfaction: this.toSatisfactionDetail(feedback),
          createdAt: feedback.createdAt.toISOString(),
          updatedAt: feedback.createdAt.toISOString(),
        };
      }),
    ].sort(
      (left, right) =>
        new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime(),
    );
  }

  private buildSatisfactionSummary(
    tickets: HandoffTicket[],
    feedback: SatisfactionFeedback[],
  ) {
    const levels = {
      verySatisfied: 0,
      satisfied: 0,
      neutral: 0,
      unsatisfied: 0,
      veryUnsatisfied: 0,
    };
    let totalScore = 0;

    feedback.forEach((item) => {
      const rating = Number(item.rating);
      const levelKey = this.getRatingLevelKey(rating);

      if (levelKey) {
        levels[levelKey] += 1;
      }

      if (rating >= 1 && rating <= 5) {
        totalScore += rating;
      }
    });

    const mostCommonLevel = Object.entries(levels).reduce(
      (current, next) => (next[1] > current[1] ? next : current),
      ['', 0] as [string, number],
    );
    const evaluatedTicketKeys = new Set(
      feedback
        .map((item) => this.normalizeReferenceKey(item.reference))
        .filter(Boolean),
    );
    const pendingEvaluation = tickets.filter(
      (ticket) =>
        !this.getTicketReferenceKeys(ticket).some((key) =>
          evaluatedTicketKeys.has(key),
        ),
    ).length;

    return {
      totalResponses: feedback.length,
      averageScore: feedback.length
        ? Number((totalScore / feedback.length).toFixed(2))
        : 0,
      mostCommonLevel: mostCommonLevel[1]
        ? this.getRatingLevelLabelFromKey(mostCommonLevel[0])
        : '',
      pendingEvaluation,
      levels,
    };
  }

  private filterFeedbackForUser(
    feedback: SatisfactionFeedback[],
    tickets: HandoffTicket[],
    currentUser: PublicLoginUser,
  ) {
    const ticketKeys = new Set(
      tickets.flatMap((ticket) => this.getTicketReferenceKeys(ticket)),
    );
    const currentUserName = this.normalizeMatchKey(
      currentUser.name || currentUser.username,
    );

    return feedback.filter((item) => {
      const staffId = item.staffId?.trim();
      if (staffId) return staffId === currentUser.id;

      const staffName = this.normalizeMatchKey(item.staffName);
      if (staffName) return staffName === currentUserName;

      const referenceKey = this.normalizeReferenceKey(item.reference);
      return referenceKey ? ticketKeys.has(referenceKey) : false;
    });
  }

  private buildFeedbackLookup(feedback: SatisfactionFeedback[]) {
    const lookup = new Map<string, SatisfactionFeedback[]>();

    feedback.forEach((item) => {
      const referenceKey = this.normalizeReferenceKey(item.reference);
      if (!referenceKey) return;

      const items = lookup.get(referenceKey) || [];
      items.push(item);
      lookup.set(referenceKey, items);
    });

    lookup.forEach((items) => {
      items.sort(
        (left, right) =>
          right.createdAt.getTime() - left.createdAt.getTime() ||
          right.id - left.id,
      );
    });

    return lookup;
  }

  private buildTicketLookup(tickets: HandoffTicket[]) {
    const lookup = new Map<string, HandoffTicket>();

    tickets.forEach((ticket) => {
      this.getTicketReferenceKeys(ticket).forEach((key) => {
        if (!lookup.has(key)) {
          lookup.set(key, ticket);
        }
      });
    });

    return lookup;
  }

  private findFeedbackForTicket(
    ticket: HandoffTicket,
    lookup: Map<string, SatisfactionFeedback[]>,
  ) {
    for (const key of this.getTicketReferenceKeys(ticket)) {
      const item = lookup.get(key)?.[0];
      if (item) return item;
    }

    return null;
  }

  private findFeedbackByReference(
    reference: string | null,
    lookup: Map<string, SatisfactionFeedback[]>,
  ) {
    const key = this.normalizeReferenceKey(reference);
    return key ? lookup.get(key)?.[0] || null : null;
  }

  private findTicketForFeedback(
    feedback: SatisfactionFeedback,
    lookup: Map<string, HandoffTicket>,
  ) {
    const key = this.normalizeReferenceKey(feedback.reference);
    return key ? lookup.get(key) || null : null;
  }

  private getTicketReferenceKeys(ticket: HandoffTicket) {
    return [
      ticket.lineUserId,
      String(ticket.id),
      `ticket-${ticket.id}`,
      `#${ticket.id}`,
    ]
      .map((value) => this.normalizeReferenceKey(value))
      .filter(Boolean);
  }

  private toSatisfactionDetail(
    feedback: SatisfactionFeedback | null,
  ): SatisfactionDetail {
    if (!feedback) {
      return {
        score: null,
        level: 'ยังไม่มีการประเมิน',
        comment: '',
        evaluatedAt: null,
        staffName: null,
      };
    }

    return {
      score: feedback.rating,
      level: this.getRatingLevelLabel(feedback.rating),
      comment: feedback.comment || '',
      evaluatedAt: feedback.createdAt.toISOString(),
      staffName: feedback.staffName?.trim() || null,
    };
  }

  private getRatingLevelKey(rating: number) {
    if (rating === 5) return 'verySatisfied';
    if (rating === 4) return 'satisfied';
    if (rating === 3) return 'neutral';
    if (rating === 2) return 'unsatisfied';
    if (rating === 1) return 'veryUnsatisfied';
    return '';
  }

  private getRatingLevelLabel(rating: number) {
    return this.getRatingLevelLabelFromKey(this.getRatingLevelKey(rating));
  }

  private getRatingLevelLabelFromKey(key: string) {
    const labels: Record<string, string> = {
      verySatisfied: 'มากที่สุด',
      satisfied: 'มาก',
      neutral: 'ปานกลาง',
      unsatisfied: 'น้อย',
      veryUnsatisfied: 'น้อยที่สุด',
    };

    return labels[key] || '';
  }

  private ticketBelongsToUser(ticket: HandoffTicket, ownerNames: Set<string>) {
    return this.getAssigneeNames(ticket.assignedTo)
      .map((name) => this.normalizeMatchKey(name))
      .some((name) => ownerNames.has(name));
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
      const key = this.normalizeMatchKey(name);

      if (key && !uniqueNames.has(key)) {
        uniqueNames.set(key, name);
      }
    }

    const names = Array.from(uniqueNames.values());

    return names.length ? names.join(', ') : null;
  }

  private getUserReportKeys(user: PublicLoginUser) {
    return new Set(
      [user.name, user.username, user.id]
        .map((value) => this.normalizeMatchKey(value))
        .filter(Boolean),
    );
  }

  private normalizeMatchKey(value?: string | null) {
    return String(value || '')
      .trim()
      .toLowerCase();
  }

  private normalizeReferenceKey(value?: string | number | null) {
    return String(value || '')
      .trim()
      .toLowerCase();
  }

  private parsePagination(input: LineReportRequestInput, total: number) {
    const exportAll = input.exportAll === true || input.exportAll === 'true';
    const page = Math.max(1, Number(input.page) || 1);
    const pageSize = exportAll
      ? Math.max(total, 1)
      : Math.min(100, Math.max(5, Number(input.pageSize) || 20));

    return {
      exportAll,
      offset: (page - 1) * pageSize,
      page,
      pageSize,
    };
  }

  private parseDateRange(input: LineReportRequestInput): ParsedDateRange {
    const start = this.parseDate(input.startDate, 'startDate');
    const end = this.parseDate(input.endDate, 'endDate');

    if (start && end && start > end) {
      throw new BadRequestException(
        'วันที่เริ่มต้นต้องไม่มากกว่าวันที่สิ้นสุด',
      );
    }

    return {
      operator: this.buildDateOperator(start, end),
      start,
      end,
    };
  }

  private buildDateOperator(start: Date | null, end: Date | null) {
    if (start && end) return Between(start, end);
    if (start) return MoreThanOrEqual(start);
    if (end) return LessThanOrEqual(end);
    return null;
  }

  private parseDate(value: string | undefined, fieldName: string) {
    const normalizedValue = value?.trim();

    if (!normalizedValue) {
      return null;
    }

    const suffix = fieldName === 'endDate' ? 'T23:59:59.999Z' : 'T00:00:00.000Z';
    const date = new Date(`${normalizedValue}${suffix}`);

    if (Number.isNaN(date.getTime())) {
      throw new BadRequestException(`${fieldName} ไม่ถูกต้อง`);
    }

    return date;
  }

  private toReportUser(user: PublicLoginUser) {
    return {
      id: user.id,
      name: user.name || user.username,
    };
  }
}
