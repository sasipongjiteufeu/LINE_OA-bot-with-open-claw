import { randomUUID } from 'node:crypto';
import {
  access,
  mkdir,
  readFile,
  readdir,
  unlink,
  writeFile,
} from 'node:fs/promises';
import { extname, join, resolve } from 'node:path';
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

const DOCUMENT_STORAGE_DIRECTORY = resolve(
  process.cwd(),
  'storage',
  'documents',
);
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

interface StoredDocumentMetadata {
  extension: string;
  id: string;
  mimeType: string;
  originalName: string;
  size: number;
  storedFilename: string;
  uploadedAt: string;
}

export interface StoredDocumentRecord extends StoredDocumentMetadata {
  downloadPath: string;
  filePath: string;
  metadataPath: string;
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
  async listDocuments(): Promise<PublicDocumentRecord[]> {
    await this.ensureStorageDirectory();

    const fileNames = await readdir(DOCUMENT_STORAGE_DIRECTORY);
    const metadataIds = fileNames
      .filter((fileName) => fileName.endsWith('.json'))
      .map((fileName) => fileName.replace(/\.json$/u, ''));
    const documents = await Promise.all(
      metadataIds.map(async (documentId) => {
        try {
          return await this.getStoredDocument(documentId);
        } catch {
          return null;
        }
      }),
    );

    return documents
      .filter((document): document is StoredDocumentRecord => Boolean(document))
      .sort((left, right) => right.uploadedAt.localeCompare(left.uploadedAt))
      .map((document) => this.toPublicDocument(document));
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

    await this.ensureStorageDirectory();

    const id = randomUUID();
    const uploadedAt = new Date().toISOString();
    const storedFilename = `${id}${extension}`;
    const metadata: StoredDocumentMetadata = {
      extension,
      id,
      mimeType: file.mimetype?.trim() || 'application/octet-stream',
      originalName: this.normalizeOriginalName(file.originalname, extension),
      size: file.size,
      storedFilename,
      uploadedAt,
    };

    await writeFile(
      join(DOCUMENT_STORAGE_DIRECTORY, storedFilename),
      file.buffer,
    );
    await writeFile(
      join(DOCUMENT_STORAGE_DIRECTORY, `${id}.json`),
      JSON.stringify(metadata, null, 2),
      'utf8',
    );

    return this.toPublicDocument(this.toStoredDocument(metadata));
  }

  async getStoredDocument(id: string): Promise<StoredDocumentRecord> {
    const normalizedId = this.normalizeDocumentId(id);

    await this.ensureStorageDirectory();

    let rawMetadata = '';
    try {
      rawMetadata = await readFile(
        join(DOCUMENT_STORAGE_DIRECTORY, `${normalizedId}.json`),
        'utf8',
      );
    } catch {
      throw new NotFoundException('Document not found.');
    }

    let metadata: StoredDocumentMetadata;
    try {
      metadata = JSON.parse(rawMetadata) as StoredDocumentMetadata;
    } catch {
      throw new NotFoundException('Document metadata is invalid.');
    }

    const document = this.toStoredDocument(metadata);

    try {
      await access(document.filePath);
    } catch {
      throw new NotFoundException('Document file is missing.');
    }

    return document;
  }

  async deleteDocument(id: string) {
    const document = await this.getStoredDocument(id);

    await Promise.allSettled([
      unlink(document.filePath),
      unlink(document.metadataPath),
    ]);

    return {
      deleted: true,
      id: document.id,
    };
  }

  private async ensureStorageDirectory() {
    await mkdir(DOCUMENT_STORAGE_DIRECTORY, {
      recursive: true,
    });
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

  private toStoredDocument(
    metadata: StoredDocumentMetadata,
  ): StoredDocumentRecord {
    return {
      ...metadata,
      downloadPath: `/documents/files/${metadata.id}`,
      filePath: join(DOCUMENT_STORAGE_DIRECTORY, metadata.storedFilename),
      metadataPath: join(DOCUMENT_STORAGE_DIRECTORY, `${metadata.id}.json`),
    };
  }

  private toPublicDocument(
    document: StoredDocumentRecord,
  ): PublicDocumentRecord {
    return {
      downloadPath: document.downloadPath,
      extension: document.extension,
      id: document.id,
      mimeType: document.mimeType,
      originalName: document.originalName,
      size: document.size,
      uploadedAt: document.uploadedAt,
    };
  }
}
