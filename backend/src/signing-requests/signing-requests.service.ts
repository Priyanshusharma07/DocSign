import { Injectable, NotFoundException, ForbiddenException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../common/prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { CreateSigningRequestDto } from './dto/create-signing-request.dto';
import { AuthenticatedUser } from '../common/decorators/current-user.decorator';
import * as crypto from 'crypto';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class SigningRequestsService {
  constructor(
    private prisma: PrismaService,
    private auditService: AuditService,
    private configService: ConfigService,
  ) {}

  async create(
    user: AuthenticatedUser,
    documentId: string,
    dto: CreateSigningRequestDto,
    ipAddress?: string,
    userAgent?: string,
  ) {
    const document = await this.prisma.document.findUnique({
      where: { id: documentId },
    });

    if (!document) {
      throw new NotFoundException('Document metadata not found');
    }

    if (document.organizationId !== user.organizationId) {
      throw new ForbiddenException('Access denied');
    }

    return this.prisma.$transaction(async (tx) => {
      // Create Signing Request
      const signingRequest = await tx.signingRequest.create({
        data: {
          documentId,
          createdBy: user.id,
          status: 'DRAFT',
          expiresAt: dto.expiresAt ? new Date(dto.expiresAt) : new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        },
      });

      // Create Signers
      const signerMap = new Map<string, string>(); // email or temp identifier -> created signer id

      for (const signerInput of dto.signers) {
        const createdSigner = await tx.signer.create({
          data: {
            signingRequestId: signingRequest.id,
            name: signerInput.name,
            email: signerInput.email.toLowerCase(),
            role: signerInput.role,
            signingOrder: signerInput.signingOrder,
            status: 'PENDING',
          },
        });
        signerMap.set(signerInput.email.toLowerCase(), createdSigner.id);
        signerMap.set(signerInput.name.toLowerCase(), createdSigner.id);
      }

      // Create Signature Fields
      for (const fieldInput of dto.fields) {
        const matchedSignerId =
          signerMap.get(fieldInput.signerEmailOrId.toLowerCase()) ||
          Array.from(signerMap.values())[0]; // Fallback to first signer if single signer

        if (!matchedSignerId) {
          throw new BadRequestException(`Field signer ${fieldInput.signerEmailOrId} not found`);
        }

        await tx.signatureField.create({
          data: {
            documentId,
            signerId: matchedSignerId,
            type: fieldInput.type,
            pageNumber: fieldInput.pageNumber,
            x: fieldInput.x,
            y: fieldInput.y,
            width: fieldInput.width,
            height: fieldInput.height,
            required: fieldInput.required,
          },
        });
      }

      await tx.document.update({
        where: { id: documentId },
        data: { status: 'DRAFT' },
      });

      await this.auditService.log({
        documentId,
        signingRequestId: signingRequest.id,
        event: 'SIGNING_REQUEST_CREATED',
        ipAddress,
        userAgent,
        metadata: {
          signerCount: dto.signers.length,
          fieldCount: dto.fields.length,
        },
      });

      return this.findOne(user, signingRequest.id);
    });
  }

  async send(
    user: AuthenticatedUser,
    signingRequestId: string,
    ipAddress?: string,
    userAgent?: string,
  ) {
    const signingRequest = await this.prisma.signingRequest.findUnique({
      where: { id: signingRequestId },
      include: {
        document: true,
        signers: true,
      },
    });

    if (!signingRequest) {
      throw new NotFoundException('Signing request not found');
    }

    if (signingRequest.document.organizationId !== user.organizationId) {
      throw new ForbiddenException('Access denied');
    }

    if (signingRequest.status !== 'DRAFT') {
      throw new BadRequestException(`Cannot send signing request in state ${signingRequest.status}`);
    }

    const frontendUrl = this.configService.get<string>('FRONTEND_URL') || 'http://localhost:3000';
    const signerLinks: Array<{ signerId: string; email: string; name: string; url: string }> = [];

    await this.prisma.$transaction(async (tx) => {
      for (const signer of signingRequest.signers) {
        // Generate high-entropy 256-bit random hex token
        const rawToken = crypto.randomBytes(32).toString('hex');
        // Store ONLY SHA-256(token) in database
        const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');

        const ttlMs = parseInt(this.configService.get('SIGNING_TOKEN_TTL') || '604800', 10) * 1000;

        await tx.signer.update({
          where: { id: signer.id },
          data: {
            accessTokenHash: tokenHash,
            accessTokenExpiresAt: new Date(Date.now() + ttlMs),
          },
        });

        const signingUrl = `${frontendUrl}/sign/${rawToken}`;
        signerLinks.push({
          signerId: signer.id,
          email: signer.email,
          name: signer.name,
          url: signingUrl,
        });
      }

      await tx.signingRequest.update({
        where: { id: signingRequestId },
        data: {
          status: 'SENT',
          sentAt: new Date(),
        },
      });

      await tx.document.update({
        where: { id: signingRequest.documentId },
        data: { status: 'SENT' },
      });

      await this.auditService.log({
        documentId: signingRequest.documentId,
        signingRequestId,
        event: 'SIGNING_REQUEST_SENT',
        ipAddress,
        userAgent,
        metadata: {
          sentToEmails: signingRequest.signers.map((s) => s.email),
        },
      });
    });

    return {
      message: 'Signing request dispatched successfully',
      signingRequestId,
      signerLinks, // Development & production dispatch links
    };
  }

  async findOne(user: AuthenticatedUser, id: string) {
    const signingRequest = await this.prisma.signingRequest.findUnique({
      where: { id },
      include: {
        document: true,
        signers: {
          orderBy: { signingOrder: 'asc' },
          include: {
            fields: true,
          },
        },
      },
    });

    if (!signingRequest) {
      throw new NotFoundException('Signing request not found');
    }

    if (signingRequest.document.organizationId !== user.organizationId) {
      throw new ForbiddenException('Access denied');
    }

    return signingRequest;
  }
}
