import { build } from '../data/content';
import type { Lang } from './ui';

export const getContent = (lang: Lang) => build(lang);
export type Content = ReturnType<typeof getContent>;
