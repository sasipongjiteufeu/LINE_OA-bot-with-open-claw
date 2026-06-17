import {
  BadRequestException,
  Injectable,
  NotFoundException,
  OnApplicationBootstrap,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { createCipheriv, createDecipheriv, createHash, randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { Repository } from 'typeorm';
import { CreateLoginDto } from './dto/create-login.dto';
import { UpdateLoginDto } from './dto/update-login.dto';
import { Login } from './entities/login.entity';

const scrypt = promisify(scryptCallback);
const PASSWORD_HASH_PREFIX = 'scrypt';
const PASSWORD_KEY_LENGTH = 64;

export interface PublicLoginUser {
  createdAt: string;
  id: string;
  name: string | null;
  updatedAt: string;
  username: string;
}

const DEFAULT_SEED_USERNAME = 'root';
const DEFAULT_SEED_PASSWORD = 'root123456';

@Injectable()
export class LoginService implements OnApplicationBootstrap {
  private readonly encryptionKey: Buffer;

  constructor(
    @InjectRepository(Login)
    private readonly loginRepository: Repository<Login>,
    private readonly configService: ConfigService,
  ) {
    const configuredKey =
      this.configService.get<string>('LOGIN_ENCRYPTION_KEY') ||
      this.configService.get<string>('APP_SECRET') ||
      this.configService.get<string>('JWT_SECRET') ||
      'lineoa-keyword-bot-local-development-key';

    this.encryptionKey = createHash('sha256').update(configuredKey).digest();
  }

  async onApplicationBootstrap() {
    await this.ensureSeedLoginUser();
  }

  async findAll(): Promise<PublicLoginUser[]> {
    const users = await this.loginRepository.find({
      order: {
        updatedAt: 'DESC',
        createdAt: 'DESC',
      },
    });

    return users.map((user) => this.toPublicUser(user));
  }

  async create(createLoginDto: CreateLoginDto): Promise<PublicLoginUser> {
    const name = this.normalizeName(createLoginDto.name);
    const username = this.normalizeUsername(createLoginDto.username);
    const password = this.normalizePassword(createLoginDto.password, true);

    await this.assertUsernameAvailable(username);

    const user = await this.loginRepository.save({
      name,
      usernameEncrypted: this.encrypt(username),
      passwordHash: await this.hashPassword(password),
    });

    return this.toPublicUser(user);
  }

  async update(
    id: string,
    updateLoginDto: UpdateLoginDto,
  ): Promise<PublicLoginUser> {
    const user = await this.findEntity(id);
    const nextName =
      updateLoginDto.name === undefined
        ? user.name
        : this.normalizeName(updateLoginDto.name);
    const nextUsername =
      updateLoginDto.username === undefined
        ? this.decrypt(user.usernameEncrypted)
        : this.normalizeUsername(updateLoginDto.username);
    const nextPassword = this.normalizePassword(updateLoginDto.password, false);

    if (nextUsername !== this.decrypt(user.usernameEncrypted)) {
      await this.assertUsernameAvailable(nextUsername, user.id);
      user.usernameEncrypted = this.encrypt(nextUsername);
    }

    user.name = nextName;

    if (nextPassword) {
      user.passwordHash = await this.hashPassword(nextPassword);
    }

    return this.toPublicUser(await this.loginRepository.save(user));
  }

  async remove(id: string) {
    const normalizedId = this.normalizeId(id);
    const result = await this.loginRepository.delete(normalizedId);

    if (!result.affected) {
      throw new NotFoundException('User not found.');
    }

    return {
      deleted: true,
      id: normalizedId,
    };
  }

  async verifyPassword(username: string, password: string) {
    return Boolean(await this.authenticate(username, password));
  }

  async authenticate(username: string, password: string) {
    const normalizedUsername = this.normalizeUsername(username);
    const normalizedPassword = this.normalizePassword(password, true);
    const users = await this.loginRepository.find();
    const user = users.find(
      (currentUser) =>
        this.decrypt(currentUser.usernameEncrypted) === normalizedUsername,
    );

    if (!user) {
      return null;
    }

    if (!(await this.comparePassword(normalizedPassword, user.passwordHash))) {
      return null;
    }

    return this.toPublicUser(user);
  }

  async findPublicById(id: string): Promise<PublicLoginUser | null> {
    const normalizedId = id?.trim() || '';

    if (!normalizedId) {
      return null;
    }

    const user = await this.loginRepository.findOneBy({ id: normalizedId });

    return user ? this.toPublicUser(user) : null;
  }

  private async ensureSeedLoginUser() {
    const users = await this.loginRepository.find();
    const hasSeedUser = users.some(
      (user) => this.decrypt(user.usernameEncrypted) === DEFAULT_SEED_USERNAME,
    );

    if (hasSeedUser) {
      return;
    }

    await this.loginRepository.save({
      name: null,
      usernameEncrypted: this.encrypt(DEFAULT_SEED_USERNAME),
      passwordHash: await this.hashPassword(DEFAULT_SEED_PASSWORD),
    });
  }

  private async assertUsernameAvailable(username: string, currentId = '') {
    const users = await this.loginRepository.find();
    const existingUser = users.find(
      (user) =>
        user.id !== currentId && this.decrypt(user.usernameEncrypted) === username,
    );

    if (existingUser) {
      throw new BadRequestException('Username already exists.');
    }
  }

  private async comparePassword(password: string, storedHash: string) {
    const [prefix, salt, key] = storedHash.split('$');

    if (prefix !== PASSWORD_HASH_PREFIX || !salt || !key) {
      return false;
    }

    const storedKey = Buffer.from(key, 'base64');
    const derivedKey = (await scrypt(
      password,
      Buffer.from(salt, 'base64'),
      storedKey.length,
    )) as Buffer;

    return (
      storedKey.length === derivedKey.length &&
      timingSafeEqual(storedKey, derivedKey)
    );
  }

  private decrypt(value: string) {
    const [ivText, authTagText, encryptedText] = value.split(':');

    if (!ivText || !authTagText || !encryptedText) {
      throw new BadRequestException('Stored username is not readable.');
    }

    const decipher = createDecipheriv(
      'aes-256-gcm',
      this.encryptionKey,
      Buffer.from(ivText, 'base64'),
    );
    decipher.setAuthTag(Buffer.from(authTagText, 'base64'));

    return Buffer.concat([
      decipher.update(Buffer.from(encryptedText, 'base64')),
      decipher.final(),
    ]).toString('utf8');
  }

  private encrypt(value: string) {
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', this.encryptionKey, iv);
    const encrypted = Buffer.concat([
      cipher.update(value, 'utf8'),
      cipher.final(),
    ]);

    return [
      iv.toString('base64'),
      cipher.getAuthTag().toString('base64'),
      encrypted.toString('base64'),
    ].join(':');
  }

  private async findEntity(id: string) {
    const normalizedId = this.normalizeId(id);
    const user = await this.loginRepository.findOneBy({ id: normalizedId });

    if (!user) {
      throw new NotFoundException('User not found.');
    }

    return user;
  }

  private async hashPassword(password: string) {
    const salt = randomBytes(16);
    const key = (await scrypt(password, salt, PASSWORD_KEY_LENGTH)) as Buffer;

    return `${PASSWORD_HASH_PREFIX}$${salt.toString('base64')}$${key.toString('base64')}`;
  }

  private normalizeId(id?: string) {
    const normalizedId = id?.trim() || '';

    if (!normalizedId || !/^[a-z0-9-]+$/iu.test(normalizedId)) {
      throw new NotFoundException('User not found.');
    }

    return normalizedId;
  }

  private normalizePassword(password: unknown, required: boolean) {
    if (password === undefined || password === null) {
      if (required) {
        throw new BadRequestException('Password is required.');
      }

      return '';
    }

    if (typeof password !== 'string') {
      throw new BadRequestException('Password must be text.');
    }

    if (required && !password) {
      throw new BadRequestException('Password is required.');
    }

    if (password && password.length < 8) {
      throw new BadRequestException('Password must be at least 8 characters.');
    }

    return password;
  }

  private normalizeName(name: unknown) {
    if (name === undefined || name === null) {
      return null;
    }

    if (typeof name !== 'string') {
      throw new BadRequestException('Name must be text.');
    }

    const normalizedName = name.trim();

    if (!normalizedName) {
      return null;
    }

    if (normalizedName.length > 120) {
      throw new BadRequestException('Name must be 120 characters or fewer.');
    }

    return normalizedName;
  }

  private normalizeUsername(username: unknown) {
    if (typeof username !== 'string') {
      throw new BadRequestException('Username is required.');
    }

    const normalizedUsername = username.trim();

    if (!normalizedUsername) {
      throw new BadRequestException('Username is required.');
    }

    if (normalizedUsername.length > 120) {
      throw new BadRequestException('Username must be 120 characters or fewer.');
    }

    return normalizedUsername;
  }

  private toPublicUser(user: Login): PublicLoginUser {
    return {
      createdAt: user.createdAt.toISOString(),
      id: user.id,
      name: user.name || null,
      updatedAt: user.updatedAt.toISOString(),
      username: this.decrypt(user.usernameEncrypted),
    };
  }
}
