import { Module } from '@nestjs/common';
import { SigningSessionService } from './signing-session.service';
import { SigningSessionController } from './signing-session.controller';

@Module({
  controllers: [SigningSessionController],
  providers: [SigningSessionService],
  exports: [SigningSessionService],
})
export class SigningSessionModule {}
