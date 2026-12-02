import { tokens } from '../../../styles/mat/tokens.ts';
import { windowArt } from '../../shared/architecture/window.ts';
import { bind } from '../../finish.ts';

export const { window } = bind(tokens, windowArt);
