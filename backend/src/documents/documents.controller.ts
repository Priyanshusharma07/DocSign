import { Controller, Post, Get, Delete, Body, Param, UseGuards, Req } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { DocumentsService } from './documents.service';
import { CreateDocumentDto } from './dto/create-document.dto';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { CurrentUser, AuthenticatedUser } from '../common/decorators/current-user.decorator';

@ApiTags('Documents')
@Controller('documents')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class DocumentsController {
  constructor(private readonly documentsService: DocumentsService) {}

  @Post()
  @ApiOperation({ summary: 'Register new document metadata (NO PDF persistent upload)' })
  async create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateDocumentDto,
    @Req() req: any,
  ) {
    return this.documentsService.create(
      user,
      dto,
      req.ip,
      req.headers?.['user-agent'],
    );
  }

  @Get()
  @ApiOperation({ summary: 'List document metadata for user organization' })
  async findAll(@CurrentUser() user: AuthenticatedUser) {
    return this.documentsService.findAll(user);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get document metadata and signing status' })
  async findOne(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.documentsService.findOne(user, id);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete document metadata' })
  async remove(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.documentsService.remove(user, id);
  }
}
