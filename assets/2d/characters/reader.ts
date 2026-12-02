import { tokens } from '../../../styles/2d/tokens.ts';
import { readerArt } from '../../shared/characters/reader.ts';
import { bind } from '../../finish.ts';

export const { reader } = bind(tokens, readerArt);
