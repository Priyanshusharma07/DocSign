import { Injectable, NotFoundException, UnauthorizedException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../common/prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import * as crypto from 'crypto';
import { VerifyHashDto, FieldCompletionDto, DeclineSigningDto } from './dto/signing-session.dto';

@Injectable()
export class SigningSessionService {
  constructor(
    private prisma: PrismaService,
    private auditService: AuditService,
  ) {}

  private hashToken(rawToken: string): string {
    return crypto.createHash('sha256').update(rawToken).digest('hex');
  }

  async getSessionByToken(rawToken: string, ipAddress?: string, userAgent?: string) {
    const tokenHash = this.hashToken(rawToken);

    const signer = await this.prisma.signer.findFirst({
      where: { accessTokenHash: tokenHash },
      include: {
        fields: {
          orderBy: { pageNumber: 'asc' },
        },
        signingRequest: {
          include: {
            document: true,
            signers: {
              orderBy: { signingOrder: 'asc' },
              select: {
                id: true,
                name: true,
                role: true,
                signingOrder: true,
                status: true,
              },
            },
          },
        },
      },
    });

    if (!signer) {
      throw new UnauthorizedException('Invalid or revoked signing session token');
    }

    // Check Token & Request Expiration
    const now = new Date();
    if (signer.accessTokenExpiresAt && signer.accessTokenExpiresAt < now) {
      throw new UnauthorizedException('This signing token link has expired');
    }

    if (signer.signingRequest.expiresAt && signer.signingRequest.expiresAt < now) {
      await this.prisma.signingRequest.update({
        where: { id: signer.signingRequest.id },
        data: { status: 'EXPIRED' },
      });
      throw new UnauthorizedException('This signing request has expired');
    }

    // Check signing order constraint (sequential signing support)
    const currentOrder = signer.signingOrder;
    const priorPendingSigners = signer.signingRequest.signers.filter(
      (s) => s.signingOrder < currentOrder && s.status !== 'SIGNED',
    );

    if (priorPendingSigners.length > 0) {
      throw new BadRequestException('It is not your turn to sign yet. Waiting for previous signers to complete.');
    }

    // Mark VIEWED state on initial view
    if (signer.status === 'PENDING') {
      await this.prisma.signer.update({
        where: { id: signer.id },
        data: {
          status: 'VIEWED',
          viewedAt: now,
        },
      });

      await this.auditService.log({
        documentId: signer.signingRequest.documentId,
        signingRequestId: signer.signingRequestId,
        signerId: signer.id,
        event: 'DOCUMENT_VIEWED',
        ipAddress,
        userAgent,
        metadata: {
          signerEmail: signer.email,
        },
      });
    }

    return {
      documentId: signer.signingRequest.document.id,
      documentName: signer.signingRequest.document.name,
      documentHash: signer.signingRequest.document.documentHash,
      pageCount: signer.signingRequest.document.pageCount,
      signer: {
        id: signer.id,
        name: signer.name,
        email: signer.email,
        role: signer.role,
        status: signer.status,
      },
      signingRequest: {
        id: signer.signingRequest.id,
        status: signer.signingRequest.status,
        expiresAt: signer.signingRequest.expiresAt,
        allSigners: signer.signingRequest.signers,
      },
      fields: signer.fields.map((f) => ({
        id: f.id,
        type: f.type,
        pageNumber: f.pageNumber,
        x: f.x,
        y: f.y,
        width: f.width,
        height: f.height,
        required: f.required,
        completed: f.completed,
      })),
    };
  }

  async verifyDocumentHash(
    rawToken: string,
    dto: VerifyHashDto,
    ipAddress?: string,
    userAgent?: string,
  ) {
    const session = await this.getSessionByToken(rawToken);

    const match = session.documentHash.toLowerCase() === dto.documentHash.toLowerCase();

    if (!match) {
      await this.auditService.log({
        documentId: session.documentId,
        signingRequestId: session.signingRequest.id,
        signerId: session.signer.id,
        event: 'HASH_MISMATCH_ATTEMPT',
        ipAddress,
        userAgent,
        metadata: {
          expectedHash: session.documentHash,
          receivedHash: dto.documentHash,
        },
      });

      throw new BadRequestException(
        'Document SHA-256 hash mismatch! Please verify you uploaded the exact original document.',
      );
    }

    await this.auditService.log({
      documentId: session.documentId,
      signingRequestId: session.signingRequest.id,
      signerId: session.signer.id,
      event: 'DOCUMENT_HASH_VERIFIED',
      ipAddress,
      userAgent,
      metadata: {
        documentHash: session.documentHash,
      },
    });

    return { verified: true, message: 'Document integrity cryptographically verified' };
  }

  async updateFieldCompletion(rawToken: string, dto: FieldCompletionDto) {
    const session = await this.getSessionByToken(rawToken);

    const field = await this.prisma.signatureField.findFirst({
      where: {
        id: dto.fieldId,
        signerId: session.signer.id,
      },
    });

    if (!field) {
      throw new NotFoundException('Field not found or assigned to a different signer');
    }

    const updatedField = await this.prisma.signatureField.update({
      where: { id: field.id },
      data: { completed: dto.completed },
    });

    return updatedField;
  }

  async completeSigning(
    rawToken: string,
    dto: VerifyHashDto,
    ipAddress?: string,
    userAgent?: string,
  ) {
    const session = await this.getSessionByToken(rawToken);

    // Verify Hash
    if (session.documentHash.toLowerCase() !== dto.documentHash.toLowerCase()) {
      throw new BadRequestException('Document hash mismatch during final signature submission.');
    }

    // Verify all required fields completed
    const incompleteRequired = session.fields.filter((f) => f.required && !f.completed);
    if (incompleteRequired.length > 0) {
      throw new BadRequestException(
        `Cannot complete signing. ${incompleteRequired.length} required field(s) remain incomplete.`,
      );
    }

    const now = new Date();

    return this.prisma.$transaction(async (tx) => {
      // Mark Signer as SIGNED
      await tx.signer.update({
        where: { id: session.signer.id },
        data: {
          status: 'SIGNED',
          signedAt: now,
        },
      });

      // Check if all signers completed
      const allSigners = await tx.signer.findMany({
        where: { signingRequestId: session.signingRequest.id },
      });

      const allCompleted = allSigners.every(
        (s) => s.id === session.signer.id || s.status === 'SIGNED',
      );

      const nextStatus = allCompleted ? 'COMPLETED' : 'IN_PROGRESS';

      await tx.signingRequest.update({
        where: { id: session.signingRequest.id },
        data: {
          status: nextStatus,
          completedAt: allCompleted ? now : null,
        },
      });

      await tx.document.update({
        where: { id: session.documentId },
        data: { status: nextStatus },
      });

      await this.auditService.log({
        documentId: session.documentId,
        signingRequestId: session.signingRequest.id,
        signerId: session.signer.id,
        event: allCompleted ? 'SIGNING_COMPLETED' : 'SIGNER_SIGNED',
        ipAddress,
        userAgent,
        metadata: {
          signerEmail: session.signer.email,
          workflowCompleted: allCompleted,
          completedAt: now.toISOString(),
        },
      });

      return {
        success: true,
        status: nextStatus,
        message: allCompleted
          ? 'Signing workflow fully completed by all recipients.'
          : 'Your signature has been registered. Waiting for remaining recipients.',
      };
    });
  }

  async declineSigning(
    rawToken: string,
    dto: DeclineSigningDto,
    ipAddress?: string,
    userAgent?: string,
  ) {
    const session = await this.getSessionByToken(rawToken);

    return this.prisma.$transaction(async (tx) => {
      await tx.signer.update({
        where: { id: session.signer.id },
        data: {
          status: 'DECLINED',
          declineReason: dto.reason,
        },
      });

      await tx.signingRequest.update({
        where: { id: session.signingRequest.id },
        data: { status: 'DECLINED' },
      });

      await tx.document.update({
        where: { id: session.documentId },
        data: { status: 'DECLINED' },
      });

      await this.auditService.log({
        documentId: session.documentId,
        signingRequestId: session.signingRequest.id,
        signerId: session.signer.id,
        event: 'SIGNING_DECLINED',
        ipAddress,
        userAgent,
        metadata: {
          signerEmail: session.signer.email,
          declineReason: dto.reason,
        },
      });

      return { success: true, message: 'Signing request declined.' };
    });
  }
}
