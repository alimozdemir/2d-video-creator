import { tokens } from '../../../styles/2d/tokens.ts';
import { streetArt } from '../../shared/architecture/street.ts';
import { bind } from '../../finish.ts';

export const { street } = bind(tokens, streetArt);
