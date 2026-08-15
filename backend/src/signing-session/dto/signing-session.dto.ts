import { IsNotEmpty, IsString, IsBoolean, Matches } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class VerifyHashDto {
  @ApiProperty({ example: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855' })
  @IsString()
  @IsNotEmpty()
  @Matches(/^[a-fA-F0-9]{64}$/, { message: 'documentHash must be a valid 64-character SHA-256 hex string' })
  documentHash: string;
}

export class FieldCompletionDto {
  @ApiProperty({ example: 'uuid-of-field' })
  @IsString()
  @IsNotEmpty()
  fieldId: string;

  @ApiProperty({ example: true })
  @IsBoolean()
  completed: boolean;
}

export class DeclineSigningDto {
  @ApiProperty({ example: 'Terms on Page 3 require amendment.' })
  @IsString()
  @IsNotEmpty()
  reason: string;
}
