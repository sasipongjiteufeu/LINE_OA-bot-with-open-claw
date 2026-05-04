import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { HandoffController } from './handoff.controller';
import { HandoffService } from './handoff.service';
import { HandoffTicket } from './entities/handoff-ticket.entity';

@Module({
  imports: [TypeOrmModule.forFeature([HandoffTicket])],
  controllers: [HandoffController],
  providers: [HandoffService],
})
export class HandoffModule {}
