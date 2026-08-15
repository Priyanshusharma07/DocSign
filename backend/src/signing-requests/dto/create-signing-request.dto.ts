import { IsNotEmpty, IsString, IsArray, ValidateNested, IsOptional, IsDateString, IsEnum, IsNumber, Min, Max, IsBoolean } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';
import { FieldType } from '@prisma/client';

export class SignerInputDto {
  @ApiProperty({ example: 'Jane Smith' })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty({ example: 'jane.smith@example.com' })
  @IsString()
  @IsNotEmpty()
  email: string;

  @ApiProperty({ example: 'BUYER', default: 'SIGNER' })
  @IsString()
  role: string = 'SIGNER';

  @ApiProperty({ example: 1, default: 1 })
  @IsNumber()
  @Min(1)
  signingOrder: number = 1;
}

export class FieldInputDto {
  @ApiProperty({ example: 'signer-temp-id-or-uuid' })
  @IsString()
  @IsNotEmpty()
  signerEmailOrId: string;

  @ApiProperty({ enum: FieldType, example: 'SIGNATURE' })
  @IsEnum(FieldType)
  type: FieldType;

  @ApiProperty({ example: 1 })
  @IsNumber()
  @Min(1)
  pageNumber: number;

  @ApiProperty({ example: 0.15, description: 'Normalized X coordinate (0..1)' })
  @IsNumber()
  @Min(0)
  @Max(1)
  x: number;

  @ApiProperty({ example: 0.75, description: 'Normalized Y coordinate (0..1)' })
  @IsNumber()
  @Min(0)
  @Max(1)
  y: number;

  @ApiProperty({ example: 0.25, description: 'Normalized width ratio (0..1)' })
  @IsNumber()
  @Min(0)
  @Max(1)
  width: number;

  @ApiProperty({ example: 0.08, description: 'Normalized height ratio (0..1)' })
  @IsNumber()
  @Min(0)
  @Max(1)
  height: number;

  @ApiProperty({ example: true, default: true })
  @IsBoolean()
  required: boolean = true;
}

export class CreateSigningRequestDto {
  @ApiProperty({ example: '2026-08-30T23:59:59.000Z', required: false })
  @IsOptional()
  @IsDateString()
  expiresAt?: string;

  @ApiProperty({ type: [SignerInputDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SignerInputDto)
  signers: SignerInputDto[];

  @ApiProperty({ type: [FieldInputDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => FieldInputDto)
  fields: FieldInputDto[];
}
