import { tokens } from '../../../styles/2d/tokens.ts';
import { wallArt } from '../../shared/architecture/wall.ts';
import { bind } from '../../finish.ts';

export const { wall } = bind(tokens, wallArt);
