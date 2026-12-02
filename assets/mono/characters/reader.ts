import { tokens } from '../../../styles/mono/tokens.ts';
import { readerArt } from '../../shared/characters/reader.ts';
import { bind } from '../../finish.ts';

export const { reader } = bind(tokens, readerArt);
