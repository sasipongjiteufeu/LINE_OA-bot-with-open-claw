import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { SatisfactionFeedback } from './entities/satisfaction-feedback.entity';

export interface CreateSatisfactionFeedbackInput {
  rating?: number;
  reference?: string;
  comment?: string;
  sourceType?: string;
}

export interface SatisfactionFeedbackResponse {
  id: number;
  rating: number;
  reference: string | null;
  comment: string | null;
  sourceType: string;
  createdAt: string;
}

export interface SatisfactionReportResponse {
  total: number;
  averageRating: number;
  positive: number;
  negative: number;
  distribution: Record<number, number>;
  recentFeedback: SatisfactionFeedbackResponse[];
}

@Injectable()
export class SatisfactionService {
  constructor(
    @InjectRepository(SatisfactionFeedback)
    private readonly satisfactionFeedbackRepository: Repository<SatisfactionFeedback>,
  ) {}

  async createFeedback(input: CreateSatisfactionFeedbackInput = {}) {
    const rating = Number(input.rating);

    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      throw new BadRequestException('Rating must be an integer from 1 to 5.');
    }

    const savedFeedback = await this.satisfactionFeedbackRepository.save({
      rating,
      reference: input.reference?.trim() || null,
      comment: input.comment?.trim() || null,
      sourceType: input.sourceType?.trim() || 'public_link',
    });

    return this.toFeedbackResponse(savedFeedback);
  }

  async getReport(): Promise<SatisfactionReportResponse> {
    const feedback = await this.satisfactionFeedbackRepository.find({
      order: {
        createdAt: 'DESC',
        id: 'DESC',
      },
    });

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

    feedback.forEach((item) => {
      distribution[item.rating] = (distribution[item.rating] || 0) + 1;
      ratingTotal += item.rating;

      if (item.rating >= 4) {
        positive += 1;
      } else if (item.rating <= 2) {
        negative += 1;
      }
    });

    return {
      total: feedback.length,
      averageRating: feedback.length ? Number((ratingTotal / feedback.length).toFixed(2)) : 0,
      positive,
      negative,
      distribution,
      recentFeedback: feedback.slice(0, 20).map((item) => this.toFeedbackResponse(item)),
    };
  }

  private toFeedbackResponse(feedback: SatisfactionFeedback): SatisfactionFeedbackResponse {
    return {
      id: feedback.id,
      rating: feedback.rating,
      reference: feedback.reference,
      comment: feedback.comment,
      sourceType: feedback.sourceType,
      createdAt: feedback.createdAt.toISOString(),
    };
  }
}
