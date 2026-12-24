import 'server-only';
import { seed } from '@bm/content';
import { cache } from 'react';
import type { Release } from '@bm/shared';

export const getRelease = cache(async (): Promise<Release> => seed);
