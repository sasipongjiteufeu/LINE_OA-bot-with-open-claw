import { createReadStream } from 'node:fs';
import { mkdir, stat, unlink, writeFile } from 'node:fs/promises';
import { basename, extname, resolve, sep } from 'node:path';
import { Readable } from 'node:stream';
import { randomUUID } from 'node:crypto';
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Document } from './entities/document.entity';

const ALLOWED_DOCUMENT_EXTENSIONS = new Set(['.pdf', '.doc', '.docx']);
const MIME_TYPE_EXTENSION_FALLBACK: Record<string, string> = {
  'application/pdf': '.pdf',
  'application/msword': '.doc',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document':
    '.docx',
};

export const MAX_DOCUMENT_FILE_SIZE_BYTES = 15 * 1024 * 1024;

interface UploadedDocumentFile {
  buffer: Buffer;
  mimetype?: string;
  originalname?: string;
  size: number;
}

export interface StoredDocumentRecord {
  downloadPath: string;
  extension: string;
  id: string;
  fileStream: Readable;
  mimeType: string;
  originalName: string;
  size: number;
  uploadedAt: string;
}

export interface PublicDocumentRecord {
  downloadPath: string;
  extension: string;
  id: string;
  mimeType: string;
  originalName: string;
  size: number;
  uploadedAt: string;
}

@Injectable()
export class DocumentsService {
  private readonly uploadDirectory: string;

  constructor(
    @InjectRepository(Document)
    private readonly documentRepository: Repository<Document>,
    private readonly configService: ConfigService,
  ) {
    this.uploadDirectory = resolve(
      this.configService.get<string>('DOCUMENT_UPLOAD_DIR') ||
        'uploads/documents',
    );
  }

  async listDocuments(): Promise<PublicDocumentRecord[]> {
    const documents = await this.documentRepository.find({
      order: {
        uploadedAt: 'DESC',
        id: 'DESC',
      },
    });

    return documents.map((document) => this.toPublicDocument(document));
  }

  async createDocument(
    file?: UploadedDocumentFile,
  ): Promise<PublicDocumentRecord> {
    if (!file?.buffer?.length) {
      throw new BadRequestException(
        'Please choose a PDF or Word document to upload.',
      );
    }

    if (file.size > MAX_DOCUMENT_FILE_SIZE_BYTES) {
      throw new BadRequestException('Document size must be 15 MB or smaller.');
    }

    const extension = this.resolveDocumentExtension(file);
    if (!extension) {
      throw new BadRequestException(
        'Only PDF, DOC, and DOCX files are allowed.',
      );
    }

    const id = randomUUID();
    const originalName = this.normalizeOriginalName(
      file.originalname,
      extension,
    );
    const filePath = await this.writeDocumentFile(id, extension, file.buffer);

    let document: Document;
    try {
      document = await this.documentRepository.save({
        content: null,
        extension,
        filePath,
        id,
        mimeType: file.mimetype?.trim() || 'application/octet-stream',
        originalName,
        size: file.size,
      });
    } catch (error) {
      await this.deleteDocumentFile(filePath);
      throw error;
    }

    return this.toPublicDocument(document);
  }

  async getStoredDocument(id: string): Promise<StoredDocumentRecord> {
    const normalizedId = this.normalizeDocumentId(id);
    const document = await this.documentRepository
      .createQueryBuilder('document')
      .addSelect('document.content')
      .where('document.id = :id', {
        id: normalizedId,
      })
      .getOne();

    if (!document) {
      throw new NotFoundException('Document file is missing.');
    }

    return this.toStoredDocument(document);
  }

  async deleteDocument(id: string) {
    const normalizedId = this.normalizeDocumentId(id);
    const document = await this.documentRepository.findOneBy({
      id: normalizedId,
    });

    if (!document) {
      throw new NotFoundException('Document not found.');
    }

    const result = await this.documentRepository.delete(normalizedId);

    if (!result.affected) {
      throw new NotFoundException('Document not found.');
    }

    if (document.filePath) {
      await this.deleteDocumentFile(document.filePath);
    }

    return {
      deleted: true,
      id: normalizedId,
    };
  }

  private async writeDocumentFile(
    id: string,
    extension: string,
    content: Buffer,
  ) {
    await mkdir(this.uploadDirectory, {
      recursive: true,
    });

    const fileName = `${id}${extension}`;
    const absolutePath = resolve(this.uploadDirectory, fileName);
    await writeFile(absolutePath, content, {
      flag: 'wx',
    });

    return fileName;
  }

  private async deleteDocumentFile(filePath: string) {
    try {
      await unlink(this.resolveStoredFilePath(filePath));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
        throw error;
      }
    }
  }

  private resolveStoredFilePath(filePath: string) {
    const absolutePath = resolve(this.uploadDirectory, basename(filePath));

    if (
      absolutePath !== this.uploadDirectory &&
      !absolutePath.startsWith(`${this.uploadDirectory}${sep}`)
    ) {
      throw new NotFoundException('Document file is missing.');
    }

    return absolutePath;
  }

  private async getFileStream(document: Document) {
    if (document.filePath) {
      const absolutePath = this.resolveStoredFilePath(document.filePath);

      try {
        await stat(absolutePath);
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
          throw new NotFoundException('Document file is missing.');
        }

        throw error;
      }

      return createReadStream(absolutePath);
    }

    if (document.content?.length) {
      return Readable.from(document.content);
    }

    throw new NotFoundException('Document file is missing.');
  }

  private normalizeDocumentId(id?: string) {
    const normalizedId = id?.trim() || '';

    if (!normalizedId || !/^[a-z0-9-]+$/iu.test(normalizedId)) {
      throw new NotFoundException('Document not found.');
    }

    return normalizedId;
  }

  private normalizeOriginalName(originalName = '', extension: string) {
    const trimmedName = originalName.trim();

    if (trimmedName) {
      return trimmedName;
    }

    return `document${extension}`;
  }

  private resolveDocumentExtension(file: UploadedDocumentFile) {
    const normalizedExtension = extname(file.originalname || '').toLowerCase();

    if (ALLOWED_DOCUMENT_EXTENSIONS.has(normalizedExtension)) {
      return normalizedExtension;
    }

    const fallbackExtension =
      MIME_TYPE_EXTENSION_FALLBACK[file.mimetype?.trim() || ''];

    if (
      fallbackExtension &&
      ALLOWED_DOCUMENT_EXTENSIONS.has(fallbackExtension)
    ) {
      return fallbackExtension;
    }

    return '';
  }

  private async toStoredDocument(
    document: Document,
  ): Promise<StoredDocumentRecord> {
    return {
      fileStream: await this.getFileStream(document),
      downloadPath: `/documents/files/${document.id}`,
      extension: document.extension,
      id: document.id,
      mimeType: document.mimeType,
      originalName: document.originalName,
      size: document.size,
      uploadedAt: document.uploadedAt.toISOString(),
    };
  }

  private toPublicDocument(document: Document): PublicDocumentRecord {
    return {
      downloadPath: `/documents/files/${document.id}`,
      extension: document.extension,
      id: document.id,
      mimeType: document.mimeType,
      originalName: document.originalName,
      size: document.size,
      uploadedAt: document.uploadedAt.toISOString(),
    };
  }
}
