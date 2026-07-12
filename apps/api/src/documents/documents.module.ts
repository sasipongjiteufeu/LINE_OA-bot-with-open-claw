import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DocumentsController } from './documents.controller';
import { DocumentsService } from './documents.service';
import { DocumentCategory } from './entities/document-category.entity';
import { Document } from './entities/document.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Document, DocumentCategory])],
  controllers: [DocumentsController],
  providers: [DocumentsService],
})
export class DocumentsModule {}
