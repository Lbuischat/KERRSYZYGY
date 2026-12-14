import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'kerrsyzygy:public-route';
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
