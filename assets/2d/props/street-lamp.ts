import { tokens } from '../../../styles/2d/tokens.ts';
import { streetLampArt } from '../../shared/props/street-lamp.ts';
import { bind } from '../../finish.ts';

export const { streetLamp } = bind(tokens, streetLampArt);
