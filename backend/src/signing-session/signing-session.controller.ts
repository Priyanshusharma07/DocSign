import { Controller, Get, Post, Body, Param, Req } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { SigningSessionService } from './signing-session.service';
import { VerifyHashDto, FieldCompletionDto, DeclineSigningDto } from './dto/signing-session.dto';

@ApiTags('Public Signing Session')
@Controller('signing-session')
export class SigningSessionController {
  constructor(private readonly signingSessionService: SigningSessionService) {}

  @Get(':token')
  @ApiOperation({ summary: 'Public endpoint: Get signing session details by token' })
  async getSession(@Param('token') token: string, @Req() req: any) {
    return this.signingSessionService.getSessionByToken(
      token,
      req.ip,
      req.headers?.['user-agent'],
    );
  }

  @Post(':token/verify-hash')
  @ApiOperation({ summary: 'Public endpoint: Cryptographically verify signer local PDF hash' })
  async verifyHash(
    @Param('token') token: string,
    @Body() dto: VerifyHashDto,
    @Req() req: any,
  ) {
    return this.signingSessionService.verifyDocumentHash(
      token,
      dto,
      req.ip,
      req.headers?.['user-agent'],
    );
  }

  @Post(':token/field-completion')
  @ApiOperation({ summary: 'Public endpoint: Mark signature field completed/uncompleted' })
  async markFieldCompletion(
    @Param('token') token: string,
    @Body() dto: FieldCompletionDto,
  ) {
    return this.signingSessionService.updateFieldCompletion(token, dto);
  }

  @Post(':token/complete')
  @ApiOperation({ summary: 'Public endpoint: Complete signing session and update status' })
  async completeSigning(
    @Param('token') token: string,
    @Body() dto: VerifyHashDto,
    @Req() req: any,
  ) {
    return this.signingSessionService.completeSigning(
      token,
      dto,
      req.ip,
      req.headers?.['user-agent'],
    );
  }

  @Post(':token/decline')
  @ApiOperation({ summary: 'Public endpoint: Decline signing request with reason' })
  async declineSigning(
    @Param('token') token: string,
    @Body() dto: DeclineSigningDto,
    @Req() req: any,
  ) {
    return this.signingSessionService.declineSigning(
      token,
      dto,
      req.ip,
      req.headers?.['user-agent'],
    );
  }
}
