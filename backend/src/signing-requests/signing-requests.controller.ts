import { Controller, Post, Get, Body, Param, UseGuards, Req } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { SigningRequestsService } from './signing-requests.service';
import { CreateSigningRequestDto } from './dto/create-signing-request.dto';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { CurrentUser, AuthenticatedUser } from '../common/decorators/current-user.decorator';

@ApiTags('Signing Requests')
@Controller()
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class SigningRequestsController {
  constructor(private readonly signingRequestsService: SigningRequestsService) {}

  @Post('documents/:id/signing-requests')
  @ApiOperation({ summary: 'Create a signing request with signers and field coordinates' })
  async create(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') documentId: string,
    @Body() dto: CreateSigningRequestDto,
    @Req() req: any,
  ) {
    return this.signingRequestsService.create(
      user,
      documentId,
      dto,
      req.ip,
      req.headers?.['user-agent'],
    );
  }

  @Post('signing-requests/:id/send')
  @ApiOperation({ summary: 'Activate signing request, generate secure tokens, and set status SENT' })
  async send(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') signingRequestId: string,
    @Req() req: any,
  ) {
    return this.signingRequestsService.send(
      user,
      signingRequestId,
      req.ip,
      req.headers?.['user-agent'],
    );
  }

  @Get('signing-requests/:id')
  @ApiOperation({ summary: 'Get signing request detail and status' })
  async findOne(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.signingRequestsService.findOne(user, id);
  }
}
