import {
  Injectable,
  UnauthorizedException,
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { Connection, Model } from 'mongoose';
import { OAuth2Client } from 'google-auth-library';
import { ConfigService } from '@nestjs/config';
import { randomBytes } from 'node:crypto';
import * as bcrypt from 'bcrypt';
import { User, UserDocument } from './user.schema';
import { Save, SaveDocument } from './save.schema';
import { effectiveRole } from '../../core/security/user-role';
import { testMode } from '../../core/test-environment';

@Injectable()
export class UsersService {
  private readonly googleClient = new OAuth2Client();

  constructor(
    @InjectModel(User.name)
    private userModel: Model<UserDocument>,
    @InjectModel(Save.name)
    private readonly saveModel: Model<SaveDocument>,
    @InjectConnection()
    private readonly connection: Connection,
    private readonly config: ConfigService,
  ) {}

  private publicRole(user: UserDocument) {
    return effectiveRole(user.role, testMode(this.config));
  }

  // CADASTRO

  async createUser(username: string, email: string, password: string) {
    if (typeof username !== 'string' || !username.trim()) {
      throw new BadRequestException('Username is required.');
    }

    if (
      typeof email !== 'string' ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
    ) {
      throw new BadRequestException('Invalid email address.');
    }

    if (typeof password !== 'string' || password.length < 8) {
      throw new BadRequestException(
        'Password must have at least 8 characters.',
      );
    }

    if (Buffer.byteLength(password, 'utf8') > 72) {
      throw new BadRequestException('Password is too long.');
    }

    username = username.trim();
    email = email.trim();

    const existingUser = await this.userModel.findOne({ email });

    if (existingUser) {
      throw new ConflictException('Email already registered.');
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    // Garante os índices antes da transação do cadastro.
    await Promise.all([this.userModel.init(), this.saveModel.init()]);

    try {
      // Cria a conta e o save inicial juntos; se um falhar, ambos são revertidos.
      return await this.connection.transaction(async (session) => {
        const user = new this.userModel({
          username,
          email,
          password: hashedPassword,
        });
        const savedUser = await user.save({ session });

        // Os valores iniciais são definidos pelo SaveSchema.
        await this.saveModel.create(
          [{ user_id: savedUser._id, slot: 'main' }],
          { session },
        );

        return {
          _id: savedUser._id,
          username: savedUser.username,
          email: savedUser.email,
          role: this.publicRole(savedUser),
        };
      });
    } catch (error: unknown) {
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        error.code === 11000
      ) {
        throw new ConflictException('Email already registered.');
      }

      throw error;
    }
  }

  // BUSCAR USUARIO POR EMAIL

  async findUserByEmail(email: string) {
    if (typeof email !== 'string' || !email.trim()) {
      return null;
    }

    const user = await this.userModel.findOne({
      email: email.trim(),
    });

    if (!user) {
      return null;
    }

    return {
      _id: user._id,
      username: user.username,
      email: user.email,
      role: this.publicRole(user),
    };
  }

  // BUSCAR USUARIO POR ID

  async findUserById(id: string) {
    const user = await this.userModel.findById(id);

    if (!user) {
      throw new UnauthorizedException('User not found.');
    }

    return {
      _id: user._id,
      username: user.username,
      email: user.email,
      role: this.publicRole(user),
    };
  }

  // Account identity only. The separate in-game profile is not modified.
  async changeUsername(id: string, username: string) {
    if (typeof username !== 'string' || !username.trim() || username.trim().length > 100 || /[\u0000-\u001f\u007f]/u.test(username)) {
      throw new BadRequestException('Invalid username.');
    }
    const user = await this.userModel.findOneAndUpdate(
      { _id: id }, { $set: { username: username.trim() } },
      { new: true, runValidators: true },
    );
    if (!user) throw new UnauthorizedException('User not found.');
    return { _id: user._id, username: user.username, email: user.email, role: this.publicRole(user) };
  }

  async changePassword(id: string, currentPassword: string, newPassword: string) {
    if (typeof currentPassword !== 'string' || !currentPassword || Buffer.byteLength(currentPassword, 'utf8') > 72 ||
        typeof newPassword !== 'string' || newPassword.length < 8 || Buffer.byteLength(newPassword, 'utf8') > 72 ||
        currentPassword === newPassword) {
      throw new BadRequestException('Invalid password change.');
    }
    const user = await this.userModel.findById(id).select('+password');
    if (!user) throw new UnauthorizedException('User not found.');
    // Google-only accounts have an internal random hash, not a user-managed password.
    if (user.googleId || !user.password) throw new ForbiddenException('Password managed by the sign-in provider.');
    if (!(await bcrypt.compare(currentPassword, user.password))) {
      throw new BadRequestException('Current password is incorrect.');
    }
    const newHash = await bcrypt.hash(newPassword, 10);
    // Compare-and-set: a concurrent password change must not be overwritten.
    const result = await this.userModel.updateOne(
      { _id: id, password: user.password }, { $set: { password: newHash } }, { runValidators: true },
    );
    if (result.modifiedCount !== 1) throw new ConflictException('Password changed concurrently. Sign in again.');
    return { changed: true };
  }

  // LOGIN

  async login(email: string, password: string) {
    if (
      typeof email !== 'string' ||
      typeof password !== 'string' ||
      !email.trim() ||
      !password ||
      Buffer.byteLength(password, 'utf8') > 72
    ) {
      throw new UnauthorizedException('Invalid email or password.');
    }

    const user = await this.userModel.findOne({
      email: email.trim(),
    }).select('+password');

    if (!user || !user.password) {
      throw new UnauthorizedException('Invalid email or password.');
    }

    const passwordMatches = await bcrypt.compare(password, user.password);

    if (!passwordMatches) {
      throw new UnauthorizedException('Invalid email or password.');
    }

    return {
      _id: user._id,
      username: user.username,
      email: user.email,
      role: this.publicRole(user),
    };
  }

  // GOOGLE LOGIN

  async verifyGoogleToken(token: string) {
    // O client ID OAuth é público. Deve coincidir com o frontend.
    const audience = this.config.get<string>('GOOGLE_CLIENT_ID') ||
      '736977285616-rsnh65s2a4fqhjb8q85et8n0kobgeb7h.apps.googleusercontent.com';
    if (typeof token !== 'string' || !token.trim()) {
      throw new UnauthorizedException('Google credential is required.');
    }
    const ticket = await this.googleClient.verifyIdToken({ idToken: token, audience })
      .catch(() => { throw new UnauthorizedException('Invalid Google credential.'); });
    const payload = ticket.getPayload();
    if (!payload?.sub || !payload.email || payload.email_verified !== true) {
      throw new UnauthorizedException('Google email is not verified.');
    }
    const email = payload.email.trim().toLowerCase();
    const publicUser = (user: UserDocument) => ({
      _id: user._id, username: user.username, email: user.email, role: this.publicRole(user),
    });
    // Identidade estável do Google; não vincula automaticamente por e-mail.
    const linked = await this.userModel.findOne({ googleId: payload.sub });
    if (linked) return publicUser(linked);
    if (await this.userModel.findOne({ email: { $regex: `^${email.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' } })) {
      throw new ConflictException('Email already registered. Sign in with password.');
    }
    await Promise.all([this.userModel.init(), this.saveModel.init()]);
    const password = await bcrypt.hash(randomBytes(32).toString('hex'), 10);
    try {
      return await this.connection.transaction(async session => {
        const existing = await this.userModel.findOne({ googleId: payload.sub }).session(session);
        if (existing) return publicUser(existing);
        const user = new this.userModel({
          username: payload.name?.trim() || email.split('@')[0],
          email, googleId: payload.sub, password,
        });
        await user.save({ session });
        await this.saveModel.create([{user_id: user._id, slot: 'main'}], {session});
        return publicUser(user);
      });
    } catch (error: unknown) {
      if (typeof error === 'object' && error !== null && 'code' in error && error.code === 11000) {
        const existing = await this.userModel.findOne({googleId: payload.sub});
        if (existing) return publicUser(existing);
        throw new ConflictException('Email already registered. Sign in with password.');
      }
      throw error;
    }
  }
}
