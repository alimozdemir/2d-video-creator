import { tokens } from '../../../styles/mono/tokens.ts';
import { windowArt } from '../../shared/architecture/window.ts';
import { bind } from '../../finish.ts';

export const { window } = bind(tokens, windowArt);
