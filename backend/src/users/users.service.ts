import {
  Injectable,
  UnauthorizedException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { OAuth2Client } from 'google-auth-library';
import * as bcrypt from 'bcrypt';
import { User, UserDocument } from './user.schema';

@Injectable()
export class UsersService {
  private googleClient = new OAuth2Client();

  constructor(
    @InjectModel(User.name)
    private userModel: Model<UserDocument>,
  ) {}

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

    const user = new this.userModel({
      username,
      email,
      password: hashedPassword,
    });

    try {
      const savedUser = await user.save();

      return {
        _id: savedUser._id,
        username: savedUser.username,
        email: savedUser.email,
      };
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
    };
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
    });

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
    };
  }

  // GOOGLE LOGIN

  async verifyGoogleToken(token: string) {
    const ticket = await this.googleClient.verifyIdToken({
      idToken: token,
    });

    const payload = ticket.getPayload();

    return payload;
  }
}
