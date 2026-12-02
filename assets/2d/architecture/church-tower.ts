import { tokens } from '../../../styles/2d/tokens.ts';
import { churchTowerArt } from '../../shared/architecture/church-tower.ts';
import { bind } from '../../finish.ts';

export const { churchTower } = bind(tokens, churchTowerArt);
