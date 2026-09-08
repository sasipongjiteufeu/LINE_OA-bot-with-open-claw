import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Res,
  StreamableFile,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Response } from 'express';
import { DocumentsService, MAX_DOCUMENT_FILE_SIZE_BYTES } from './documents.service';
import type {
  CreateDocumentCategoryInput,
  DocumentListInput,
} from './documents.service';

interface UploadedDocumentFile {
  buffer: Buffer;
  mimetype?: string;
  originalname?: string;
  size: number;
}

@Controller('documents')
export class DocumentsController {
  constructor(private readonly documentsService: DocumentsService) {}

  @Post('list')
  listDocuments(@Body() body: DocumentListInput = {}) {
    return this.documentsService.listDocuments(body);
  }

  @Post('categories/create')
  createCategory(@Body() body: CreateDocumentCategoryInput = {}) {
    return this.documentsService.createCategory(body);
  }

  @Delete('categories/:id')
  deleteCategory(@Param('id') id: string) {
    return this.documentsService.deleteCategory(id);
  }

  @Post()
  @UseInterceptors(
    FileInterceptor('file', {
      limits: {
        fileSize: MAX_DOCUMENT_FILE_SIZE_BYTES,
      },
    }),
  )
  uploadDocument(
    @UploadedFile() file?: UploadedDocumentFile,
    @Body('path') path?: string,
  ) {
    return this.documentsService.createDocument(file, path);
  }

  @Delete(':id')
  deleteDocument(@Param('id') id: string) {
    return this.documentsService.deleteDocument(id);
  }

  @Get('files/:id')
  async downloadDocument(
    @Param('id') id: string,
    @Res({ passthrough: true }) response: Response,
  ) {
    const document = await this.documentsService.getStoredDocument(id);

    response.type(document.mimeType || 'application/octet-stream');
    response.attachment(document.originalName);

    return new StreamableFile(document.fileStream);
  }
}
