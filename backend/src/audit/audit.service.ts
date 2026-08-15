import { Injectable } from '@nestjs/common';
import { PrismaService } from '../common/prisma/prisma.service';

export interface CreateAuditLogOptions {
  documentId: string;
  signingRequestId?: string;
  signerId?: string;
  event: string;
  ipAddress?: string;
  userAgent?: string;
  metadata?: Record<string, any>;
}

@Injectable()
export class AuditService {
  constructor(private prisma: PrismaService) {}

  async log(options: CreateAuditLogOptions) {
    // SECURITY SANITIZATION: Never log PDF binaries, base64 data, signature PNGs, or raw document text
    const cleanMetadata = options.metadata ? { ...options.metadata } : {};
    delete cleanMetadata.pdf;
    delete cleanMetadata.pdfBuffer;
    delete cleanMetadata.base64;
    delete cleanMetadata.signatureImage;
    delete cleanMetadata.documentText;
    delete cleanMetadata.token;

    return this.prisma.auditLog.create({
      data: {
        documentId: options.documentId,
        signingRequestId: options.signingRequestId,
        signerId: options.signerId,
        event: options.event,
        ipAddress: options.ipAddress || null,
        userAgent: options.userAgent || null,
        metadata: cleanMetadata,
      },
    });
  }

  async getDocumentAuditLogs(documentId: string) {
    return this.prisma.auditLog.findMany({
      where: { documentId },
      orderBy: { createdAt: 'asc' },
      include: {
        signer: {
          select: {
            id: true,
            name: true,
            email: true,
            role: true,
          },
        },
      },
    });
  }
}
