import { Body, Controller, Post } from '@nestjs/common';
import { SatisfactionService } from './satisfaction.service';
import type {
  CreateSatisfactionFeedbackInput,
  SatisfactionReportFilterInput,
} from './satisfaction.service';

@Controller('satisfaction')
export class SatisfactionController {
  constructor(private readonly satisfactionService: SatisfactionService) {}

  @Post('report')
  getReport(@Body() body: SatisfactionReportFilterInput = {}) {
    return this.satisfactionService.getReport(body);
  }

  @Post('feedback')
  createFeedback(@Body() body: CreateSatisfactionFeedbackInput = {}) {
    return this.satisfactionService.createFeedback(body);
  }
}
