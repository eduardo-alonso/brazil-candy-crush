// The trip through Brazil: each region of the map is a state, from São Paulo to the capital.

const STONE = 0;
const MOSAIC = 1;
const PLANKS = 2;
const EARTH = 3;

type Theme = {
  name: string;
  /** Color of the ground from 0 to 1, and how much of it is sand instead of grass. */
  ground: [number, number, number, number];
  path: number;
};

export const STATES: Theme[] = [
  { name: 'São Paulo', ground: [0.52, 0.72, 0.24, 0], path: MOSAIC },
  { name: 'Paraná', ground: [0.46, 0.76, 0.18, 0], path: STONE },
  { name: 'Santa Catarina', ground: [0.4, 0.74, 0.24, 0], path: STONE },
  { name: 'Rio Grande do Sul', ground: [0.54, 0.74, 0.16, 0], path: STONE },
  { name: 'Rio de Janeiro', ground: [0.96, 0.85, 0.6, 1], path: MOSAIC },
  { name: 'Espírito Santo', ground: [0.5, 0.76, 0.2, 0], path: STONE },
  { name: 'Minas Gerais', ground: [0.62, 0.74, 0.2, 0], path: STONE },
  { name: 'Bahia', ground: [0.92, 0.78, 0.48, 0.9], path: STONE },
  { name: 'Sergipe', ground: [0.95, 0.83, 0.56, 1], path: MOSAIC },
  { name: 'Alagoas', ground: [0.98, 0.91, 0.74, 1], path: PLANKS },
  { name: 'Pernambuco', ground: [0.48, 0.75, 0.26, 0], path: STONE },
  { name: 'Paraíba', ground: [0.84, 0.72, 0.36, 0.6], path: EARTH },
  { name: 'Rio Grande do Norte', ground: [0.96, 0.84, 0.58, 1], path: STONE },
  { name: 'Ceará', ground: [0.96, 0.79, 0.5, 1], path: PLANKS },
  { name: 'Piauí', ground: [0.9, 0.67, 0.38, 0.9], path: EARTH },
  { name: 'Maranhão', ground: [0.98, 0.92, 0.79, 1], path: STONE },
  { name: 'Tocantins', ground: [0.88, 0.72, 0.32, 0.6], path: EARTH },
  { name: 'Pará', ground: [0.36, 0.67, 0.2, 0], path: STONE },
  { name: 'Amapá', ground: [0.42, 0.72, 0.2, 0], path: PLANKS },
  { name: 'Roraima', ground: [0.62, 0.76, 0.22, 0], path: EARTH },
  { name: 'Amazonas', ground: [0.32, 0.64, 0.2, 0], path: MOSAIC },
  { name: 'Acre', ground: [0.38, 0.69, 0.22, 0], path: PLANKS },
  { name: 'Rondônia', ground: [0.46, 0.7, 0.2, 0], path: EARTH },
  { name: 'Mato Grosso', ground: [0.7, 0.74, 0.24, 0.1], path: EARTH },
  { name: 'Mato Grosso do Sul', ground: [0.5, 0.75, 0.28, 0], path: PLANKS },
  { name: 'Goiás', ground: [0.74, 0.74, 0.26, 0.15], path: STONE },
  { name: 'Distrito Federal', ground: [0.5, 0.78, 0.22, 0], path: STONE },
];
