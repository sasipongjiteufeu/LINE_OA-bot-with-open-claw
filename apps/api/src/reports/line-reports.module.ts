import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { HandoffMessage } from '../handoff/entities/handoff-message.entity';
import { HandoffTicket } from '../handoff/entities/handoff-ticket.entity';
import { LoginModule } from '../login/login.module';
import { SatisfactionFeedback } from '../satisfaction/entities/satisfaction-feedback.entity';
import { LineReportsController } from './line-reports.controller';
import { LineReportsService } from './line-reports.service';

@Module({
  imports: [
    LoginModule,
    TypeOrmModule.forFeature([
      HandoffTicket,
      HandoffMessage,
      SatisfactionFeedback,
    ]),
  ],
  controllers: [LineReportsController],
  providers: [LineReportsService],
})
export class LineReportsModule {}
