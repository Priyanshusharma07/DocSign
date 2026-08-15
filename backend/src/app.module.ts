import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PrismaModule } from './common/prisma/prisma.module';
import { AuthModule } from './auth/auth.module';
import { DocumentsModule } from './documents/documents.module';
import { SigningRequestsModule } from './signing-requests/signing-requests.module';
import { SigningSessionModule } from './signing-session/signing-session.module';
import { AuditModule } from './audit/audit.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
    }),
    PrismaModule,
    AuthModule,
    DocumentsModule,
    SigningRequestsModule,
    SigningSessionModule,
    AuditModule,
  ],
})
export class AppModule {}
