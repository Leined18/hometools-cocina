import { ModuleInfo } from './module-info';

/** Quién es este módulo, para la interfaz. La API tiene los mismos datos en src/main/resources/module.yml. */
export const MODULE: ModuleInfo = {
  name: 'Cocina',
  tagline: 'Recetas del día con lo que tienes en casa.',
  icon: 'food',
  family: 'HomeTools',
  readers: ['HOGAR'],
  editors: ['HOGAR'],
  requestRole: 'HOGAR',
  sourceRequired: false,
  notice: null,
};
