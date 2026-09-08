import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { HandoffMessage } from '../handoff/entities/handoff-message.entity';
import { HandoffTicket } from '../handoff/entities/handoff-ticket.entity';
import { Login } from '../login/entities/login.entity';
import { SatisfactionFeedback } from './entities/satisfaction-feedback.entity';
import { SatisfactionController } from './satisfaction.controller';
import { SatisfactionService } from './satisfaction.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      SatisfactionFeedback,
      HandoffTicket,
      HandoffMessage,
      Login,
    ]),
  ],
  controllers: [SatisfactionController],
  providers: [SatisfactionService],
})
export class SatisfactionModule {}
