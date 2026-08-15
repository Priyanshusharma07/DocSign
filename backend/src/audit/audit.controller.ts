import { Controller, Get, Param, UseGuards, ForbiddenException, NotFoundException } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { AuditService } from './audit.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { CurrentUser, AuthenticatedUser } from '../common/decorators/current-user.decorator';
import { PrismaService } from '../common/prisma/prisma.service';

@ApiTags('Audit')
@Controller('documents/:id/audit')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class AuditController {
  constructor(
    private readonly auditService: AuditService,
    private readonly prisma: PrismaService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Get immutable audit logs for a document' })
  async getAuditLogs(
    @Param('id') documentId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const document = await this.prisma.document.findUnique({
      where: { id: documentId },
    });

    if (!document) {
      throw new NotFoundException('Document metadata not found');
    }

    if (document.organizationId !== user.organizationId && document.ownerId !== user.id) {
      throw new ForbiddenException('Access denied to document audit trail');
    }

    return this.auditService.getDocumentAuditLogs(documentId);
  }
}
