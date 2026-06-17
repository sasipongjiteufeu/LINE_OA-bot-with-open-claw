import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { LoginModule } from './login/login.module';
import { TypeOrmModule } from '@nestjs/typeorm/dist/typeorm.module';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { LineConfig } from './entities/line-config.entity';
import { DocumentsModule } from './documents/documents.module';
import { HandoffModule } from './handoff/handoff.module';
import { SatisfactionModule } from './satisfaction/satisfaction.module';
import { LineReportsModule } from './reports/line-reports.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: [
        '.development.env',
        '.env',
        '../../.development.env',
        '../../.env',
      ],
    }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        type: 'mysql',
        host:
          configService.get<string>('MYSQL_HOST') ||
          configService.get<string>('DATABASE_HOST') ||
          'localhost',
        port: parseInt(
          configService.get<string>('MYSQL_PORT') ||
            configService.get<string>('DATABASE_PORT') ||
            '3306',
          10,
        ),
        username:
          configService.get<string>('MYSQL_USER') ||
          configService.get<string>('DATABASE_USER'),
        password:
          configService.get<string>('MYSQL_PASSWORD') ||
          configService.get<string>('DATABASE_PASSWORD'),
        database:
          configService.get<string>('MYSQL_DATABASE') ||
          configService.get<string>('DATABASE_NAME'),
        autoLoadEntities: true,
        synchronize: configService.get<string>('MYSQL_SYNCHRONIZE') === 'true',
      }),
    }),
    TypeOrmModule.forFeature([LineConfig]),
    DocumentsModule,
    HandoffModule,
    SatisfactionModule,
    LineReportsModule,
    LoginModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
