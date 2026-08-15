import { IsNotEmpty, IsString, IsInt, Min, Matches } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateDocumentDto {
  @ApiProperty({ example: 'Purchase & Sale Agreement - 123 Main St.pdf' })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty({ example: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855' })
  @IsString()
  @IsNotEmpty()
  @Matches(/^[a-fA-F0-9]{64}$/, { message: 'documentHash must be a valid 64-character SHA-256 hex string' })
  documentHash: string;

  @ApiProperty({ example: 'application/pdf', default: 'application/pdf' })
  @IsString()
  mimeType: string = 'application/pdf';

  @ApiProperty({ example: 4 })
  @IsInt()
  @Min(1)
  pageCount: number;
}
