import { tokens } from '../../../styles/2d/tokens.ts';
import { dogArt } from '../../shared/animals/dog.ts';
import { bind } from '../../finish.ts';

export const { dog } = bind(tokens, dogArt);
