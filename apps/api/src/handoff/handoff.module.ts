import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { HandoffController } from './handoff.controller';
import { HandoffService } from './handoff.service';
import { HandoffMessage } from './entities/handoff-message.entity';
import { HandoffTicket } from './entities/handoff-ticket.entity';

@Module({
  imports: [TypeOrmModule.forFeature([HandoffTicket, HandoffMessage])],
  controllers: [HandoffController],
  providers: [HandoffService],
  exports: [HandoffService],
})
export class HandoffModule {}
