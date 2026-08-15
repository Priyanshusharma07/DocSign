import { Module } from '@nestjs/common';
import { SigningRequestsService } from './signing-requests.service';
import { SigningRequestsController } from './signing-requests.controller';

@Module({
  controllers: [SigningRequestsController],
  providers: [SigningRequestsService],
  exports: [SigningRequestsService],
})
export class SigningRequestsModule {}
