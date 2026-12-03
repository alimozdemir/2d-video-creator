import { tokens } from '../../../styles/2d/tokens.ts';
import { cityFacadeArt } from '../../shared/architecture/city-facade.ts';
import { bind } from '../../finish.ts';

export const { cityFacade } = bind(tokens, cityFacadeArt);
