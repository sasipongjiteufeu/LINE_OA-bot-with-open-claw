import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { HandoffController } from './handoff.controller';
import { HandoffService } from './handoff.service';
import { HandoffMessage } from './entities/handoff-message.entity';
import { HandoffTicket } from './entities/handoff-ticket.entity';
import { LineMessagingModule } from '../line/line-messaging.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([HandoffTicket, HandoffMessage]),
    LineMessagingModule,
  ],
  controllers: [HandoffController],
  providers: [HandoffService],
  exports: [HandoffService],
})
export class HandoffModule {}
