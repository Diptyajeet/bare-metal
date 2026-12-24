'use client';
import { m } from '@/i18n';
import { useMedia } from './workbench';

export const IntroHint = () => (useMedia('(pointer: coarse)') ? m.hintTouch : m.hintMouse);
