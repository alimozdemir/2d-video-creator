import { tokens } from '../../../styles/2d/tokens.ts';
import { townspersonArt } from '../../shared/characters/townsperson.ts';
import { bind } from '../../finish.ts';

export const { townsperson } = bind(tokens, townspersonArt);
