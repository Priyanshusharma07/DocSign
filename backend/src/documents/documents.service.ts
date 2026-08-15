import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../common/prisma/prisma.service';
import { CreateDocumentDto } from './dto/create-document.dto';
import { AuditService } from '../audit/audit.service';
import { AuthenticatedUser } from '../common/decorators/current-user.decorator';

@Injectable()
export class DocumentsService {
  constructor(
    private prisma: PrismaService,
    private auditService: AuditService,
  ) {}

  async create(user: AuthenticatedUser, dto: CreateDocumentDto, ipAddress?: string, userAgent?: string) {
    const document = await this.prisma.document.create({
      data: {
        name: dto.name,
        documentHash: dto.documentHash.toLowerCase(),
        mimeType: dto.mimeType,
        pageCount: dto.pageCount,
        ownerId: user.id,
        organizationId: user.organizationId,
        status: 'DRAFT',
      },
    });

    await this.auditService.log({
      documentId: document.id,
      event: 'DOCUMENT_CREATED',
      ipAddress,
      userAgent,
      metadata: {
        documentName: document.name,
        documentHash: document.documentHash,
        pageCount: document.pageCount,
        createdById: user.id,
      },
    });

    return document;
  }

  async findAll(user: AuthenticatedUser) {
    return this.prisma.document.findMany({
      where: {
        organizationId: user.organizationId,
      },
      orderBy: { createdAt: 'desc' },
      include: {
        signingRequests: {
          select: {
            id: true,
            status: true,
            expiresAt: true,
            createdAt: true,
            signers: {
              select: {
                id: true,
                name: true,
                email: true,
                status: true,
              },
            },
          },
        },
      },
    });
  }

  async findOne(user: AuthenticatedUser, id: string) {
    const document = await this.prisma.document.findUnique({
      where: { id },
      include: {
        signingRequests: {
          orderBy: { createdAt: 'desc' },
          include: {
            signers: {
              orderBy: { signingOrder: 'asc' },
            },
          },
        },
        fields: {
          orderBy: { createdAt: 'asc' },
        },
      },
    });

    if (!document) {
      throw new NotFoundException('Document metadata not found');
    }

    if (document.organizationId !== user.organizationId && document.ownerId !== user.id) {
      throw new ForbiddenException('Access denied to this document');
    }

    return document;
  }

  async remove(user: AuthenticatedUser, id: string) {
    const document = await this.findOne(user, id);

    await this.prisma.document.delete({
      where: { id: document.id },
    });

    return { message: 'Document metadata deleted successfully' };
  }
}
